"""Contas de geometria em planta usadas pela montagem e pelas vistas. Comprimentos em cm."""

import math

from shapely import LineString, MultiPolygon, Polygon, unary_union

from pranchas.modelo import Modelo

NO_CONTORNO = ("laje", "viga", "pilar", "rampa")
FOLGA = 0.7  # o que `limpar` fecha


def limpar(g, b: float = 0.35):
    """Fecha as frestas de até 2·b que sobram entre peças vizinhas, sem mexer nos cantos."""
    # O limite alto mantém a ponta dos cantos agudos (o padrão, 5, cortaria abaixo de 23°).
    fechado = g.buffer(b, join_style="mitre", mitre_limit=50).buffer(-b, join_style="mitre", mitre_limit=50)
    # normalize() começa o anel num canto de verdade: simplify() não tira o ponto inicial.
    return fechado.normalize().simplify(0.01)


def poligonos(g) -> list[Polygon]:
    return [] if g.is_empty else _partes(g, ("Polygon",))


def linhas(g) -> list[LineString]:
    return [] if g.is_empty else _partes(g, ("LineString", "LinearRing"))


def _partes(g, tipos: tuple[str, ...]) -> list:
    if g.geom_type in tipos:
        return [g]
    return [parte for filho in getattr(g, "geoms", []) for parte in _partes(filho, tipos)]


def eixo(p: Polygon) -> tuple[float, float]:
    """Direção (graus, de 0 a 180) e comprimento do lado maior do menor retângulo que envolve a peça."""
    v = list(p.minimum_rotated_rectangle.exterior.coords)
    a, b = (v[0], v[1]) if math.dist(v[0], v[1]) >= math.dist(v[1], v[2]) else (v[1], v[2])
    graus = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) % 180
    # Ruído de cálculo na horizontal não pode virar 180.
    return (0.0 if 180 - graus < 1e-6 else graus), math.dist(a, b)


def contorno_pavimento(m: Modelo, pavimento: str) -> Polygon | MultiPolygon:
    """Lajes, vigas, pilares e rampas do pavimento, unidos. Vazio se o pavimento não tem nenhum deles."""
    return limpar(unary_union([
        Polygon(e.contorno, e.vazios) for e in m.elementos if e.pavimento == pavimento and e.tipo in NO_CONTORNO
    ]))
