"""Onde ficam os rótulos da planta: entre vários lugares possíveis, o que menos cobre o que já está desenhado.

Só contas: quem desenha é `planta.py`. Comprimentos em cm; `u` é o que 1 mm de papel vale no modelo. O custo de um
lugar está em mm: o afastamento do lugar natural mais o que o texto cobre.
"""

import math
from dataclasses import dataclass, field

import numpy as np
import shapely
from shapely import LineString, Point, Polygon, affinity, box
from shapely.geometry.base import BaseGeometry

from pranchas.modelo import Ponto
from pranchas.papel import largura_do_texto
from pranchas.vistas.cotas import de_leitura

NOME_PILAR, NOME_VIGA, NOME_LAJE, SECAO, DETALHE = 2.5, 2.2, 2.8, 1.8, 2.0  # mm de altura
SOBRE_TEXTO, SOBRE_LINHA = 12.0, 4.0  # custo de cada mm² de outro texto ou pilar e de cada mm de linha cobertos
FORA = 1e6
CHAMADA = 12.0  # custo de sair do lugar natural e puxar uma linha de chamada


@dataclass
class Texto:
    t: str
    p: Ponto  # o centro
    h: float
    giro: float = 0.0
    layer: str = "GER-TEXTO"

    def caixa(self) -> Polygon:
        larg = largura_do_texto(self.t, self.h)
        reta = box(self.p[0] - larg / 2, self.p[1] - self.h * 0.62, self.p[0] + larg / 2, self.p[1] + self.h * 0.62)
        return affinity.rotate(reta, self.giro, origin=self.p) if self.giro else reta


@dataclass
class Lugar:
    textos: list[Texto]
    custo: float
    chamada: LineString | None = None


@dataclass
class Ocupado:
    """O que já está na planta. `zona` é onde pode haver texto."""
    u: float
    zona: BaseGeometry
    linhas: list[LineString] = field(default_factory=list)  # um segmento por item
    formas: list[BaseGeometry] = field(default_factory=list)  # textos, pilares e setas

    def __post_init__(self):
        self._segmentos = np.array(self.linhas, dtype=object)
        self._arvore = shapely.STRtree(self._segmentos)

    def ocupar(self, *formas: BaseGeometry):
        self.formas += formas

    def custos(self, lugares: list[Lugar]) -> list[tuple[float, float]]:
        """(custo total, quanto dele é por cobrir alguma coisa) de cada lugar."""
        caixas, dono = [], []
        for i, l in enumerate(lugares):
            for t in l.textos:
                caixas.append(t.caixa())
                dono.append(i)
        caixas = np.array(caixas)
        cobre = np.zeros(len(caixas))
        a, b = self._arvore.query(caixas, predicate="intersects")
        if len(a):
            np.add.at(cobre, a, shapely.length(shapely.intersection(caixas[a], self._segmentos[b])) * SOBRE_LINHA / self.u)
        formas = self._perto(caixas)
        if len(formas):
            i, j = np.nonzero(shapely.intersects(caixas[:, None], formas[None, :]))
            area = shapely.area(shapely.intersection(caixas[i], formas[j]))
            np.add.at(cobre, i, area * SOBRE_TEXTO / self.u ** 2)
        cobre[~shapely.covers(self.zona, caixas)] += FORA
        total = np.zeros(len(lugares))
        np.add.at(total, dono, cobre)
        for i, l in enumerate(lugares):
            if l.chamada is not None and len(formas):
                # A linha de chamada pode cruzar linha, mas não outro texto nem pilar.
                total[i] += 8 * int(shapely.intersects(formas, l.chamada).sum())
        return [(round(l.custo + c, 3), round(float(c), 3)) for l, c in zip(lugares, total)]

    def _perto(self, caixas) -> np.ndarray:
        if not self.formas:
            return np.array([])
        x0, y0, x1, y1 = shapely.total_bounds(caixas)
        formas = np.array(self.formas)
        limites = shapely.bounds(formas)
        return formas[(limites[:, 0] <= x1) & (limites[:, 2] >= x0) & (limites[:, 1] <= y1) & (limites[:, 3] >= y0)]

    def melhor(self, *familias) -> Lugar:
        """O melhor lugar da primeira família que tem um sem cobrir nada; senão, o melhor de todas.

        Cada família é uma função, para que os lugares piores só sejam calculados quando fazem falta."""
        achados = []
        for familia in familias:
            lugares = familia()
            if not lugares:
                continue
            custos = self.custos(lugares)
            k = min(range(len(lugares)), key=lambda i: custos[i][0])
            achados.append((custos[k][0], lugares[k]))
            if custos[k][1] < 1:
                break
        return min(achados, key=lambda x: x[0])[1]

    def melhor_seta(self, lugares: list[tuple[Polygon, LineString, float]]) -> LineString:
        """A reta que menos cobre: `lugares` são (área que a seta ocupa, reta, custo)."""
        areas = np.array([a for a, *_ in lugares])
        custos = np.array([c for *_, c in lugares])
        a, b = self._arvore.query(areas, predicate="intersects")
        if len(a):
            np.add.at(custos, a, shapely.length(shapely.intersection(areas[a], self._segmentos[b])) * SOBRE_LINHA / self.u)
        formas = self._perto(areas)
        if len(formas):
            i, j = np.nonzero(shapely.intersects(areas[:, None], formas[None, :]))
            np.add.at(custos, i, shapely.area(shapely.intersection(areas[i], formas[j])) * SOBRE_TEXTO / self.u ** 2)
        return lugares[int(np.argmin(custos.round(3)))][1]

    def colocar(self, lugar: Lugar):
        self.ocupar(*(t.caixa().buffer(0.35 * self.u) for t in lugar.textos))
        if lugar.chamada is not None:
            self.ocupar(lugar.chamada.buffer(0.2 * self.u))


def pilar(nome: str, secao: str, forma: Polygon, u: float) -> list[Lugar]:
    x0, y0, x1, y1 = forma.bounds
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    larg = max(largura_do_texto(nome, NOME_PILAR * u), largura_do_texto(secao, SECAO * u))
    lugares = []
    for extra in (0, 1.5, 3, 5, 8):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            x = cx + dx * ((x1 - x0) / 2 + larg / 2 + (1 + extra) * u)
            y = cy + dy * ((y1 - y0) / 2 + (3.1 + extra) * u)
            lugares.append(Lugar(_pilha([(nome, NOME_PILAR), (secao, SECAO)], (x, y), u),
                                 extra * 1.5 + (0.6 if dx and dy else 0)))
    return lugares


def _pilha(linhas: list[tuple[str, float]], centro: Ponto, u: float) -> list[Texto]:
    """Linhas centradas uma embaixo da outra; a primeira é o nome."""
    vao = 0.8
    altura = sum(h for _, h in linhas) + vao * (len(linhas) - 1)
    y, textos = centro[1] + altura / 2 * u, []
    for i, (t, h) in enumerate(linhas):
        textos.append(Texto(t, (centro[0], y - h / 2 * u), h * u, 0, "GER-TEXTO" if i else "GER-TITULO"))
        y -= (h + vao) * u
    return textos


@dataclass
class Eixo:
    """Trecho reto de viga: a reta do meio, de `a` a `b`, e a largura."""
    a: Ponto
    b: Ponto
    largura: float

    @property
    def comprimento(self) -> float:
        return math.dist(self.a, self.b)


def viga(texto: str, eixo: Eixo, u: float) -> list[Lugar]:
    """Ao longo do eixo, encostado na face; dentro da viga, se ela for larga."""
    c = eixo.comprimento
    d = ((eixo.b[0] - eixo.a[0]) / c, (eixo.b[1] - eixo.a[1]) / c)
    n = (-d[1], d[0])
    giro = de_leitura(math.degrees(math.atan2(d[1], d[0])) - 5) + 5  # quase em pé se lê da direita, para os dois lados
    larg = largura_do_texto(texto, NOME_VIGA * u)
    livre = max(0.0, c - larg)
    passos = max(4, min(40, int(livre / (3 * u)) // 2 * 2))
    afastamentos = [(s * (eixo.largura / 2 + (1.9 + x) * u), x) for x in (0, 2.6) for s in (1, -1)]
    if eixo.largura >= 1.6 * NOME_VIGA * u:
        afastamentos.append((0, 1.5))
    lugares = []
    for k in range(passos + 1):
        f = k / passos - 0.5
        for lado, x in afastamentos:
            t = c / 2 + f * livre
            p = (eixo.a[0] + d[0] * t + n[0] * lado, eixo.a[1] + d[1] * t + n[1] * lado)
            lugares.append(Lugar([Texto(texto, p, NOME_VIGA * u, giro)],
                                 x * 2.5 + abs(f) * 10 + max(0.0, larg - c) / u))
    return lugares


def laje(linhas: list[str], forma: Polygon, u: float) -> list[Lugar]:
    """Nome em cima e os dados embaixo, dentro da laje."""
    alturas = [(linhas[0], NOME_LAJE), *((t, DETALHE) for t in linhas[1:])]
    larg = max(largura_do_texto(t, h * u) for t, h in alturas)
    alt = (sum(h for _, h in alturas) + 0.8 * (len(alturas) - 1)) * u
    return [Lugar(_pilha(alturas, p, u), d) for p, d in _pontos(forma, larg, alt, u)]


def laje_estreita(linhas: list[str], forma: Polygon, giro: float, u: float) -> list[Lugar]:
    """Tudo numa linha só, menor, no sentido do comprimento da laje ou na horizontal."""
    t = "  ".join(linhas)
    larg, lugares = largura_do_texto(t, DETALHE * u), []
    for g in sorted({0.0, round(de_leitura(giro), 6)}, key=abs):
        r = math.radians(g)
        w = larg * abs(math.cos(r)) + DETALHE * u * abs(math.sin(r))
        h = larg * abs(math.sin(r)) + DETALHE * u * abs(math.cos(r))
        lugares += [Lugar([Texto(t, p, DETALHE * u, g)], 4 + d) for p, d in _pontos(forma, w, h, u)]
    return lugares


def _pontos(forma: Polygon, larg: float, alt: float, u: float) -> list[tuple[Ponto, float]]:
    """Centros para um texto que cabe inteiro na forma, com a distância ao meio dela em mm (contada pela metade)."""
    x0, y0, x1, y1 = forma.bounds
    centro = forma.centroid if forma.contains(forma.centroid) else forma.representative_point()
    nx, ny = (max(6, min(24, int(v / (2.5 * u)))) for v in (x1 - x0, y1 - y0))
    xs = [centro.x, *(x0 + (x1 - x0) * i / nx for i in range(1, nx))]
    ys = [centro.y, *(y0 + (y1 - y0) * i / ny for i in range(1, ny))]
    pontos = [(x, y) for x in xs for y in ys]
    caixas = shapely.box(*np.array([(x - larg / 2, y - alt / 2, x + larg / 2, y + alt / 2) for x, y in pontos]).T)
    cabe = shapely.covers(forma, caixas)
    return [(p, 0.5 * math.dist(p, (centro.x, centro.y)) / u) for p, ok in zip(pontos, cabe) if ok]


def chamada(texto: str, alvo: Ponto, u: float, h: float = DETALHE, custo: float = CHAMADA) -> list[Lugar]:
    """Texto horizontal afastado do alvo, com uma linha até ele."""
    larg = largura_do_texto(texto, h * u)
    lugares = []
    for r in (7, 10, 14, 19, 25, 32, 40):
        for k in range(24):
            g = math.radians(15 * k + 7.5)
            x, y = alvo[0] + r * u * math.cos(g), alvo[1] + r * u * math.sin(g)
            lado = 1 if math.cos(g) > 0 else -1
            meio = (x + lado * (larg / 2 + 0.8 * u), y)
            lugares.append(Lugar([Texto(texto, meio, h * u)], custo + r / 2, LineString([alvo, (x, y)])))
    return lugares


def ponto_da_chamada(forma: Polygon, cotas: list[BaseGeometry]) -> Ponto:
    """Um ponto dentro da peça, longe das bordas e, se der, das cotas."""
    p = shapely.maximum_inscribed_circle(forma).coords[0]
    livre = forma.difference(shapely.unary_union(cotas)) if cotas else forma
    if not livre.is_empty and not livre.contains(Point(p)):
        maior = max(shapely.get_parts(livre), key=lambda g: round(g.area))
        p = shapely.maximum_inscribed_circle(maior).coords[0]
    return p


def seta(giro: float, forma: Polygon, perto_de: Ponto, u: float) -> list[tuple[Polygon, LineString, float]]:
    """Lugares para a seta das vigotas: a área que ela ocupa, a reta de ponta a ponta e o custo."""
    g = math.radians(de_leitura(giro))
    d = (math.cos(g), math.sin(g))
    lugares = []
    for metade in (9, 6, 4, 2.5):
        for r in (5.5, 7, 9, 12, 16, 21):
            for k in range(16):
                a = math.tau * k / 16
                x, y = perto_de[0] + r * u * math.cos(a), perto_de[1] + r * u * math.sin(a)
                reta = LineString([(x - d[0] * metade * u, y - d[1] * metade * u), (x + d[0] * metade * u, y + d[1] * metade * u)])
                if forma.covers(reta):
                    lugares.append((reta.buffer(1.1 * u, cap_style="flat"), reta, r / 2 + (9 - metade) * 1.5))
    return lugares
