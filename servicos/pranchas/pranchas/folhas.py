"""Folha, escala e trechos de uma planta. Modelo em cm, papel em mm.

A janela não gira: um edifício girado ocupa o retângulo reto que o envolve.
"""

from bisect import bisect_left, bisect_right
from dataclasses import dataclass, replace
from math import ceil

import numpy as np
import shapely
from shapely import MultiPolygon, Polygon, box, unary_union

from pranchas.geometria import poligonos
from pranchas.modelo import Elemento, ErroMostravel, Ponto
from pranchas.papel import FOLHAS, MARGEM, MARGEM_ESQUERDA

ORDEM = [("A1", 50), ("A1", 75), ("A1L", 50), ("A1L", 75), ("A0", 50), ("A0", 75), ("A1", 100), ("A1L", 100), ("A0", 100)]
PARA_TRECHOS = ORDEM[:6]
MAXIMO_DE_TRECHOS = 4  # acima disto vale a pena passar para a opção seguinte
PASSO = 10.0  # cm entre as posições de divisa tentadas
RESPIRO = 10.0  # cm entre a divisa e a face de viga ou pilar
AO_LONGO = 3  # a divisa corre dentro da viga quando o pedaço dentro dela passa de tantas larguras
SEM_FIM = 1e7
MAXIMO_ACEITO = 40  # mais trechos que isto é medida ou unidade errada
AVISO_DIVISA = "Não há por onde passar as divisas {} sem cortar pilar ou correr dentro de viga. Confira as divisas dos trechos."
MUITOS_TRECHOS = f"A planta precisaria de mais de {MAXIMO_ACEITO} trechos. Confira as medidas e a unidade do modelo."


@dataclass(frozen=True)
class Reservas:
    """O que a planta não pode ocupar, em mm de papel.

    Quem compõe a folha preenche `notas`, `legenda` e `mapa_chave` com a altura de cada bloco, já com o espaço que o
    separa do vizinho; zero é bloco que não existe. Eles se empilham acima do carimbo, na largura dele. O mapa-chave só
    conta quando a planta é dividida. `titulo` é a faixa do título da vista, no pé da área útil: abaixo da janela
    sempre sobra ao menos essa altura.
    """
    notas: float = 0.0
    legenda: float = 0.0
    mapa_chave: float = 60.0
    titulo: float = 12.0
    cotas: float = 18.0  # em volta do contorno: duas cadeias, a 9 e a 15 mm, e o número da segunda
    carimbo: tuple[float, float] = (179.6, 150.1)  # largura e altura, a partir do canto inferior direito da moldura


@dataclass
class Encaixe:
    folha: str
    escala: int
    janela: tuple[float, float, float, float]  # mm de papel: o contorno mais a faixa das cotas
    centro: Ponto  # cm do modelo no meio da janela


@dataclass
class Trecho:
    numero: int
    total: int
    recorte: Polygon  # retângulo do modelo; os de trechos vizinhos se sobrepõem
    encaixe: Encaixe


def encaixar(contorno: Polygon | MultiPolygon, folha: str, escala: int, *, reservas: Reservas) -> Encaixe | None:
    """Lugar do contorno e das cotas na folha, ou None. O contorno tem de envolver tudo o que será desenhado."""
    if contorno.is_empty:
        raise ErroMostravel("O pavimento não tem viga, laje, pilar nem rampa para desenhar.")
    larg, alt = FOLHAS[folha]
    k, f = 10 / escala, reservas.cotas
    esq, base, dir_, topo = MARGEM_ESQUERDA, MARGEM + reservas.titulo, larg - MARGEM, alt - MARGEM
    # A coluna do carimbo fica no canto inferior direito: a área livre é um L.
    coluna_x = dir_ - reservas.carimbo[0]
    coluna_y = topo - _sobra_na_coluna(folha, reservas)
    x0, y0, x1, y1 = contorno.bounds
    w, h = (x1 - x0) * k + 2 * f, (y1 - y0) * k + 2 * f
    if coluna_y > topo or w > dir_ - esq or h > topo - base:
        return None

    def livre(px: float, py: float) -> bool:
        """Com a janela em (px, py), as cotas não tocam a coluna."""
        qx, qy = x0 + (coluna_x - px - f) / k, y0 + (coluna_y - py - f) / k
        return shapely.distance(contorno, box(qx, qy - SEM_FIM, qx + SEM_FIM, qy)) * k >= f - 1e-6

    # Quanto mais para cima e à esquerda, mais longe da coluna: se ali não couber, não cabe em lugar nenhum.
    canto = esq, topo - h
    if not livre(*canto):
        return None
    if w <= coluna_x - esq:
        lugar = (esq + coluna_x - w) / 2, (base + topo - h) / 2
    elif h <= topo - coluna_y:
        lugar = (esq + dir_ - w) / 2, (coluna_y + topo - h) / 2
    else:
        # O mais perto do meio da folha que não toca a coluna.
        meio = (esq + dir_ - w) / 2, (base + topo - h) / 2
        lugar, passo = canto, 0.5
        t = 0.0
        while passo > 0.001:
            px, py = (c + (m - c) * (t + passo) for c, m in zip(canto, meio))
            if livre(px, py):
                t, lugar = t + passo, (px, py)
            passo /= 2
    px, py = lugar
    return Encaixe(folha, escala, (px, py, px + w, py + h), ((x0 + x1) / 2, (y0 + y1) / 2))


def _sobra_na_coluna(folha: str, reservas: Reservas) -> float:
    """Altura livre acima da legenda, em mm; negativa quando a pilha não cabe na folha."""
    return FOLHAS[folha][1] - 2 * MARGEM - reservas.carimbo[1] - reservas.notas - reservas.legenda


def escolher(
    contorno: Polygon | MultiPolygon, *, reservas: Reservas, preferida: tuple[str, int] | None = None,
    elementos: list[Elemento] = (),
) -> tuple[Encaixe | list[Trecho], str | None]:
    """A primeira folha da ordem em que a planta cabe, ou os trechos; e o aviso para o engenheiro, se houver.

    `elementos` são os desenhados na planta. Sem eles a divisão não desvia de viga e pilar nem garante elemento inteiro.
    """
    if preferida and (encaixe := encaixar(contorno, *preferida, reservas=reservas)):
        return encaixe, None
    aviso = None
    for opcao in ORDEM:
        if achado := encaixar(contorno, *opcao, reservas=reservas):
            usada = "Foi usada a {} em 1:{}.".format(*opcao)
            break
    else:
        achado, aviso = _dividir(contorno, elementos, reservas)
        e = achado[0].encaixe
        usada = f"Ela foi dividida em {len(achado)} trechos, na {e.folha} em 1:{e.escala}."
    if preferida:
        folha, escala = preferida
        if _sobra_na_coluna(folha, reservas) < 0:
            nao_coube = f"As notas e a legenda não cabem na folha {folha}, que foi escolhida para a planta. {usada}"
        else:
            nao_coube = f"A planta com as cotas não cabe na folha {folha} em 1:{escala}, que foi escolhida para ela. {usada}"
        aviso = f"{nao_coube} {aviso}" if aviso else nao_coube
    return achado, aviso


# --- trechos

def _dividir(contorno, elementos, reservas) -> tuple[list[Trecho], str | None]:
    reservas = replace(reservas, legenda=reservas.legenda + reservas.mapa_chave)
    if max(_sobra_na_coluna(folha, reservas) for folha in FOLHAS) < 0:
        raise ErroMostravel("As notas e a legenda são altas demais para a coluna acima do carimbo. Reduza as notas desta prancha.")
    x0, y0, x1, y1 = contorno.bounds
    larg, alt = FOLHAS["A0"]
    if ceil((x1 - x0) / (larg * 7.5)) * ceil((y1 - y0) / (alt * 7.5)) > MAXIMO_ACEITO:  # nem na A0 em 1:75
        raise ErroMostravel(MUITOS_TRECHOS)
    obstaculos = _obstaculos(elementos)
    caixas = np.array([Polygon(e.contorno).bounds for e in elementos]).reshape(-1, 4)
    xs, todos_x = (_posicoes(x0, x1, y0, y1, True, o) for o in (obstaculos, None))
    ys, todos_y = (_posicoes(y0, y1, x0, x1, False, o) for o in (obstaculos, None))
    # Só solta a direção que não tem saída: a outra continua desviando de viga e pilar.
    for posicoes_x, posicoes_y, forcadas in (
        (xs, ys, None), (xs, todos_y, "horizontais"), (todos_x, ys, "verticais"), (todos_x, todos_y, "verticais e horizontais"),
    ):
        melhor = None
        for opcao in PARA_TRECHOS:
            encaixes = _grade(contorno, caixas, opcao, reservas, posicoes_x, posicoes_y)
            if encaixes and (melhor is None or len(encaixes) < len(melhor)):
                melhor = encaixes
            if encaixes and len(encaixes) <= MAXIMO_DE_TRECHOS:
                break
        if melhor and len(melhor) > MAXIMO_ACEITO:
            raise ErroMostravel(MUITOS_TRECHOS)
        if melhor:
            trechos = [Trecho(i, len(melhor), recorte, e) for i, (recorte, e) in enumerate(melhor, 1)]
            return trechos, forcadas and AVISO_DIVISA.format(forcadas)
    raise ErroMostravel("A planta não cabe em nenhuma folha, nem dividida em trechos. Confira as medidas do pavimento.")


def _obstaculos(elementos):
    """Vigas e pilares com o respiro, e quanto da divisa pode passar por dentro de cada um."""
    pecas = [e for e in elementos if e.tipo in ("viga", "pilar")]
    formas = shapely.buffer([Polygon(e.contorno) for e in pecas], RESPIRO, join_style="mitre") if pecas else np.array([])
    # Largura média da peça comprida. A viga pode ser atravessada; o pilar, não.
    largura = 2 * shapely.area(formas) / np.maximum(shapely.length(formas), 1e-9)
    return formas, np.where([e.tipo == "viga" for e in pecas], AO_LONGO * largura, 0.0)


def _posicoes(a: float, b: float, c: float, d: float, vertical: bool, obstaculos) -> list[float]:
    """Onde a divisa pode passar entre `a` e `b`; ela vai de `c` a `d`."""
    pos = np.arange(a + PASSO, b, PASSO)
    if obstaculos is None or not len(obstaculos[0]) or not len(pos):
        return pos.tolist()
    formas, limite = obstaculos
    # Peça mais curta que o limite no sentido da divisa só pode ser atravessada.
    x0, y0, x1, y1 = shapely.bounds(formas).T
    conta = (y1 - y0 if vertical else x1 - x0) > limite
    formas, limite = formas[conta], limite[conta]
    pontas = [[(p, c), (p, d)] if vertical else [(c, p), (d, p)] for p in pos]
    retas = shapely.linestrings(pontas)
    i, j = shapely.STRtree(formas).query(retas, predicate="intersects")
    ruim = limite[j] == 0
    ruim[~ruim] = shapely.length(shapely.intersection(retas[i[~ruim]], formas[j[~ruim]])) > limite[j[~ruim]]
    return np.delete(pos, np.unique(i[ruim])).tolist()


def _grade(contorno, caixas, opcao, reservas, xs, ys) -> list[tuple[Polygon, Encaixe]] | None:
    """Divide em linhas e colunas e devolve, em ordem de leitura, os trechos que têm desenho."""
    cheio = unary_union([Polygon(p.exterior) for p in poligonos(contorno)])  # vazio interno não muda o encaixe
    x0, y0, x1, y1 = contorno.bounds
    larg, alt = FOLHAS[opcao[0]]
    altura_util = (alt - 2 * MARGEM - reservas.titulo - 2 * reservas.cotas) * opcao[1] / 10
    largura_util = (larg - MARGEM_ESQUERDA - MARGEM - 2 * reservas.cotas) * opcao[1] / 10
    # Peça maior que a folha inteira sai em pedaços, um em cada trecho.
    caixas = caixas[(caixas[:, 2] - caixas[:, 0] <= largura_util) & (caixas[:, 3] - caixas[:, 1] <= altura_util)]
    cx, cy = (caixas[:, 0] + caixas[:, 2]) / 2, (caixas[:, 1] + caixas[:, 3]) / 2

    def centros_em(xa, ya, xb, yb):
        return (cx >= xa) & (cx < xb) & (cy >= ya) & (cy < yb)

    def recorte(xa, ya, xb, yb):
        """A célula, estendida até cobrir por inteiro os elementos com centro nela e parar numa posição de divisa."""
        cantos = np.vstack([caixas[centros_em(xa, ya, xb, yb)], [xa, ya, xb, yb]])
        (xa, ya), (xb, yb) = cantos[:, :2].min(axis=0).tolist(), cantos[:, 2:].max(axis=0).tolist()
        return box(_antes(xs, xa, x0), _antes(ys, ya, y0), _depois(xs, xb, x1), _depois(ys, yb, y1))

    def tem_desenho(xa, ya, xb, yb):
        # O centro de uma peça em L pode cair onde não há desenho.
        return shapely.area(shapely.clip_by_rect(contorno, xa, ya, xb, yb)) >= 1 or centros_em(xa, ya, xb, yb).any()

    def encaixe(area):
        return encaixar(shapely.clip_by_rect(cheio, *area.bounds), *opcao, reservas=reservas)

    def linha_cabe(ya, yb):
        pedaco = shapely.clip_by_rect(cheio, *recorte(x0, ya, x1, yb).bounds)
        return pedaco.is_empty or pedaco.bounds[3] - pedaco.bounds[1] <= altura_util

    def coluna_cabe(xa, xb):
        return all(not tem_desenho(xa, ya, xb, yb) or encaixe(recorte(xa, ya, xb, yb)) for ya, yb in linhas)

    melhor = None
    minimo = _cortar(y0, y1, ys, linha_cabe)
    # Uma linha a mais pode render menos trechos: a mais baixa passa por cima da coluna do carimbo.
    for cortes_y in (minimo, minimo and _cortar(y0, y1, ys, linha_cabe, len(minimo))):
        if cortes_y is None:
            continue
        linhas = list(zip(cortes_y, cortes_y[1:]))[::-1]
        cortes_x = _cortar(x0, x1, xs, coluna_cabe)
        if cortes_x is None:
            continue
        areas = [recorte(xa, ya, xb, yb) for ya, yb in linhas for xa, xb in zip(cortes_x, cortes_x[1:])
                 if tem_desenho(xa, ya, xb, yb)]
        trechos = [(area, encaixe(area)) for area in areas]
        if melhor is None or len(trechos) < len(melhor):
            melhor = trechos
    return melhor


def _antes(posicoes: list[float], v: float, borda: float) -> float:
    i = bisect_right(posicoes, v)
    return posicoes[i - 1] if i else borda


def _depois(posicoes: list[float], v: float, borda: float) -> float:
    i = bisect_left(posicoes, v)
    return posicoes[i] if i < len(posicoes) else borda


def _cortar(a: float, b: float, posicoes: list[float], cabe, partes: int | None = None) -> list[float] | None:
    """Pontos [a, …, b] do menor número de faixas que cabem (ou de `partes`), as mais iguais possíveis."""
    # Do fim para o começo: até onde dá para começar com 1, 2, 3… faixas pela frente.
    todas = [a, *posicoes]
    inicio = [b]
    while inicio[-1] > a:
        antes = todas[:bisect_left(todas, inicio[-1])]
        i = bisect_left(antes, True, key=lambda p: cabe(p, inicio[-1]))
        if i == len(antes):
            return None
        inicio.append(antes[i])
    partes = partes or len(inicio) - 1
    pontos = [a]
    for faltam in range(partes - 1, 0, -1):
        minimo = inicio[faltam] if faltam < len(inicio) else a
        alvo = pontos[-1] + (b - pontos[-1]) / (faltam + 1)
        opcoes = [p for p in posicoes if p > pontos[-1] and p >= minimo]
        opcoes = opcoes[:bisect_left(opcoes, True, key=lambda p: not cabe(pontos[-1], p))]
        if not opcoes:
            return None
        pontos.append(min(opcoes, key=lambda p: abs(p - alvo)))
    return [*pontos, b]
