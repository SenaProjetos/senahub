"""A conferência tem de acusar o que foi estragado de propósito."""

from dataclasses import replace

import pytest
from shapely import LineString, Polygon, box

from pranchas.conferencia import conferir, sobreposicoes
from pranchas.papel import Item, Prancha
from pranchas.vistas.planta import elementos_da_planta
from testes.fabrica import com, modelo_minimo
from testes.fabrica_prancha import PADRAO, carimbo
from testes.test_planta import COB, desenhar

LAJE, VIGA = "laje:Cobertura:L1", "viga:Cobertura:V1"


@pytest.fixture(scope="module")
def certo():
    m = modelo_minimo()
    _, r = desenhar(m)
    return m, {e.id for e in elementos_da_planta(m, COB)}, r


def erros(m, esperados, r):
    return [(a.regra, a.frase) for a in conferir(m, esperados, [r]) if a.nivel == "erro_prancha"]


def item(id_, x0, y0, x1, y1, tipo="texto", cortado=False):
    return Item(id_, tipo, (x0, y0, x1, y1), list(box(x0, y0, x1, y1).exterior.coords)[:-1], cortado)


def test_planta_certa_nao_acusa_nada(certo):
    assert conferir(*certo[:2], [certo[2]]) == []


def test_elemento_retirado_do_desenho(certo):
    m, esperados, r = certo
    sem = replace(r, desenhados=r.desenhados - {VIGA}, vertices={k: v for k, v in r.vertices.items() if k != VIGA})
    assert erros(m, esperados, sem) == [("nao_desenhado", "A viga V1 (Cobertura) não saiu no desenho. Avise o suporte.")]


def test_elemento_que_a_planta_nao_recebeu(certo):
    """O desenho feito de um modelo a que falta a laje não passa quando conferido com o modelo inteiro."""
    m, esperados, _ = certo
    _, r = desenhar(com(m, elementos=[e for e in m.elementos if e.id != LAJE]))
    assert {regra for regra, frase in erros(m, esperados, r) if "A laje L1" in frase} == {"nao_desenhado", "nao_rotulado"}


def test_elemento_sem_nome(certo):
    m, esperados, r = certo
    sem = replace(r, rotulados=r.rotulados - {LAJE})
    assert erros(m, esperados, sem) == [("nao_rotulado", "A laje L1 (Cobertura) saiu sem nome no desenho. Avise o suporte.")]


@pytest.mark.parametrize("desvio, acusa", [(0.5, False), (3, True)])
def test_elemento_deslocado(certo, desvio, acusa):
    m, esperados, _ = certo
    torto = com(m, elementos=[
        replace(e, contorno=[(x - desvio, y) for x, y in e.contorno],
                solidos=[replace(s, faces=[[(x - desvio, y, z) for x, y, z in f] for f in s.faces]) for s in e.solidos])
        for e in m.elementos])
    _, r = desenhar(torto)
    achados = [frase for regra, frase in erros(m, esperados, r) if regra == "fora_do_lugar"]
    assert any("A viga V1" in f and "3,0 cm" in f for f in achados) == acusa and bool(achados) == acusa


def test_trechos_somam(certo):
    m, esperados, r = certo
    a = replace(r, desenhados=r.desenhados - {VIGA}, rotulados=r.rotulados - {LAJE})
    b = replace(r, desenhados={VIGA}, rotulados={LAJE})
    assert conferir(m, esperados, [a, b]) == []


def test_o_que_sai_da_area(certo):
    m, esperados, r = certo
    x0, y0, x1, y1 = r.livre.bounds
    fora = [item("rotulo:viga:Cobertura:V1", x1 - 1, y0, x1 + 5, y0 + 2)]  # em cima da margem
    longe = [item("cadeia:Cobertura:0:L1", x0, y1 - 3, x0 + 6, y1 - 1, "cota")]
    assert not r.faixa.intersects(Polygon(longe[0].contorno))
    for estrago, trecho in [
        (dict(itens=r.itens + fora), "O rótulo V1 invade o carimbo"),
        (dict(itens=r.itens + longe), "A cota de L1 ficou longe da planta"),
        (dict(itens=[replace(r.itens[0], cortado=True), *r.itens[1:]]), "saiu cortado"),
        (dict(tracos=[*r.tracos, ("linha de cota", LineString([(x0, y1 - 1), (x0 + 9, y1 - 1)]))]), "(linha de cota) sai da área"),
        (dict(tracos=[*r.tracos, ("EST-CONC-VISTA", LineString([(x1, y0), (x1 + 9, y0)]))]), "(EST-CONC-VISTA) sai da área"),
    ]:
        [(_, frase)] = erros(m, esperados, replace(r, **estrago))
        assert trecho in frase


def test_sobreposicao_so_acima_de_12_por_cento_da_menor(certo):
    a = item("rotulo:laje:Cobertura:L1", 0, 0, 100, 10)
    assert sobreposicoes([a, item("rotulo:viga:Cobertura:V1", 98.9, 0, 108.9, 10)]) == []
    assert len(sobreposicoes([a, item("rotulo:viga:Cobertura:V1", 98.7, 0, 108.7, 10)])) == 1
    # As duas linhas de um rótulo se encostam sem problema.
    assert sobreposicoes([a, replace(a)]) == []

    m, esperados, r = certo
    rotulo = next(i for i in r.itens if i.id.startswith("rotulo:laje"))
    x0, y0, *_ = rotulo.caixa
    [aviso] = conferir(m, esperados, [replace(r, itens=[*r.itens, item("rotulo:viga:Cobertura:V1", x0, y0, x0 + 3, y0 + 1)])])
    assert aviso.nivel == "aviso" and "L1" in aviso.frase and "V1" in aviso.frase


def test_numero_da_cota_fora_do_meio():
    p = Prancha("A1", carimbo(), PADRAO)
    p.janela((100, 200, 400, 400), (0, 0), 50)
    p.cota("meio", (0, 0), (8, 0), 0, 50)
    p.cota("ao lado", (0, 0), (8, 0), 0, 50, numero=(40, 7))
    no_meio, ao_lado = (i for i in p.itens if i.tipo == "cota")
    assert no_meio.caixa[0] < 250.8 < no_meio.caixa[2]  # 4 cm em 1:50
    assert ao_lado.caixa[0] > no_meio.caixa[2] and (ao_lado.caixa[0] + ao_lado.caixa[2]) / 2 == pytest.approx(258, abs=0.3)
