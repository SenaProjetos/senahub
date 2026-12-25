"""Onde ficam as cotas da planta. Só contas: quem desenha é `planta.py`. Comprimentos em cm.

As contas de cada direção são feitas com a planta girada até a cadeia ficar na horizontal, por isso um edifício
girado recebe as mesmas cotas do reto. `u` é o que 1 mm de papel vale no modelo.
"""

import math
from collections import Counter
from dataclasses import dataclass

import numpy as np
import shapely
from shapely import LineString, Point, Polygon, affinity, box, unary_union
from shapely.geometry.base import BaseGeometry

from pranchas.geometria import poligonos
from pranchas.modelo import Ponto
from pranchas.papel import largura_do_texto

ALVO = 9000.0  # cm²: laje a partir de 0,9 m² tem de sair cotada nas duas direções
APOIO = 75.0  # largura máxima de um apoio dentro da cadeia; acima disto a reta corre ao longo da viga
PARALELAS = 2.0  # graus
FRACOES = (0.25, 0.75, 0.18, 0.82, 0.32, 0.68, 0.4, 0.6, 0.12, 0.88, 0.5)
AFASTAMENTOS = ((9, 15), (6, 11), (5, 9.3))  # mm da face até a cadeia dos pilares e até o total; os menores, em contorno recortado
FAIXA = 160.0  # profundidade em que um pilar é da face
ALTURA = 1.8  # mm do número
LADO_DE_ARCO = 45.0
VAZIO_MINIMO = 0.6  # cota menor que isto é imprecisão do modelo


@dataclass
class Painel:
    """Laje, ou vão entre vigas no pavimento sem laje."""
    nome: str
    forma: Polygon


@dataclass
class Cota:
    id: str
    a: Ponto
    b: Ponto
    afastamento: float = 0.0  # da linha de cota até a e b, positivo à esquerda de quem vai de a para b
    passo: float = 0.0  # do meio da linha até o número, no sentido de b

    def __post_init__(self):
        # O número acompanha o sentido de a para b: só este sentido se lê de baixo ou da direita da folha.
        graus = math.degrees(math.atan2(self.b[1] - self.a[1], self.b[0] - self.a[0]))
        if not -89.99 < graus < 90.01:
            self.a, self.b, self.afastamento, self.passo = self.b, self.a, -self.afastamento, -self.passo

    @property
    def linha(self) -> LineString:
        n = _normal(self.a, self.b)
        return LineString([(p[0] + n[0] * self.afastamento, p[1] + n[1] * self.afastamento) for p in (self.a, self.b)])

    @property
    def chamadas(self) -> list[LineString]:
        """As linhas de a e b até a linha de cota."""
        if not self.afastamento:
            return []
        return [LineString([p, q]) for p, q in zip((self.a, self.b), self.linha.coords)]

    def numero(self, u: float) -> Polygon:
        """O retângulo do número, em cima da linha."""
        larg = self.largura(u)
        giro = de_leitura(math.degrees(math.atan2(self.b[1] - self.a[1], self.b[0] - self.a[0])))
        meio = self.linha.interpolate(0.5, normalized=True)
        cima = affinity.translate(box(-larg / 2, 0.5 * u, larg / 2, (0.5 + ALTURA) * u), meio.x + self.passo, meio.y)
        return affinity.rotate(cima, giro, origin=meio)

    def largura(self, u: float) -> float:
        return largura_do_texto(f"{round(math.dist(self.a, self.b) * 2) / 2:g}", ALTURA * u)


def ao_lado(cotas: list[Cota], u: float) -> list[Cota]:
    """Na cota estreita demais para o número, passa ele para cima da vizinha comprida, ou para fora da ponta da cadeia."""
    cabe = [c.linha.length - c.largura(u) for c in cotas]
    for i, c in enumerate(cotas):
        if cabe[i] > 0.4 * u:
            continue
        fora = c.linha.length / 2 + c.largura(u) / 2 + 0.7 * u
        for j in (i - 1, i + 1):
            if 0 <= j < len(cotas):
                livre = cabe[j] / 2 > c.largura(u) + 2 * u
                outra = cotas[j]
            else:
                livre, outra = True, None
            if livre:
                # As pontas de uma cadeia estão todas no mesmo sentido.
                sentido = 1 if (j > i) == _cresce(cotas) else -1
                c.passo = sentido * fora
                if outra is not None:
                    break
    return cotas


def _cresce(cotas: list[Cota]) -> bool:
    return len(cotas) == 1 or math.dist(cotas[0].b, cotas[1].a) < math.dist(cotas[0].a, cotas[1].b)


def de_leitura(graus: float) -> float:
    """O mesmo giro, com o texto legível de baixo ou da direita da folha."""
    g = (graus + 90) % 180 - 90
    return 90.0 if abs(g + 90) < 0.01 else g


def _normal(a: Ponto, b: Ponto) -> Ponto:
    d = math.dist(a, b)
    return -(b[1] - a[1]) / d, (b[0] - a[0]) / d


def arestas(forma: Polygon) -> list[tuple[Ponto, Ponto, float, float]]:
    """(a, b, comprimento, direção em graus) dos lados, com os de mesma reta emendados."""
    v = list(forma.simplify(0.2).exterior.coords)
    return [(a, b, math.dist(a, b), math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) % 180)
            for a, b in zip(v, v[1:]) if a != b]


def entre(a: float, b: float, volta: float) -> float:
    """Diferença entre duas direções que se repetem a cada `volta` graus."""
    d = abs(a - b) % volta
    return min(d, volta - d)


def direcoes(formas: list[Polygon]) -> list[float]:
    """Direções das peças, de 0 a 90, da que soma mais comprimento para a que soma menos. A principal é a primeira."""
    somas: Counter[float] = Counter()
    for f in formas:
        *_, comprimento, graus = max(arestas(f), key=lambda x: round(x[2], 1))
        somas[round(graus, 1) % 90] += comprimento
    exatas = {}  # a direção sem arredondar, da peça mais comprida
    for f in sorted(formas, key=lambda f: round(f.length)):
        graus = max(arestas(f), key=lambda x: round(x[2], 1))[3]
        exatas[round(graus, 1) % 90] = graus % 90
    grupos: list[list[float]] = []  # [direção, comprimento]
    # As de quase a mesma direção ficam com a da maioria, que é a do edifício.
    for graus, comprimento in sorted(((exatas[g], c) for g, c in somas.items()), key=lambda x: (-round(x[1]), x[0])):
        perto = [g for g in grupos if entre(g[0], graus, 90) <= PARALELAS]
        if perto:
            perto[0][1] += comprimento
        else:
            grupos.append([graus, comprimento])
    total = sum(c for _, c in grupos)
    grupos.sort(key=lambda g: -round(g[1]))
    # 89,99 e 0 são a mesma direção.
    return [0.0 if entre(g, 0, 90) < 1e-3 else g for g, c in grupos if c > 0.04 * total] or [0.0]


class _Perfil:
    """Os lados de uma forma, para achar por onde uma reta horizontal passa dentro dela."""

    def __init__(self, forma: BaseGeometry):
        lados = [np.hstack([c[:-1], c[1:]]) for p in poligonos(forma) for r in (p.exterior, *p.interiors)
                 for c in [np.array(r.coords)[:, :2]]]
        self.x1, self.y1, self.x2, self.y2 = (np.vstack(lados) if lados else np.zeros((0, 4))).T

    def cordas(self, y: float) -> list[tuple[float, float, bool, bool]]:
        """(início, fim, se a face do início é perpendicular à reta, idem no fim)."""
        q = (self.y1 <= y) != (self.y2 <= y)
        inclina = (self.x2[q] - self.x1[q]) / (self.y2[q] - self.y1[q])
        x = self.x1[q] + (y - self.y1[q]) * inclina
        ordem = np.argsort(x)
        x, reta = x[ordem].tolist(), (np.abs(inclina[ordem]) <= math.tan(math.radians(PARALELAS))).tolist()
        juntas = []
        for a, b, ra, rb in zip(x[::2], x[1::2], reta[::2], reta[1::2]):
            if juntas and a - juntas[-1][1] < 1:
                juntas[-1] = (juntas[-1][0], b, juntas[-1][2], rb)
            else:
                juntas.append((a, b, ra, rb))
        return juntas


@dataclass
class _Corrida:
    """Lajes seguidas que uma mesma reta mede."""
    y: float
    # Início, fim, painel, quanto da largura dele a reta mede e, de 0 a 1, se passa encostada
    # numa borda paralela a ela.
    lajes: list[tuple[float, float, int, float, float]]
    apoios: list[tuple[float, float, bool, bool]]
    pilares: list[tuple[float, float, bool, bool]]


class Internas:
    """Cadeias por dentro das lajes, com os apoios, e a largura das vigas inclinadas."""

    def __init__(self, pavimento: str, paineis: list[Painel], vigas: list[tuple[str, Polygon]], solido: BaseGeometry,
                 pilares: BaseGeometry, direcoes_: list[float], u: float, ocupado: list[Polygon]):
        self.pavimento, self.paineis, self.vigas, self.u = pavimento, paineis, vigas, u
        self.solido, self.pilares, self.direcoes = solido, pilares, direcoes_
        self.cotas: list[Cota] = []
        self.numeros: list[BaseGeometry] = list(ocupado)
        self.linhas: list[BaseGeometry] = []
        self.feitas: list[list[float]] = [[] for _ in paineis]  # direções em que cada painel saiu cotado

    def calcular(self) -> list[Cota]:
        grupos: dict[float, list[int]] = {}
        for i, p in enumerate(self.paineis):
            grupos.setdefault(self._direcao(p.forma), []).append(i)
        for direcao, membros in grupos.items():
            for graus in (direcao, direcao + 90):
                self._cadeias(graus, membros)
        for i, p in enumerate(self.paineis):
            if p.forma.area >= ALVO:
                for graus in (self._direcao(p.forma), self._direcao(p.forma) + 90):
                    if len(self.feitas[i]) < 2:
                        self._lado(i, graus)
        self._vigas_inclinadas()
        return self.cotas

    def _direcao(self, forma: Polygon) -> float:
        lados = arestas(forma)
        soma = [round(sum(c for *_, c, g in lados if entre(g, d, 90) <= PARALELAS)) for d in self.direcoes]
        if max(soma) > 0.3 * forma.length:
            return self.direcoes[soma.index(max(soma))]
        return max(lados, key=lambda x: round(x[2], 1))[3] % 90

    def _cadeias(self, graus: float, membros: list[int]):
        def girar(g):
            return affinity.rotate(g, -graus, origin=(0, 0))

        formas = {i: girar(self.paineis[i].forma) for i in membros}
        perfis = {i: _Perfil(f) for i, f in formas.items()}
        solido, pilares = _Perfil(girar(self.solido)), _Perfil(girar(self.pilares))
        falta = {i for i in membros if self.paineis[i].forma.area >= ALVO}
        ys = sorted(formas[i].bounds[1] + (formas[i].bounds[3] - formas[i].bounds[1]) * f for i in falta for f in FRACOES)
        ys = [y for k, y in enumerate(ys) if k == 0 or y - ys[k - 1] > 0.5]
        corridas = [c for y in ys for c in self._corridas(y, formas, perfis, solido, pilares)]
        nome = f"{graus:.0f}"
        while falta:
            notas = []
            for c in corridas:
                novas = [k for k, h in enumerate(c.lajes) if h[2] in falta]
                if not novas:
                    continue
                lajes = c.lajes[novas[0]:novas[-1] + 1]
                a, b = lajes[0][0], lajes[-1][1]
                nota = len(novas) - 0.4 * (len(lajes) - len(novas)) - sum(0.8 * (1 - h[3]) + 0.6 * h[4] for h in lajes)
                nota -= 1.5 * sum(p[0] < b and p[1] > a for p in c.pilares) + (b - a) / 7000
                notas.append((round(nota, 4), c, lajes))
            if not notas:
                break
            notas.sort(key=lambda x: -x[0])
            melhor = None
            for nota, c, lajes in notas[:40]:
                if melhor and nota <= melhor[0]:
                    break
                cotas = self._cotas_da_corrida(c, lajes, graus, nome)
                nota = round(nota - self._estorvo(cotas), 4)
                if melhor is None or nota > melhor[0]:
                    melhor = nota, lajes, cotas
            self._guardar(melhor[2])
            for _, _, i, *_ in melhor[1]:
                falta.discard(i)
                self.feitas[i].append(graus)

    def _corridas(self, y, formas, perfis, solido, pilares) -> list[_Corrida]:
        lajes = []
        for i, forma in formas.items():
            if not forma.bounds[1] < y < forma.bounds[3]:
                continue
            cordas = perfis[i].cordas(y)
            if not cordas:
                continue
            a, b, reta_a, reta_b = max(cordas, key=lambda c: round(c[1] - c[0], 2))
            parte = (b - a) / (forma.bounds[2] - forma.bounds[0])
            if reta_a and reta_b and b - a >= 20 and parte > 0.5:
                encostada = max(0.0, 1 - min(y - forma.bounds[1], forma.bounds[3] - y) / (3.5 * self.u))
                lajes.append((a, b, i, parte, encostada))
        lajes.sort()
        apoios = solido.cordas(y)
        corridas: list[list] = []
        for h in lajes:
            if corridas:
                fim = corridas[-1][-1][1]
                if -1 < h[0] - fim < 1 or (h[0] - fim <= APOIO and any(a < fim + 1 and b > h[0] - 1 for a, b, *_ in apoios)):
                    corridas[-1].append(h)
                    continue
            corridas.append([h])
        nos_pilares = pilares.cordas(y)
        return [_Corrida(y, c, apoios, nos_pilares) for c in corridas]

    def _cotas_da_corrida(self, c: _Corrida, lajes, graus: float, nome: str) -> list[Cota]:
        a, b = lajes[0][0], lajes[-1][1]
        # O apoio de cada ponta entra se a face de fora também é perpendicular à cadeia.
        antes = [x for x, fim, reta, _ in c.apoios if abs(fim - a) < 1 and reta and fim - x <= APOIO]
        depois = [x for ini, x, _, reta in c.apoios if abs(ini - b) < 1 and reta and x - ini <= APOIO]
        xs = [*antes, *(x for h in lajes for x in h[:2]), *depois]
        limpos = [xs[0]]
        for x in xs[1:]:
            if x - limpos[-1] >= VAZIO_MINIMO:
                limpos.append(x)
        g = math.radians(graus)
        pontos = [(x * math.cos(g) - c.y * math.sin(g), x * math.sin(g) + c.y * math.cos(g)) for x in limpos]
        id_ = self._id(nome, [self.paineis[h[2]].nome for h in lajes])
        return ao_lado([Cota(id_, p, q) for p, q in zip(pontos, pontos[1:])], self.u)

    def _id(self, direcao: str, nomes: list[str]) -> str:
        return f"cadeia:{self.pavimento}:{direcao}:{','.join(nomes)}"

    def _estorvo(self, cotas: list[Cota]) -> float:
        """Quanto estas cotas atrapalham as que já estão na planta."""
        numeros = np.array([c.numero(self.u) for c in cotas])
        linha = LineString([cotas[0].linha.coords[0], cotas[-1].linha.coords[-1]])
        nota = 0.0
        nota += 1.0 * int(shapely.intersects(numeros, self.pilares).sum())
        if self.numeros:
            outros = np.array(self.numeros)
            nota += 1.0 * int(shapely.intersects(numeros[:, None], outros[None, :]).sum())
            nota += 0.7 * int(shapely.intersects(linha, outros).sum())
        if self.linhas:
            nota += 0.7 * int(shapely.intersects(numeros[:, None], np.array(self.linhas)[None, :]).sum())
        return nota

    def _guardar(self, cotas: list[Cota]):
        self.cotas += cotas
        self.numeros += [c.numero(self.u) for c in cotas]
        self.linhas += [c.linha for c in cotas]

    def _lado(self, i: int, graus: float):
        """Laje sem duas faces perpendiculares à cadeia: cota um lado dela, de canto a canto.

        No meio da laje a medida mudaria com o lugar da linha, e ninguém saberia de onde ela saiu."""
        p = self.paineis[i]
        lados = [x for x in arestas(p.forma) if x[2] >= 30 and all(entre(x[3], f, 180) > 30 for f in self.feitas[i])]
        paralelos = [x for x in lados if entre(x[3], graus, 180) <= PARALELAS]
        opcoes = []
        for a, b, comprimento, g in paralelos or lados:
            if not p.forma.exterior.is_ccw:
                a, b = b, a
            for mm in (7, 5, 10, 14):
                cota = Cota(self._id(f"{g:.0f}", [p.nome]), a, b, mm * self.u)
                fora = cota.linha.difference(p.forma).length / comprimento
                opcoes.append((round(comprimento / 1000 - 3 * fora - self._estorvo([cota]) - abs(mm - 7) / 100, 4), cota, g))
        if not opcoes:  # contorno curvo: a corda mais comprida
            girada = affinity.rotate(p.forma, -graus, origin=(0, 0))
            perfil, (_, y0, _, y1) = _Perfil(girada), girada.bounds
            a, b, y = max(((*max(perfil.cordas(y), key=lambda c: c[1] - c[0])[:2], y)
                           for y in (y0 + (y1 - y0) * f for f in (0.5, *FRACOES)) if perfil.cordas(y)),
                          key=lambda c: round(c[1] - c[0], 2))
            corda = affinity.rotate(LineString([(a, y), (b, y)]), graus, origin=(0, 0))
            opcoes = [(0, Cota(self._id(f"{graus:.0f}", [p.nome]), *corda.coords), graus)]
        _, cota, g = max(opcoes, key=lambda x: x[0])
        self._guardar([cota])
        self.feitas[i].append(g)

    def _vigas_inclinadas(self):
        """A largura das vigas fora da direção principal que nenhuma cadeia atravessou, medida na perpendicular."""
        feitas = set()
        lados = [(nome, forma, *max(arestas(forma), key=lambda x: round(x[2], 1))[2:]) for nome, forma in self.vigas]
        # A peça mais comprida fala pela viga: as curtas podem ser do encontro com outra.
        for nome, forma, comprimento, graus in sorted(lados, key=lambda x: -round(x[2], 1)):
            if nome in feitas or comprimento < 60:
                continue
            if entre(graus, self.direcoes[0], 90) <= PARALELAS:
                feitas.add(nome)
                continue
            dentro, folgada = forma.buffer(-1), forma.buffer(1)
            if any(l.length <= APOIO and l.intersects(dentro) and folgada.covers(l) for l in self.linhas):
                feitas.add(nome)
                continue
            girada = affinity.rotate(forma, 90 - graus, origin=(0, 0))
            perfil, (_, y0, _, y1) = _Perfil(girada), girada.bounds
            opcoes = []
            for f in (0.5, *FRACOES):
                y = y0 + (y1 - y0) * f
                for xa, xb, *_ in perfil.cordas(y)[:1]:
                    corte = affinity.rotate(LineString([(xa, y), (xb, y)]), graus - 90, origin=(0, 0))
                    if not VAZIO_MINIMO < xb - xa <= APOIO or self.pilares.intersects(corte):
                        continue
                    for ponta in (1, -1):
                        [cota] = ao_lado([Cota(self._id(f"{(graus + 90) % 180:.0f}", [nome]), *corte.coords)], self.u)
                        cota.passo *= ponta
                        opcoes.append((round(-self._estorvo([cota]) - abs(f - 0.5), 4), cota))
            if opcoes:
                feitas.add(nome)
                self._guardar([max(opcoes, key=lambda x: x[0])[1]])


def externas(pavimento: str, contorno: BaseGeometry, pilares: list[tuple[str, Polygon]], direcoes_: list[float],
             u: float, zona: BaseGeometry) -> tuple[list[Cota], int]:
    """Pilares das faces de baixo e da esquerda, e o total da face.

    Só vale a cota que fica na `zona`: num contorno em L, a face reta de uma ponta a outra pode ser a oposta. Sem
    nenhuma inteira, saem os pedaços que cabem das duas. Devolve também quantas direções ficaram sem o total."""
    def girar(g, sentido=-1):
        return affinity.rotate(g, sentido * graus, origin=(0, 0))

    graus = max(direcoes_, key=lambda d: _nas_faces(affinity.rotate(contorno, -d, origin=(0, 0))))
    girado = girar(contorno)
    caixas = [(nome, girar(p).bounds) for nome, p in pilares]
    def cabem(cotas):
        # As linhas passam 1 mm das pontas da cota.
        return [c for c in cotas
                if zona.covers(unary_union([c.numero(u), *(l.buffer(u) for l in (c.linha, *c.chamadas))]))]

    achadas, sem_total = [], 0
    for eixo in (0, 1):
        lados = [[_face(pavimento, girado, caixas, eixo, sinal, graus, u, girar, x) for x in AFASTAMENTOS] for sinal in (-1, 1)]
        # A face de uma ponta que sobra do edifício não diz o tamanho dele.
        minimo = 0.6 * max((x[-1].linha.length for lado in lados for x in lado if x), default=0)
        lados = [[x if x and x[-1].linha.length > minimo else x[:-1] for x in lado] for lado in lados]
        inteira = next((x for lado in lados for x in lado if x and ":total" in x[-1].id and len(cabem(x)) == len(x)), None)
        if inteira is not None:
            achadas += inteira
            continue
        pedacos = [c for lado in lados for c in max(map(cabem, lado), key=len)]
        achadas += pedacos
        sem_total += not any(":total" in c.id for c in pedacos)
    return achadas, sem_total


def _nas_faces(girado: BaseGeometry) -> int:
    """Quanto do contorno corre pelos lados do retângulo que o envolve."""
    return round(girado.boundary.intersection(box(*girado.bounds).exterior.buffer(1)).length)


def _face(pavimento, girado, caixas, eixo, sinal, graus, u, girar, afastamentos) -> list[Cota]:
    lado = 1 - eixo if sinal < 0 else 3 - eixo
    face = girado.bounds[lado]
    faixa = sorted((b[eixo], b[eixo + 2], nome) for nome, b in caixas if abs(b[lado] - face) < FAIXA)
    # O total é o da face: o edifício pode ser mais comprido lá atrás.
    cantos = [v[eixo] for q in poligonos(girado) for v in q.exterior.coords if abs(v[1 - eixo] - face) < FAIXA]
    xs = sorted([min(cantos), *(x for a, b, _ in faixa for x in (a, b)), max(cantos)])
    limpos = [xs[0]]
    for x in xs[1:]:
        if x - limpos[-1] >= 1:
            limpos.append(x)
    if len(limpos) == 1:  # o edifício termina numa ponta
        return []
    pontos = [tuple(girar(Point((x, face) if eixo == 0 else (face, x)), 1).coords[0]) for x in limpos]
    # À esquerda de quem vai da esquerda para a direita fica cima; de quem vai de baixo para cima, a esquerda.
    fora = sinal * u * (1 if eixo == 0 else -1)
    id_ = f"cadeia:{pavimento}:{graus + 90 * eixo:.0f}:"
    cotas = []
    if len(pontos) > 2:
        nome = ",".join(n for *_, n in faixa)
        cotas = ao_lado([Cota(id_ + nome, a, b, afastamentos[0] * fora) for a, b in zip(pontos, pontos[1:])], u)
    return [*cotas, Cota(f"{id_}total{'-' if sinal < 0 else '+'}", pontos[0], pontos[-1], afastamentos[1] * fora)]


def raios(contorno: BaseGeometry) -> list[tuple[Ponto, float]]:
    """(ponto no meio do arco, raio) de cada canto curvo do contorno, que no modelo é uma sequência de lados curtos."""
    achados = []
    for anel in (r for q in poligonos(contorno) for r in (q.exterior, *q.interiors)):
        v = [np.array(c) for c in anel.simplify(0.05).coords[:-1]]
        n = len(v)
        curto = [np.hypot(*(v[(i + 1) % n] - v[i])) < LADO_DE_ARCO for i in range(n)]
        comeco = curto.index(False) if False in curto else 0
        arco: list[int] = []
        for i in ((comeco + k) % n for k in range(1, n + 1)):
            if curto[i]:
                arco.append(i)
                continue
            # A primeira e a última corda são cortadas por outra peça: os cantos delas não são do arco.
            if len(arco) >= 5 and (r := _raio(np.array([v[k] for k in arco[1:]]))):
                achados.append((tuple(v[arco[len(arco) // 2]].tolist()), r))
            arco = []
        if len(arco) == n and (r := _raio(np.array(v))):  # contorno redondo
            achados.append((tuple(v[0].tolist()), r))
    return achados


def _raio(p: np.ndarray) -> float | None:
    """O raio da circunferência que passa pelos pontos, se eles forem de uma."""
    (cx, cy, k), *_ = np.linalg.lstsq(np.c_[2 * p, np.ones(len(p))], (p ** 2).sum(axis=1), rcond=None)
    r = math.sqrt(max(0.0, k + cx * cx + cy * cy))
    if not 0 < r < 1500 or np.abs(np.hypot(*(p - [cx, cy]).T) - r).max() > 1:
        return None
    giros = np.hypot(*np.diff(p, axis=0).T) / r  # quatro cantos de um retângulo também estão numa circunferência
    return r if giros.sum() > math.radians(30) and giros.max() < math.radians(35) else None
