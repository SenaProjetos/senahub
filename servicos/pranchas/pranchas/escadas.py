"""Degraus, lances e área das escadas do 3D. Comprimentos em cm, áreas em m²."""

from shapely import LineString, Polygon, unary_union

from pranchas.geometria import FOLGA, limpar
from pranchas.modelo import Elemento, Solido
from pranchas.secoes import MEDIDA, igual, lados, numero, projecao

# Fração de degrau que a área do 3D pode ter a mais ou a menos: os lances dele têm degraus inteiros, e o traçado não.
# Medido em 56 modelos: de -0,61 a +0,27.
SOBRA = 2 / 3
LARGURA = 0.6  # cm: a largura do lance torto em planta, medida na perpendicular, difere da traçada em até 0,56


def problema_da_escada(escadas: list[Elemento], area: float, larguras: list[float]) -> tuple[str, str] | None:
    """`area` e `larguras` são da listagem: a soma de lances e patamares e a largura de cada lance.

    O 3D traz a mais, em parte dos lances, o degrau de chegada embutido na laje ou na viga: até um por lance. Um degrau
    acrescentado de verdade não se distingue dele."""
    degraus = [
        limpar(unary_union([projecao(f) for f in s.faces])) for e in escadas for s in e.solidos if s.extrusao is None
    ]
    no_3d = sum(Polygon(e.contorno, e.vazios).area for e in escadas) / 1e4
    if not degraus or not larguras:
        confere, falta, excesso = True, 0.01 * area + 0.005, 0.01 * area + 0.005
    else:
        # O primeiro e o último degrau podem vir cortados: a largura é a de um degrau inteiro.
        medidas = [lados(d) for d in degraus]
        confere = all(any(abs(x - largura) <= LARGURA for m in medidas for x in m) for largura in larguras)
        confere = confere and all(min(m) <= max(larguras) and max(m) <= max(larguras) + LARGURA for m in medidas)
        degrau = max(d.area for d in degraus) / 1e4
        falta, excesso = SOBRA * degrau, (len(larguras) + SOBRA) * degrau
    if confere and -falta <= no_3d - area <= excesso:
        return None
    no_texto = f"{no_3d:.2f} m²".replace(".", ","), f"{area:.2f} m²".replace(".", ",")
    if confere:
        return no_texto
    das_medidas = " e ".join(numero(x) for x in sorted({round(max(lados(d)), 1) for d in degraus}))
    return f"{no_texto[0]}, degraus de {das_medidas} cm", (
        f"{no_texto[1]}, lances de {' e '.join(numero(x) for x in sorted(set(larguras)))} cm")


def lances(solidos: list[Solido], lajes: list[Solido]) -> list[list[float]]:
    """Os espelhos de cada lance. Degrau é sólido por faces; patamar é laje e separa os lances."""
    patamares = [(projecao(s.faces[0]), s.faces[0][0][2], s.extrusao) for s in [*solidos, *lajes] if s.extrusao]
    degraus = []
    for s in solidos:
        niveis = [f for f in s.faces if len({p[2] for p in f}) == 1]
        if s.extrusao is not None or not niveis:
            continue
        planta, topo = projecao(max(niveis, key=lambda f: f[0][2])), max(f[0][2] for f in niveis)
        # O último degrau do lance fica escondido debaixo do patamar: quem se pisa é o patamar.
        for outra, base, altura in patamares:
            if igual(base, topo) and outra.intersection(planta).area > planta.area / 2:
                topo = base + altura
                break
        degraus.append((planta, topo))

    lances: list[tuple[set[int], list[float]]] = []
    for i, (planta, topo) in enumerate(degraus):
        for k in range(i):
            outra, topo_dela = degraus[k]
            # Um degrau encosta no seguinte pela largura toda; no lance ao lado, só pelo piso.
            if encosto(planta, outra) < max(lados(planta)[1], lados(outra)[1]) / 2:
                continue
            espelho = round(abs(topo - topo_dela), 2)
            juntos = [x for x in lances if x[0] & {i, k}]
            lances = [x for x in lances if x not in juntos]
            lances.append(({i, k}.union(*(x[0] for x in juntos)), [espelho, *(h for x in juntos for h in x[1])]))
    return [espelhos for _, lance in lances if (espelhos := [h for h in lance if h > MEDIDA])]


def encosto(a: Polygon, b: Polygon) -> float:
    if a.distance(b) > FOLGA:
        return 0.0
    perto, pontos = b.buffer(FOLGA), a.exterior.coords
    return max(LineString(lado).intersection(perto).length for lado in zip(pontos, pontos[1:]))
