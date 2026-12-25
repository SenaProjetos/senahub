"""Planta de formas de um pavimento: o que se desenha e com que convenção.

Convenções: "Convenções da planta" da especificação original. As vigas saem como uma massa só por nível, sem linha nas
emendas; a laje só tem linha onde não encosta em viga ou pilar. O que fica escondido embaixo da laje sai tracejado.
"""

import math
import re
from collections import Counter
from dataclasses import dataclass, field
from itertools import groupby

import numpy as np
import shapely
from shapely import LineString, MultiLineString, MultiPolygon, Point, Polygon, box, line_merge, unary_union
from shapely.geometry.base import BaseGeometry

from pranchas.folhas import Encaixe, Reservas
from pranchas.geometria import eixo, limpar, linhas, poligonos
from pranchas.modelo import Elemento, Modelo, Pavimento, Ponto, Secao
from pranchas.papel import FOLHAS, MARGEM, MARGEM_ESQUERDA, Item, Prancha, largura_do_texto
from pranchas.plano import PlanoPrancha
from pranchas.secoes import ENCONTRO, Trecho, face_de_cima, lados, numero
from pranchas.validacao import Alerta, criar_alerta
from pranchas.vistas import cotas, rotulos
from pranchas.vistas.cotas import Painel, entre
from pranchas.vistas.rotulos import Eixo, Lugar, Ocupado, Texto

TIPOS = ("pilar", "viga", "laje", "rampa", "escada", "outro")  # sapata, bloco e estaca são da locação
MESMO_NIVEL = 1.0
LANCE = 10.0  # cm: pavimentos partidos em dois no TQS deixam lances de 1 cm, que não são pilar que segue
NASCE = 60.0  # cm entre o pé do pilar que nasce e o nível do pavimento
VAZIO = 3000.0  # cm²: daí para cima o vão recebe o X
FRESTA = 1.25  # metade da largura do vão entre peças que não se desenha
SOBRA = 80.0  # cm²: furo que sobra no encontro de peças de viga e não se desenha
REPETIR_ROTULO = 300.0  # mm de papel que um rótulo de viga cobre
CONTROLE = 100.0  # cm entre os pontos em que o desenho é conferido
CONCRETO = ("EST-CONC-CORTE", "EST-CONC-VISTA", "EST-CONC-OCULTA")


@dataclass
class ResultadoVista:
    """O que saiu na folha, lido da `Prancha` depois de desenhar."""
    desenhados: set[str]
    rotulados: set[str]
    vertices: dict[str, list[Ponto]]  # para cada ponto de `pontos_de_controle`, o mais perto que há no desenho
    avisos: list[Alerta]
    itens: list[Item] = field(default_factory=list)  # textos e números de cota, em mm de papel
    tracos: list[tuple[str, LineString]] = field(default_factory=list)  # o que não é letra, em mm de papel
    livre: BaseGeometry = field(default_factory=Polygon)  # mm de papel: a moldura sem o carimbo e os blocos reservados
    faixa: BaseGeometry = field(default_factory=Polygon)  # mm de papel: a planta e os 18 mm em volta, para as cotas


def elementos_da_planta(m: Modelo, pavimento: str) -> list[Elemento]:
    """O que tem de sair na planta. Fica de fora só o pilar de `pilares_de_outro_pavimento`."""
    fora = {e.id for e in pilares_de_outro_pavimento(m, pavimento)}
    return [e for e in m.elementos if e.pavimento == pavimento and e.tipo in TIPOS and e.id not in fora]


def pilares_de_outro_pavimento(m: Modelo, pavimento: str) -> list[Elemento]:
    """Pilares que passam longe da estrutura deste pavimento e sustentam a de outro.

    O TQS dá um lance em cada pavimento a todo pilar da obra, mesmo onde não há viga nem laje perto dele."""
    estrutura: dict[str, BaseGeometry] = {}
    for p in m.pavimentos:
        estrutura[p.nome] = unary_union([
            forma(e) for e in m.elementos if e.pavimento == p.nome and e.tipo in ("viga", "laje", "rampa", "escada")])
    daqui = estrutura.pop(pavimento)
    if daqui.is_empty:
        return []
    volta = daqui.convex_hull
    return [
        e for e in m.elementos if e.pavimento == pavimento and e.tipo == "pilar"
        and not volta.intersects(f := forma(e).buffer(1)) and any(f.intersects(outra) for outra in estrutura.values())
    ]


def contorno_da_planta(m: Modelo, pavimento: str) -> BaseGeometry:
    """O que a folha tem de comportar."""
    return limpar(unary_union([forma(e) for e in elementos_da_planta(m, pavimento)]))


def forma(e: Elemento) -> Polygon:
    return Polygon(e.contorno, e.vazios)


def massa(elementos: list[Elemento]) -> BaseGeometry:
    """Vigas e pilares unidos: o que está por dentro não tem linha."""
    solido = limpar(unary_union([forma(e) for e in elementos if e.tipo in ("viga", "pilar")]), FRESTA)
    return unary_union([solido, *_sobras(solido)])


def _sobras(solido: BaseGeometry) -> list[Polygon]:
    return [f for q in poligonos(solido) for r in q.interiors if (f := Polygon(r)).area < SOBRA]


def pontos_de_controle(e: Elemento) -> list[Ponto]:
    """Os cantos do elemento e pontos ao longo dos lados, em que o desenho é comparado com o modelo."""
    pontos = []
    for anel in (e.contorno, *e.vazios):
        for a, b in zip(anel, [*anel[1:], anel[0]]):
            partes = 2 * math.ceil(math.dist(a, b) / (2 * CONTROLE))  # par: o meio do lado sempre entra
            pontos += [(a[0] + (b[0] - a[0]) * k / partes, a[1] + (b[1] - a[1]) * k / partes) for k in range(partes)]
    return pontos


def desenhar_planta(
    p: Prancha, m: Modelo, pavimento: str, encaixe: Encaixe, plano: PlanoPrancha, recorte: Polygon | None = None,
    reservas: Reservas = Reservas(),
) -> ResultadoVista:
    return _Planta(p, m, pavimento, encaixe, recorte, reservas).desenhar()


class _Planta:
    def __init__(self, p: Prancha, m: Modelo, pavimento: str, encaixe: Encaixe, recorte, reservas: Reservas):
        self.p, self.m, self.encaixe, self.recorte = p, m, encaixe, recorte
        self.pavimento: Pavimento = next(x for x in m.pavimentos if x.nome == pavimento)
        self.nivel, self.u = self.pavimento.nivel, encaixe.escala / 10
        self.elementos = elementos_da_planta(m, pavimento)
        if recorte is not None:
            self.elementos = [e for e in self.elementos if forma(e).intersection(recorte).area > 1]
        self.formas = {e.id: self._cortar(forma(e)) for e in self.elementos}
        self.avisos: list[Alerta] = []
        if fora := sorted((e.nome for e in pilares_de_outro_pavimento(m, pavimento)), key=_ordem_natural):
            self._avisar("pilar_de_outro_pavimento", pavimento,
                         f"Não saem na planta do pavimento {pavimento} os pilares que passam longe da estrutura dele: "
                         f"{', '.join(fora)}. Eles saem na planta do pavimento que sustentam.")
        self.cobre: dict[str, list[str]] = {}  # id do rótulo → elementos que ele nomeia
        self.rebaixadas: list[tuple[Elemento, Polygon]] = []
        self.pilares = unary_union([self.formas[e.id] for e in self._do_tipo("pilar")])
        self.vigas = limpar(unary_union([self.formas[e.id] for e in self._do_tipo("viga")]))
        self.solido = unary_union([self.pilares, self.vigas])
        self.contorno = limpar(unary_union([self.solido, *(self.formas[e.id] for e in self.elementos)]))
        self.riscado: list[BaseGeometry] = []  # linhas já desenhadas, para nenhuma sair duas vezes
        self._areas_da_folha(reservas)

    def _do_tipo(self, *tipos) -> list[Elemento]:
        return [e for e in self.elementos if e.tipo in tipos]

    def _cortar(self, g):
        return g if self.recorte is None else g.intersection(self.recorte)

    def _areas_da_folha(self, r: Reservas):
        larg, alt = FOLHAS[self.p.folha]
        dir_ = larg - MARGEM
        altura = r.carimbo[1] + r.notas + r.legenda + (r.mapa_chave if self.recorte is not None else 0)
        self.livre = box(MARGEM_ESQUERDA, MARGEM, dir_, alt - MARGEM).difference(
            box(dir_ - r.carimbo[0], 0, larg, MARGEM + altura))
        cheio = unary_union([Polygon(q.exterior) for q in poligonos(self.contorno)])
        self.faixa = cheio.buffer(r.cotas * self.u)
        x0, y0, x1, y1 = self.encaixe.janela
        util = self.livre.intersection(box(x0, y0, x1, y1))
        cx, cy = self.encaixe.centro
        util = shapely.transform(util, lambda c: (c - [(x0 + x1) / 2, (y0 + y1) / 2]) * self.u + [cx, cy])
        self.zona = self.faixa.intersection(util)

    def desenhar(self) -> ResultadoVista:
        inicio = len(self.p.doc.modelspace())
        self.p.janela(self.encaixe.janela, self.encaixe.centro, self.encaixe.escala)
        self._pilares()
        self._vigas()
        self._lajes_e_rampas()
        self._escadas()
        self._vazios()
        self._cotas()
        self._rotulos()
        self._hachura_do_rebaixo()
        self._titulo()
        return self._ler(inicio)

    # --- linhas

    def _riscar(self, g: BaseGeometry, layer: str, ltscale: float = 1.0):
        """Desenha as linhas de `g`, menos o que já tem linha."""
        g = shapely.set_precision(g, 0.001)
        if self.riscado:
            g = g.difference(unary_union([r.buffer(0.05) for r in self.riscado if r.distance(g) < 0.05]))
        for l in linhas(line_merge(g) if g.geom_type == "MultiLineString" else g):
            if l.length < 0.2:
                continue
            v = list(l.coords)
            fechado = len(v) > 3 and v[0] == v[-1]
            self.p.poligono(None, v[:-1] if fechado else v, layer, fechado=fechado, ltscale=ltscale)
        self.riscado.append(g)

    def _borda(self, g: BaseGeometry) -> MultiLineString:
        """O contorno, sem a beira do recorte: ali a planta continua na outra folha."""
        borda = MultiLineString([r.coords for q in poligonos(g) for r in (q.exterior, *q.interiors)])
        return borda if self.recorte is None else borda.difference(self.recorte.exterior.buffer(0.05))

    # --- elementos

    def _pilares(self):
        self.acima: dict[str, Elemento] = {}
        self.nascem: list[Elemento] = []
        por_nome: dict[str, list[Elemento]] = {}
        for e in self.m.elementos:
            if e.tipo == "pilar":
                por_nome.setdefault(e.nome, []).append(e)
        for e in self._do_tipo("pilar"):
            f = forma(e)
            lances = [x for x in por_nome[e.nome] if x.z1 > e.z1 + LANCE and x.z0 < e.z1 + NASCE and f.intersects(forma(x))]
            if lances:
                self.acima[e.id] = min(lances, key=lambda x: (x.z1, x.id))
        apoio = limpar(unary_union([self.contorno]).difference(self.pilares)).buffer(1)
        for lances in por_nome.values():
            for e in lances:
                perto = abs(e.z0 - self.nivel)
                nivel_dele = perto <= NASCE and all(abs(e.z0 - x.nivel) >= perto for x in self.m.pavimentos)
                if e.pavimento == self.pavimento.nome or not nivel_dele or e.z1 <= e.z0 + LANCE:
                    continue
                f = forma(e)
                vem_de_baixo = any(x.z0 < e.z0 - 1 and x.z1 >= e.z0 - NASCE and f.intersects(forma(x)) for x in lances)
                ja_achado = any(x.nome == e.nome and f.intersects(forma(x)) for x in self.nascem)
                if not vem_de_baixo and not ja_achado and f.intersects(apoio):
                    self.nascem.append(e)
        for e in self._do_tipo("pilar"):
            f = self.formas[e.id]
            acima = self.acima.get(e.id)
            if acima is None:
                self.p.hachura(None, f, "EST-CONC-CORTE", padrao="ANSI31", escala=0.72 * self.u)
            else:
                g = self._cortar(forma(acima))
                igual = f.symmetric_difference(g).area < 0.02 * f.area
                self.p.hachura(None, f if igual else f.intersection(g), "EST-CONC-CORTE")
                if not igual:
                    self.p.poligono(None, g.exterior.coords[:-1], "EST-CONC-OCULTA", ltscale=0.5)
            self._riscar(self._borda(f), "EST-CONC-CORTE")
        for e in self.nascem:
            f = forma(e)
            v = list(f.minimum_rotated_rectangle.exterior.coords)
            for a, b in ((v[0], v[2]), (v[1], v[3])):
                self.p.linha(None, a, b, "GER-COTA")
            self.p.poligono(None, e.contorno, "EST-CONC-CORTE")

    def _vigas(self):
        """Do nível de cima para o de baixo: a viga de baixo só aparece onde a de cima não a cobre."""
        niveis: dict[float, list[Polygon]] = {}
        for e in self._do_tipo("viga"):
            niveis.setdefault(round(e.z1), []).append(self.formas[e.id])
        em_cima = self.pilares
        sobras = _sobras(limpar(self.solido, FRESTA))
        for z in sorted(niveis, reverse=True):
            massa_ = unary_union(niveis[z])
            massa_ = limpar(unary_union([massa_, *(s for s in sobras if s.distance(massa_) < 1)]), FRESTA)
            borda = self._borda(massa_.difference(em_cima))
            laje = unary_union([self.formas[e.id] for e in self._do_tipo("laje", "rampa") if e.z1 > z + MESMO_NIVEL])
            coberta = laje.buffer(-1)
            self._riscar(borda.difference(coberta), "EST-CONC-VISTA")
            self._riscar(borda.intersection(coberta), "EST-CONC-OCULTA", ltscale=0.6)
            em_cima = em_cima.union(massa_)

    def _lajes_e_rampas(self):
        apoio = self.solido.buffer(1)
        for e in self._do_tipo("laje", "rampa", "outro"):
            self._riscar(self._borda(self.formas[e.id]).difference(apoio), "EST-CONC-VISTA")

    def _escadas(self):
        """O contorno e os degraus, vistos de cima, e uma seta por lance, no sentido de quem sobe."""
        self.lances: list[LineString] = []
        for e in self._do_tipo("escada"):
            pisos = [(max(z for f in s.faces for *_, z in f) + (s.extrusao or 0), face_de_cima(s)) for s in e.solidos]
            degraus = unary_union([self._borda(self._cortar(p)) for _, p in pisos])
            livre = self.solido.buffer(0.5)
            borda, degraus = self._borda(self.formas[e.id]).difference(livre), degraus.difference(livre)
            # O lance que chega passa por baixo da laje deste pavimento.
            lajes = unary_union([self.formas[x.id] for x in self._do_tipo("laje") if x.z1 > e.z1]).buffer(-1)
            self._riscar(borda.difference(lajes), "EST-CONC-VISTA")
            self._riscar(degraus.difference(lajes), "GER-COTA")
            self._riscar(unary_union([borda, degraus]).intersection(lajes), "EST-CONC-OCULTA", ltscale=0.6)
            lance = []
            for _, p in sorted(pisos, key=lambda x: x[0]):
                c = p.centroid
                anterior = lance[-1] if lance else None
                if anterior and (c.distance(anterior) > 60 or c.distance(anterior) < 5 or _virou(lance, c)):
                    self._fechar_lance(lance)
                    lance = []
                lance.append(c)
            self._fechar_lance(lance)

    def _fechar_lance(self, centros: list[Point]):
        if len(centros) < 3:
            return
        reta = LineString([centros[0], centros[-1]])
        if self.recorte is None or self.recorte.covers(reta):
            self.lances.append(reta)
            self._flecha(reta)

    def _flecha(self, reta: LineString):
        a, b = reta.coords
        self.p.linha(None, a, b, "GER-COTA")
        g = math.atan2(b[1] - a[1], b[0] - a[0])
        for lado in (2.7, -2.7):
            self.p.linha(None, b, (b[0] + 2 * self.u * math.cos(g + lado), b[1] + 2 * self.u * math.sin(g + lado)), "GER-COTA")

    def _vazios(self):
        """X no vão. Pavimento sem laje não tem vazio: ali o vão entre vigas é a regra."""
        self.vaos = [Polygon(i) for q in poligonos(self.contorno) for i in q.interiors]
        self.rotulos_de_vazio: list[Polygon] = []
        if not self._do_tipo("laje"):
            return
        for g in self.vaos:
            if g.area < VAZIO:
                continue
            v = list(g.minimum_rotated_rectangle.exterior.coords)
            for a, b in ((0, 2), (1, 3)):
                for l in linhas(LineString([v[a], v[b]]).intersection(g)):
                    self.p.poligono(None, list(l.coords), "GER-HACHURA", fechado=False)
            self.rotulos_de_vazio.append(g)

    # --- cotas

    def _cotas(self):
        nome = lambda e: e.id.split(":", 2)[2]
        lajes = [(nome(e), self.formas[e.id]) for e in self._do_tipo("laje") if self._inteiro(e)]
        vigas = [(nome(e), self.formas[e.id]) for e in self._do_tipo("viga") if self._inteiro(e)]
        paineis = [Painel(n, q) for n, f in lajes for q in poligonos(f)]
        if not self._do_tipo("laje"):
            paineis = [Painel("+".join(sorted({n for n, f in vigas if f.distance(g) < 1})), g)
                       for g in self.vaos if g.area >= cotas.ALVO]
        pecas = [q for _, f in vigas for q in poligonos(f)] or [p.forma for p in paineis] or poligonos(self.contorno)
        direcoes = cotas.direcoes(pecas)
        fora, sem_total = cotas.externas(
            self.pavimento.nome, self.contorno, [(nome(e), self.formas[e.id]) for e in self._do_tipo("pilar")],
            direcoes, self.u, self.zona)
        if sem_total:
            self._avisar("sem_cota_total", self.pavimento.nome,
                         f"A planta do pavimento {self.pavimento.nome} saiu sem a cota total de {sem_total} "
                         f"{'lado' if sem_total == 1 else 'lados'}: ela não cabe na faixa em volta do desenho.")
        por_peca = [(e.nome, q) for e in self._do_tipo("viga") if self._inteiro(e)
                    for s in e.solidos for q in poligonos(self._cortar(Trecho(e.nome, e.secoes, s).planta))]
        dentro = cotas.Internas(
            self.pavimento.nome, paineis, por_peca, self.solido, self.pilares, direcoes, self.u,
            [c.numero(self.u) for c in fora]).calcular()
        self.cotas = [*fora, *dentro]
        for c in self.cotas:
            centro = c.numero(self.u).centroid
            self.p.cota(c.id, c.a, c.b, c.afastamento, self.encaixe.escala, numero=(centro.x, centro.y) if c.passo else None)

    def _inteiro(self, e: Elemento) -> bool:
        """O trecho mostra a peça toda, ou ela é maior que qualquer trecho."""
        if self.recorte is None or self.recorte.buffer(1).covers(forma(e)):
            return True
        x0, y0, x1, y1 = forma(e).bounds
        a, b, c, d = self.recorte.bounds
        return x1 - x0 > c - a or y1 - y0 > d - b

    # --- rótulos

    def _rotulos(self):
        u = self.u
        segmentos = [LineString(par) for g in self.riscado for l in linhas(g)
                     for par in zip(l.coords, list(l.coords)[1:]) if math.dist(*par) > 0.5]
        segmentos += [l for c in self.cotas for l in (c.linha, *c.chamadas)] + self.lances
        self.ocupado = Ocupado(u, self.zona, segmentos)
        self.numeros = [c.numero(u).buffer(0.3 * u) for c in self.cotas]
        self.ocupado.ocupar(*(self.formas[e.id].buffer(0.3 * u) for e in self._do_tipo("pilar")),
                            *(forma(e).buffer(0.3 * u) for e in self.nascem), *self.numeros)
        for e in [*self._do_tipo("pilar"), *self.nascem]:
            if self._inteiro(e):
                self._rotulo_do_pilar(e)
        lajes = sorted((e for e in self._do_tipo("laje") if self._inteiro(e)), key=lambda e: (round(self.formas[e.id].area), e.id))
        apertadas = [e for e in lajes if self.formas[e.id].buffer(-4.5 * u).is_empty]
        for e in apertadas:
            self._rotulo_da_laje(e)
        self._rotulos_das_vigas()
        for e in lajes:
            if e not in apertadas:
                self._rotulo_da_laje(e)
        for e in self._do_tipo("rampa", "escada", "outro"):
            if self._inteiro(e):
                self._rotulo_em_uma_linha(e)
        for n, (ponto, raio) in enumerate(cotas.raios(self.contorno) if self.recorte is None else []):
            self._escrever(f"raio:{self.pavimento.nome}:{n + 1}", self.ocupado.melhor(
                lambda: rotulos.chamada(f"R={round(raio)}", ponto, u, cotas.ALTURA, 0)))
        for g in self.rotulos_de_vazio:
            self._rotulo_do_vazio(g)

    def _escrever(self, id_: str | None, lugar: Lugar, cobre: list[str] = ()):
        if id_ is not None:
            repeticao = sum(k == id_ or k.startswith(id_ + "@") for k in self.cobre)
            id_ += f"@{repeticao + 1}" if repeticao else ""
            self.cobre[id_] = list(cobre)
        for t in lugar.textos:
            self.p.texto(id_, t.t, t.p, t.h, "MC", giro=t.giro, layer=t.layer)
        if lugar.chamada is not None:
            self.p.linha(None, *lugar.chamada.coords, "GER-COTA")
        self.ocupado.colocar(lugar)

    def _rotulo_do_pilar(self, e: Elemento):
        nome, secao = e.nome or "(sem nome)", _secao_do_pilar(e)
        acima = self.acima.get(e.id)
        if acima and _secao_do_pilar(acima) != secao:
            secao += f" ({_secao_do_pilar(acima)} acima)"
        f = forma(e)
        lugar = self.ocupado.melhor(
            lambda: rotulos.pilar(nome, secao, f, self.u),
            lambda: rotulos.chamada(f"{nome}  {secao}", f.centroid.coords[0], self.u))
        self._escrever(f"rotulo:{e.id}", lugar, [e.id])

    def _rotulo_da_laje(self, e: Elemento):
        u, f = self.u, max(poligonos(self.formas[e.id]), key=lambda q: q.area)
        altura = e.laje.h if e.laje else e.z1 - e.z0
        dados = [e.nome or "(sem nome)", f"h={numero(altura)}"]
        rebaixo = e.z1 - self.nivel
        if abs(rebaixo) > MESMO_NIVEL:
            dados.append(cota_de_nivel(e.z1))
            if rebaixo < 0:
                self.rebaixadas.append((e, f))
        giro, _ = eixo(f)
        lugar = self.ocupado.melhor(
            lambda: rotulos.laje(dados, f, u),
            lambda: rotulos.laje_estreita(dados, f, giro, u),
            lambda: rotulos.chamada("  ".join(dados), rotulos.ponto_da_chamada(f, self.numeros), u))
        self._escrever(f"rotulo:{e.id}", lugar, [e.id])
        if e.laje and e.laje.nervurada and e.laje.angulo is not None:
            self._seta(e, f, lugar)

    def _seta(self, e: Elemento, f: Polygon, lugar: Lugar):
        if lugar.chamada is None:
            perto = (lugar.textos[0].p[0], sum(t.p[1] for t in lugar.textos) / len(lugar.textos))
        else:
            perto = lugar.chamada.coords[0]
        lugares = rotulos.seta(e.laje.angulo, f, perto, self.u)
        if not lugares:
            c = f.representative_point()
            g = math.radians(rotulos.de_leitura(e.laje.angulo))
            d = 2.5 * self.u * math.cos(g), 2.5 * self.u * math.sin(g)
            reta = LineString([(c.x - d[0], c.y - d[1]), (c.x + d[0], c.y + d[1])])
        else:
            reta = self.ocupado.melhor_seta(lugares)
        a, b = reta.coords
        k = 1 / reta.length
        d = ((b[0] - a[0]) * k, (b[1] - a[1]) * k)
        self.p.linha(None, a, b, "GER-TEXTO")
        for ponta, s in ((a, 1), (b, -1)):
            self.p.linha(None, ponta, (ponta[0] + s * self.u * (2.2 * d[0] - 1.1 * d[1]),
                                       ponta[1] + s * self.u * (2.2 * d[1] + 1.1 * d[0])), "GER-TEXTO")
        self.ocupado.ocupar(reta.buffer(1.2 * self.u))

    def _rotulo_em_uma_linha(self, e: Elemento):
        f = max(poligonos(self.formas[e.id]), key=lambda q: q.area)
        nome = e.nome or e.tipo_tqs or "(sem nome)"
        dados = {"rampa": [nome, "RAMPA"], "escada": [nome, "SOBE"]}.get(e.tipo, [nome])
        giro, _ = eixo(f)
        lugar = self.ocupado.melhor(
            lambda: rotulos.laje(dados, f, self.u),
            lambda: rotulos.laje_estreita(dados, f, giro, self.u),
            lambda: rotulos.chamada("  ".join(dados), rotulos.ponto_da_chamada(f, self.numeros), self.u))
        self._escrever(f"rotulo:{e.id}", lugar, [e.id])

    def _rotulo_do_vazio(self, g: Polygon):
        lugares = rotulos.laje_estreita(["VAZIO"], g, 0, self.u)
        custos = self.ocupado.custos(lugares) if lugares else []
        livres = [(total, i) for i, (total, cobre) in enumerate(custos) if cobre < 1]
        if livres:  # sem lugar, o X basta
            self._escrever(None, lugares[min(livres)[1]])

    def _rotulos_das_vigas(self):
        por_nome: dict[str, list[Elemento]] = {}
        for e in self._do_tipo("viga"):
            if self._inteiro(e):
                por_nome.setdefault(e.nome, []).append(e)
        for nome in sorted(por_nome, key=_ordem_natural):
            for r in self._rotulos_da_viga(nome, por_nome[nome]):
                quantos = max(1, math.ceil(r.eixo.comprimento / (REPETIR_ROTULO * self.u)))
                for k in range(quantos):
                    self._rotulo_da_viga(r, _parte(r.eixo, k, quantos))

    def _rotulo_da_viga(self, r: "_RotuloDeViga", eixo_: Eixo):
        meio = ((eixo_.a[0] + eixo_.b[0]) / 2, (eixo_.a[1] + eixo_.b[1]) / 2)
        lugar = self.ocupado.melhor(
            lambda: rotulos.viga(r.texto, eixo_, self.u),
            lambda: rotulos.chamada(r.texto, meio, self.u, rotulos.NOME_VIGA, 1.5 * rotulos.CHAMADA))
        self._escrever(f"rotulo:{r.elementos[0]}", lugar, r.elementos)

    def _rotulos_da_viga(self, nome: str, elementos: list[Elemento]) -> list["_RotuloDeViga"]:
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
            maior.texto += " e " + " e ".join(_medidas(s.medidas) for s in faltam)
            maior.secoes += [s.medidas for s in faltam]
            self._avisar("secao_sem_trecho", elementos[0].id,
                         f"Não foi possível achar no modelo 3D em que trecho da viga {nome} ({self.pavimento.nome}) fica a "
                         f"seção {' e '.join(_medidas(s.medidas) for s in faltam)}. O rótulo lista as seções; confira.")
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

    def _sem_secao_casada(self, nome, elementos, grupo, tem_outro) -> "_RotuloDeViga | None":
        declaradas = elementos[0].secoes
        maior = max(grupo, key=lambda q: q.eixo.comprimento)
        if declaradas and tem_outro and maior.eixo.comprimento <= ENCONTRO * maior.eixo.largura:
            # Ponta que só tem peça de encontro: o rótulo da mesma viga, ao lado, a cobre.
            return _RotuloDeViga("", maior.eixo, [q.elemento for q in grupo], [])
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

    def _sem_repeticao(self, todos: list["_RotuloDeViga"], apoio) -> list["_RotuloDeViga"]:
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

    # --- fim da folha

    def _hachura_do_rebaixo(self):
        textos = unary_union([f.buffer(0.4 * self.u) for f in self.ocupado.formas])
        for _, f in self.rebaixadas:
            livre = f.difference(self.solido).difference(textos)
            self.p.hachura(None, livre, padrao="ANSI31", escala=1.2 * self.u)

    def _titulo(self):
        x, y0, *_ = self.encaixe.janela
        nome = re.sub(r"-\d{3}$", "", self.pavimento.nome) if self.pavimento.repeticoes > 1 else self.pavimento.nome
        iguais = [q for q in self.m.pavimentos
                  if q is self.pavimento or (self.pavimento.repeticoes > 1 and re.sub(r"-\d{3}$", "", q.nome) == nome)]
        niveis = "  /  ".join(cota_de_nivel(q.nivel) for q in sorted(iguais, key=lambda q: q.nivel))
        nome = re.sub(r"(\d)([oa])\b", lambda x: x[1] + {"o": "º", "a": "ª"}[x[2]], nome).upper()  # "1o Pavimento"
        titulo, y = f"FORMAS - {nome}", y0 - 6
        id_, papel = f"titulo:{self.pavimento.nome}", dict(papel=True)
        circulo = Point(x + 5, y).buffer(5)
        self.p.poligono(None, circulo.exterior.coords[:-1], "GER-TITULO", **papel)
        self.p.texto(None, str(len(self.p.janelas)), (x + 5, y), 4, "MC", layer="GER-TITULO", **papel)
        self.p.texto(id_, titulo, (x + 12.5, y + 1.3), 3.5, "L", layer="GER-TITULO", **papel)
        self.p.linha(None, (x + 10, y), (x + 14 + largura_do_texto(titulo, 3.5), y), "GER-TITULO", **papel)
        rotulo = "Nível" if len(iguais) == 1 else "Níveis"
        self.p.texto(id_, f"ESC. 1:{self.encaixe.escala}   |   {rotulo} {niveis}", (x + 12.5, y - 3.6), 2.2, "L", **papel)

    def _avisar(self, regra: str, alvo: str, frase: str):
        self.avisos.append(criar_alerta(regra, "aviso", alvo, frase, frase))

    # --- leitura do que saiu

    def _ler(self, inicio: int) -> ResultadoVista:
        janela = self.p.janelas[-1]
        concreto, tracos = [], []
        for entidade in list(self.p.doc.modelspace())[inicio:]:
            pontos = _pontos_da(entidade)
            for v in pontos:
                if entidade.dxf.layer in CONCRETO:
                    concreto.append(LineString(v))
                nome = "linha de cota" if entidade.dxftype() == "DIMENSION" else entidade.dxf.layer
                tracos.append((nome, LineString([janela.no_papel(*q) for q in v])))
        arvore = shapely.STRtree(concreto)
        vertices, desenhados = {}, set()
        escondido = massa(self.elementos).buffer(-1)
        for e in [*self.elementos, *self.nascem]:
            controle = shapely.points(pontos_de_controle(e))
            if concreto:
                perto = np.array(concreto)[arvore.nearest(controle)]
                achados = shapely.get_point(shapely.shortest_line(controle, perto), 1)
            else:
                achados = np.array([Point(math.inf, math.inf)] * len(controle))
            vertices[e.id] = [(float(x), float(y)) for x, y in shapely.get_coordinates(achados)]
            a_vista = ~shapely.intersects(escondido, controle)
            if (shapely.distance(controle, achados) <= 1)[a_vista].any() or not a_vista.any():
                desenhados.add(e.id)
        meus = {c.id for c in self.cotas} | set(self.cobre) | {f"titulo:{self.pavimento.nome}"}
        itens = [i for i in self.p.itens if i.id in meus]
        escritos = {i.id for i in itens}
        rotulados = {x for id_, ids in self.cobre.items() if id_ in escritos for x in ids}
        faixa = shapely.transform(self.faixa, lambda c: np.array([janela.no_papel(*q) for q in c]))
        return ResultadoVista(desenhados, rotulados, vertices, self.avisos, itens, tracos, self.livre, faixa)


# --- vigas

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
class _RotuloDeViga:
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


def _rotulo(nome: str, secoes: list[tuple], z1: float | None, pecas: list[_Peca], nivel: float) -> _RotuloDeViga:
    maior = max(pecas, key=lambda q: round(q.eixo.comprimento, 1)).eixo
    p, c = np.array(maior.a), maior.comprimento
    d = (np.array(maior.b) - p) / c
    retas = [q for q in pecas if abs((np.array(q.planta.centroid.coords[0]) - p) @ [-d[1], d[0]]) <= maior.largura / 2 + 2]
    ao_longo = [float((np.array(v) - p) @ d) for q in retas for v in q.planta.exterior.coords]
    a, b = p + d * min(ao_longo), p + d * max(ao_longo)
    texto = f"{nome or '(sem nome)'} {' e '.join(map(_medidas, secoes))}"
    if z1 is not None and abs(z1 - nivel) > MESMO_NIVEL:
        texto += f" ({'+' if z1 > nivel else ''}{numero(z1 - nivel)})"
    return _RotuloDeViga(texto, Eixo(tuple(a.tolist()), tuple(b.tolist()), maior.largura),
                         list(dict.fromkeys(q.elemento for q in pecas)), list(secoes))


def _parte(e: Eixo, k: int, total: int) -> Eixo:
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


def _medidas(medidas: tuple[float, ...]) -> str:
    return "/".join(map(numero, medidas))


def _mais_comum(valores) -> float:
    return Counter(valores).most_common(1)[0][0]


def _ordem_natural(nome: str) -> list:
    return [(0, int(x), "") if x.isdigit() else (1, 0, x) for x in re.findall(r"\d+|\D+", nome)]


# --- outros

def _secao_do_pilar(e: Elemento) -> str:
    if not e.secoes:
        return _medidas(lados(forma(e)))
    s: Secao = e.secoes[0]
    return f"Ø{numero(s.medidas[0])}" if s.forma == "C" else _medidas(s.medidas)


def cota_de_nivel(z: float) -> str:
    """Nível em metros: +3,00."""
    metros = round(z / 100, 2) + 0.0
    return f"{metros:+.2f}".replace(".", ",") if metros else "0,00"


def _virou(lance: list[Point], c: Point) -> bool:
    if len(lance) < 2:
        return False
    a, b = lance[-2], lance[-1]
    g1, g2 = (math.degrees(math.atan2(q.y - p.y, q.x - p.x)) for p, q in ((a, b), (b, c)))
    return entre(g1, g2, 360) > 45


def _pontos_da(entidade) -> list[list[Ponto]]:
    tipo = entidade.dxftype()
    if tipo == "LWPOLYLINE":
        v = [(x, y) for x, y in entidade.get_points("xy")]
        return [[*v, v[0]] if entidade.closed else v]
    if tipo == "LINE":
        return [[entidade.dxf.start.vec2, entidade.dxf.end.vec2]]
    if tipo == "DIMENSION":
        return [v for x in entidade.virtual_entities() for v in _pontos_da(x)]
    return []
