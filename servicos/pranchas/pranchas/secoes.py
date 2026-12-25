"""Medidas dos sólidos do 3D e comparação delas com a seção declarada na listagem. Comprimentos em cm."""

import math
import re

import numpy as np
from shapely import MultiPolygon, Polygon, unary_union
from shapely.geometry.base import BaseGeometry

from pranchas.geometria import FOLGA, limpar
from pranchas.modelo import Elemento, Secao, Solido

MEDIDA = 0.1  # cm: o que duas medidas iguais podem diferir
# Comprimento de uma peça de encontro, em larguras de viga: num cruzamento a 15° já é (1 + cos 15°) / sen 15° = 7,6.
ENCONTRO = 8


def igual(a: float, b: float) -> bool:
    return abs(a - b) <= MEDIDA


def numero(valor: float) -> str:
    return f"{round(valor, 1):g}".replace(".", ",")


def texto(s: Secao) -> str:
    return f"diâmetro {numero(s.medidas[0])} cm" if s.forma == "C" else f"{' x '.join(map(numero, s.medidas))} cm"


def problema_da_planta(e: Elemento, declarada: Secao) -> tuple[str, str] | None:
    planta = Polygon(e.contorno, e.vazios)
    if declarada.forma == "C":
        centro = planta.centroid.coords[0]
        # O círculo chega em trechos retos: os vértices estão nele, os lados não.
        diametro = 2 * max(math.dist(centro, p) for p in e.contorno)
        confere, area = igual(diametro, declarada.medidas[0]), math.pi * declarada.medidas[0] ** 2 / 4
    else:
        confere = all(map(igual, lados(planta), sorted(declarada.medidas)))
        area = math.prod(declarada.medidas)
    # As medidas de fora não distinguem um redondo de um quadrado, nem um retângulo de um L.
    if confere and abs(planta.area - area) <= 0.01 * area:
        return None
    return " x ".join(map(numero, lados(planta))) + " cm", texto(declarada)


def numerados(elementos: list[Elemento], secoes: dict[str, Secao], sem_secao: list[str]) -> dict[str, str]:
    """Elementos que a listagem chama de 0001, 0002…: título no 3D → número na listagem.

    É como o LDF traz o título longo ("PAR. PISCINA 1"; a tabela de áreas mantém o título, cortado). O número não diz
    de quem é, então o par é pela seção; o que o LDF dá só em pontos não tem seção lida e casa com qualquer um."""
    livres = {n for n in [*secoes, *sem_secao] if re.fullmatch(r"\d{4}", n)}
    achados = {}
    for e in elementos:
        if e.nome in secoes or e.nome in sem_secao or e.nome in achados:
            continue
        pares = [n for n in livres if n not in secoes or not problema_da_planta(e, secoes[n])]
        if pares:
            achados[e.nome] = min(pares, key=lambda n: (n not in secoes, n))
            livres.remove(achados[e.nome])
    return achados


class Trecho:
    """Um sólido de viga: medidas de fora em planta (ou da face de cima, na viga inclinada) e altura."""

    def __init__(self, nome: str, secoes: list[Secao], solido: Solido):
        self.nome, self.secoes, self.cunha = nome, secoes, False
        niveis = [p[2] for f in solido.faces for p in f]
        self.z0, self.z1 = min(niveis), max(niveis) + (solido.extrusao or 0)
        if solido.extrusao is not None:
            self.planta = projecao(solido.faces[0])
            self.lados, self.altura = lados(self.planta), solido.extrusao
            return
        # Prisma da viga de rampa: uma face e a paralela a ela.
        self.planta = limpar(unary_union([p for f in solido.faces if (p := projecao(f)).area]))
        self.lados, self.altura, self.cunha = prisma(solido.faces[0], solido.faces[1])

    def tem(self, secao: Secao) -> bool:
        largura, altura = secao.medidas
        return igual(self.altura, altura) and (self.cunha or any(igual(x, largura) for x in self.lados))


def problema_da_viga(e: Elemento, vigas: list[Trecho]) -> tuple[str, str] | None:
    """Cada seção declarada tem de aparecer num trecho, e cada trecho tem de ter uma seção declarada.

    A exceção é a peça de encontro: no cruzamento e no canto o TQS corta a viga no contorno da outra, e a peça vai do
    topo mais alto ao fundo mais baixo das que ali se encostam. Ela é curta e tem o topo e o fundo dessas vigas."""
    trechos = [t for t in vigas if t.nome == e.nome]
    declaradas = " e ".join(map(texto, e.secoes))
    if not e.secoes:
        return None
    for t in trechos:
        if not any(t.tem(s) for s in e.secoes) and not _de_encontro(t, vigas):
            return f"trecho de {numero(t.lados[0])} x {numero(t.altura)} cm", declaradas
    # Viga que só tem peças de encontro também cai aqui: curta não é desculpa para não ter a seção dela.
    for secao in e.secoes:
        if not any(t.tem(secao) and not t.cunha for t in trechos):
            maior = max(trechos, key=lambda t: t.lados[1])
            return f"trecho de {numero(maior.lados[0])} x {numero(maior.altura)} cm", declaradas
    return None


def por_dentro_de(nome: str, vigas: list[Trecho]) -> str | None:
    """A viga que corre pelo mesmo lugar de `nome` e lhe dá a seção: os trechos dela seguem dos dois lados.

    Só para a viga curta, que cabe nas peças de encontro da outra: um trecho comprido tem a seção da própria viga."""
    trechos = [t for t in vigas if t.nome == nome]
    if any(t.lados[1] > ENCONTRO * max((s.medidas[0] for s in t.secoes), default=0) for t in trechos):
        return None
    for outra in sorted({o.nome for o in vigas} - {nome}):
        dela = [o for o in vigas if o.nome == outra and any(o.tem(s) for s in o.secoes)]
        faixa = MultiPolygon([o.planta for o in dela if o.planta.geom_type == "Polygon"]).convex_hull.buffer(FOLGA)
        if dela and all(faixa.covers(t.planta) and any(t.tem(s) for s in dela[0].secoes) for t in trechos):
            return outra
    return None


def _de_encontro(t: Trecho, vigas: list[Trecho]) -> bool:
    nomes = {o.nome for o in vigas if o.planta.distance(t.planta) <= FOLGA}
    # Só os trechos com a seção declarada dão os níveis: uma peça de encontro não explica outra.
    juntas = [o for o in vigas if o.nome in nomes and any(o.tem(s) for s in o.secoes)]
    return (
        t.lados[1] <= ENCONTRO * max((s.medidas[0] for o in juntas for s in o.secoes), default=0)
        and any(igual(t.z0, o.z0) for o in juntas) and any(igual(t.z1, o.z1) for o in juntas)
    )


def face_de_cima(solido: Solido) -> Polygon:
    # As laterais do prisma inclinado também aparecem em planta, estreitas.
    plantas = [(sum(p[2] for p in f) / len(f), projecao(f)) for f in solido.faces]
    maior = max(p.area for _, p in plantas)
    return max((x for x in plantas if x[1].area > maior / 2), key=lambda x: x[0])[1]


def projecao(face: list) -> Polygon:
    pontos = [p[:2] for p in face]
    return Polygon(pontos) if len(set(pontos)) > 2 else Polygon()


def prisma(face: list, paralela: list) -> tuple[tuple[float, float], float, bool]:
    """Lados da face, no plano dela, altura e se é a cunha que o TQS põe na emenda de dois trechos inclinados.

    Na cunha a face é a lateral: a altura é a vertical, e a largura, cortada na emenda, não é a da viga."""
    pontos, outra = np.array(face), np.array(paralela[0])
    a, b, c = pontos[:3]
    x = (b - a) / np.linalg.norm(b - a)
    normal = np.cross(x, c - a)
    normal /= np.linalg.norm(normal)
    y = np.cross(normal, x)
    medidas = lados(Polygon([((p - a) @ x, (p - a) @ y) for p in pontos]))
    if abs(normal[2]) < 0.01:
        return medidas, float(np.ptp(pontos[:, 2])), True
    return medidas, abs(float((outra - a) @ normal)), False


def lados(planta: BaseGeometry) -> tuple[float, float]:
    a, b, c = list(planta.minimum_rotated_rectangle.exterior.coords)[:3]
    return tuple(sorted((math.dist(a, b), math.dist(b, c))))
