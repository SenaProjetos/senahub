"""Saída da prancha: DXF, DWG (pelo ODA File Converter), PDF com texto e SVG da prévia."""

import random
import shutil
import subprocess
import sys
import tempfile
from contextlib import contextmanager
from pathlib import Path
from xml.etree import ElementTree

import ezdxf
from ezdxf.addons.drawing import RenderContext, layout
from ezdxf.addons.drawing.backend import Backend
from ezdxf.addons.drawing.config import BackgroundPolicy, ColorPolicy, Configuration, LineweightPolicy
from ezdxf.addons.drawing.frontend import UniversalFrontend
from ezdxf.addons.drawing.pipeline import RenderPipeline2d
from ezdxf.addons.drawing.svg import SVGBackend
from ezdxf.bbox import Cache
from ezdxf.math import BoundingBox2d, Vec2
from ezdxf.path import Command
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import FILL_EVEN_ODD, Canvas

from pranchas import papel
from pranchas.modelo import ErroMostravel
from pranchas.papel import CTB, FOLHAS, Prancha

MM = 72 / 25.4
VERSAO_ODA = "ACAD2013"  # a mesma do DXF
LIMITE_ODA_S = 180
CONFIG = Configuration(
    background_policy=BackgroundPolicy.WHITE, color_policy=ColorPolicy.COLOR, lineweight_policy=LineweightPolicy.ABSOLUTE)


@contextmanager
def _abrindo(caminho: Path):
    """Transforma a falha ao ler ou gravar `caminho` em frase."""
    caminho = Path(caminho)
    try:
        yield
    except OSError as erro:
        print(f"{caminho}: {erro!r}", file=sys.stderr)
        if not caminho.parent.is_dir():
            frase = f"A pasta {caminho.parent} não existe."
        elif isinstance(erro, PermissionError):
            frase = f"Não foi possível usar {caminho.name}: ele está aberto em outro programa ou protegido. Feche-o e tente de novo."
        elif isinstance(erro, FileNotFoundError):
            frase = f"O arquivo {caminho.name} não existe."
        else:
            frase = f"Não foi possível abrir ou gravar {caminho.name}. Confira o espaço em disco e tente de novo."
        raise ErroMostravel(frase) from erro


def dxf(p: Prancha, caminho: Path) -> None:
    if p.janelas:
        j = p.janelas[0]
        # Muda a vista que já existe: `set_modelspace_vport` cria outra, com identificador novo a cada exportação.
        [vista] = p.doc.viewports.get_config("*Active")
        vista.dxf.center, vista.dxf.height = j.centro, (j.retangulo[3] - j.retangulo[1]) * j.escala / 10
    auditoria = p.doc.audit()
    if auditoria.errors:
        print(f"{caminho}: {[e.message for e in auditoria.errors]}", file=sys.stderr)
        raise ErroMostravel("O desenho saiu com erro e não foi gravado. Avise o suporte.")
    # O ezdxf registraria as classes na ordem de um conjunto, que muda a cada processo.
    for tipo in sorted(p.doc.entitydb.dxf_types_in_use()):
        p.doc.classes.add_class(tipo)
    with _abrindo(caminho):
        p.doc.saveas(caminho)


def _desenhar(p: Prancha, doc, tubo: RenderPipeline2d) -> None:
    random.seed(0)  # o ezdxf sorteia um deslocamento mínimo na origem das hachuras
    UniversalFrontend(
        RenderContext(doc, ctb=str(p.padrao / CTB)), tubo, config=CONFIG, bbox_cache=Cache(),
    ).draw_layout(doc.paperspace(p.folha))


# --- DWG

def dwg(dxf: Path, saida: Path, oda: Path) -> None:
    converter(dxf, saida, oda)


def converter(entrada: Path, saida: Path, oda: Path) -> None:
    """DXF ↔ DWG, conforme a extensão da saída."""
    entrada, saida = Path(entrada), Path(saida)
    formato = saida.suffix[1:].upper()
    if not Path(oda).is_file():
        print(f"ODA File Converter não encontrado: {oda}", file=sys.stderr)
        raise ErroMostravel("O ODA File Converter não está instalado neste servidor. Sem ele não há DWG.")
    # O ODA converte pastas, não arquivos; o código de saída dele não é confiável, então o que vale é o arquivo.
    with tempfile.TemporaryDirectory(prefix="prancha-", ignore_cleanup_errors=True) as pasta:
        de, para = Path(pasta, "de"), Path(pasta, "para")
        de.mkdir()
        para.mkdir()
        with _abrindo(entrada):
            shutil.copyfile(entrada, de / f"folha{entrada.suffix.lower()}")
        escondido = subprocess.STARTUPINFO(dwFlags=subprocess.STARTF_USESHOWWINDOW, wShowWindow=subprocess.SW_HIDE)
        try:
            subprocess.run([str(oda), str(de), str(para), VERSAO_ODA, formato, "0", "1"],
                           timeout=LIMITE_ODA_S, startupinfo=escondido, capture_output=True)
        except (OSError, subprocess.TimeoutExpired) as erro:
            print(f"ODA: {erro!r}", file=sys.stderr)
            raise ErroMostravel(f"O ODA File Converter não terminou de gerar o {formato}. Tente de novo.") from erro
        pronto = para / f"folha{saida.suffix.lower()}"
        erros = [e.read_text(errors="replace") for e in sorted(para.glob("*.err"))]
        if erros or not pronto.is_file():
            print(f"ODA: {erros or 'nenhum arquivo gerado'}", file=sys.stderr)
            raise ErroMostravel(f"O ODA File Converter não conseguiu gerar o {formato} desta prancha.")
        with _abrindo(saida):
            shutil.copyfile(pronto, saida)


# --- PDF

def pdf(p: Prancha, dxf: Path, saida: Path) -> None:
    """Uma página do tamanho da folha: as letras vão como contorno, e por cima o mesmo texto, invisível."""
    larg, alt = FOLHAS[p.folha]
    with _abrindo(dxf):
        doc = ezdxf.readfile(dxf)
    if "Arial" not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(TTFont("Arial", str(papel.ARIAL)))
    # invariant: sem data nem identificador aleatório no arquivo
    canvas = Canvas(str(saida), pagesize=(larg * MM, alt * MM), pageCompression=1, invariant=1,
                    initialFontName="Arial")
    canvas.setTitle(p.carimbo.codigo)
    canvas.scale(MM, MM)
    canvas.setLineCap(1)
    canvas.setLineJoin(1)
    tubo = _ComTexto(_FundoPdf(canvas))
    _desenhar(p, doc, tubo)
    corpo = _corpo()
    for texto, m, altura in tubo.textos:
        a, b, _, _, c, d, _, _, _, _, _, _, e, f, _, _ = m
        t = canvas.beginText()
        t.setTextRenderMode(3)
        t.setFont("Arial", altura * corpo)
        t.setTextTransform(a, b, c, d, e, f)
        t.textOut(texto)
        canvas.drawText(t)
    with _abrindo(saida):
        canvas.save()


def _corpo() -> float:
    """Tamanho da fonte para maiúscula de altura 1, que é como o AutoCAD mede a altura do texto."""
    return papel.largura_do_texto("H", 1) / pdfmetrics.stringWidth("H", "Arial", 1)


class _Tubo(RenderPipeline2d):
    def get_vp_ltype_scale(self):
        """O AutoCAD (PSLTSCALE = 1) mede o tracejado em mm de papel; o ezdxf o aumentaria com a escala da janela."""
        return 1.0


class _ComTexto(_Tubo):
    """Guarda cada texto desenhado, com a matriz que o leva ao papel, inclusive os das janelas e das cotas."""

    def __init__(self, fundo):
        super().__init__(fundo)
        self.textos = []

    def draw_text(self, text, transform, properties, cap_height, dxftype="TEXT"):
        super().draw_text(text, transform, properties, cap_height, dxftype)
        if not text.strip():
            return
        meio = Vec2(transform.transform((papel.largura_do_texto(text, cap_height) / 2, cap_height / 2)))
        if self.clipping_portal.is_active:
            if self.clipping_portal.clip_point(meio) is None:
                return  # fora da janela
            transform = self.clipping_portal.transform_matrix(transform)
        self.textos.append((text, tuple(transform), cap_height))


class _FundoPdf(Backend):
    """Leva os traços do ezdxf ao reportlab. Medidas em mm."""

    def __init__(self, canvas: Canvas):
        super().__init__()
        self.canvas = canvas

    def _pena(self, properties):
        self.canvas.setStrokeColor(properties.color[:7])
        self.canvas.setLineWidth(max(properties.lineweight, 0.05))

    def _tinta(self, properties):
        opaco = int(properties.color[7:9] or "ff", 16) / 255
        self.canvas.setFillColor(properties.color[:7])
        self.canvas.setFillAlpha(opaco)

    def draw_point(self, pos, properties):
        self.draw_solid_lines([(pos, pos)], properties)

    def draw_line(self, start, end, properties):
        self.draw_solid_lines([(start, end)], properties)

    def draw_solid_lines(self, lines, properties):
        self._pena(properties)
        self.canvas.lines([(a.x, a.y, b.x, b.y) for a, b in lines])

    def draw_path(self, path, properties):
        self._pena(properties)
        self.canvas.drawPath(self._caminho([path], fechar=False), stroke=1, fill=0)

    def draw_filled_paths(self, paths, properties):
        self._tinta(properties)
        self.canvas.drawPath(self._caminho(paths, fechar=True), stroke=0, fill=1, fillMode=FILL_EVEN_ODD)

    def draw_filled_polygon(self, points, properties):
        self._tinta(properties)
        c = self.canvas.beginPath()
        primeiro, *resto = points.vertices()
        c.moveTo(primeiro.x, primeiro.y)
        for v in resto:
            c.lineTo(v.x, v.y)
        c.close()
        self.canvas.drawPath(c, stroke=0, fill=1, fillMode=FILL_EVEN_ODD)

    def _caminho(self, paths, fechar):
        c = self.canvas.beginPath()
        for path in paths:
            if not len(path):
                continue
            atual = path.start
            c.moveTo(atual.x, atual.y)
            for cmd in path.commands():
                fim = cmd.end
                if cmd.type == Command.MOVE_TO:
                    c.moveTo(fim.x, fim.y)
                elif cmd.type == Command.LINE_TO:
                    c.lineTo(fim.x, fim.y)
                else:
                    if cmd.type == Command.CURVE3_TO:  # o PDF só tem a curva de quatro pontos
                        c1, c2 = atual + (cmd.ctrl - atual) * (2 / 3), fim + (cmd.ctrl - fim) * (2 / 3)
                    else:
                        c1, c2 = cmd.ctrl1, cmd.ctrl2
                    c.curveTo(c1.x, c1.y, c2.x, c2.y, fim.x, fim.y)
                atual = fim
            if fechar:
                c.close()
        return c

    def draw_image(self, image_data, properties):
        raise NotImplementedError("a prancha não tem imagem")

    def set_background(self, color):
        pass

    def clear(self):
        pass


# --- SVG

def svg(p: Prancha, saida: Path) -> None:
    """A folha para a prévia, com uma forma transparente por item (`data-id`, `data-tipo`) no grupo `itens`."""
    larg, alt = FOLHAS[p.folha]
    fundo = SVGBackend()
    _desenhar(p, p.doc, _Tubo(fundo))
    raiz = fundo.get_xml_root_element(
        layout.Page(larg, alt, layout.Units.mm), settings=layout.Settings(fit_page=False),
        render_box=BoundingBox2d([(0, 0), (larg, alt)]))
    k = float(raiz.get("viewBox").split()[2]) / larg
    grupo = ElementTree.SubElement(raiz, "g", {"id": "itens", "fill": "transparent", "pointer-events": "all"})
    for item in p.itens:
        pontos = " ".join(f"{x * k:.0f},{(alt - y) * k:.0f}" for x, y in item.contorno)
        ElementTree.SubElement(grupo, "polygon", {"data-id": item.id, "data-tipo": item.tipo, "points": pontos})
    with _abrindo(saida):
        Path(saida).write_text(ElementTree.tostring(raiz, encoding="unicode"), encoding="utf-8")
