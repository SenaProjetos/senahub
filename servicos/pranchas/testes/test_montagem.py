import json
import math
import os
import subprocess
import sys
from pathlib import Path

import pytest
from shapely import Point, Polygon, make_valid, unary_union

from leitor.sondar import ESPERADO
from pranchas.geometria import contorno_pavimento, eixo, limpar, linhas, poligonos
from pranchas.listagens import LdfPavimento, Listagens, Sapata, ler_listagens
from pranchas.modelo import DadosLaje, ErroMostravel, Secao, gravar
from pranchas.montagem import montar, pavimento_da_listagem
from testes.fabrica import modelo_minimo
from testes.test_leitor import e3d_do_edificio, ler


def ret(x0, y0, x1, y1, z=300):
    return [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]


def solido(tipo, titulo, *faces, hz=-12, pavimento="Térreo", ordem=1):
    return {"cls": "_ComplexPrism", "tipo": tipo, "pavimento": pavimento, "nivel_ordem": ordem,
            "titulo": titulo, "faces": list(faces), "hz": hz}


def cru(*solidos):
    return {"ok": True, "versao_tqs": "24.1", "elementos": list(solidos)}


def listagens(**mudancas):
    campos = dict(
        ldf={"Térreo": LdfPavimento()}, fck={"Térreo": 30.0}, cobrimentos={}, areas={}, sapatas={},
        sapatas_nao_lidas=[], sapatas_dimensionadas={}, xml=None, ausentes=[], sem_cobrimento=[],
        processado_em="2026-01-01T00:00:00", cotas={"Térreo": {"1": 300.0}},
    )
    return Listagens(**{**campos, **mudancas})


def dois_pavimentos(**mudancas):
    return listagens(**{
        "ldf": {"Térreo": LdfPavimento(), "Coberta": LdfPavimento()},
        "cotas": {"Térreo": {"1": 300.0}, "Coberta": {"2": 600.0}},
        "fck": {"Térreo": 30.0, "Coberta": 30.0}, **mudancas,
    })


def test_laje_nervurada_uma_so():
    dados = DadosLaje(16.0, True, 4.0, 0.0)
    lidas = listagens(ldf={"Térreo": LdfPavimento(lajes={"L1": dados})})
    abertura = ret(300, 100, 350, 150)
    capa = solido("TIPOLAJE", "L1", ret(0, 0, 400, 200), abertura, hz=-4)
    nervuras = solido("TIPOLAJE", "L1", ret(0, 0, 400, 200, 296), ret(10, 10, 60, 190, 296),
                      ret(70, 10, 120, 190, 296), ret(300, 100, 350, 150, 296))
    laje, = montar(cru(capa, nervuras), lidas, "E").elementos
    assert laje.id == "laje:Térreo:L1" and laje.laje == dados
    assert (laje.z0, laje.z1) == (284, 300) and len(laje.solidos) == 2
    # O que sobra aberto é só a abertura da capa; os vãos entre nervuras têm capa em cima.
    assert Polygon(laje.contorno).equals(Polygon([(0, 0), (400, 0), (400, 200), (0, 200)]))
    assert [Polygon(v).bounds for v in laje.vazios] == [(300, 100, 350, 150)]


def test_mesmo_nome_longe_sao_dois():
    direita = solido("TIPOLAJE", "L5", ret(500, 0, 700, 100))
    esquerda = solido("TIPOLAJE", "L5", ret(0, 0, 200, 100))
    e = montar(cru(direita, esquerda), listagens(), "E").elementos
    assert [(x.id, min(x.contorno)[0]) for x in e] == [("laje:Térreo:L5", 0), ("laje:Térreo:L5#2", 500)]


def test_mesmo_nome_em_alturas_diferentes_sao_dois():
    e = montar(cru(solido("TIPOVIGA", "V1", ret(0, 0, 200, 15), hz=-40),
                   solido("TIPOVIGA", "V1", ret(0, 0, 200, 15, 200), hz=-40)), listagens(), "E").elementos
    assert [(x.id, x.z0) for x in e] == [("viga:Térreo:V1", 160), ("viga:Térreo:V1#2", 260)]


def test_mesmo_nome_no_mesmo_centro_nao_repete_id():
    fora = solido("TIPOLAJE", "L1", ret(0, 0, 100, 100), ret(10, 10, 90, 90))
    dentro = solido("TIPOLAJE", "L1", ret(40, 40, 60, 60))
    ids = [x.id for x in montar(cru(fora, dentro), listagens(), "E").elementos]
    assert ids == ["laje:Térreo:L1", "laje:Térreo:L1#2"]


def test_viga_em_trechos_que_se_tocam_e_uma():
    secoes = [Secao("R", (15.0, 40.0)), Secao("R", (15.0, 60.0))]
    lidas = listagens(ldf={"Térreo": LdfPavimento(vigas={"V1": secoes})})
    trechos = [solido("TIPOVIGA", "V1", ret(0, 0, 200, 15), hz=-40),
               solido("TIPOVIGA", "V1", ret(200.002, 0, 500, 15), hz=-60)]
    viga, = montar(cru(*trechos), lidas, "E").elementos
    assert viga.secoes == secoes and len(viga.contorno) == 4 and viga.vazios == []
    # A seção é a declarada e a altura é a da peça: uma não corrige a outra.
    assert (viga.z0, viga.z1) == (240, 300)


def test_contorno_que_se_fecha_num_ponto_continua_valido():
    """Três trechos em volta de um vão que encosta no canto: com um anel só, o contorno se tocaria."""
    trechos = [ret(0, 0, 100, 15), ret(0, 15, 15, 100), ret(15, 100, 100, 115), ret(100, 15, 115, 100)]
    e = montar(cru(*(solido("TIPOVIGA", "V1", t) for t in trechos)), listagens(), "E").elementos
    assert sum(len(x.solidos) for x in e) == 4 and all(Polygon(x.contorno, x.vazios).is_valid for x in e)


def test_trechos_que_so_encostam_no_canto_sao_dois():
    e = montar(cru(solido("TIPOVIGA", "V1", ret(0, 0, 100, 15)), solido("TIPOVIGA", "V1", ret(100, 15, 200, 30))),
               listagens(), "E").elementos
    assert [len(x.solidos) for x in e] == [1, 1]


def test_pilar_circular_mantem_area():
    circulo = [[20 * math.cos(math.radians(7.5 * k)), 20 * math.sin(math.radians(7.5 * k)), 300] for k in range(48)]
    pilar, = montar(cru(solido("TIPOPILAR", "P1", circulo, hz=-300)), listagens(), "E").elementos
    assert Polygon(pilar.contorno).area == pytest.approx(math.pi * 400, rel=0.01)
    assert (pilar.z0, pilar.z1) == (0, 300)


def test_solido_por_faces():
    """Degrau em cunha: a face de cima é inclinada, há face vertical e uma degenerada."""
    a, b, c, d = (0, 0, 0), (100, 0, 0), (100, 30, 0), (0, 30, 0)
    e, f = (0, 30, 18), (100, 30, 18)
    faces = [[a, b, c, d], [a, b, f, e], [d, c, f, e], [a, d, e], [b, c, f], [a, b, a]]
    degrau, = montar(cru(solido("TIPOESCADA", "E1", *faces, hz=None)), listagens(), "E").elementos
    assert degrau.tipo == "escada" and (degrau.z0, degrau.z1) == (0, 18)
    assert Polygon(degrau.contorno).equals(Polygon([(0, 0), (100, 0), (100, 30), (0, 30)]))
    assert degrau.solidos[0].extrusao is None and len(degrau.solidos[0].faces) == 6


def test_extrusao_sobe_a_partir_da_base():
    laje, = montar(cru(solido("TIPOLAJE", "L1", ret(0, 0, 100, 100), hz=-12)), listagens(), "E").elementos
    assert laje.solidos[0].extrusao == 12
    assert {p[2] for face in laje.solidos[0].faces for p in face} == {288}


def test_sapata_bloco_e_estaca():
    lidas = listagens(sapatas={"S1": Sapata(120.0, 100.0, 40.0, 20.0)}, sapatas_nao_lidas=["S2"])
    base = solido("TIPOFUND", "S1", ret(0, 0, 120, 100, 0), hz=-20)
    fundo, topo = ret(0, 0, 120, 100, 0), ret(40, 40, 80, 60, 20)
    lados = [[fundo[k - 1], fundo[k], topo[k], topo[k - 1]] for k in range(4)]
    tronco = solido("TIPOFUND", "S1", fundo, topo, *lados, hz=None)
    outros = [solido("TIPOFUND", "S2", ret(500, 0, 600, 100)), solido("TIPOFUND", "B1", ret(700, 0, 800, 100)),
              solido("TIPOEST", "", ret(740, 40, 760, 60), hz=-900)]
    e = {x.id: x for x in montar(cru(base, tronco, *outros), lidas, "E").elementos}
    assert list(e) == ["sapata:Térreo:S1", "sapata:Térreo:S2", "bloco:Térreo:B1", "estaca:Térreo:"]
    assert e["sapata:Térreo:S1"].secoes == [Secao("R", (120.0, 100.0))]
    assert (e["sapata:Térreo:S1"].z0, e["sapata:Térreo:S1"].z1) == (-20, 20)
    assert e["sapata:Térreo:S2"].secoes == []


def test_nenhum_solido_perdido():
    tipos = ["TIPOVIGA", "VIGAMATNP", "TIPOPILAR", "PILARMATNP", "TIPOLAJE", "TIPOFUND", "TIPOEST", "TIPOESCADA", "TIPORAMPA",
             "TIPOOBJETO", "TIPOCAP", "99"]
    m = montar(cru(*(solido(t, "X", ret(0, 0, 100, 100)) for t in tipos)), listagens(), "E")
    assert sum(len(e.solidos) for e in m.elementos) == len(tipos)
    assert [(e.tipo, len(e.solidos)) for e in m.elementos if e.tipo in ("viga", "pilar")] == [
        ("pilar", 2), ("viga", 2)]
    # Tipos desconhecidos diferentes não se juntam, mesmo com nome e lugar iguais.
    assert [(e.id, e.tipo_tqs) for e in m.elementos if e.tipo == "outro"] == [
        ("outro:Térreo:X", "99"), ("outro:Térreo:X#2", "TIPOCAP"), ("outro:Térreo:X#3", "TIPOOBJETO")]
    assert {e.tipo_tqs for e in m.elementos if e.tipo != "outro"} == {None}


def test_pecas_sem_nome_nunca_se_juntam():
    e = montar(cru(solido("TIPOEST", "", ret(30, 0, 60, 30)), solido("TIPOEST", "", ret(0, 0, 30, 30))), listagens(), "E").elementos
    assert [(x.id, min(x.contorno)[0], len(x.solidos)) for x in e] == [("estaca:Térreo:", 0, 1), ("estaca:Térreo:#2", 30, 1)]


def test_peca_partida_por_furo_diz_o_que_fazer():
    laje = solido("TIPOLAJE", "L1", ret(0, 0, 500, 100), ret(100, -10, 150, 110))
    with pytest.raises(ErroMostravel, match=r"L1 \(Térreo\).*furo.*No TQS, divida"):
        montar(cru(laje), listagens(), "E")


def test_material_divergente_fica_none():
    solidos = [solido("TIPOVIGA", "V1", ret(0, 0, 200, 15)), solido("TIPOPILAR", "P1", ret(0, 0, 20, 20)),
               solido("TIPOVIGA", "V1", ret(0, 0, 200, 15, 600), pavimento="Coberta", ordem=2)]
    lidas = dois_pavimentos(fck={"Térreo": 30.0, "Coberta": 25.0}, cobrimentos={"viga": {3.0, 2.5}, "pilar": {3.0}})
    m = montar(cru(*solidos), lidas, "E").materiais
    assert list(m) == ["pilar", "viga"]
    assert (m["viga"].fck, m["viga"].cobrimento) == (None, None)
    assert "Térreo 30" in m["viga"].origem and "Coberta 25" in m["viga"].origem and "2,5 e 3" in m["viga"].origem
    # O pilar só existe no Térreo: o fck da Coberta não é dele.
    assert (m["pilar"].fck, m["pilar"].cobrimento) == (30.0, 3.0)


def test_material_nao_lido_fica_none():
    solidos = [solido("TIPOVIGA", "V1", ret(0, 0, 200, 15)), solido("TIPOLAJE", "L1", ret(0, 0, 200, 200))]
    lidas = listagens(fck={"Térreo": None}, cobrimentos={"viga": {3.0}}, sem_cobrimento=["Térreo"])
    m = montar(cru(*solidos), lidas, "E").materiais
    assert all((x.fck, x.cobrimento) == (None, None) for x in m.values())
    assert "não lido em Térreo" in m["viga"].origem


def test_pavimentos():
    solidos = [solido("TIPOLAJE", "L1", ret(0, 0, 100, 100, 600), pavimento="Coberta", ordem=2),
               solido("TIPOLAJE", "L1", ret(0, 0, 100, 100))]
    m = montar(cru(*solidos), dois_pavimentos(processado_em=None), "Edifício")
    assert [(p.nome, p.ordem, p.nivel, p.repeticoes) for p in m.pavimentos] == [("Térreo", 1, 300, 1), ("Coberta", 2, 600, 1)]
    assert [e.pavimento for e in m.elementos] == ["Térreo", "Coberta"]
    assert (m.edificio, m.versao_tqs, m.processado_em) == ("Edifício", "24.1", "")


def test_pavimento_repetido():
    """O 3D numera as repetições (Tipo-001, Tipo-002); a listagem é uma só."""
    solidos = [solido("TIPOLAJE", "L1", ret(0, 0, 100, 100, 300 * k), pavimento=f"Tipo-00{k}", ordem=k) for k in (1, 2)]
    lidas = listagens(ldf={"Tipo": LdfPavimento(lajes={"L1": DadosLaje(12.0, False, None, None)})},
                      fck={"Tipo": 30.0}, cotas={"Tipo": {"1": 300.0, "2": 600.0}})
    m = montar(cru(*solidos), lidas, "E")
    assert [(p.nome, p.nivel, p.repeticoes) for p in m.pavimentos] == [("Tipo-001", 300, 2), ("Tipo-002", 600, 2)]
    assert all(e.laje for e in m.elementos) and m.materiais["laje"].fck == 30


def test_nome_do_pavimento_na_listagem():
    lidas = listagens(ldf={n: LdfPavimento() for n in ("TERREO", "Tipo", "Tipo-001", "Ático", "Ab", "AB")})
    casos = {"Térreo": "TERREO", "Tipo-001": "Tipo-001", "tipo-002": "Tipo", "ATICO": "Ático", "Ab": "Ab"}
    assert {n: pavimento_da_listagem(n, lidas) for n in casos} == casos
    for sem_par in ("Mezanino", "ab"):  # não existe; serve a dois
        with pytest.raises(ErroMostravel, match=sem_par):
            pavimento_da_listagem(sem_par, lidas)


def test_pavimento_sem_nivel_lido():
    with pytest.raises(ErroMostravel, match="nível.*Térreo"):
        montar(cru(solido("TIPOLAJE", "L1", ret(0, 0, 100, 100))), listagens(cotas={}), "E")


def test_medidas_sempre_float(tmp_path):
    inteiro = cru(solido("TIPOLAJE", "L1", ret(0, 0, 100, 100), ret(10, 10, 20, 20)))
    real = json.loads(json.dumps(inteiro), parse_int=float)
    real["elementos"][0]["nivel_ordem"] = 1
    a, b = (gravar(montar(c, listagens(), "E"), tmp_path / "m.json") for c in (inteiro, real))
    assert a == b


def test_mesma_saida_com_outra_semente(tmp_path):
    codigo = (
        "import sys; from pathlib import Path; from pranchas.modelo import gravar; from pranchas.montagem import montar\n"
        "from testes.test_montagem import cru, listagens, ret, solido\n"
        "s = [solido(t, n, ret(x, 0, x + 50, 50)) for x in (0, 50, 300) for t in ('TIPOVIGA', 'TIPOLAJE', 'TIPOCAP') for n in 'AB']\n"
        "print(gravar(montar(cru(*s), listagens(cobrimentos={'viga': {1.0, 2.5, 3.0}}), 'E'), Path(sys.argv[1])))"
    )
    saidas = {
        subprocess.run([sys.executable, "-c", codigo, str(tmp_path / "m.json")], cwd=Path(__file__).parents[1], check=True,
                       capture_output=True, env={**os.environ, "PYTHONHASHSEED": s}).stdout
        for s in ("1", "2", "3")
    }
    assert len(saidas) == 1


def test_geometria():
    a, b = Polygon([(0, 0), (100, 0), (100, 10), (0, 10)]), Polygon([(100.5, 0), (200, 0), (200, 10), (100.5, 10)])
    assert len(poligonos(a.union(b))) == 2 and len(poligonos(limpar(a.union(b)))) == 1
    assert poligonos(Polygon()) == [] and len(linhas(a.union(b).boundary)) == 2
    assert eixo(a) == pytest.approx((0, 100))
    assert eixo(Polygon([(0, 0), (30, 40), (22, 46), (-8, 6)])) == pytest.approx((math.degrees(math.atan2(4, 3)), 50))
    # Canto de 10°: a ponta não pode ser cortada.
    ponta = Polygon([(0, 0), (500, 0), (500, 500 * math.tan(math.radians(10)))])
    assert limpar(ponta).hausdorff_distance(ponta) < 0.01


def test_contorno_do_pavimento():
    m = modelo_minimo()
    caixa = contorno_pavimento(m, "Cobertura")
    assert caixa.bounds == pytest.approx((-20, -40, 520, 440))
    assert caixa.area == pytest.approx(sum(Polygon(e.contorno).area for e in m.elementos if e.pavimento == "Cobertura"))
    assert contorno_pavimento(m, "Térreo").is_empty  # sapata não entra


@pytest.fixture(scope="module")
def montado(tmp_path_factory):
    """Lê cada edifício do 3D uma vez só."""
    prontos = {}

    def de(apelido):
        if apelido not in prontos:
            pasta = Path(os.environ["PRANCHAS_MODELOS"], apelido)
            lido = ler(e3d_do_edificio(pasta), tmp_path_factory.mktemp(apelido) / "s.json")
            prontos[apelido] = lido, montar(lido, ler_listagens(pasta), apelido)
        return prontos[apelido]

    return de


@pytest.mark.real
@pytest.mark.parametrize("apelido", ESPERADO)
def test_os_cinco_sem_solido_perdido(apelido, montado):
    lido, m = montado(apelido)
    assert sum(len(e.solidos) for e in m.elementos) == len(lido["elementos"])
    assert len({e.id for e in m.elementos}) == len(m.elementos)
    assert not [e.id for e in m.elementos if e.tipo == "outro"]
    assert {p.nome for p in m.pavimentos} == {e["pavimento"] for e in lido["elementos"]}
    esperado = "bloco" if apelido == "2501" else "sapata"
    assert {e.tipo for e in m.elementos} & {"bloco", "sapata"} == {esperado}
    for e in m.elementos:
        p = Polygon(e.contorno, e.vazios)
        assert p.is_valid and p.area > 0 and e.z0 <= e.z1, e.id
        # O contorno é o das peças somadas: nada some, nada entorta. Só fecha fresta.
        pecas = unary_union([_em_planta(s) for s in e.solidos])
        assert pecas.symmetric_difference(p).area < 0.002 * pecas.area + 1, e.id
        assert all(pecas.boundary.distance(Point(c)) < 0.5 for c in e.contorno), e.id


def _em_planta(solido):
    contorno, *resto = [make_valid(Polygon([v[:2] for v in face])) for face in solido.faces]
    return contorno.union(unary_union(resto)) if solido.extrusao is None else contorno.difference(unary_union(resto))


@pytest.mark.real
@pytest.mark.parametrize("apelido, nomes, diametro, pavimentos", [
    ("lote39", ["P7"], 40, ["Fundacao", "TÉRREO", "PAV-SUPERIOR"]),  # na COBERTA o P7 é retangular
    ("joao-aldeia", ["P10", "P17"], 30, ["Fundacao", "terreo", "primeiro pav", "coberta"]),
])
def test_pilares_circulares(apelido, nomes, diametro, pavimentos, montado):
    _, m = montado(apelido)
    for nome in nomes:
        circulares = [e for e in m.elementos if e.tipo == "pilar" and e.nome == nome and e.secoes[0].forma == "C"]
        assert [e.pavimento for e in circulares] == pavimentos
        for e in circulares:
            assert e.secoes == [Secao("C", (diametro,))]
            assert Polygon(e.contorno).area == pytest.approx(math.pi * diametro ** 2 / 4, rel=0.01), e.id


@pytest.mark.real
def test_niveis_reais(montado):
    niveis = {a: {p.nome: p.nivel for p in montado(a)[1].pavimentos} for a in ("lote39", "418")}
    assert list(niveis["lote39"].items()) == [
        ("Fundacao", 0), ("TÉRREO", 250), ("PAV-SUPERIOR", 565), ("COBERTA", 865), ("ÁTICO", 975)]
    assert niveis["418"]["1PAV"] == 402 and niveis["418"]["PatRampa2"] == -28


def test_pilar_de_titulo_longo_tem_a_secao_do_numero():
    """O LDF troca o título longo por 0001: acha-se pela seção."""
    lidas = listagens()
    lidas.ldf["Térreo"].pilares = {"0001": Secao("R", (14, 200)), "0002": Secao("R", (14, 300))}
    m = montar(cru(solido("TIPOPILAR", "PAR. 1", ret(0, 0, 14, 300)), solido("TIPOPILAR", "PAR. 2", ret(50, 0, 64, 200)),
                   solido("TIPOPILAR", "PAR. 3", ret(90, 0, 104, 250))), lidas, "E")
    assert [e.secoes for e in m.elementos] == [[Secao("R", (14, 300))], [Secao("R", (14, 200))], []]
