import time
from dataclasses import replace

import pytest
from shapely import Polygon, affinity, box, unary_union

from leitor.sondar import ESPERADO
from pranchas.folhas import ORDEM, Encaixe, Reservas, encaixar, escolher
from pranchas.geometria import NO_CONTORNO, contorno_pavimento
from pranchas.modelo import Elemento, ErroMostravel
from pranchas.papel import FOLHAS, MARGEM, MARGEM_ESQUERDA, Prancha
from testes.fabrica_prancha import PADRAO, carimbo
from testes.test_montagem import montado  # noqa: F401  (fixture)

RESERVAS = Reservas(notas=90, legenda=50, mapa_chave=60)


def elemento(tipo, nome, x0, y0, x1, y1):
    contorno = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    return Elemento(f"{tipo}:T:{nome}", tipo, nome, "T", contorno, [], 0.0, 50.0, [], [], None)


def malha(nx, ny, vao=600, girar=0):
    """Pilares 40x40 a cada vão, vigas de 20 entre eles e uma laje por quadro."""
    elementos = []
    for i in range(nx + 1):
        for j in range(ny + 1):
            x, y = i * vao, j * vao
            elementos.append(elemento("pilar", f"P{i}-{j}", x - 20, y - 20, x + 20, y + 20))
            if i < nx:
                elementos.append(elemento("viga", f"VX{i}-{j}", x + 20, y - 10, x + vao - 20, y + 10))
            if j < ny:
                elementos.append(elemento("viga", f"VY{i}-{j}", x - 10, y + 20, x + 10, y + vao - 20))
            if i < nx and j < ny:
                elementos.append(elemento("laje", f"L{i}-{j}", x + 10, y + 10, x + vao - 10, y + vao - 10))
    if girar:
        elementos = [replace(e, contorno=list(
            affinity.rotate(Polygon(e.contorno), girar, origin=(0, 0)).exterior.coords)[:-1]) for e in elementos]
    return elementos


def uniao(elementos):
    return unary_union([Polygon(e.contorno) for e in elementos]).buffer(1, join_style="mitre").buffer(-1, join_style="mitre")


def maximo(folha, escala, r):
    """Maior retângulo (cm) à esquerda da coluna do carimbo."""
    larg, alt = FOLHAS[folha]
    return ((larg - MARGEM_ESQUERDA - MARGEM - r.carimbo[0] - 2 * r.cotas) * escala / 10,
            (alt - 2 * MARGEM - r.titulo - 2 * r.cotas) * escala / 10)


def conferir(encaixe, contorno, r=RESERVAS):
    """O desenho com as cotas fica dentro da moldura e fora do carimbo, das notas, da legenda e do título."""
    larg, alt = FOLHAS[encaixe.folha]
    k = 10 / encaixe.escala
    x0, y0, x1, y1 = encaixe.janela
    no_papel = affinity.affine_transform(contorno, [
        k, 0, 0, k, (x0 + x1) / 2 - encaixe.centro[0] * k, (y0 + y1) / 2 - encaixe.centro[1] * k])
    ocupado = no_papel.buffer(r.cotas - 0.01)
    assert box(*encaixe.janela).covers(ocupado)
    assert box(MARGEM_ESQUERDA, MARGEM + r.titulo, larg - MARGEM, alt - MARGEM).buffer(1e-6).covers(box(*encaixe.janela))
    coluna = box(larg - MARGEM - r.carimbo[0], MARGEM, larg - MARGEM, MARGEM + r.carimbo[1] + r.notas + r.legenda)
    assert ocupado.intersection(coluna).area < 1e-6


# A0 1:50 só ganha da A1L 1:75 quando título e cotas tomam mais de 80 mm da altura.
@pytest.mark.parametrize("opcao, reservas", [
    (o, replace(RESERVAS, titulo=100) if o == ("A0", 50) else RESERVAS) for o in ORDEM if o != ("A1", 100)])
def test_ordem(opcao, reservas):
    largura, altura = maximo(*opcao, reservas)
    contorno = box(0, 0, largura - 1, altura - 1)
    encaixe, aviso = escolher(contorno, reservas=reservas)
    assert (encaixe.folha, encaixe.escala, aviso) == (*opcao, None)
    conferir(encaixe, contorno, reservas)
    maior = box(0, 0, largura + 1, altura + 1)
    assert encaixar(maior, *opcao, reservas=reservas) is None


def test_a1_em_100_perde_para_a_a0_em_75():
    """A sétima posição existe, mas o que cabe na A1 em 1:100 sempre cabe antes na A0 em 1:75."""
    assert ORDEM[6] == ("A1", 100)
    largura, altura = maximo("A1", 100, RESERVAS)
    contorno = box(0, 0, largura - 1, altura - 1)
    conferir(encaixar(contorno, "A1", 100, reservas=RESERVAS), contorno)
    assert encaixar(contorno, "A0", 75, reservas=RESERVAS)


def test_l_em_volta_do_carimbo():
    r = Reservas()
    em_l = Polygon([(0, 0), (2900, 0), (2900, 800), (3800, 800), (3800, 2600), (0, 2600)])
    encaixe, aviso = escolher(em_l, reservas=r)
    assert (encaixe.folha, encaixe.escala, aviso) == ("A1", 50, None)
    conferir(encaixe, em_l, r)
    assert encaixar(box(*em_l.bounds), "A1", 50, reservas=r) is None


def test_carimbo_reservado_e_o_do_padrao():
    p = Prancha("A1", carimbo(), PADRAO)
    x0, _, _, y1 = next(i for i in p.itens if i.tipo == "carimbo").caixa
    largura, altura = FOLHAS["A1"][0] - MARGEM - x0, y1 - MARGEM
    assert 0 <= Reservas().carimbo[0] - largura < 1 and 0 <= Reservas().carimbo[1] - altura < 1


def test_corpos_separados():
    contorno = unary_union([box(0, 0, 1000, 2000), box(1500, 0, 2500, 2000)])
    encaixe, _ = escolher(contorno, reservas=RESERVAS)
    assert (encaixe.folha, encaixe.escala) == ("A1", 50)
    conferir(encaixe, contorno)


def test_preferida_que_cabe():
    encaixe, aviso = escolher(box(0, 0, 500, 500), reservas=RESERVAS, preferida=("A0", 100))
    assert (encaixe.folha, encaixe.escala, aviso) == ("A0", 100, None)


def test_preferida_que_nao_cabe_avisa():
    encaixe, aviso = escolher(box(0, 0, 4000, 3000), reservas=RESERVAS, preferida=("A1", 50))
    assert (encaixe.folha, encaixe.escala) == ("A1", 75)
    assert aviso == "A planta com as cotas não cabe na folha A1 em 1:50, que foi escolhida para ela. Foi usada a A1 em 1:75."


def conferir_trechos(trechos, elementos, r=RESERVAS):
    assert [t.numero for t in trechos] == list(range(1, len(trechos) + 1))
    assert {t.total for t in trechos} == {len(trechos)}
    assert len({(t.encaixe.folha, t.encaixe.escala) for t in trechos}) == 1
    contorno = uniao(elementos)
    for t in trechos:
        conferir(t.encaixe, contorno.intersection(t.recorte), replace(r, legenda=r.legenda + r.mapa_chave))
    assert unary_union([t.recorte for t in trechos]).buffer(0.01).covers(contorno)


def fora(trechos, elementos):
    return [e.nome for e in elementos if not any(t.recorte.buffer(0.01).covers(Polygon(e.contorno)) for t in trechos)]


@pytest.mark.parametrize("nx, ny", [(20, 4), (4, 18), (22, 14)])
def test_divide_ate_4(nx, ny):
    elementos = malha(nx, ny)
    trechos, aviso = escolher(uniao(elementos), reservas=RESERVAS, elementos=elementos)
    assert 2 <= len(trechos) <= 4 and aviso is None
    conferir_trechos(trechos, elementos)


def test_mais_de_4_usa_a_de_menos_trechos():
    elementos = malha(60, 20)
    trechos, _ = escolher(uniao(elementos), reservas=RESERVAS, elementos=elementos)
    assert len(trechos) > 4 and (trechos[0].encaixe.folha, trechos[0].encaixe.escala) == ("A0", 75)
    conferir_trechos(trechos, elementos)
    assert not fora(trechos, elementos)


def test_trechos_na_ordem_de_leitura():
    elementos = malha(22, 14)
    trechos, _ = escolher(uniao(elementos), reservas=RESERVAS, elementos=elementos)
    centros = [t.recorte.centroid for t in trechos]
    assert len(trechos) == 4
    assert centros[0].x < centros[1].x and centros[0].y > centros[2].y and centros[2].x < centros[3].x


def test_corpo_vazio_nao_vira_trecho():
    """Edifício em L: o quadrante sem nada não gasta folha."""
    elementos = [e for e in malha(22, 14) if not (Polygon(e.contorno).centroid.x > 6000 and Polygon(e.contorno).centroid.y > 3000)]
    trechos, _ = escolher(uniao(elementos), reservas=RESERVAS, elementos=elementos)
    conferir_trechos(trechos, elementos)
    assert all(uniao(elementos).intersection(t.recorte).area > 1 for t in trechos)


def test_divisa_fora_de_viga():
    elementos = malha(20, 4)
    trechos, aviso = escolher(uniao(elementos), reservas=RESERVAS, elementos=elementos)
    assert len(trechos) == 3 and aviso is None
    for a, b in zip(trechos, trechos[1:]):
        fim, inicio = a.recorte.bounds[2], b.recorte.bounds[0]
        assert fim > inicio  # sobreposição
        # Nem a borda de cada trecho corre por dentro das vigas (±10) ou dos pilares (±20) dos eixos.
        assert all(20 < x % 600 < 580 for x in (fim, inicio))


def test_elemento_com_centro_no_vazio():
    """Viga em L no canto de um edifício em L: o centro dela cai fora do desenho."""
    elementos = [e for e in malha(24, 14) if not (Polygon(e.contorno).centroid.x > 6010 and Polygon(e.contorno).centroid.y > 3010)]
    canto = elemento("viga", "VL", 0, 0, 1, 1)
    canto.contorno = [(6100, 3100), (10000, 3100), (10000, 3120), (6120, 3120), (6120, 7000), (6100, 7000)]
    elementos.append(canto)
    trechos, _ = escolher(uniao(elementos), reservas=RESERVAS, elementos=elementos)
    conferir_trechos(trechos, elementos)
    assert not fora(trechos, elementos)


def test_todo_elemento_em_algum_trecho():
    elementos = malha(22, 14)
    trechos, _ = escolher(uniao(elementos), reservas=RESERVAS, elementos=elementos)
    assert not fora(trechos, elementos)


def test_viga_mais_longa_que_a_folha():
    longa = elemento("viga", "VL", 0, 1190, 12000, 1210)
    elementos = [*malha(20, 4), longa]
    trechos, _ = escolher(uniao(elementos), reservas=RESERVAS, elementos=elementos)
    assert fora(trechos, elementos) == ["VL"]
    assert all(t.recorte.intersects(Polygon(longa.contorno)) for t in trechos)


def test_sem_divisa_livre_divide_e_avisa():
    # Pilares desencontrados: qualquer reta, em qualquer direção, passa por algum.
    elementos = [elemento("pilar", f"P{i}", i * 100, (i * 3700) % 9000, i * 100 + 130, (i * 3700) % 9000 + 130) for i in range(150)]
    contorno = box(0, 0, 15030, 9130)
    trechos, aviso = escolher(contorno, reservas=RESERVAS, elementos=elementos)
    assert len(trechos) >= 2 and not fora(trechos, elementos)
    assert aviso == ("Não há por onde passar as divisas verticais e horizontais sem cortar pilar ou correr dentro de viga. "
                     "Confira as divisas dos trechos.")


@pytest.mark.parametrize("deitada", [True, False])
def test_parede_bloqueia_uma_direcao_so(deitada):
    """Pilar-parede de ponta a ponta: só a divisa que o atravessa é forçada; a outra continua livre."""
    parede = elemento("pilar", "PAR", 20, 1290, 12580, 1310) if deitada else elemento("pilar", "PAR", 1290, 20, 1310, 12580)
    # O resto do prédio: malha com a faixa da parede no meio de um vão.
    nx, ny = (21, 14) if deitada else (14, 21)
    elementos = [*malha(nx, ny), parede]
    trechos, aviso = escolher(uniao(elementos), reservas=RESERVAS, elementos=elementos)
    conferir_trechos(trechos, elementos)
    assert aviso == ("Não há por onde passar as divisas " + ("verticais" if deitada else "horizontais")
                     + " sem cortar pilar ou correr dentro de viga. Confira as divisas dos trechos.")
    borda = uniao(elementos).bounds
    i = 1 if deitada else 0  # a direção que continua livre
    livres = {t.recorte.bounds[j] for t in trechos for j in (i, i + 2)} - {borda[i], borda[i + 2]}
    assert livres and all(20 < v % 600 < 580 for v in livres)


@pytest.mark.parametrize("contorno", [box(0, 0, 1e8, 1e8), box(0, 0, 1e9, 100)])
def test_tamanho_absurdo(contorno):
    inicio = time.perf_counter()
    with pytest.raises(ErroMostravel, match="mais de 40 trechos.*unidade"):
        escolher(contorno, reservas=RESERVAS)
    assert time.perf_counter() - inicio < 1


def test_contorno_vazio():
    with pytest.raises(ErroMostravel, match="não tem viga, laje, pilar nem rampa"):
        escolher(Polygon(), reservas=RESERVAS)


def test_notas_altas_demais():
    with pytest.raises(ErroMostravel, match="notas e a legenda são altas demais"):
        escolher(box(0, 0, 1000, 1000), reservas=Reservas(notas=500, legenda=200))


def test_notas_nao_cabem_na_preferida():
    encaixe, aviso = escolher(box(0, 0, 1000, 1000), reservas=Reservas(notas=350, legenda=100), preferida=("A1", 50))
    assert (encaixe.folha, encaixe.escala) == ("A0", 50)
    assert aviso == "As notas e a legenda não cabem na folha A1, que foi escolhida para a planta. Foi usada a A0 em 1:50."


def test_edificio_girado():
    elementos = malha(20, 12, girar=37)
    trechos, _ = escolher(uniao(elementos), reservas=RESERVAS, elementos=elementos)
    conferir_trechos(trechos, elementos)
    assert not fora(trechos, elementos)


def test_mesma_escolha():
    elementos = malha(22, 14)
    assert (escolher(uniao(elementos), reservas=RESERVAS, elementos=elementos)
            == escolher(uniao(elementos[::-1]), reservas=RESERVAS, elementos=elementos[::-1]))


@pytest.mark.real
@pytest.mark.parametrize("apelido", ESPERADO)
def test_folhas_dos_cinco(apelido, montado):  # noqa: F811
    _, m = montado(apelido)
    for pav in m.pavimentos:
        contorno = contorno_pavimento(m, pav.nome)
        if contorno.is_empty:
            continue
        elementos = [e for e in m.elementos if e.pavimento == pav.nome and e.tipo in NO_CONTORNO]
        inicio = time.perf_counter()
        encaixe, aviso = escolher(contorno, reservas=RESERVAS, elementos=elementos)
        tempo = time.perf_counter() - inicio
        x0, y0, x1, y1 = contorno.bounds
        print(f"{apelido} {pav.nome}: {x1 - x0:.0f}x{y1 - y0:.0f} cm -> {encaixe.folha} 1:{encaixe.escala} ({tempo:.3f} s)")
        assert isinstance(encaixe, Encaixe) and aviso is None and tempo < 2
        conferir(encaixe, contorno)
        if (apelido, pav.nome) == ("418", "1PAV"):
            assert (encaixe.folha, encaixe.escala) == ("A1L", 75)


@pytest.mark.real
def test_418_ampliado_sai_em_trechos(montado):  # noqa: F811
    _, m = montado("418")
    dobro = lambda pontos: [(2 * x, 2 * y) for x, y in pontos]
    elementos = [replace(e, contorno=dobro(e.contorno), vazios=[dobro(v) for v in e.vazios])
                 for e in m.elementos if e.pavimento == "1PAV" and e.tipo in NO_CONTORNO]
    contorno = affinity.scale(contorno_pavimento(m, "1PAV"), 2, 2, origin=(0, 0))
    inicio = time.perf_counter()
    trechos, aviso = escolher(contorno, reservas=RESERVAS, elementos=elementos)
    tempo = time.perf_counter() - inicio
    print(len(trechos), trechos[0].encaixe.folha, trechos[0].encaixe.escala, aviso, f"{tempo:.3f} s")
    assert len(trechos) <= 4 and tempo < 2 and not fora(trechos, elementos)
    assert unary_union([t.recorte for t in trechos]).buffer(0.01).covers(contorno)
