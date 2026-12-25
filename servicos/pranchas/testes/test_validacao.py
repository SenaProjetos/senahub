import os
from collections import Counter
from copy import deepcopy
from dataclasses import replace
from pathlib import Path

import pytest
from shapely import Polygon, unary_union

from pranchas.listagens import LdfPavimento, Listagens, Sapata, ler_listagens
from pranchas.modelo import DadosLaje, Elemento, Material, Pavimento, Secao, Solido
from pranchas.montagem import montar
from pranchas.validacao import validar
from testes.fabrica import com, modelo_minimo
from testes.test_leitor import e3d_do_edificio, ler


def listagens_do(m, **mudancas) -> Listagens:
    """As listagens que o TQS daria para `modelo_minimo`."""
    ldf = {p.nome: LdfPavimento() for p in m.pavimentos}
    sapatas = {}
    for e in m.elementos:
        d = ldf[e.pavimento]
        if e.tipo == "viga":
            d.vigas[e.nome] = list(e.secoes)
        elif e.tipo == "pilar":
            d.pilares[e.nome] = e.secoes[0]
        elif e.tipo == "laje":
            d.lajes[e.nome] = replace(e.laje)
        elif e.tipo == "sapata":
            sapatas[e.nome] = Sapata(120.0, 120.0, 40.0, 20.0)
    campos = dict(
        ldf=ldf, fck={}, cobrimentos={}, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 23.02}},
        sapatas=sapatas, sapatas_nao_lidas=[], sapatas_dimensionadas=deepcopy(sapatas), xml=None, ausentes=[],
        sem_cobrimento=[], processado_em="2026-01-01T10:00:00", e3d_em="2026-01-01T09:50:00",
    )
    lidas = Listagens(**{**campos, **mudancas})
    if "blocos" not in mudancas:
        lidas.blocos = [e.nome for e in m.elementos if e.tipo == "bloco"]
    for e in m.elementos:
        if e.tipo == "pilar" and e.z1 > e.z0 and e.pavimento in lidas.areas and len(e.nome) <= 4:
            lidas.areas[e.pavimento].setdefault(e.nome, 0.08)
    return lidas


@pytest.fixture
def m():
    return modelo_minimo()


def achar(m, nome, pavimento="Cobertura") -> Elemento:
    return next(e for e in m.elementos if e.nome == nome and e.pavimento == pavimento)


def resumo(alertas):
    return [(a.regra, a.nivel, a.alvo) for a in alertas]


def caixa(tipo, nome, x0, y0, x1, y1, z0, z1, pavimento="Cobertura", **resto) -> Elemento:
    contorno = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    campos = dict(secoes=[], laje=None) | resto
    return Elemento(f"{tipo}:{pavimento}:{nome}", tipo, nome, pavimento, contorno, [], z0, z1,
                    [Solido([[(x, y, z0) for x, y in contorno]], z1 - z0)], **campos)


def degrau(x0, x1, topo, y0=0, y1=100) -> Solido:
    alto = [(x0, y0, topo), (x1, y0, topo), (x1, y1, topo), (x0, y1, topo)]
    baixo = [(x, y, topo - (28 if x == x0 else 11)) for x, y, _ in alto]
    lados = [[baixo[k - 1], baixo[k], alto[k], alto[k - 1]] for k in range(4)]
    return Solido([baixo, alto, *lados], None)


def escada(*solidos) -> Elemento:
    xs, ys = ([p[k] for s in solidos for f in s.faces for p in f] for k in (0, 1))
    return replace(caixa("escada", "Escada-1", min(xs), min(ys), max(xs), max(ys), 0, 100), solidos=list(solidos))


def test_modelo_correto_nao_tem_alerta(m):
    assert validar(m, listagens_do(m)) == []


# 9.1 ------------------------------------------------------------------------------------------------


def test_arquivo_ausente(m):
    alerta, = validar(m, listagens_do(m, ausentes=["Falta Térreo/GREFOR.LST"]))
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("arquivo_ausente", "erro", "Falta Térreo/GREFOR.LST")
    assert "Falta Térreo/GREFOR.LST" in alerta.frase and "TQS" in alerta.frase


@pytest.mark.parametrize("versao, passa", [("23.4", True), ("24.1", True), ("26.8", False), ("23.40", False)])
def test_versao(m, versao, passa):
    alertas = validar(com(m, versao_tqs=versao), listagens_do(m))
    assert resumo(alertas) == ([] if passa else [("versao_nao_testada", "erro", versao)])
    assert passa or versao in alertas[0].frase


@pytest.mark.parametrize("tabela, nome", [("pilares", "P1"), ("vigas", "V1"), ("lajes", "L1")])
def test_backup_misturado_nome_so_de_um_lado(m, tabela, nome):
    lidas = listagens_do(m)
    tirado = getattr(lidas.ldf["Cobertura"], tabela).pop(nome)
    so_no_3d, = validar(m, lidas)
    assert (so_no_3d.regra, so_no_3d.nivel, so_no_3d.alvo) == ("backup_misturado", "erro", "Cobertura")
    assert nome in so_no_3d.frase and "só no modelo 3D" in so_no_3d.frase
    getattr(lidas.ldf["Cobertura"], tabela).update({nome: tirado, "X9": tirado})
    so_na_listagem, = validar(m, lidas)
    assert so_na_listagem.regra == "backup_misturado" and "X9" in so_na_listagem.frase
    assert "só na listagem" in so_na_listagem.frase


@pytest.mark.parametrize("tabela, marca, legitima", [
    ("vigas", "ficticia", True), ("vigas", "rampa_de_baixo", True), ("pilares", "ficticia", True),
    ("pilares", "nasce", True), ("pilares", "morre", False), ("vigas", None, False),
])
def test_so_a_marca_do_ldf_dispensa_o_3d(m, tabela, marca, legitima):
    lidas = listagens_do(m)
    d = lidas.ldf["Cobertura"]
    getattr(d, tabela)["X9"] = Secao("R", (20, 40)) if tabela == "pilares" else [Secao("R", (15, 50))]
    if marca:
        d.marcas["X9"] = marca
    assert resumo(validar(m, lidas)) == ([] if legitima else [("backup_misturado", "erro", "Cobertura")])


def test_backup_misturado_nao_lido_conta_como_listado(m):
    lidas = listagens_do(m)
    lidas.ldf["Cobertura"].nao_lidos = ["X9"]
    assert resumo(validar(m, lidas)) == [("backup_misturado", "erro", "Cobertura")]
    lidas.ldf["Cobertura"].marcas["X9"] = "ficticia"
    assert validar(m, lidas) == []


def test_backup_misturado_quantidade(m):
    """Dois pilares P1 no 3D e um só na listagem; com dois nos dois lados, está certo."""
    m.elementos.append(replace(caixa("pilar", "P1", 600, 0, 620, 40, 0, 300, secoes=[Secao("R", (20, 40))]),
                               id="pilar:Cobertura:P1#2"))
    m.elementos.append(caixa("bloco", "B1", 590, -10, 630, 50, -40, 0, "Térreo"))
    lidas = listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 23.10}})
    alertas = validar(m, lidas, ignorar=frozenset({"fundacao_sem_quadro"}))
    assert resumo(alertas) == [("backup_misturado", "erro", "Cobertura")] and "P1" in alertas[0].frase
    lidas.ldf["Cobertura"].repetidos = {"pilares": {"P1": 2}}
    assert validar(m, lidas, ignorar=frozenset({"fundacao_sem_quadro"})) == []


def test_pavimento_so_de_um_lado(m):
    lidas = listagens_do(m)
    lidas.ldf["Mezanino"] = LdfPavimento()
    assert resumo(validar(m, lidas)) == [("backup_misturado", "erro", "Mezanino")]
    m.pavimentos.append(Pavimento("Ático", 2, 600))
    assert ("backup_misturado", "erro", "Ático") in resumo(validar(m, lidas))


def test_pavimento_repetido_usa_a_mesma_listagem(m):
    m.pavimentos[1].nome = "Cobertura-001"
    for e in m.elementos:
        e.pavimento = e.pavimento.replace("Cobertura", "Cobertura-001")
    assert validar(m, listagens_do(modelo_minimo())) == []


def test_escada_so_de_um_lado(m):
    lidas = listagens_do(m)
    lidas.ldf["Cobertura"].lajes["E1"] = DadosLaje(10, False, None, None)
    lidas.ldf["Cobertura"].marcas["E1"] = "escada"
    assert resumo(validar(m, lidas)) == [("backup_misturado", "erro", "Cobertura")]


def test_pilar_de_titulo_longo_sai_como_numero_na_listagem(m):
    m.elementos.append(caixa("pilar", "PAR. 1", 600, 0, 620, 40, 0, 300, secoes=[Secao("R", (20, 40))]))
    m.elementos.append(caixa("bloco", "B1", 590, -10, 630, 50, -40, 0, "Térreo"))
    lidas = listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 23.10}})
    pilares = lidas.ldf["Cobertura"].pilares
    del pilares["PAR. 1"]
    m.elementos[-2].secoes = []  # `montar` não acha a seção pelo nome
    sem_quadro = frozenset({"fundacao_sem_quadro"})
    assert resumo(validar(m, lidas, ignorar=sem_quadro)) == [("backup_misturado", "erro", "Cobertura")]
    pilares["0001"] = Secao("R", (20, 40))
    m.elementos[-2].secoes = [Secao("R", (20, 40))]  # `montar` acha pelo número
    assert validar(m, lidas, ignorar=sem_quadro) == []
    m.elementos[-2].secoes = []
    pilares["0001"] = Secao("R", (20, 45))  # não é ele
    assert resumo(validar(m, lidas, ignorar=sem_quadro)) == [("backup_misturado", "erro", "Cobertura")]
    del pilares["0001"]
    lidas.ldf["Cobertura"].nao_lidos = ["0001"]  # dado só em pontos
    assert resumo(validar(m, lidas, ignorar=sem_quadro)) == [("medida_nao_lida", "aviso", "pilar:Cobertura:PAR. 1")]


@pytest.mark.parametrize("total, passa", [
    (23.02 * 1.009, True), (23.02 * 0.991, True), (23.02 * 1.0115, False), (23.02 * 0.989, False)])
def test_area_do_pavimento(m, total, passa):
    alertas = validar(m, listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": total}}))
    assert resumo(alertas) == ([] if passa else [("area_diferente", "erro", "Cobertura")])


def test_area_nao_lida(m):
    assert resumo(validar(m, listagens_do(m, areas={"Térreo": {"Total": 0.0}}))) == [
        ("area_nao_lida", "erro", "Cobertura")]


def test_area_sem_o_que_o_tqs_nao_conta(m):
    """Lance de altura zero não entra no total; furo de laje abaixo de 0,50 m² não é descontado."""
    m.elementos.append(caixa("pilar", "P9", 0, 0, 20, 40, 0, 0, "Térreo", secoes=[Secao("R", (20, 40))]))
    m.elementos.append(caixa("sapata", "S9", 0, 0, 120, 120, -40, 0, "Térreo", secoes=[Secao("R", (120, 120))]))
    achar(m, "L1").vazios = [[(100, 100), (170, 100), (170, 170), (100, 170)]]
    assert validar(m, listagens_do(m)) == []
    achar(m, "L1").vazios = [[(100, 100), (171, 100), (171, 171), (100, 171)]]
    assert resumo(validar(m, listagens_do(m))) == [("area_diferente", "erro", "Cobertura")]


def test_furo_ocupado_por_outro_elemento_nao_e_furo(m):
    """A laje recortada em volta de um pilar: a listagem desconta o pilar da área dela, por menor que seja."""
    m.elementos.append(caixa("pilar", "P9", 100, 100, 160, 160, 0, 300, secoes=[Secao("R", (60, 60))]))
    m.elementos.append(caixa("sapata", "S9", 100, 100, 160, 160, -40, 0, "Térreo", secoes=[Secao("R", (60, 60))]))
    achar(m, "L1").vazios = [[(100, 100), (160, 100), (160, 160), (100, 160)]]
    areas = {"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 23.02, "L1": 19.64}}
    assert validar(m, listagens_do(m, areas=areas)) == []
    areas["Cobertura"]["L1"] = 20.0
    assert resumo(validar(m, listagens_do(m, areas=areas))) == [("area_diferente", "erro", "laje:Cobertura:L1")]


def test_area_do_pilar_segue_a_listagem(m):
    """Ela conta ou não o pilar sem seguir a altura do lance no 3D."""
    m.elementos.append(caixa("pilar", "P9", 0, 0, 20, 40, 0, 0, "Térreo", secoes=[Secao("R", (20, 40))]))
    assert validar(m, listagens_do(m, areas={"Térreo": {"Total": 0.08, "P9": 0.08}, "Cobertura": {"Total": 23.02}})) == []
    assert resumo(validar(m, listagens_do(m, areas={"Térreo": {"Total": 0.08}, "Cobertura": {"Total": 23.02}}))) == [
        ("area_diferente", "erro", "Térreo")]


def test_area_sem_a_viga_metalica(m):
    m.elementos.append(caixa("viga", "V9", 1000, 0, 1300, 20, 250, 300))
    lidas = listagens_do(m)
    del lidas.ldf["Cobertura"].vigas["V9"]
    lidas.ldf["Cobertura"].nao_lidos = ["V9"]
    assert resumo(validar(m, lidas)) == [("medida_nao_lida", "aviso", "viga:Cobertura:V9")]


@pytest.mark.parametrize("total, passa", [(23.02, True), (23.62, True), (23.95, False), (22.7, False)])
def test_area_entre_a_planta_e_a_soma(m, total, passa):
    """Viga de 0,60 m² debaixo da laje: a listagem pode contar as duas ou uma só."""
    m.elementos.append(caixa("viga", "V9", 100, 100, 400, 120, 200, 250, secoes=[Secao("R", (20, 50))]))
    alertas = validar(m, listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": total}}))
    assert resumo(alertas) == ([] if passa else [("area_diferente", "erro", "Cobertura")])


def test_area_desconta_a_escada_dos_dois_lados(m):
    m.elementos.append(escada(degrau(1000, 1030, 100)))
    lidas = listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 23.30, "E1": 0.28}})
    lidas.ldf["Cobertura"].larguras["E1"] = 100.0
    lidas.ldf["Cobertura"].lajes["E1"] = DadosLaje(10, False, None, None)
    lidas.ldf["Cobertura"].marcas["E1"] = "escada"
    assert validar(m, lidas) == []
    # Sem a área da escada na listagem, a conta é com ela dos dois lados: 23,32 no 3D.
    del lidas.areas["Cobertura"]["E1"]
    lidas.areas["Cobertura"]["Total"] = 24.02
    assert resumo(validar(m, lidas)) == [("area_diferente", "erro", "Cobertura")]
    lidas.areas["Cobertura"]["Total"] = 23.32
    assert validar(m, lidas) == []


@pytest.mark.parametrize("nome, mudar, medidas", [
    ("P1", lambda d: d.pilares.update(P1=Secao("R", (20, 45))), ("20 x 45", "20 x 40")),
    ("P1", lambda d: d.pilares.update(P1=Secao("C", (40,))), ("diâmetro 40", "20 x 40")),
    ("V1", lambda d: d.vigas.update(V1=[Secao("R", (15, 60))]), ("15 x 60", "15 x 50")),
    ("V1", lambda d: d.vigas.update(V1=[Secao("R", (20, 50))]), ("20 x 50", "15 x 50")),
    ("V1", lambda d: d.vigas.update(V1=[Secao("R", (15, 50)), Secao("R", (15, 70))]), ("15 x 70",)),
    ("L1", lambda d: d.lajes.update(L1=DadosLaje(15, False, None, None)), ("15 cm", "12 cm")),
])
def test_secao_diferente(m, nome, mudar, medidas):
    """O modelo é montado com a seção da listagem, então a mudança vale nos dois."""
    lidas = listagens_do(m)
    d = lidas.ldf["Cobertura"]
    mudar(d)
    e = achar(m, nome)
    e.secoes, e.laje = {"pilar": ([d.pilares.get(nome)], None), "viga": (d.vigas.get(nome), None),
                        "laje": ([], d.lajes.get(nome))}[e.tipo]
    alerta, = validar(m, lidas)
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("secao_diferente", "erro", e.id)
    assert all(x in alerta.frase for x in medidas), alerta.frase


def test_secao_da_sapata(m):
    s = achar(m, "S1", "Térreo")
    s.secoes = [Secao("R", (120, 130))]
    assert resumo(validar(m, listagens_do(m))) == [("secao_diferente", "erro", s.id)]
    s.secoes, s.z0 = [Secao("R", (120, 120))], -50
    assert resumo(validar(m, listagens_do(m))) == [("secao_diferente", "erro", s.id)]


def test_pilar_redondo_e_quadrado_nao_se_confundem(m):
    p = achar(m, "P1")
    p.secoes = [Secao("C", (40,))]
    p.contorno = [(-20, -40), (20, -40), (20, 0), (-20, 0)]
    assert [a.regra for a in validar(m, listagens_do(m), ignorar=frozenset({"area_diferente"}))] == ["secao_diferente"]


def test_peca_de_encontro_tem_a_altura_da_outra_viga(m):
    """V1 cruza V9, mais alta: o trecho do cruzamento sai no 3D como V1 com 70 cm."""
    v1 = achar(m, "V1")
    v1.solidos = [Solido([[(x0, -15, z), (x1, -15, z), (x1, 0, z), (x0, 0, z)]], 300 - z)
                  for x0, x1, z in ((0, 200, 250), (200, 215, 230), (215, 500, 250))]
    v9 = caixa("viga", "V9", 200, -200, 215, -15, 230, 300, secoes=[Secao("R", (15, 70))])
    m.elementos.append(v9)
    areas = {"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 23.30}}
    assert validar(m, listagens_do(m, areas=areas)) == []
    # Com V9 rebaixada a peça vai do topo de uma ao fundo da outra, e não tem a altura de nenhuma.
    v9.solidos[0] = Solido([[(x, y, 210) for x, y in v9.contorno]], 70)
    v1.solidos[1] = Solido([[(x, y, 210) for x, y, _ in v1.solidos[1].faces[0]]], 90)
    assert validar(m, listagens_do(m, areas=areas)) == []
    # Sem viga que desça até ali, ninguém explica o fundo da peça.
    v9.solidos[0] = Solido([[(x, y, 230) for x, y in v9.contorno]], 70)
    assert resumo(validar(m, listagens_do(m, areas=areas))) == [("secao_diferente", "erro", v1.id)]


def test_peca_de_encontro_com_a_viga_da_rampa_que_chega(m):
    """O 3D traz a viga da rampa no pavimento de baixo; o LDF deste a marca."""
    v1 = achar(m, "V1")
    v1.solidos = [Solido([[(x0, -15, z), (x1, -15, z), (x1, 0, z), (x0, 0, z)]], 300 - z)
                  for x0, x1, z in ((0, 200, 250), (200, 215, 230), (215, 500, 250))]
    m.elementos.append(caixa("viga", "VR1", 200, -200, 215, -15, 230, 300, "Térreo", secoes=[Secao("R", (15, 70))]))
    lidas = listagens_do(m, areas={"Térreo": {"Total": 0.28}, "Cobertura": {"Total": 23.02}})
    lidas.ldf["Térreo"].rebaixos["VR1"] = [-300.0]
    assert resumo(validar(m, lidas)) == [("secao_diferente", "erro", v1.id)]
    lidas.ldf["Cobertura"].vigas["VR1"] = [Secao("R", (15, 70))]
    lidas.ldf["Cobertura"].marcas["VR1"] = "rampa_de_baixo"
    assert validar(m, lidas) == []


def test_viga_que_corre_por_dentro_de_outra(m):
    """V8 fica toda dentro de V9: só sobra uma peça com as medidas de V9, e nada de V8 para comparar."""
    v9 = caixa("viga", "V9", 1000, 0, 1300, 15, 230, 300, secoes=[Secao("R", (15, 70))])
    m.elementos += [
        v9, replace(deepcopy(v9), id=v9.id + "#2"),
        caixa("viga", "V8", 1300, 0, 1390, 15, 230, 300, secoes=[Secao("R", (12, 40))]),
    ]
    outro = m.elementos[-2]
    outro.contorno = [(x + 390, y) for x, y in outro.contorno]
    outro.solidos[0].faces = [[(x + 390, y, z) for x, y, z in f] for f in outro.solidos[0].faces]
    lidas = listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 24.06}})
    alerta, = validar(m, lidas)
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("secao_nao_conferida", "aviso", "viga:Cobertura:V8")
    assert "12 x 40" in alerta.frase and "V9" in alerta.frase
    # Só encostada na ponta de V9, V8 é uma viga curta com a seção trocada.
    m.elementos.remove(outro)
    lidas.areas["Cobertura"]["Total"] = 23.61
    assert resumo(validar(m, lidas)) == [("secao_diferente", "erro", "viga:Cobertura:V8")]


def test_viga_comprida_por_dentro_de_outra_tem_a_secao_conferida(m):
    m.elementos += [
        caixa("viga", "V9", 1000, 0, 1300, 15, 230, 300, secoes=[Secao("R", (15, 70))]),
        replace(caixa("viga", "V9", 1550, 0, 1850, 15, 230, 300, secoes=[Secao("R", (15, 70))]), id="viga:Cobertura:V9#2"),
        caixa("viga", "V8", 1300, 0, 1550, 15, 230, 300, secoes=[Secao("R", (15, 40))]),
    ]
    assert ("secao_diferente", "erro", "viga:Cobertura:V8") in resumo(validar(m, listagens_do(m)))


@pytest.mark.parametrize("altura", [40, 60, 70])
def test_viga_curta_com_a_secao_trocada(m, altura):
    """Curta como uma peça de encontro, e entre vigas que têm o topo e o fundo dela."""
    m.elementos += [
        caixa("viga", "V8", 1000, 0, 1060, 15, 250, 300, secoes=[Secao("R", (15, altura))]),
        caixa("viga", "V9", 1060, -100, 1075, 100, 250, 300, secoes=[Secao("R", (15, 50))]),
    ]
    lidas = listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 23.41}})
    assert resumo(validar(m, lidas)) == [("secao_diferente", "erro", "viga:Cobertura:V8")]


def test_trecho_longo_nao_e_encontro(m):
    v1 = achar(m, "V1")
    v1.solidos = [Solido([[(x0, -15, z), (x1, -15, z), (x1, 0, z), (x0, 0, z)]], 300 - z)
                  for x0, x1, z in ((0, 300, 250), (300, 500, 230))]
    m.elementos.append(caixa("viga", "V9", 400, -200, 415, -15, 230, 300, secoes=[Secao("R", (15, 70))]))
    areas = {"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 23.30}}
    assert resumo(validar(m, listagens_do(m, areas=areas))) == [("secao_diferente", "erro", v1.id)]


@pytest.mark.parametrize("altura, passa", [(50, True), (60, False)])
def test_viga_inclinada(m, altura, passa):
    """Como o TQS grava a viga de rampa: prisma perpendicular à inclinação e uma cunha na emenda."""
    v1 = achar(m, "V1")
    # Inclinação 3-4-5: descer 40 e recuar 30 dá 50 cm na perpendicular.
    cima = [(500, -15, 130), (0, -15, 505), (0, 0, 505), (500, 0, 130)]
    baixo = [(x - 30, y, z - 40) for x, y, z in cima]
    lados = [[cima[k - 1], cima[k], baixo[k], baixo[k - 1]] for k in range(4)]
    cunha = [[(0, y, 455), (-30, y, 465), (0, y, 505)] for y in (-15, 0)]
    v1.solidos = [Solido([cima, baixo, *lados], None), Solido(cunha, None)]
    v1.secoes = [Secao("R", (15, altura))]
    assert resumo(validar(m, listagens_do(m))) == ([] if passa else [("secao_diferente", "erro", v1.id)])


def test_viga_em_dois_trechos_e_um_alerta_so(m):
    v1 = achar(m, "V1")
    m.elementos.append(replace(deepcopy(v1), id=v1.id + "#2"))
    for e in m.elementos:
        if e.nome == "V1":
            e.secoes = [Secao("R", (15, 60))]
    assert resumo(validar(m, listagens_do(m))) == [("secao_diferente", "erro", v1.id)]


@pytest.mark.parametrize("total, passa", [(20.0, True), (20.2, True), (20.25, False), (19.75, False)])
def test_area_da_laje(m, total, passa):
    """A borda movida some no total do pavimento, mas não na área da laje."""
    lidas = listagens_do(m)
    lidas.areas["Cobertura"]["L1"] = total
    assert resumo(validar(m, lidas)) == ([] if passa else [("area_diferente", "erro", "laje:Cobertura:L1")])


def test_area_da_rampa_e_a_da_face_de_cima(m):
    """O 3D faz a rampa perpendicular à inclinação: em planta a face de baixo aparece para fora."""
    cima = [(1000, 0, 300), (1400, 0, 300), (1400, 300, 0), (1000, 300, 0)]
    baixo = [(x, y - 12, z - 12) for x, y, z in cima]
    lados = [[cima[k - 1], cima[k], baixo[k], baixo[k - 1]] for k in range(4)]
    r = caixa("rampa", "R1", 1000, -12, 1400, 300, -12, 300)
    m.elementos.append(replace(r, solidos=[Solido([cima, baixo, *lados], None)]))
    lidas = listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 35.02, "R1": 12.0}})
    lidas.ldf["Cobertura"].lajes["R1"] = DadosLaje(12, False, None, None)
    assert validar(m, lidas) == []


def test_laje_que_passa_sobre_viga_metalica(m):
    """O 3D estende a laje sobre o perfil, e a listagem não conta essa faixa."""
    m.elementos.append(caixa("viga", "V9", 0, 0, 500, 20, 250, 288))
    lidas = listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 22.02, "L1": 19.0}})
    del lidas.ldf["Cobertura"].vigas["V9"]
    lidas.ldf["Cobertura"].nao_lidos = ["V9"]
    assert resumo(validar(m, lidas)) == [("medida_nao_lida", "aviso", "viga:Cobertura:V9")]


@pytest.mark.parametrize("no_3d, na_listagem", [("S9", "S1"), ("S1", "S9")])
def test_sapata_de_outro_nome(m, no_3d, na_listagem):
    lidas = listagens_do(m)
    lidas.sapatas[na_listagem] = lidas.sapatas.pop("S1")
    lidas.sapatas_dimensionadas = {}
    s = achar(m, "S1", "Térreo")
    s.nome, s.tipo, s.secoes = no_3d, "bloco", []  # `montar` chama de bloco a que não está nas listagens
    alerta = validar(m, lidas)[0]
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("backup_misturado", "erro", "fundacao")
    assert no_3d in alerta.frase and na_listagem in alerta.frase


def test_sapata_so_na_listagem_e_a_nao_lida(m):
    lidas = listagens_do(m, sapatas_nao_lidas=["S9"])
    assert ("backup_misturado", "erro", "fundacao") in resumo(validar(m, lidas))


def test_fundacao_de_titulo_longo_sai_como_numero(m):
    s = achar(m, "S1", "Térreo")
    s.nome, s.tipo, s.secoes = "RESERV. 1", "bloco", []
    lidas = listagens_do(m, blocos=[])
    lidas.sapatas.pop("S1", None)
    lidas.sapatas["0001"] = Sapata(120.0, 120.0, 40.0, 20.0)
    assert "backup_misturado" not in {a.regra for a in validar(m, lidas)}
    lidas.sapatas["0001"].A = 130.0
    assert "backup_misturado" in {a.regra for a in validar(m, lidas)}


def test_nivel_diferente(m):
    m.pavimentos[1].nivel = 350
    alerta, = validar(m, listagens_do(m))
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("nivel_diferente", "erro", "Cobertura")
    assert "300" in alerta.frase and "350" in alerta.frase


def test_nivel_com_rebaixo_declarado(m):
    """Num pavimento quase todo rebaixado o topo comum não é o nível: é o nível menos o rebaixo do LDF."""
    m.pavimentos[1].nivel = 350
    lidas = listagens_do(m)
    for nome in ("V1", "V2", "V3"):
        lidas.ldf["Cobertura"].rebaixos[nome] = [0.0, 50.0]
    assert validar(m, lidas) == []


def test_nivel_sem_o_que_esta_em_plano_auxiliar(m):
    """O LDF diz que o elemento está num plano auxiliar, mas não a altura do plano."""
    m.pavimentos[1].nivel = 350
    lidas = listagens_do(m)
    lidas.ldf["Cobertura"].plano_auxiliar = [e.nome for e in m.elementos if e.tipo in ("viga", "laje")]
    assert validar(m, lidas) == []


def com_escada(m, degraus, largura=100, area=1.5):
    m.elementos.append(escada(*(degrau(1000 + 30 * k, 1030 + 30 * k, 17 * k, 0, largura) for k in range(degraus))))
    lidas = listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 23.02 + area, "E1": area}})
    lidas.ldf["Cobertura"].lajes["E1"] = DadosLaje(10, False, None, None)
    lidas.ldf["Cobertura"].marcas["E1"] = "escada"
    lidas.ldf["Cobertura"].larguras["E1"] = 100.0
    return validar(m, lidas)


@pytest.mark.parametrize("degraus, largura, area, passa", [
    (5, 100, 1.5, True), (6, 100, 1.5, True),  # o 3D pode ter mais o degrau de chegada, embutido na laje
    (4, 100, 1.5, False), (7, 100, 1.5, False), (5, 120, 1.5, False), (5, 90, 1.5, False), (5, 100, 1.57, True),
    (5, 100, 1.69, True), (5, 100, 1.72, False), (5, 100.55, 1.5, True), (5, 100.7, 1.5, False),
])
def test_escada_diferente(m, degraus, largura, area, passa):
    alertas = com_escada(m, degraus, largura, area)
    assert resumo(alertas) == ([] if passa else [("escada_diferente", "erro", "escada:Cobertura")])


# 9.3 e as regras do controlador ---------------------------------------------------------------------


def test_datas_distantes(m):
    alerta, = validar(m, listagens_do(m, e3d_em="2026-01-01T08:59:59"))
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("datas_distantes", "aviso", "edificio")
    assert "01/01/2026 08:59" in alerta.frase and "01/01/2026 10:00" in alerta.frase
    assert validar(m, listagens_do(m, e3d_em="2026-01-01T11:00:00")) == []
    for falta in ("e3d_em", "processado_em"):
        assert resumo(validar(m, listagens_do(m, **{falta: None}))) == [("datas_distantes", "aviso", "edificio")]


def test_fck_e_cobrimento_nao_informados(m):
    m.materiais["viga"] = Material(None, None, "fck: não lido em Térreo; cobrimento: não lido em Térreo")
    m.materiais["laje"] = Material(30, None, "cobrimento: não está nas listagens")
    alertas = validar(m, listagens_do(m))
    assert resumo(alertas) == [("fck_nao_informado", "erro", "viga"), ("cobrimento_nao_informado", "erro", "viga"),
                               ("cobrimento_nao_informado", "erro", "laje")]
    assert all("Informe" in a.frase for a in alertas)


def test_pilar_sem_fundacao(m):
    m.elementos = [e for e in m.elementos if e.nome != "S2"]
    assert resumo(validar(m, listagens_do(m))) == [("pilar_sem_fundacao", "erro_prancha", "pilar:Cobertura:P2")]


def test_pilar_que_nasce_em_viga_nao_pede_fundacao(m):
    m.pavimentos.append(Pavimento("Ático", 2, 600))
    m.elementos.append(caixa("pilar", "P9", 200, -15, 240, 5, 250, 600, "Ático", secoes=[Secao("R", (20, 40))]))
    areas = {"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 23.02}, "Ático": {"Total": 0.08}}
    assert validar(m, listagens_do(m, areas=areas)) == []
    m.elementos[-1].z0 = 400  # solto no ar
    assert resumo(validar(m, listagens_do(m, areas=areas))) == [("pilar_sem_fundacao", "erro_prancha", "pilar:Ático:P9")]


def test_pilar_que_nasce_na_viga_do_proprio_pavimento(m):
    m.elementos.append(caixa("pilar", "P9", 200, -15, 240, 5, 300, 300, secoes=[Secao("R", (20, 40))]))
    lidas = listagens_do(m)
    assert resumo(validar(m, lidas)) == [("pilar_sem_fundacao", "erro_prancha", "pilar:Cobertura:P9")]
    lidas.ldf["Cobertura"].marcas["P9"] = "nasce"
    assert validar(m, lidas) == []


def test_sapata_nao_lida(m):
    lidas = listagens_do(m, sapatas_nao_lidas=["S1"])
    del lidas.sapatas["S1"]
    achar(m, "S1", "Térreo").secoes = []
    assert resumo(validar(m, lidas)) == [("sapata_nao_lida", "erro_prancha", "S1")]


def test_sapata_dimensionada_diferente(m):
    lidas = listagens_do(m)
    lidas.sapatas_dimensionadas["S2"].H = 50.0
    alerta, = validar(m, lidas)
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("sapata_dimensionada_diferente", "aviso", "S2")
    assert "120 x 120 x 40" in alerta.frase and "120 x 120 x 50" in alerta.frase
    lidas.sapatas_dimensionadas["S2"].H = 55.0
    assert validar(m, lidas)[0].assinatura != alerta.assinatura


@pytest.mark.parametrize("tipo", ["bloco", "estaca"])
def test_fundacao_sem_quadro(m, tipo):
    m.elementos += [caixa(tipo, n, 1000, y, 1100, y + 50, -40, 0, "Térreo") for n, y in (("B1", 0), ("B2", 100))]
    alerta, = validar(m, listagens_do(m))
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("fundacao_sem_quadro", "aviso", tipo) and "2" in alerta.frase


def test_laje_com_altura_diferente(m):
    lajes = [caixa("laje", f"L{k}", 1000 * k, 0, 1000 * k + 100, 100, 300 - h, 300, laje=DadosLaje(h, nerv, None, None))
             for k, h, nerv in ((2, 12, False), (3, 15, False), (4, 20, True))]
    m.elementos += lajes
    lidas = listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": 26.02}})
    alerta, = validar(m, lidas)
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("laje_altura_diferente", "aviso", "Cobertura:macica")
    assert "L3" in alerta.frase and "15 cm" in alerta.frase and "12 cm" in alerta.frase and "L4" not in alerta.frase


def area_da_escada(m):
    e = next(e for e in m.elementos if e.tipo == "escada")
    return Polygon(e.contorno).area / 1e4


def validar_escada(m, *solidos):
    m.elementos.append(escada(*solidos))
    lidas = listagens_do(m)
    lidas.ldf["Cobertura"].lajes["E1"] = DadosLaje(10, False, None, None)
    lidas.ldf["Cobertura"].marcas["E1"] = "escada"
    # Sem a área da escada lida, só os espelhos são conferidos.
    lidas.areas["Cobertura"]["Total"] += area_da_escada(m)
    return validar(m, lidas)


def test_espelhos_iguais(m):
    """Dois lances lado a lado, espelhos de 17 e 18: diferente entre lances não é erro."""
    sobe = [degrau(1000 + 30 * k, 1030 + 30 * k, 17 * k) for k in range(5)]
    volta = [degrau(1000 + 30 * k, 1030 + 30 * k, 200 - 18 * k, 100, 200) for k in range(5)]
    assert validar_escada(m, *sobe, *volta) == []


def test_espelhos_diferentes(m):
    alerta, = validar_escada(m, *(degrau(1000 + 30 * k, 1030 + 30 * k, 17 * k + (3 if k > 2 else 0)) for k in range(5)))
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("espelhos_diferentes", "aviso", "escada:Cobertura:Escada-1")
    assert "17 e 20 cm" in alerta.frase


def test_espelho_ate_o_patamar(m):
    """O último degrau fica debaixo do patamar: o espelho vai até o topo do patamar."""
    lance = [degrau(1000 + 30 * k, 1030 + 30 * k, 17 * k) for k in range(4)]
    escondido = degrau(1120, 1150, 58)

    def patamar(altura):
        return Solido([[(1120, 0, 58), (1250, 0, 58), (1250, 100, 58), (1120, 100, 58)]], altura)

    assert validar_escada(m, *lance, escondido, patamar(10)) == []
    alerta, = validar_escada(modelo_minimo(), *lance, escondido, patamar(12))
    assert alerta.regra == "espelhos_diferentes" and "17 e 19 cm" in alerta.frase


def test_medida_nao_reconhecida(m):
    lidas = listagens_do(m)
    d = lidas.ldf["Cobertura"]
    del d.vigas["V1"]
    d.nao_lidos = ["V1"]
    achar(m, "V1").secoes = []
    lidas.areas["Cobertura"]["V1"] = 0.75
    alerta, = validar(m, lidas)
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("medida_nao_lida", "aviso", "viga:Cobertura:V1")
    assert "V1" in alerta.frase


def test_elemento_de_tipo_desconhecido(m):
    m.elementos.append(caixa("outro", "X1", 1000, 0, 1100, 100, 0, 50, tipo_tqs="TIPOCAP"))
    alerta, = validar(m, listagens_do(m))
    assert (alerta.regra, alerta.nivel, alerta.alvo) == ("elemento_desconhecido", "aviso", "outro:Cobertura:X1")
    assert "X1" in alerta.frase and "TIPOCAP" in alerta.frase


# Alertas --------------------------------------------------------------------------------------------


def test_assinatura_muda_com_o_valor_e_so_com_ele(m):
    def assinatura(total):
        a, = validar(m, listagens_do(m, areas={"Térreo": {"Total": 0.0}, "Cobertura": {"Total": total}}))
        return a.assinatura

    assert assinatura(30.0) == assinatura(30.0) != assinatura(31.0)


@pytest.mark.parametrize("tipo, regra", [
    ("viga", "medida_nao_lida"), ("bloco", "fundacao_sem_quadro"), ("outro", "elemento_desconhecido")])
def test_assinatura_muda_com_as_medidas(m, tipo, regra):
    e = caixa(tipo, "X1", 1000, 0, 1100, 20, 250, 300, "Cobertura", tipo_tqs="TIPOCAP" if tipo == "outro" else None)
    m.elementos.append(e)
    lidas = listagens_do(m)
    if tipo == "viga":
        del lidas.ldf["Cobertura"].vigas["X1"]
        lidas.ldf["Cobertura"].nao_lidos = ["X1"]

    def assinatura():
        return next(a.assinatura for a in validar(m, lidas) if a.regra == regra)

    antes = assinatura()
    e.contorno = [(x, y * 2) for x, y in e.contorno]
    largo = assinatura()
    e.z0 -= 10
    assert len({antes, largo, assinatura()}) == 3


def test_ordem_e_ignorar(m):
    m.elementos.append(caixa("sapata", "S9", 0, 0, 120, 120, -40, 0, "Térreo"))
    lidas = listagens_do(m, sapatas=listagens_do(modelo_minimo()).sapatas, ausentes=["Falta A"], sapatas_nao_lidas=["S9"], e3d_em="2025-01-01T00:00:00")
    assert [a.nivel for a in validar(m, lidas)] == ["erro", "erro_prancha", "aviso"]
    m.elementos.reverse()
    assert [a.nivel for a in validar(m, lidas)] == ["erro", "erro_prancha", "aviso"]
    assert resumo(validar(m, lidas, ignorar=frozenset({"arquivo_ausente", "sapata_nao_lida"}))) == [
        ("datas_distantes", "aviso", "edificio")]


# Modelos reais --------------------------------------------------------------------------------------

APELIDOS = ("418", "2501", "2579", "lote39", "joao-aldeia")
DO_ENGENHEIRO = frozenset({"fck_nao_informado", "cobrimento_nao_informado"})


@pytest.fixture(scope="module")
def reais(tmp_path_factory):
    prontos = {}

    def de(apelido):
        if apelido not in prontos:
            pasta = Path(os.environ["PRANCHAS_MODELOS"], apelido)
            e3d = e3d_do_edificio(pasta)
            lidas = ler_listagens(pasta, e3d)
            prontos[apelido] = montar(ler(e3d, tmp_path_factory.mktemp(apelido) / "s.json"), lidas, apelido), lidas
        return prontos[apelido]

    return de


@pytest.fixture(scope="module")
def alertas_reais(reais):
    return lambda apelido: validar(*reais(apelido))


def _renomear(e):
    e.nome = "Z99"


def _borda(e):
    direita = max(x for x, _ in e.contorno)
    e.contorno = [(x + 50 if x == direita else x, y) for x, y in e.contorno]


def _secao_trocada(e):
    b, h = e.secoes[0].medidas
    e.secoes = [Secao("R", (b, h - 10))]


def _viga_curta(m):
    """A mais curta que encosta noutra: era a que passava por peça de encontro."""
    vezes = Counter((e.pavimento, e.nome) for e in m.elementos if e.tipo == "viga")
    return min(
        (e for e in m.elementos if e.tipo == "viga" and len(e.secoes) == len(e.solidos) == 1
         and e.solidos[0].extrusao == e.secoes[0].medidas[1] and vezes[e.pavimento, e.nome] == 1),
        key=lambda e: (Polygon(e.contorno).length, e.id),
    )


def _primeiro(tipo):
    return lambda m: next(e for e in m.elementos if e.tipo == tipo)


def _meia_escada(e):
    e.solidos = e.solidos[:len(e.solidos) // 2]
    e.contorno = list(unary_union([
        Polygon([p[:2] for p in f]) for s in e.solidos for f in s.faces if len({p[2] for p in f}) == 1
    ]).convex_hull.exterior.coords)[:-1]


@pytest.mark.real
@pytest.mark.parametrize("escolher, mudar, regra", [
    (_primeiro("pilar"), _renomear, "backup_misturado"), (_primeiro("viga"), _renomear, "backup_misturado"),
    (_primeiro("laje"), _renomear, "backup_misturado"), (_primeiro("sapata"), _renomear, "backup_misturado"),
    (_viga_curta, _secao_trocada, "secao_diferente"), (_primeiro("laje"), _borda, "area_diferente"),
    (_primeiro("escada"), _meia_escada, "escada_diferente"),
])
def test_modelo_real_alterado(escolher, mudar, regra, reais):
    m, lidas = reais("lote39")
    m = deepcopy(m)
    mudar(escolher(m))
    assert regra in {a.regra for a in validar(m, lidas) if a.nivel == "erro"}


@pytest.mark.real
@pytest.mark.parametrize("apelido", APELIDOS)
def test_nivel_real_alterado(apelido, reais):
    m, lidas = reais(apelido)
    m = deepcopy(m)
    m.pavimentos[-1].nivel += 50
    assert ("nivel_diferente", "erro", m.pavimentos[-1].nome) in resumo(validar(m, lidas))


@pytest.mark.real
@pytest.mark.parametrize("apelido", APELIDOS)
def test_backup_misturado(apelido, alertas_reais):
    """Nenhum bloqueia: no 418 (6 h) e no 2501 (22 dias) as datas são distantes, mas nomes, seções e áreas batem."""
    alertas = alertas_reais(apelido)
    erros = [a for a in alertas if a.nivel != "aviso" and a.regra not in DO_ENGENHEIRO]
    assert not erros, [a.frase for a in erros]
    assert len({(a.regra, a.alvo) for a in alertas}) == len(alertas)


@pytest.mark.real
def test_avisos_reais(alertas_reais):
    contagem = {a: Counter(x.regra for x in alertas_reais(a) if x.nivel == "aviso") for a in APELIDOS}
    assert contagem["418"]["datas_distantes"] == contagem["2501"]["datas_distantes"] == 1
    assert not any(contagem[a]["datas_distantes"] for a in ("2579", "lote39", "joao-aldeia"))
    # O CONT. 1, 2 e 3 do 2501 têm a medida: a listagem os traz com número. Sobram as cinco vigas metálicas.
    assert contagem["2501"]["medida_nao_lida"] == 5
    assert contagem["2579"]["sapata_dimensionada_diferente"] == 76
    # A escada do Lote 39 chega ao primeiro degrau com 18 e 21 cm; os outros têm 17,5 e 17.
    assert contagem["lote39"]["espelhos_diferentes"] == 1
