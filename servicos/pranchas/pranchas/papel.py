"""A folha: moldura, carimbo e primitivas de desenho.

O papel é medido em mm e o modelo em cm. Posições e alturas de texto vão na unidade do espaço em que se desenha
(`papel=True` ou não): no modelo, 1 mm de papel vale escala/10 cm.
"""

import os
import re
from dataclasses import dataclass, fields
from functools import lru_cache
from pathlib import Path

import ezdxf
from ezdxf.addons.importer import Importer
from ezdxf.enums import TextEntityAlignment
from ezdxf.fonts import fonts
from ezdxf.math import Vec2
from fontTools.ttLib import TTFont
from shapely import MultiPoint, Polygon, box

from pranchas.geometria import poligonos
from pranchas.modelo import ErroMostravel, Ponto

# Datas e identificadores fixos no arquivo: o mesmo desenho dá o mesmo DXF, byte a byte.
ezdxf.options.write_fixed_meta_data_for_testing = True

FOLHAS = {"A1": (841, 594), "A1L": (1189, 594), "A0": (1189, 841)}
MARGEM_ESQUERDA, MARGEM = 25, 10
CTB = "SENA-ESTRUTURAL.ctb"
ESTILO = "SENA"
FONTE = "arial.ttf"
ARIAL = Path(os.environ.get("SystemRoot", r"C:\Windows"), "Fonts", FONTE)
ESCALAS_DE_COTA = (100, 75, 50, 25, 10)
ALINHAMENTOS = {
    "L": TextEntityAlignment.LEFT, "C": TextEntityAlignment.CENTER, "R": TextEntityAlignment.RIGHT,
    "ML": TextEntityAlignment.MIDDLE_LEFT, "MC": TextEntityAlignment.MIDDLE_CENTER, "MR": TextEntityAlignment.MIDDLE_RIGHT,
}
# Nomes de papel que o "DWG To PDF.pc3" do AutoCAD traz de fábrica. A A1L não existe lá.
PAPEIS = {"A1": "ISO_full_bleed_A1", "A1L": "SENA_A1L", "A0": "ISO_full_bleed_A0"}

CARIMBO = "CARIMBO_SENA"
LINHAS_ASSUNTO = LINHAS_REVISAO = 5
# Largura livre de cada campo do carimbo, em mm.
LARGURAS = {
    "CLIENTE": 101, "AREA": 37, "FASE": 27, "CODIGO": 120, "REVISAO": 8, "PROJETO": 86, "ENDERECO": 88, "FOLHA": 24,
    "DATA": 36, "ESCALA": 26, "UNIDADE": 28, "IDIOMA": 26, "FORMATO": 42,
    **{f"{quem}_{o_que}": 54 for quem in ("RT", "VAL", "DES") for o_que in ("NOME", "REG")},
    **{f"ASSUNTO{i}": 172 for i in range(1, LINHAS_ASSUNTO + 1)},
    **{f"REV{i}_{campo}": largura for i in range(1, LINHAS_REVISAO + 1)
       for campo, largura in (("NUMERO", 10), ("DESCRICAO", 115), ("AUTOR", 25), ("DATA", 18))},
}
FATOR_MINIMO = 0.7  # até aqui a letra só fica mais estreita; daí em diante ela também diminui
ALTURA_MINIMA = 1.0  # mm no papel: abaixo disto ninguém lê
CINZA_DO_CABECALHO = (213, 213, 213)  # opaco: o AutoCAD não plota transparência por padrão
ALTURA_DE_AVISO = 1.8  # abaixo disto sai, com aviso
# Como o campo aparece nas mensagens, pelos pedaços do nome dele; o que não está aqui sai igual.
NOMES = {
    "AREA": "área", "CODIGO": "código", "ENDERECO": "endereço", "REVISAO": "revisão", "REVISOES": "revisões",
    "RT": "responsável técnico", "VAL": "validado por", "VALIDADO": "validado por", "DES": "desenhado por",
    "DESENHADO": "desenhado por", "REV": "linha de revisão", "REG": "registro", "NUMERO": "número", "DESCRICAO": "descrição",
}


@dataclass
class Revisao:
    numero: int  # 0 = R00
    descricao: str
    autor: str
    data: str


@dataclass
class Carimbo:
    codigo: str
    assunto: str  # uma linha por vista; linha comprida quebra sozinha
    escala: str
    projeto: str
    cliente: str
    endereco: str
    fase: str
    area: str
    data: str  # da emissão inicial
    folha: str
    rt: tuple[str, str]  # nome, registro
    validado: tuple[str, str]
    desenhado: tuple[str, str]
    revisoes: list[Revisao]  # em ordem; a última é a impressa em REVISÃO


@dataclass
class Janela:
    retangulo: tuple[float, float, float, float]  # mm de papel
    centro: Ponto  # cm do modelo no meio da janela
    escala: int

    def no_papel(self, x: float, y: float) -> Ponto:
        x0, y0, x1, y1 = self.retangulo
        k = 10 / self.escala
        return (x0 + x1) / 2 + (x - self.centro[0]) * k, (y0 + y1) / 2 + (y - self.centro[1]) * k


@dataclass
class Item:
    id: str
    tipo: str  # texto linha poligono hachura cota tabela carimbo
    caixa: tuple[float, float, float, float]  # x0, y0, x1, y1 em mm de papel
    contorno: list[Ponto]  # a forma em mm; no texto girado, o retângulo girado
    cortado: bool = False  # a janela mostra só um pedaço


class Prancha:
    def __init__(self, folha: str, carimbo: Carimbo, padrao: Path):
        if folha not in FOLHAS:
            raise ErroMostravel(f"A folha {folha} não existe. Use {', '.join(FOLHAS)}.")
        exigir_fonte()
        self.folha, self.carimbo, self.padrao = folha, carimbo, Path(padrao)
        self.avisos: list[str] = []  # frases para quem gerou a folha; nenhuma impede a entrega
        self.janelas: list[Janela] = []
        self._registros: list[tuple[str, str, list[Ponto], bool]] = []
        self.doc = _documento(self.padrao)
        self._modelo = self.doc.modelspace()
        self._papel = self._layout()
        self._moldura()
        self._carimbo()

    @property
    def itens(self) -> list[Item]:
        """O que foi desenhado com id, na ordem. Item do modelo sai uma vez por janela em que aparece."""
        itens = []
        for id_, tipo, pontos, papel in self._registros:
            if papel:
                itens.append(_item(id_, tipo, MultiPoint(pontos).convex_hull, False))
                continue
            for janela in self.janelas:
                forma = MultiPoint([janela.no_papel(*p) for p in pontos]).convex_hull
                moldura = box(*janela.retangulo)
                visivel = forma.intersection(moldura)
                if not visivel.is_empty:
                    itens.append(_item(id_, tipo, visivel, not moldura.covers(forma)))
        return itens

    # --- primitivas. `id=None` desenha sem registrar em `itens`.

    def texto(self, id, t, p, h, al, giro=0, layer="GER-TEXTO", papel=False, fator=1.0):
        entidade = self._espaco(layer, papel).add_text(
            para_text(t), height=h, rotation=giro, dxfattribs={"layer": layer, "style": ESTILO, "width": fator},
        ).set_placement(p, align=ALINHAMENTOS[al])
        entidade.dxf.insert = _inicio_do_texto(t, p, h, al, giro, fator)
        self._registrar(id, "texto", _retangulo_do_texto(t, p, h, al, giro, fator), papel)

    def linha(self, id, a, b, layer, papel=False, ltscale=1.0):
        self._espaco(layer, papel).add_line(a, b, dxfattribs={"layer": layer, "ltscale": ltscale})
        self._registrar(id, "linha", [a, b], papel)

    def poligono(self, id, pontos, layer, papel=False, fechado=True, ltscale=1.0):
        self._espaco(layer, papel).add_lwpolyline(
            pontos, format="xy", close=fechado, dxfattribs={"layer": layer, "ltscale": ltscale})
        self._registrar(id, "poligono", pontos, papel)

    def hachura(self, id, area, layer="GER-HACHURA", padrao=None, escala=1.0, angulo=0, cor=None, papel=False):
        """Preenche a área (shapely), com os vazios dela. Sem `padrao`, preenchimento cheio.

        `cor` (r, g, b) vence a do layer e a pena do CTB. Tom claro se faz com ela: transparência não plota no AutoCAD.
        """
        espaco = self._espaco(layer, papel)
        pontos = []
        for parte in poligonos(area):
            h = espaco.add_hatch(color=ezdxf.const.BYLAYER, dxfattribs={"layer": layer})
            if cor:
                h.rgb = cor
            if padrao:
                h.set_pattern_fill(padrao, color=ezdxf.const.BYLAYER, scale=escala, angle=angulo)
            h.paths.add_polyline_path(parte.exterior.coords[:-1], flags=ezdxf.const.BOUNDARY_PATH_EXTERNAL)
            for vazio in parte.interiors:
                h.paths.add_polyline_path(vazio.coords[:-1], flags=ezdxf.const.BOUNDARY_PATH_OUTERMOST)
            pontos += parte.exterior.coords[:-1]
        self._registrar(id, "hachura", pontos, papel)

    def cota(self, id, a, b, afastamento, escala, texto=None, numero=None):
        """Cota alinhada, no modelo. A caixa registrada é a do número, não a das linhas.

        `numero` é o centro dele, para a cota estreita em que ele não cabe; sem isso, fica no meio da linha."""
        if escala not in ESCALAS_DE_COTA:
            raise ValueError(f"não há estilo de cota para 1:{escala}")
        self._espaco("GER-COTA", False)
        cota = self._modelo.add_aligned_dim(
            p1=a, p2=b, distance=afastamento, text=para_mtext(texto) if texto else "<>", dimstyle=f"SENA-{escala}",
            dxfattribs={"layer": "GER-COTA"})
        if numero:
            cota.set_location(numero)
        cota.render()
        for t in cota.dimension.virtual_entities():
            if t.dxftype() == "MTEXT":
                giro = Vec2(t.dxf.text_direction).angle_deg if t.dxf.hasattr("text_direction") else t.dxf.rotation
                self._registrar(id, "cota", _retangulo_do_texto(
                    t.plain_text(), t.dxf.insert.vec2, t.dxf.char_height, "MC", giro, 1), False)

    def tabela(self, id, x, y, colunas, linhas, titulo=None, altura_linha=4.6, h=2.0) -> float:
        """Quadro no papel com o topo em `y`. `colunas` = [(nome, largura em mm)]. Devolve o y da base."""
        largura = sum(l for _, l in colunas)
        base = y - (len(linhas) + 1) * altura_linha
        if titulo:
            self.texto(None, titulo, (x, y + 1.6), 2.8, "L", layer="GER-TITULO", papel=True)
        self.hachura(None, box(x, y - altura_linha, x + largura, y), cor=CINZA_DO_CABECALHO, papel=True)
        self.poligono(id, [(x, y), (x + largura, y), (x + largura, base), (x, base)], "GER-TITULO", papel=True)
        if id is not None:
            self._registros[-1] = (id, "tabela", *self._registros[-1][2:])
        for j in range(1, len(linhas) + 1):
            yj = y - j * altura_linha
            self.linha(None, (x, yj), (x + largura, yj), "GER-COTA" if j > 1 else "GER-TITULO", papel=True)
        for i, (nome, larg) in enumerate(colunas):
            if i:
                self.linha(None, (x, y), (x, base), "GER-COTA", papel=True)
            for j, celula in enumerate([nome, *(linha[i] for linha in linhas)]):
                altura, fator = encolher(str(celula), larg - 1.5, h)
                self.texto(None, str(celula), (x + larg / 2, y - (j + 0.5) * altura_linha), altura, "MC", papel=True, fator=fator)
            x += larg
        return base

    def janela(self, retangulo, centro, escala):
        x0, y0, x1, y1 = retangulo
        v = self._papel.add_viewport(
            center=((x0 + x1) / 2, (y0 + y1) / 2), size=(x1 - x0, y1 - y0),
            view_center_point=centro, view_height=(y1 - y0) * escala / 10, status=2, dxfattribs={"layer": "GER-VPORT"})
        v.dxf.flags |= ezdxf.const.VSF_LOCK_ZOOM
        self.janelas.append(Janela(tuple(retangulo), tuple(centro), escala))

    # --- montagem da folha

    def _espaco(self, layer: str, papel: bool):
        if layer not in self.doc.layers:
            raise ValueError(f"o layer {layer} não existe no padrão")
        return self._papel if papel else self._modelo

    def _registrar(self, id, tipo, pontos, papel):
        if id is not None and pontos:
            self._registros.append((id, tipo, [(float(x), float(y)) for x, y in pontos], papel))

    def _layout(self):
        self.doc.layouts.rename("Layout1", self.folha)
        layout = self.doc.paperspace(self.folha)
        layout.page_setup(size=FOLHAS[self.folha], margins=(0, 0, 0, 0), units="mm",
                          name=PAPEIS[self.folha], device="DWG To PDF.pc3")
        for espaco in (layout, self._modelo):
            espaco.dxf.current_style_sheet = CTB
            espaco.dxf.plot_layout_flags |= 32  # usar as penas do CTB
        layout.print_lineweights(True)
        layout.main_viewport().dxf.layer = "0"  # o ezdxf usa um layer que não existe no arquivo
        return layout

    def _moldura(self):
        larg, alt = FOLHAS[self.folha]
        dir_, topo = larg - MARGEM, alt - MARGEM
        self.poligono(None, [(0, 0), (larg, 0), (larg, alt), (0, alt)], "GER-HACHURA", papel=True)
        self.poligono(None, [(MARGEM_ESQUERDA, MARGEM), (dir_, MARGEM), (dir_, topo), (MARGEM_ESQUERDA, topo)],
                      "GER-FOLHA-MARGEM", papel=True)
        for eixo, tamanho, faixas in ((0, larg, ((0, MARGEM), (topo, alt))), (1, alt, ((0, MARGEM_ESQUERDA), (dir_, larg)))):
            partes = round(tamanho / 105)
            for i in range(1, partes):
                pos = tamanho * i / partes
                for de, ate in faixas:
                    a, b = ((pos, de), (pos, ate)) if eixo == 0 else ((de, pos), (ate, pos))
                    self.linha(None, a, b, "GER-HACHURA", papel=True)

    def _carimbo(self):
        # No layer 0 (cor 7) as linhas do bloco saem com a pena fina; no da moldura sairiam com 0,7 mm.
        ref = self._papel.add_blockref(CARIMBO, (FOLHAS[self.folha][0] - MARGEM, MARGEM), dxfattribs={"layer": "0"})
        campos = _campos(self.carimbo, self.folha)
        ref.add_auto_attribs({tag: para_text(t) for tag, t in campos.items()})
        for a in ref.attribs:
            t = campos.get(a.dxf.tag, "")
            altura, fator = encolher(t, LARGURAS[a.dxf.tag], a.dxf.height)
            if altura < ALTURA_MINIMA:
                raise ErroMostravel(f"O texto do campo {_nome(a.dxf.tag)} é longo demais para o carimbo. Encurte: “{t[:60]}…”.")
            if altura < min(ALTURA_DE_AVISO, a.dxf.height):
                medida = f"{altura:.1f}".replace(".", ",")
                self.avisos.append(f"O texto do campo {_nome(a.dxf.tag)} saiu com {medida} mm no carimbo, difícil de ler. "
                                   f"Se puder, encurte: “{t[:60]}…”.")
            a.dxf.height, a.dxf.width = altura, fator
            alinhamento, ponto, _ = a.get_placement()
            al = next((sigla for sigla, valor in ALINHAMENTOS.items() if valor == alinhamento), None)
            if al is None:
                raise ErroMostravel(f"No padrão gráfico, o campo {_nome(a.dxf.tag)} do carimbo tem um alinhamento que a prancha não "
                                    f"usa. Alinhe-o pela linha de base ou pelo meio.")
            a.dxf.insert = _inicio_do_texto(t, ponto, altura, al, 0, fator)
        contorno = self.doc.blocks.get(CARIMBO).query('LWPOLYLINE[layer=="CARIMBO-LOGO"]').first
        x, y, _ = ref.dxf.insert
        self._registrar("carimbo", "carimbo", [(x + px, y + py) for px, py in contorno.get_points("xy")], True)


def _documento(padrao: Path):
    try:
        layers, carimbo = (ezdxf.readfile(padrao / nome) for nome in ("layers.dxf", "carimbo.dxf"))
    except (OSError, ezdxf.DXFError) as erro:
        raise ErroMostravel("O padrão gráfico das pranchas está incompleto: faltam o carimbo ou os layers.") from erro
    doc = ezdxf.new("R2013")
    doc.header["$INSUNITS"] = ezdxf.units.CM
    doc.header["$MEASUREMENT"] = 1
    doc.header["$LTSCALE"] = 2.5  # traço de 3,2 mm e vão de 0,6 mm no papel
    doc.header["$PSLTSCALE"] = 1
    doc.styles.add(ESTILO, font=FONTE)
    # Os layers vêm antes do carimbo: ele só acrescenta os dele.
    imp = Importer(layers, doc)
    imp.import_tables(["linetypes", "layers"])
    imp.finalize()
    imp = Importer(carimbo, doc)
    # Sem isto o `finalize` traz os layers do bloco na ordem de um conjunto, que muda a cada processo.
    imp.import_tables(["linetypes", "styles", "layers"])
    imp.import_block(CARIMBO, rename=False)
    imp.finalize()
    for escala in ESCALAS_DE_COTA:
        _estilo_de_cota(doc, escala)
    return doc


def _estilo_de_cota(doc, escala: int):
    mm = escala / 10  # 1 mm de papel em cm do modelo
    doc.dimstyles.new(f"SENA-{escala}", dxfattribs={
        "dimtxsty": ESTILO, "dimtxt": 1.8 * mm, "dimasz": mm, "dimtsz": 0.9 * mm, "dimexe": mm, "dimexo": 0.8 * mm,
        "dimgap": 0.5 * mm, "dimdec": 1, "dimrnd": 0.5, "dimzin": 8, "dimdsep": ord(","), "dimtad": 1, "dimtih": 0,
        "dimtoh": 0, "dimtix": 1, "dimtmove": 0, "dimclrt": 2, "dimscale": 1,
    })


# --- texto

def exigir_fonte():
    """Sem a Arial o ezdxf mediria e desenharia com outra letra, calado."""
    if not ARIAL.is_file():
        raise ErroMostravel("A fonte Arial não está instalada nesta máquina. Instale-a para gerar as pranchas.")
    if not fonts.font_manager.has_font(FONTE):
        fonts.build_system_font_cache()


@lru_cache(maxsize=None)
def _letras_da_fonte() -> frozenset[int]:
    with TTFont(ARIAL) as fonte:
        return frozenset(fonte.getBestCmap())


def _exigir_letras(t: str):
    for c in t:
        if ord(c) < 32 or ord(c) not in _letras_da_fonte():
            visivel = f"“{c}” (U+{ord(c):04X})" if c.isprintable() else f"U+{ord(c):04X}"
            raise ErroMostravel(f"A fonte Arial não tem o caractere {visivel}. Troque-o no texto “{t[:60].strip()}”.")


def para_text(t: str) -> str:
    """O texto como se grava em TEXT e ATTRIB: lá `%%` e `^` começam códigos (`%%c` é Ø). Medir sempre o original."""
    _exigir_letras(t)
    if t.endswith("^"):  # o ezdxf o apagaria no PDF e na prévia
        raise ErroMostravel(f"O texto “{t[-60:]}” termina em “^”. Complete-o ou tire o “^”.")
    return t.replace("^", "^ ").replace("%%", "%%%" * 2)


def para_mtext(t: str) -> str:
    """O mesmo para MTEXT, que ainda usa `\\`, `{` e `}`."""
    return re.sub(r"[\\{}]", r"\\\g<0>", para_text(t))


@lru_cache(maxsize=None)
def _medida(t: str) -> tuple[float, float, float, float, float]:
    """Avanço e contorno das letras (x0, y0, x1, y1) para altura 1."""
    if not t.strip():
        return 0.0, 0.0, 0.0, 0.0, 0.0
    fonte = fonts.make_font(FONTE, 1.0)
    a, b = fonte.text_path(t).extents()
    return fonte.text_width(t), a.x, a.y, b.x, b.y


def largura_do_texto(t: str, h: float) -> float:
    avanco, x0, _, x1, _ = _medida(t)
    return max(avanco, x1 - x0) * h


def encolher(t: str, largura: float, h: float) -> tuple[float, float]:
    """Altura e fator de largura com que o texto cabe: primeiro estreita a letra, depois diminui."""
    ocupado = largura_do_texto(t, h)
    if ocupado <= largura:
        return h, 1.0
    fator = largura / ocupado
    return (h, fator) if fator >= FATOR_MINIMO else (h * fator / FATOR_MINIMO, FATOR_MINIMO)


def _inicio_do_texto(t, p, h, al, giro, fator) -> Vec2:
    """Início da linha de base. Vai no `insert`: ao abrir o DWG, o AutoCAD desenha dali, sem refazer o alinhamento."""
    dx = {"L": 0, "C": -0.5, "R": -1}[al[-1]] * _medida(t)[0]
    dy = -0.5 if al[0] == "M" else 0
    return Vec2(p) + Vec2(dx * h * fator, dy * h).rotate_deg(giro)


def _retangulo_do_texto(t, p, h, al, giro, fator) -> list[Ponto]:
    avanco, x0, y0, x1, y1 = _medida(t)
    if not avanco:
        return []
    inicio = _inicio_do_texto(t, p, h, al, giro, fator)
    cantos = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    return [tuple(inicio + Vec2(x * h * fator, y * h).rotate_deg(giro)) for x, y in cantos]


def _item(id_: str, tipo: str, forma, cortado: bool) -> Item:
    pontos = forma.exterior.coords[:-1] if isinstance(forma, Polygon) else forma.coords
    return Item(id_, tipo, forma.bounds, list(pontos), cortado)


# --- carimbo

def _nome(campo: str) -> str:
    return " ".join(NOMES.get(p, p.lower()) for p in re.findall(r"[A-Z]+|\d+", campo.upper()))


def _exigir_preenchido(c: Carimbo):
    for campo in fields(c):
        valor = getattr(c, campo.name)
        if valor is None or (isinstance(valor, tuple) and None in valor) or (campo.name == "revisoes" and not valor):
            raise ErroMostravel(f"Falta preencher o campo {_nome(campo.name)} do carimbo.")
    for r in c.revisoes:
        for campo in fields(r):
            if getattr(r, campo.name) is None:
                qual = "" if r.numero is None else f" R{r.numero:02d}"
                raise ErroMostravel(f"Falta preencher o campo {_nome(campo.name)} da revisão{qual} do carimbo.")


def _campos(c: Carimbo, folha: str) -> dict[str, str]:
    _exigir_preenchido(c)
    larg, alt = FOLHAS[folha]
    campos = {
        "CODIGO": c.codigo, "ESCALA": c.escala, "PROJETO": c.projeto, "CLIENTE": c.cliente, "ENDERECO": c.endereco,
        "FASE": c.fase, "AREA": c.area, "DATA": c.data, "FOLHA": c.folha, "UNIDADE": "cm", "IDIOMA": "pt-BR",
        "FORMATO": f"{folha} ({larg}x{alt})", "REVISAO": f"{c.revisoes[-1].numero:02d}",
        "RT_NOME": c.rt[0], "RT_REG": c.rt[1], "VAL_NOME": c.validado[0], "VAL_REG": c.validado[1],
        "DES_NOME": c.desenhado[0], "DES_REG": c.desenhado[1],
    }
    for i, linha in enumerate(_assunto(c.assunto), 1):
        campos[f"ASSUNTO{i}"] = linha
    for i, (numero, r) in enumerate(_quadro_de_revisao(c.revisoes), 1):
        campos[f"REV{i}_NUMERO"] = f"{numero:02d}"
        if r:
            campos |= {f"REV{i}_DESCRICAO": r.descricao, f"REV{i}_AUTOR": r.autor, f"REV{i}_DATA": r.data}
    return {tag: " ".join(valor.split()) for tag, valor in campos.items()}


def _assunto(assunto: str) -> list[str]:
    linhas = []
    for linha in assunto.splitlines():
        atual = ""
        for palavra in linha.split():
            junto = f"{atual} {palavra}".strip()
            if atual and largura_do_texto(junto, 2.7) > LARGURAS["ASSUNTO1"]:
                linhas.append(atual)
                junto = palavra
            atual = junto
        if atual:
            linhas.append(atual)
    if len(linhas) > LINHAS_ASSUNTO:
        raise ErroMostravel(f"O assunto ocupa {len(linhas)} linhas, e o carimbo tem {LINHAS_ASSUNTO}. Encurte o assunto.")
    return linhas


def _quadro_de_revisao(revisoes: list[Revisao]) -> list[tuple[int, Revisao | None]]:
    """(número impresso, revisão) das cinco linhas, de baixo para cima.

    `quadro-revisao.ts` conta a partir da linha "EMISSÃO INICIAL" (01 = R00, como nas folhas entregues) e, sem ela,
    lê o número impresso como o da revisão. Por isso ela nunca sai do quadro e a numeração depende de ela existir.
    """
    if any(_emissao_inicial(r) and r.numero != 0 for r in revisoes):
        raise ErroMostravel("“Emissão inicial” só pode ser a descrição da R00. Descreva o que mudou na revisão.")
    if _emissao_inicial(revisoes[0]):
        soma, visiveis = 1, [revisoes[0], *revisoes[1:][-(LINHAS_REVISAO - 1):]]
    else:
        soma, visiveis = 0, revisoes[-LINHAS_REVISAO:]
    linhas = [(r.numero + soma, r) for r in visiveis]
    while len(linhas) < LINHAS_REVISAO:
        linhas.append((linhas[-1][0] + 1, None))
    return linhas


def _emissao_inicial(r: Revisao) -> bool:
    letras = "".join(c if c.isalnum() else " " for c in r.descricao.upper().replace("Ã", "A"))
    return " ".join(letras.split()) == "EMISSAO INICIAL"
