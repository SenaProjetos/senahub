"""Planta de formas em modelos sintéticos e nos cinco reais."""

import math
import time
from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
from itertools import combinations

import pytest
from shapely import LineString, Point, Polygon, box, unary_union

from pranchas import exportar
from pranchas.conferencia import conferir, sobreposicoes
from pranchas.folhas import Encaixe, Reservas, escolher
from pranchas.modelo import DadosLaje, Pavimento, Secao, abrir, gravar
from pranchas.papel import FOLHAS, Prancha
from pranchas.plano import PlanoPrancha
from pranchas.vistas.cotas import raios
from pranchas.vistas.planta import contorno_da_planta, desenhar_planta, elementos_da_planta
from testes.fabrica import com, modelo_minimo
from testes.fabrica_prancha import PADRAO, carimbo
from testes.test_montagem import montado  # noqa: F401
from testes.test_validacao import APELIDOS, caixa, degrau, escada

COB = "Cobertura"


def desenhar(m, pavimento=COB, reservas=Reservas()):
    """A planta numa folha escolhida pelo tamanho dela, já conferida."""
    elementos = elementos_da_planta(m, pavimento)
    encaixe, _ = escolher(contorno_da_planta(m, pavimento), reservas=reservas, elementos=elementos)
    p = Prancha(encaixe.folha, carimbo(), PADRAO)
    r = desenhar_planta(p, m, pavimento, encaixe, PlanoPrancha(), reservas=reservas)
    alertas = conferir(m, {e.id for e in elementos}, [r])
    assert [a.frase for a in alertas if a.nivel == "erro_prancha"] == []
    return p, r


def so(*elementos, pavimentos=None):
    m = modelo_minimo()
    return com(m, elementos=list(elementos), **({"pavimentos": pavimentos} if pavimentos else {}))


def viga(nome, x0, y0, x1, y1, h=50, topo=300, **resto):
    return caixa("viga", nome, x0, y0, x1, y1, topo - h, topo, secoes=[Secao("R", (min(x1 - x0, y1 - y0), h))], **resto)


def laje(nome, x0, y0, x1, y1, h=12, topo=300, **resto):
    return caixa("laje", nome, x0, y0, x1, y1, topo - h, topo, laje=DadosLaje(h, False, None, None), **resto)


def pilar(nome, x0, y0, x1, y1, z0=0, z1=300, pavimento=COB):
    return caixa("pilar", nome, x0, y0, x1, y1, z0, z1, pavimento, secoes=[Secao("R", (x1 - x0, y1 - y0))])


def girar(m, graus):
    c, s = math.cos(math.radians(graus)), math.sin(math.radians(graus))

    def ponto(q):
        return (q[0] * c - q[1] * s, q[0] * s + q[1] * c, *q[2:])

    return com(m, elementos=[
        replace(e, contorno=[ponto(q) for q in e.contorno], vazios=[[ponto(q) for q in v] for v in e.vazios],
                solidos=[replace(x, faces=[[ponto(q) for q in f] for f in x.faces]) for x in e.solidos])
        for e in m.elementos])


def textos(p):
    return [e.dxf.text for e in p.doc.query("TEXT")]


def medidas(p):
    return sorted(round(d.get_measurement() * 2) / 2 for d in p.doc.modelspace().query("DIMENSION"))


def cadeias(r):
    return {i.id for i in r.itens if i.id.startswith("cadeia:")}


def hachuras(p):
    return [("cheia" if h.dxf.solid_fill else h.dxf.pattern_name, Polygon([v[:2] for v in h.paths.paths[0].vertices]))
            for h in p.doc.modelspace().query("HATCH")]


def xis(p, area):
    """Diagonais dentro da área: o X do pilar que nasce."""
    linhas = [LineString([e.dxf.start.vec2, e.dxf.end.vec2]) for e in p.doc.modelspace().query("LINE")]
    return sum(area.buffer(0.1).covers(l) and l.length > 0.9 * Point(area.bounds[:2]).distance(Point(area.bounds[2:]))
               for l in linhas)


# Pilares --------------------------------------------------------------------------------------------

def test_segue_morre_nasce():
    """Segue, morre ou nasce pelo nível dos lances, e não pelo nome do pavimento."""
    andares = [Pavimento("Térreo", 0, 0), Pavimento(COB, 1, 300), Pavimento("Ático", 2, 600)]
    m = so(
        viga("V1", 0, 0, 1000, 20), pilar("P1", 0, 0, 20, 20), pilar("P1", 0, 0, 20, 20, 300, 600, "Ático"),
        pilar("P2", 980, 0, 1000, 20), pilar("P3", 500, 0, 520, 20, 300, 600, "Ático"), pavimentos=andares)
    p, r = desenhar(m)
    [(cheia, onde), (padrao, outro)] = sorted(hachuras(p))[::-1]
    assert (cheia, onde.bounds) == ("cheia", (0, 0, 20, 20))
    assert (padrao, outro.bounds) == ("ANSI31", (980, 0, 1000, 20))
    assert xis(p, box(500, 0, 520, 20)) == 2 and xis(p, box(0, 0, 20, 20)) == 0
    assert {"P1", "P2", "P3"} <= set(textos(p))


def test_pavimento_partido_em_dois_nao_faz_o_pilar_seguir():
    # Lance de 1 cm do pavimento vizinho: não é pilar que continua.
    m = so(viga("V1", 0, 0, 500, 20), pilar("P1", 0, 0, 20, 20), pilar("P1", 0, 0, 20, 20, 300, 301, "Meio"),
           pavimentos=[Pavimento(COB, 0, 300), Pavimento("Meio", 1, 301)])
    assert [h for h, _ in hachuras(desenhar(m)[0])] == ["ANSI31"]


def test_pilar_de_outro_pavimento():
    andares = [Pavimento(COB, 0, 300), Pavimento("Anexo", 1, 600)]
    m = so(
        viga("V1", 0, 0, 500, 20), pilar("P1", 0, 0, 20, 20),
        pilar("P9", 900, 0, 920, 20, 300, 600, "Anexo"),  # nasce no nível, longe da planta
        pilar("P8", 900, 300, 920, 320),  # o TQS dá um lance aqui, mas quem ele sustenta é o anexo
        caixa("viga", "VA", 900, 300, 1200, 320, 550, 600, "Anexo", secoes=[Secao("R", (20, 50))]),
        pavimentos=andares)
    p, r = desenhar(m)
    assert not {"P8", "P9"} & set(textos(p))
    assert "pilar:Cobertura:P8" not in r.desenhados
    [aviso] = r.avisos
    assert "P8" in aviso.frase and "P9" not in aviso.frase


def test_muda_secao():
    andares = [Pavimento(COB, 0, 300), Pavimento("Ático", 1, 600)]
    m = so(viga("V1", 0, 0, 500, 15), pilar("P1", 0, 0, 15, 40), pilar("P1", 0, 0, 15, 30, 300, 600, "Ático"),
           pavimentos=andares)
    p, _ = desenhar(m)
    assert "15/40 (15/30 acima)" in textos(p)
    # Cheio só onde continua; o contorno de cima, tracejado.
    assert [(h, a.bounds) for h, a in hachuras(p)] == [("cheia", (0, 0, 15, 30))]
    ocultas = p.doc.modelspace().query('LWPOLYLINE[layer=="EST-CONC-OCULTA"]')
    assert [Polygon(o.get_points("xy")).bounds for o in ocultas] == [(0, 0, 15, 30)]


# Vigas ----------------------------------------------------------------------------------------------

@pytest.mark.parametrize("graus", [20, 25, 30])
def test_viga_inclinada(graus):
    inclinada = girar(so(viga("V9", 0, 0, 600, 20)), graus).elementos[0]
    p, _ = desenhar(so(viga("V1", 0, -300, 900, -280), viga("V2", 0, 500, 900, 520), pilar("P1", 0, -300, 20, -280), inclinada))
    # Na horizontal, a viga de 20 cm a 30° mediria 23,1.
    assert 20 in medidas(p) and not [x for x in medidas(p) if 20 < x < 45]
    assert "V9 20/50" in textos(p)


def solido_inclinado(e, altura_a, altura_b):
    x0, y0, x1, y1 = Polygon(e.contorno).bounds
    cima = [(x0, y0, e.z1), (x1, y0, e.z1), (x1, y1, e.z1), (x0, y1, e.z1)]
    baixo = [(x, y, z - (altura_a if x == x0 else altura_b)) for x, y, z in cima]
    lados = [[baixo[k - 1], baixo[k], cima[k], cima[k - 1]] for k in range(4)]
    return replace(e, secoes=[], solidos=[replace(e.solidos[0], faces=[baixo, cima, *lados], extrusao=None)])


def test_viga_rampa():
    p, r = desenhar(so(solido_inclinado(viga("V1", 0, 0, 500, 20, h=60), 60, 40), viga("V2", 0, 20, 20, 400)))
    [texto] = [t for t in textos(p) if t.startswith("V1")]
    assert texto in ("V1 20/60 a 20/40", "V1 20/40 a 20/60")
    [aviso] = [a for a in r.avisos if a.regra == "secao_medida"]
    assert "V1" in aviso.frase


def test_viga_continua_tem_um_rotulo_so():
    m = so(viga("V1", 20, 0, 500, 20), replace(viga("V1", 520, 0, 1000, 20), id="viga:Cobertura:V1#2"),
           *(pilar(f"P{k}", x, 0, x + 20, 20) for k, x in enumerate((0, 500, 1000))))
    p, r = desenhar(m)
    assert textos(p).count("V1 20/50") == 1
    assert {"viga:Cobertura:V1", "viga:Cobertura:V1#2"} <= r.rotulados


def test_viga_de_mesmo_nome_em_outro_lugar_tem_rotulo_proprio():
    m = so(viga("V1", 0, 0, 500, 20), replace(viga("V1", 0, 600, 500, 620), id="viga:Cobertura:V1#2"))
    assert textos(desenhar(m)[0]).count("V1 20/50") == 2


def test_viga_com_duas_secoes():
    """Cada trecho mostra a seção dele, achada pela peça do 3D; sem achar, o rótulo lista todas e avisa."""
    secoes = [Secao("R", (20, 50)), Secao("R", (20, 70))]
    a, b = viga("V1", 20, 0, 500, 20), viga("V1", 520, 0, 1000, 20, h=70)
    m = so(replace(a, secoes=secoes), replace(b, id="viga:Cobertura:V1#2", secoes=secoes), pilar("P1", 500, 0, 520, 20))
    p, r = desenhar(m)
    assert {"V1 20/50", "V1 20/70"} <= set(textos(p)) and not r.avisos
    for e in m.elementos[:2]:
        e.secoes = [Secao("R", (20, 45)), Secao("R", (20, 90))]
    p, r = desenhar(m)
    assert [t for t in textos(p) if t.startswith("V1")] and all("20/45 e 20/90" in t for t in textos(p) if t.startswith("V1"))
    assert "secao_sem_trecho" in {x.regra for x in r.avisos}


def test_viga_fora_do_nivel():
    p, _ = desenhar(so(viga("V1", 0, 0, 500, 20), viga("V2", 0, 20, 20, 500, topo=250), pilar("P1", 0, 0, 20, 20)))
    assert "V2 20/50 (-50)" in textos(p)


def test_vigas_do_mesmo_nivel_sem_linha_na_emenda():
    p, _ = desenhar(so(viga("V1", 0, 0, 500, 20), viga("V2", 200, 20, 220, 400)))
    linhas = [LineString(e.get_points("xy")) for e in p.doc.modelspace().query('LWPOLYLINE[layer=="EST-CONC-VISTA"]')]
    assert not any(l.intersection(LineString([(202, 20), (218, 20)])).length > 1 for l in linhas)


def test_nenhuma_linha_de_concreto_sai_duas_vezes():
    p, _ = desenhar(modelo_minimo())
    linhas = [LineString([*e.get_points("xy"), *(e.get_points("xy")[:1] if e.closed else [])])
              for e in p.doc.modelspace().query("LWPOLYLINE") if e.dxf.layer.startswith("EST-CONC")]
    assert not [1 for a, b in combinations(linhas, 2) if a.buffer(0.01).intersection(b).length > 1]


# Lajes e cotas ---------------------------------------------------------------------------------------

def test_planta_simples():
    p, r = desenhar(modelo_minimo())
    assert medidas(p).count(500) == medidas(p).count(400) == 2  # por dentro da laje e entre os pilares da face
    assert {"L1", "h=12", "V1 15/50", "P1", "20/40", "FORMAS - COBERTURA"} <= set(textos(p))
    assert not r.avisos and not sobreposicoes(r.itens)
    assert r.desenhados == r.rotulados == {e.id for e in elementos_da_planta(modelo_minimo(), COB)}


def test_laje_estreita():
    m = so(viga("V1", 0, 0, 600, 15), viga("V2", 0, 45, 600, 60), viga("V3", -15, 0, 0, 60), viga("V4", 600, 0, 615, 60),
           laje("L1", 0, 15, 600, 45))
    p, r = desenhar(m)
    [rotulo] = [i for i in r.itens if i.id == "rotulo:laje:Cobertura:L1"]
    assert "L1  h=12" in textos(p)
    caixa_do_rotulo = Polygon(rotulo.contorno)
    assert not any(caixa_do_rotulo.intersects(Polygon(i.contorno)) for i in r.itens if i.id.startswith("cadeia:"))
    assert len([c for c in cadeias(r) if c.endswith(":L1")]) == 2


def test_laje_minima_usa_linha_de_chamada():
    m = so(viga("V1", 0, 0, 600, 15), viga("V2", 0, 27, 600, 42), laje("L1", 0, 15, 20, 27))
    p, r = desenhar(m)
    [rotulo] = [i for i in r.itens if i.id == "rotulo:laje:Cobertura:L1"]
    [chamada] = [e.dxf for e in p.doc.modelspace().query('LINE[layer=="GER-COTA"]')]
    assert box(0, 15, 20, 27).contains(Point(chamada.start.vec2)) and not box(0, 15, 20, 27).contains(Point(chamada.end.vec2))
    assert Point(p.janelas[0].no_papel(*chamada.end.vec2)).distance(Polygon(rotulo.contorno)) < 1.5


def test_laje_sem_viga():
    """Em volta só há pilares: a cota vai de borda a borda da laje, sem ligar com a laje do outro lado."""
    m = so(laje("L1", 0, 0, 400, 300), laje("L2", 1200, 0, 1600, 300), pilar("P1", 0, 0, 20, 20), pilar("P2", 1580, 0, 1600, 20))
    p, r = desenhar(m)
    assert medidas(p).count(400) >= 2 and medidas(p).count(300) >= 2
    assert not [c for c in cadeias(r) if c.endswith("L1,L2") or c.endswith("L2,L1")]
    assert {c.rsplit(":", 1)[1] for c in cadeias(r)} >= {"L1", "L2"}


def test_toda_laje_e_cotada_nas_duas_direcoes():
    triangulo = laje("L9", 0, 0, 400, 300)
    triangulo.contorno = [(0, 0), (400, 0), (0, 300)]
    triangulo.solidos[0].faces = [[(x, y, 288) for x, y in triangulo.contorno]]
    _, r = desenhar(so(triangulo, viga("V1", 0, -20, 400, 0)))
    assert len(direcoes_cotadas(r, "L9")) == 2


def direcoes_cotadas(r, nome):
    achadas = []
    for c in cadeias(r):
        _, _, graus, nomes = c.split(":", 3)
        if nome in nomes.split(",") and all(30 < abs(float(graus) - g) % 180 < 150 for g in achadas):
            achadas.append(float(graus))
    return achadas


def test_numero_que_nao_cabe_fica_ao_lado():
    # Viga de 8 cm em 1:50 tem 1,6 mm: o número ficaria em cima das linhas dela.
    m = so(viga("V1", 0, 0, 1200, 8), viga("V2", 0, 1000, 1200, 1008), viga("V3", 0, 0, 8, 1008), viga("V4", 1192, 0, 1200, 1008),
           laje("L1", 8, 8, 1192, 1000))
    p, r = desenhar(m)
    concreto = unary_union([LineString(t) for n, t in r.tracos if n == "EST-CONC-VISTA"])
    numeros = [Polygon(i.contorno) for i in r.itens if i.id.startswith("cadeia:") and i.id.endswith(":L1")]
    assert len(numeros) == 6, sorted(cadeias(r))
    assert not any(n.buffer(-0.1).intersects(concreto) for n in numeros)


def test_vazio_tem_x():
    e = laje("L1", 0, 0, 1000, 800)
    e.vazios = [[(300, 300), (600, 300), (600, 500), (300, 500)]]
    p, _ = desenhar(so(e, viga("V1", 0, -20, 1000, 0)))
    xis_ = [LineString(l.get_points("xy")) for l in p.doc.modelspace().query('LWPOLYLINE[layer=="GER-HACHURA"]')]
    assert sorted(round(x.length) for x in xis_) == [361, 361] and "VAZIO" in textos(p)


def test_laje_rebaixada():
    p, _ = desenhar(so(viga("V1", 0, 0, 500, 20), laje("L1", 0, 20, 500, 500), laje("L2", 500, 20, 900, 500, topo=280)))
    assert "+2,80" in textos(p) and "+3,00" not in textos(p)
    assert [(h, a.bounds[0] >= 500) for h, a in hachuras(p)] == [("ANSI31", True)]


def test_raio_do_canto_curvo():
    canto = Polygon([(0, 0), (500, 0), *((400 + 100 * math.cos(math.radians(a)), 300 + 100 * math.sin(math.radians(a)))
                                        for a in range(0, 91, 10)), (0, 400)])
    [(ponto, raio)] = raios(canto)
    assert raio == pytest.approx(100, abs=0.1) and Point(ponto).distance(Point(471, 371)) < 15
    assert raios(box(0, 0, 40, 20)) == []  # quatro cantos também estão numa circunferência


# O que falta no pavimento -----------------------------------------------------------------------------

def test_sem_laje():
    m = modelo_minimo()
    m.elementos = [e for e in m.elementos if e.tipo != "laje"]
    p, r = desenhar(m)
    assert {400, 500} <= set(medidas(p)) and "V1 15/50" in textos(p)
    assert "VAZIO" not in textos(p)  # sem laje, o vão entre vigas é a regra


def test_sem_viga():
    p, r = desenhar(so(laje("L1", 0, 0, 500, 400), pilar("P1", 0, 0, 20, 40)))
    assert {"L1", "P1"} <= set(textos(p)) and {400, 500} <= set(medidas(p))


def test_so_patamar():
    p, r = desenhar(so(laje("L1", 0, 0, 120, 120), escada(*(degrau(120 + 28 * k, 148 + 28 * k, 300 - 17 * k, 0, 120) for k in range(6)))))
    assert {"L1", "Escada-1"} & set(textos(p)) and any("SOBE" in t for t in textos(p))
    assert len(r.rotulados) == 2


def test_repetido():
    andares = [Pavimento("Tipo-001", 0, 300, 3), Pavimento("Tipo-002", 1, 600, 3), Pavimento("Tipo-003", 2, 900, 3)]
    m = so(*(caixa("viga", "V1", 0, 0, 500, 20, z - 50, z, f"Tipo-00{k}", secoes=[Secao("R", (20, 50))])
             for k, z in enumerate((300, 600, 900), 1)), pavimentos=andares)
    p, r = desenhar(m, "Tipo-001")
    assert "FORMAS - TIPO" in textos(p) and any("Níveis +3,00  /  +6,00  /  +9,00" in t for t in textos(p))


# Lugar na folha --------------------------------------------------------------------------------------

def test_girado_37():
    m = modelo_minimo()
    m.elementos.append(laje("L2", 515, 0, 900, 400))
    m.elementos.append(viga("V5", 900, -15, 915, 415))
    reto, girado = desenhar(m), desenhar(girar(m, 37))
    assert medidas(reto[0]) == medidas(girado[0])
    assert sorted(textos(reto[0])) == sorted(textos(girado[0]))


def planta_em_l():
    """O canto que falta no L fica em cima do carimbo, onde não há papel para as cotas."""
    paredes = [viga("V1", 0, 1300, 3600, 1320), viga("V2", 0, 0, 20, 1300), viga("V3", 3580, 700, 3600, 1300),
               viga("V4", 20, 0, 2200, 20), viga("V5", 2180, 20, 2200, 700), viga("V6", 2180, 700, 3580, 720)]
    return so(*paredes, laje("L1", 20, 720, 3580, 1300), laje("L2", 20, 20, 2180, 720),
              *(pilar(f"P{k}", x, y, x + 20, y + 20) for k, (x, y) in enumerate(
                  [(0, 0), (1000, 0), (2180, 0), (0, 1300), (3580, 1300), (3580, 700)], 1)))


@pytest.mark.parametrize("notas", [0, 100])
def test_contorno_em_l(notas):
    reservas = Reservas(notas=notas)
    p, r = desenhar(planta_em_l(), reservas=reservas)  # `desenhar` já afirma que a conferência não achou erro
    larg, _ = FOLHAS[p.folha]
    carimbo_ = box(larg - 10 - reservas.carimbo[0], 0, larg, 10 + reservas.carimbo[1] + notas)
    assert not any(Polygon(i.contorno).intersects(carimbo_.buffer(-0.1)) for i in r.itens)
    for nome, traco in r.tracos:
        assert not traco.intersects(carimbo_.buffer(-0.1)), nome
        assert r.faixa.buffer(0.1).covers(traco) or nome != "linha de cota"
    assert any(":total" in i.id for i in r.itens)


def test_total_que_nao_cabe_na_faixa_avisa():
    # Num H, a cota de uma perna à outra atravessa um vão sem papel garantido, em cima e embaixo.
    m = so(viga("V1", 0, 0, 20, 4000), viga("V2", 3000, 0, 3020, 4000), viga("V3", 20, 2000, 3000, 2020))
    _, r = desenhar(m)
    assert [a.regra for a in r.avisos] == ["sem_cota_total"]
    assert [c for c in cadeias(r) if ":total" in c] == ["cadeia:Cobertura:90:total-"]


def test_canto_de_um_vazio_nao_e_da_face():
    """A face de baixo vai de 0 a 2000; o vazio do balanço, mais à esquerda, chega perto dela sem ser dela."""
    e = laje("L1", 0, 0, 2000, 1000)
    e.contorno = [(0, 0), (2000, 0), (2000, 1000), (-1000, 1000), (-1000, 900)]
    e.solidos[0].faces = [[(x, y, 288) for x, y in e.contorno]]
    e.vazios = [[(-60, 100), (200, 100), (200, 300), (-60, 300)]]
    p, r = desenhar(so(e))
    assert 2000 in medidas(p) and 2060 not in medidas(p)


def test_trechos():
    """Em dois trechos, cada peça sai nomeada em pelo menos um, e a beira do recorte não vira linha."""
    m = planta_em_l()
    esperados = {e.id for e in elementos_da_planta(m, COB)}
    resultados = []
    for k, (a, b) in enumerate([(-100, 1900), (1700, 3700)], 1):
        encaixe = Encaixe("A1", 50, (25 + 10, 40, 25 + 10 + (b - a) / 5, 40 + 1500 / 5), ((a + b) / 2, 660))
        p = Prancha("A1", carimbo(), PADRAO)
        recorte = box(a, -100, b, 1420)
        r = desenhar_planta(p, m, COB, encaixe, PlanoPrancha(), recorte)
        resultados.append(r)
        beira = LineString([(b if k == 1 else a, -100), (b if k == 1 else a, 1420)])
        linhas = [LineString(e.get_points("xy")) for e in p.doc.modelspace().query("LWPOLYLINE") if e.dxf.layer.startswith("EST-CONC")]
        assert linhas and not any(l.intersection(beira.buffer(0.01)).length > 1 for l in linhas)
    assert not {"nao_desenhado", "nao_rotulado"} & {a.regra for a in conferir(m, esperados, resultados)}


def test_mesma_planta_mesmo_desenho():
    def entidades():
        p, _ = desenhar(planta_em_l())
        return [(e.dxftype(), e.dxf.layer, str(sorted(e.dxfattribs().items(), key=str))) for e in p.doc.modelspace()
                if e.dxftype() != "DIMENSION"], medidas(p)
    assert entidades() == entidades()


# Modelos reais ---------------------------------------------------------------------------------------

# As dez plantas medidas no desenho de teste que o dono aprovou.
ANTIGAS = {("2501", "1o Pavimento"), ("2501", "Coberta"), ("2579", "coberta"), ("2579", "terreo"), ("418", "1PAV"),
           ("418", "COBERTA"), ("joao-aldeia", "coberta"), ("joao-aldeia", "primeiro pav"), ("lote39", "PAV-SUPERIOR"),
           ("lote39", "TÉRREO")}


def _planta_real(tarefa):
    arquivo, pavimento, saida = tarefa
    m = abrir(arquivo)
    esperados = elementos_da_planta(m, pavimento)
    encaixe, _ = escolher(contorno_da_planta(m, pavimento), reservas=Reservas(), elementos=esperados)
    p = Prancha(encaixe.folha, carimbo(), PADRAO)
    inicio = time.perf_counter()
    r = desenhar_planta(p, m, pavimento, encaixe, PlanoPrancha())
    tempo = time.perf_counter() - inicio
    exportar.dxf(p, saida)  # recusa desenho com erro
    alertas = conferir(m, {e.id for e in esperados}, [r])
    uma_direcao = []
    for e in esperados:
        nome = e.id.split(":", 2)[2]
        if e.tipo == "laje" and Polygon(e.contorno, e.vazios).area > 9000 and len(direcoes_cotadas(r, nome)) < 2:
            uma_direcao.append(e.id)
    area = r.livre.buffer(0.1)
    faixa = r.faixa.buffer(0.1)
    fora = [n for n, t in r.tracos if not area.covers(t) or (n == "linha de cota" and not faixa.covers(t))]
    fora += [i.id for i in r.itens if not area.covers(Polygon(i.contorno))
             or (i.tipo == "cota" and not faixa.covers(Polygon(i.contorno)))]
    return dict(planta=(m.edificio, pavimento), erros=[a.frase for a in alertas if a.nivel == "erro_prancha"], fora=fora,
                uma_direcao=uma_direcao, sobrepostos=len(sobreposicoes(r.itens)), itens=len(r.itens), tempo=tempo)


@pytest.mark.real
def test_plantas_dos_cinco(montado, tmp_path):  # noqa: F811
    tarefas, apelido_de = [], {}
    for apelido in APELIDOS:
        _, m = montado(apelido)
        arquivo = tmp_path / f"{apelido}.json"
        gravar(m, arquivo)
        for pav in m.pavimentos:
            if any(e.pavimento == pav.nome and e.tipo in ("viga", "laje", "escada", "rampa") for e in m.elementos):
                apelido_de[len(tarefas)] = apelido
                tarefas.append((arquivo, pav.nome, tmp_path / f"{len(tarefas)}.dxf"))
    with ProcessPoolExecutor(4) as processos:
        resultados = list(processos.map(_planta_real, tarefas))
    for k, r in enumerate(resultados):
        print(f"{apelido_de[k]} {r['planta'][1]}: {r['itens']} textos, {r['sobrepostos']} sobreposições, {r['tempo']:.1f} s")
    nas_antigas = [r["sobrepostos"] for k, r in enumerate(resultados) if (apelido_de[k], r["planta"][1]) in ANTIGAS]
    print(f"{len(resultados)} plantas; nas 10 do teste antigo: {sum(nas_antigas)} sobreposições (eram 34)")
    assert len(nas_antigas) == 10 and sum(nas_antigas) <= 34
    assert [(r["planta"][1], r["erros"], r["fora"], r["uma_direcao"]) for r in resultados
            if r["erros"] or r["fora"] or r["uma_direcao"]] == []
