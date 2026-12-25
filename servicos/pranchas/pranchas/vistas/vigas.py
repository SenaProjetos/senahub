"""Rótulos das vigas: que trechos têm a mesma seção e o mesmo topo, e o texto de cada um."""

import math
from collections import Counter
from dataclasses import dataclass
from itertools import groupby

import numpy as np
import shapely
from shapely import LineString, Polygon, unary_union
from shapely.geometry.base import BaseGeometry

from pranchas.geometria import poligonos
from pranchas.modelo import Elemento
from pranchas.papel import largura_do_texto
from pranchas.secoes import ENCONTRO, Trecho, lados, numero
from pranchas.vistas import rotulos
from pranchas.vistas.cotas import entre
from pranchas.vistas.rotulos import Eixo

MESMO_NIVEL = 1.0


class RotulosDeViga:
    """Parte de `planta._Planta`, que tem os elementos, as formas e os avisos."""

    def _rotulos_da_viga(self, nome: str, elementos: list[Elemento]) -> list["RotuloDeViga"]:
        """Um rótulo por trecho contínuo com a mesma seção e o mesmo topo.

        A seção é a declarada, casada pela peça do 3D. A peça de encontro, que tem a altura de outra viga, não casa e
        não ganha rótulo: os trechos vizinhos falam por ela."""
        pecas = [q for e in elementos for q in self._pecas(e)]
        for q in pecas:
            # Pedaço curto com a altura de outra seção da viga: pode ser a peça de encontro com uma viga dessa altura.
            if q.secao and q.eixo.comprimento < 3 * q.secao[0] and any(
                    x.secao == q.secao and x.eixo.comprimento >= 3 * q.secao[0] for x in pecas):
                q.secao = None
        if len(elementos[0].secoes) > 1:
            # Ponta por dentro de outra viga: tem a altura do encontro, não a do trecho.
            outras = unary_union([self.formas[e.id] for e in self._do_tipo("viga", "pilar") if e.nome != nome])
            for q in pecas:
                if any(x is not q and x.secao == q.secao for x in pecas) and (
                        q.planta.intersection(outras).area > 0.7 * q.planta.area):
                    q.secao = None
        apoio = self.solido.buffer(1)
        rotulos_, sem_par = [], []
        for grupo in _juntar(pecas, lambda a, b: _alinhadas(a, b, apoio)):
            casadas = [q for q in grupo if q.secao is not None]
            if casadas:
                deste = [_rotulo(nome, [t[0].secao], t[0].z1, t, self.nivel) for t in _trechos_iguais(casadas)]
                maior = max(deste, key=lambda r: r.eixo.comprimento)
                maior.elementos += [q.elemento for q in grupo if q.secao is None]
                rotulos_ += deste
            else:
                sem_par.append(grupo)
        for grupo in sem_par:
            rotulos_.append(self._sem_secao_casada(nome, elementos, grupo, bool(rotulos_)))
        rotulos_ = [r for r in rotulos_ if r]
        declaradas = elementos[0].secoes
        faltam = [s for s in declaradas if rotulos_ and not any(s.medidas in r.secoes for r in rotulos_)]
        if faltam:
            maior = max(rotulos_, key=lambda r: r.eixo.comprimento)
            maior.texto += " e " + " e ".join(medidas_da_secao(s.medidas) for s in faltam)
            maior.secoes += [s.medidas for s in faltam]
            self._avisar("secao_sem_trecho", elementos[0].id,
                         f"Não foi possível achar no modelo 3D em que trecho da viga {nome} ({self.pavimento.nome}) fica a "
                         f"seção {' e '.join(medidas_da_secao(s.medidas) for s in faltam)}. O rótulo lista as seções; confira.")
        return self._sem_repeticao(rotulos_, apoio)

    def _pecas(self, e: Elemento) -> list["_Peca"]:
        pecas = []
        if not e.secoes:  # perfil metálico: os sólidos são as chapas dele
            planta = max(poligonos(self.formas[e.id]), key=lambda q: q.area)
            return [_Peca(e.id, planta, None, e.z0, e.z1, *_reta_do_meio(planta, None))]
        for s in e.solidos:
            t = Trecho(e.nome, e.secoes, s)
            planta = max(poligonos(self._cortar(t.planta)), key=lambda q: q.area, default=None)
            if planta is None or planta.area < 1:
                continue
            secao = next((x.medidas for x in e.secoes if t.tem(x)), None)
            if secao is not None and not t.cunha and max(lados(planta)) < 1.2 * secao[0]:
                secao = None  # tão curta que pode ser a peça de encontro de outra viga com essa altura
            z1 = None if s.extrusao is None else t.z1  # viga inclinada não tem um topo só
            pecas.append(_Peca(e.id, planta, secao, t.z0, z1, *_reta_do_meio(planta, None if secao is None else secao[0])))
        return pecas

    def _sem_secao_casada(self, nome, elementos, grupo, tem_outro) -> "RotuloDeViga | None":
        declaradas = elementos[0].secoes
        maior = max(grupo, key=lambda q: q.eixo.comprimento)
        if declaradas and tem_outro and maior.eixo.comprimento <= ENCONTRO * maior.eixo.largura:
            # Ponta que só tem peça de encontro: o rótulo da mesma viga, ao lado, a cobre.
            return RotuloDeViga("", maior.eixo, [q.elemento for q in grupo], [])
        if len(declaradas) == 1:
            return _rotulo(nome, [declaradas[0].medidas], _mais_comum(q.z1 for q in grupo), grupo, self.nivel)
        if declaradas:
            self._avisar("secao_sem_trecho", elementos[0].id,
                         f"Não foi possível ligar as seções da viga {nome} ({self.pavimento.nome}) aos trechos dela no "
                         "modelo 3D. O rótulo lista todas; confira.")
            return _rotulo(nome, [s.medidas for s in declaradas], _mais_comum(q.z1 for q in grupo), grupo, self.nivel)
        # Sem seção na listagem (viga metálica ou de altura variável): as medidas são as do sólido.
        larg = maior.eixo.largura
        alturas = sorted(_alturas(elementos, maior.eixo))
        varia = alturas[-1] - alturas[0] > MESMO_NIVEL
        r = _rotulo(nome, [(larg, alturas[0])], None if varia else maior.z1, grupo, self.nivel)
        if varia:
            r.texto = f"{nome} {numero(larg)}/{numero(alturas[0])} a {numero(larg)}/{numero(alturas[-1])}"
        self._avisar("secao_medida", elementos[0].id,
                     f"A viga {nome} ({self.pavimento.nome}) não tem seção na listagem. O rótulo traz as medidas do modelo "
                     f"3D: {r.texto.removeprefix(nome).strip()}.")
        return r

    def _sem_repeticao(self, todos: list["RotuloDeViga"], apoio) -> list["RotuloDeViga"]:
        """Junta ao vizinho os pedaços mais curtos que o próprio rótulo, como os lados de um trecho curvo."""
        falam, calados = [r for r in todos if r.texto], [r for r in todos if not r.texto]
        ficam = []
        for grupo in _juntar(falam, lambda a, b: a.texto == b.texto and _ligadas(a.reta, b.reta, apoio)):
            grupo.sort(key=lambda r: -round(r.eixo.comprimento, 1))
            compridos = [r for r in grupo[1:] if r.eixo.comprimento >= largura_do_texto(r.texto, rotulos.NOME_VIGA * self.u)]
            for r in grupo[1:]:
                if r not in compridos:
                    grupo[0].elementos += r.elementos
            ficam += [grupo[0], *compridos]
        for r in calados:
            min(ficam, key=lambda f: round(f.reta.distance(r.reta))).elementos += r.elementos
        return ficam


@dataclass
class _Peca:
    """Um sólido de viga."""
    elemento: str
    planta: Polygon
    secao: tuple[float, ...] | None  # a declarada que ele tem; None na peça de encontro
    z0: float
    z1: float | None  # None na viga inclinada
    eixo: Eixo


@dataclass
class RotuloDeViga:
    texto: str
    eixo: Eixo
    elementos: list[str]
    secoes: list[tuple[float, ...]]

    @property
    def reta(self) -> LineString:
        return LineString([self.eixo.a, self.eixo.b])


def _reta_do_meio(planta: Polygon, largura: float | None) -> tuple[Eixo]:
    v = list(planta.minimum_rotated_rectangle.exterior.coords)[:4]
    pares = [((v[0], v[1]), (v[3], v[2])), ((v[1], v[2]), (v[0], v[3]))]
    compridos = [math.dist(*q[0]) for q in pares]
    k = compridos.index(max(compridos))
    if largura is not None and abs(compridos[k] - largura) < 0.1 < abs(compridos[1 - k] - largura):
        k = 1 - k  # trecho mais curto que a largura
    (a, b), (c, d) = pares[k]
    return (Eixo(((a[0] + c[0]) / 2, (a[1] + c[1]) / 2), ((b[0] + d[0]) / 2, (b[1] + d[1]) / 2), compridos[1 - k]),)


def _alinhadas(a: _Peca, b: _Peca, apoio: BaseGeometry) -> bool:
    longa, curta = (a, b) if a.eixo.comprimento >= b.eixo.comprimento else (b, a)
    p, q = np.array(longa.eixo.a), np.array(longa.eixo.b)
    d = (q - p) / (longa.eixo.comprimento or 1)
    meio = np.array(curta.planta.centroid.coords[0]) - p
    if abs(meio[0] * d[1] - meio[1] * d[0]) > longa.eixo.largura / 2 + 2:
        return False
    if curta.eixo.comprimento > 1.5 * curta.eixo.largura:
        giros = [math.degrees(math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0])) for e in (longa.eixo, curta.eixo)]
        if entre(*giros, 180) > 3:
            return False
    return _ligadas(a.planta, b.planta, apoio)


def _ligadas(a: BaseGeometry, b: BaseGeometry, apoio: BaseGeometry) -> bool:
    ponte = shapely.shortest_line(a, b)
    return ponte.length < 1 or ponte.difference(apoio).length < 1


def _juntar(pecas: list, juntas) -> list[list]:
    grupos: list[list] = []
    for p in pecas:
        com, sem = [], []
        for g in grupos:
            (com if any(juntas(p, q) for q in g) else sem).append(g)
        grupos = [*sem, [q for g in com for q in g] + [p]]
    return grupos


def _trechos_iguais(pecas: list[_Peca]) -> list[list[_Peca]]:
    """As peças de uma reta, divididas onde muda a seção ou o topo."""
    maior = max(pecas, key=lambda q: round(q.eixo.comprimento, 1)).eixo
    p, d = np.array(maior.a), np.array(maior.b) - np.array(maior.a)
    chave = lambda q: (q.secao, None if q.z1 is None else round(q.z1))
    pecas = sorted(pecas, key=lambda q: round(float((np.array(q.planta.centroid.coords[0]) - p) @ d), 1))
    return [list(g) for _, g in groupby(pecas, key=chave)]


def _rotulo(nome: str, secoes: list[tuple], z1: float | None, pecas: list[_Peca], nivel: float) -> RotuloDeViga:
    maior = max(pecas, key=lambda q: round(q.eixo.comprimento, 1)).eixo
    p, c = np.array(maior.a), maior.comprimento
    d = (np.array(maior.b) - p) / c
    retas = [q for q in pecas if abs((np.array(q.planta.centroid.coords[0]) - p) @ [-d[1], d[0]]) <= maior.largura / 2 + 2]
    ao_longo = [float((np.array(v) - p) @ d) for q in retas for v in q.planta.exterior.coords]
    a, b = p + d * min(ao_longo), p + d * max(ao_longo)
    texto = f"{nome or '(sem nome)'} {' e '.join(map(medidas_da_secao, secoes))}"
    if z1 is not None and abs(z1 - nivel) > MESMO_NIVEL:
        texto += f" ({'+' if z1 > nivel else ''}{numero(z1 - nivel)})"
    return RotuloDeViga(texto, Eixo(tuple(a.tolist()), tuple(b.tolist()), maior.largura),
                         list(dict.fromkeys(q.elemento for q in pecas)), list(secoes))


def parte_do_eixo(e: Eixo, k: int, total: int) -> Eixo:
    def em(f):
        return e.a[0] + (e.b[0] - e.a[0]) * f, e.a[1] + (e.b[1] - e.a[1]) * f
    return Eixo(em(k / total), em((k + 1) / total), e.largura)


def _alturas(elementos: list[Elemento], e: Eixo) -> set[float]:
    """A altura da viga em cada ponta, medida nos vértices do sólido."""
    a, d = np.array(e.a), (np.array(e.b) - np.array(e.a)) / e.comprimento
    pontos = [(float((np.array([x, y]) - a) @ d) / e.comprimento, z + alto)
              for el in elementos for s in el.solidos for f in s.faces for x, y, z in f for alto in (0, s.extrusao or 0)]
    alturas = set()
    for ponta in (0, 1):
        z = [z for t, z in pontos if abs(t - ponta) < 0.1]
        if z:
            alturas.add(round(max(z) - min(z), 1))
    return alturas or {round(max(x.z1 - x.z0 for x in elementos), 1)}


def medidas_da_secao(medidas: tuple[float, ...]) -> str:
    return "/".join(map(numero, medidas))


def _mais_comum(valores) -> float:
    return Counter(valores).most_common(1)[0][0]
