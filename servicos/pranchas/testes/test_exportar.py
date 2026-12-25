import json
import os
import re
import shutil
import subprocess
import sys
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree

import ezdxf
import pytest
from pypdf import PdfReader

from pranchas import exportar
from pranchas.modelo import ErroMostravel
from pranchas.papel import FOLHAS, Revisao
from testes.fabrica_prancha import prancha_de_teste

RAIZ = Path(__file__).parents[3]
CODIGO = "260000-SENA-EST-BAS-003-FOR"
MM = 72 / 25.4


@pytest.fixture
def oda() -> Path:
    caminho = os.environ.get("PRANCHAS_ODA")
    if not caminho:
        pytest.skip("PRANCHAS_ODA não definida: sem o ODA File Converter")
    return Path(caminho)


def _gerar(pasta: Path, **mudancas) -> tuple[Path, Path]:
    p = prancha_de_teste(**mudancas)
    dxf, pdf = pasta / "folha.dxf", pasta / "folha.pdf"
    exportar.dxf(p, dxf)
    exportar.pdf(p, dxf, pdf)
    return dxf, pdf


# --- PDF

@pytest.mark.parametrize("folha", FOLHAS)
def test_pdf_tem_o_tamanho_da_folha(tmp_path, folha):
    _, pdf = _gerar(tmp_path, folha=folha)
    [pagina] = PdfReader(pdf).pages
    assert (float(pagina.mediabox.width) / MM, float(pagina.mediabox.height) / MM) == pytest.approx(FOLHAS[folha], abs=0.01)


def _textos_do_pdf(pdf: Path) -> dict[str, tuple[float, float]]:
    """Texto → posição da linha de base, em mm."""
    achados = {}

    def visitar(texto, cm, tm, _fonte, _tamanho):
        if texto.strip():
            x, y = tm[4] * cm[0] + tm[5] * cm[2] + cm[4], tm[4] * cm[1] + tm[5] * cm[3] + cm[5]
            achados[texto.strip()] = (x / MM, y / MM)

    PdfReader(pdf).pages[0].extract_text(visitor_text=visitar)
    return achados


def test_pdf_tem_texto_do_papel_das_janelas_e_das_cotas(tmp_path):
    _, pdf = _gerar(tmp_path)
    texto = PdfReader(pdf).pages[0].extract_text()
    for t in ("PLANTA DE FORMAS - BLOCO A-1 - TÉRREO", "V1 20/50", "V2 Ø10 ção", "500", "300", "20/50", "QR-SENAHUB"):
        assert t in texto, t
    assert texto.count("V1 20/50") == 2  # uma por janela


DIFICIL = "fck 300 kgf/cm^2 e 50%%"


def _gerar_dificil(pasta: Path) -> Path:
    """O texto difícil no carimbo, no papel, no modelo e numa cota."""
    p = prancha_de_teste(projeto=DIFICIL, revisoes=[Revisao(0, "EMISSÃO INICIAL", "ABC", "25/12/2026"),
                                                    Revisao(1, DIFICIL, "ABC", "26/12/2026")])
    p.texto("nota:1", DIFICIL, (45, 100), 2.5, "L", papel=True)
    p.texto("nota:2", DIFICIL, (250, 150), 9, "C")
    p.cota("cota:1", (0, 350), (400, 350), 20, 50, texto="12 kgf/cm^2 50%%")
    dxf = pasta / "folha.dxf"
    exportar.dxf(p, dxf)
    exportar.pdf(p, dxf, pasta / "folha.pdf")
    exportar.svg(p, pasta / "folha.svg")
    return dxf


def test_pdf_leva_o_texto_original(tmp_path):
    _gerar_dificil(tmp_path)
    texto = PdfReader(tmp_path / "folha.pdf").pages[0].extract_text()
    assert texto.count(DIFICIL) == 5  # projeto, revisão, papel e uma por janela
    assert "%%%" not in texto and "^ 2" not in texto
    assert len(re.findall(r"12\s*kgf/cm\^2\s*50%%", texto)) == 2


def test_senahub_le_o_texto_original(tmp_path):
    _gerar_dificil(tmp_path)
    saida, lido = _verificar(tmp_path / "folha.pdf", 2)
    assert (saida, lido["descricao"]) == (0, DIFICIL)


def test_pdf_nome_de_120_caracteres_inteiro(tmp_path):
    nome = ("Edifício Residencial e Comercial Engenheiro Agrônomo Maximiliano Wanderley " * 2)[:119] + "W"
    _, pdf = _gerar(tmp_path, projeto=nome)
    assert nome in PdfReader(pdf).pages[0].extract_text()


def test_pdf_texto_no_lugar_do_desenho(tmp_path):
    _, pdf = _gerar(tmp_path)
    assert _textos_do_pdf(pdf)["PLANTA DE FORMAS - BLOCO A-1 - TÉRREO"] == pytest.approx((45, 190), abs=0.05)


def test_pdf_tracejado_em_mm_de_papel_como_no_autocad(tmp_path):
    # PSLTSCALE = 1: o traço tem o mesmo tamanho em janelas de escalas diferentes.
    _, pdf = _gerar(tmp_path)
    comandos = PdfReader(pdf).pages[0].get_contents().get_data().decode("latin-1")
    for y in ("380", "430"):  # a linha "oculta:1" nas janelas 1:50 e 1:75
        tracos = [float(b) - float(a) for a, b in re.findall(rf"([\d.]+) {y} m ([\d.]+) {y} l", comandos)]
        assert len(tracos) > 10 and max(tracos) == pytest.approx(3.175, abs=0.01)


def test_pdf_texto_so_invisivel(tmp_path):
    _, pdf = _gerar(tmp_path)
    comandos = PdfReader(pdf).pages[0].get_contents().get_data()
    com_letra = [b for b in re.findall(rb"\bBT\b.*?\bET\b", comandos, re.S) if b" Tj" in b]
    assert com_letra and all(b" 3 Tr " in b for b in com_letra)


# --- leitura pelo SENAHub

def _verificar(pdf: Path, numero_interno: int, codigo: str = CODIGO):
    tsx = RAIZ / "node_modules" / "tsx" / "dist" / "cli.mjs"
    if not tsx.exists() or not shutil.which("node"):
        pytest.skip("sem node_modules: rode npm install na raiz")
    r = subprocess.run(
        ["node", str(tsx), "--tsconfig", "tsconfig.server.json", "scripts/verificar-pdf-prancha.ts",
         str(pdf), codigo, str(numero_interno)],
        cwd=RAIZ, capture_output=True, text=True, encoding="utf-8", timeout=120,
    )
    assert r.stdout.strip(), r.stderr
    return r.returncode, json.loads(r.stdout.strip().splitlines()[-1])


TRES = [Revisao(0, "EMISSÃO INICIAL", "ABC", "01/10/2026"),
        Revisao(1, "Muda a seção dos pilares P3 e P7 - conforme a arquitetura", "DEF", "10/11/2026"),
        Revisao(2, "Inclui a laje L12, o reservatório superior e as vigas V20 a V27, e revisa as cotas dos eixos A-1 a "
                   "C-4 do pavimento térreo", "Fulano de Tal", "25/12/2026")]


@pytest.mark.parametrize("revisoes, numero", [(TRES[:1], 1), (TRES, 3), (
    [Revisao(0, "Para aprovação", "ABC", "01/10/2026"), *TRES[1:]], 3), (
    [*TRES, *(Revisao(n, f"Muda a viga V{n}", "ABC", "26/12/2026") for n in range(3, 8))], 8)])
def test_senahub_le_o_carimbo(tmp_path, revisoes, numero):
    _, pdf = _gerar(tmp_path, revisoes=revisoes)
    saida, lido = _verificar(pdf, numero)
    assert (saida, lido["problemas"]) == (0, [])
    assert lido["codigos"] == [CODIGO]  # o título da folha tem hífens e não entra
    assert lido["revisao"] == numero - 1
    assert lido["descricao"] == revisoes[-1].descricao
    assert lido["marcadores"] == 1


def test_senahub_acusa_revisao_e_codigo_errados(tmp_path):
    _, pdf = _gerar(tmp_path, revisoes=TRES)
    saida, lido = _verificar(pdf, 2)
    assert saida == 1 and any("R02" in p for p in lido["problemas"])
    saida, lido = _verificar(pdf, 3, "260000-SENA-EST-BAS-004-FOR")
    assert saida == 1 and any("003" in p for p in lido["problemas"])


def test_titulo_com_hifens_nao_vira_codigo(tmp_path):
    _, pdf = _gerar(tmp_path, assunto="Planta de formas - Pav. 1 - Bloco A-1 - Trecho 2-3\nCorte A-A", projeto="Lote 39-A - Quadra 12-B")
    assert _verificar(pdf, 1)[1]["codigos"] == [CODIGO]


# --- DXF

def test_duas_geracoes_iguais_dao_os_mesmos_arquivos(tmp_path):
    pares = []
    for nome in "ab":
        (tmp_path / nome).mkdir()
        pares.append(_gerar(tmp_path / nome))
    (dxf_a, pdf_a), (dxf_b, pdf_b) = pares
    assert dxf_a.read_bytes() == dxf_b.read_bytes()
    assert pdf_a.read_bytes() == pdf_b.read_bytes()


def test_arquivos_iguais_em_processos_diferentes(tmp_path):
    # O Python sorteia a ordem dos conjuntos a cada processo.
    programa = """
import hashlib, sys
from pathlib import Path
from pranchas import exportar
from testes.fabrica_prancha import prancha_de_teste
pasta, p = Path(sys.argv[1]), prancha_de_teste()
exportar.dxf(p, pasta / "f.dxf")
exportar.pdf(p, pasta / "f.dxf", pasta / "f.pdf")
exportar.svg(p, pasta / "f.svg")
print(*(hashlib.sha256((pasta / f"f.{e}").read_bytes()).hexdigest() for e in ("dxf", "pdf", "svg")))
"""
    saidas = []
    for semente in "12347":  # a 4 e a 7 caem em outra ordem
        r = subprocess.run([sys.executable, "-c", programa, str(tmp_path)], cwd=RAIZ / "servicos" / "pranchas",
                           env={**os.environ, "PYTHONHASHSEED": semente}, capture_output=True, text=True, timeout=120)
        assert r.returncode == 0, r.stderr
        saidas.append(r.stdout.split())
    assert len(saidas[0]) == 3
    assert all(s == saidas[0] for s in saidas)


def test_exportar_a_mesma_prancha_duas_vezes_da_o_mesmo_dxf(tmp_path):
    p = prancha_de_teste()
    for nome in ("a.dxf", "b.dxf"):
        exportar.dxf(p, tmp_path / nome)
    assert (tmp_path / "a.dxf").read_bytes() == (tmp_path / "b.dxf").read_bytes()
    [vista] = ezdxf.readfile(tmp_path / "a.dxf").viewports.get_config("*Active")
    assert (vista.dxf.center, vista.dxf.height) == ((250, 200), 1800)  # abre na primeira janela


def test_dxf_abre_sem_erros(tmp_path):
    dxf, _ = _gerar(tmp_path)
    auditoria = ezdxf.readfile(dxf).audit()
    assert not auditoria.errors and not auditoria.fixes


# --- DWG

def test_dwg_sem_oda_da_frase(tmp_path):
    dxf, _ = _gerar(tmp_path)
    with pytest.raises(ErroMostravel, match="ODA File Converter"):
        exportar.dwg(dxf, tmp_path / "folha.dwg", tmp_path / "nao-existe.exe")
    assert not (tmp_path / "folha.dwg").exists()


def test_dwg_que_o_conversor_nao_gera_da_frase(tmp_path, oda):
    ruim = tmp_path / "ruim.dxf"
    ruim.write_text("isto não é um DXF", encoding="utf-8")
    with pytest.raises(ErroMostravel, match="DWG"):
        exportar.dwg(ruim, tmp_path / "ruim.dwg", oda)


def _resumo(caminho: Path) -> dict:
    doc = ezdxf.readfile(caminho)
    folha = [l for l in doc.layouts if l.name != "Model"][0]
    espacos = {"modelo": doc.modelspace(), "papel": folha, "carimbo": doc.blocks.get("CARIMBO_SENA")}
    # O AutoCAD guarda uma janela principal por layout, fora do desenho.
    return {
        "tipos": {n: Counter(e.dxftype() for e in s if e.dxf.layer != "VIEWPORTS" and not (
            e.dxftype() == "VIEWPORT" and e.dxf.id == 1)) for n, s in espacos.items()},
        "textos": {n: Counter(e.dxf.text for e in s.query("TEXT")) for n, s in espacos.items()},
        "atributos": {a.dxf.tag: a.dxf.text for i in folha.query("INSERT") for a in i.attribs},
        "cotas": sorted((round(d.get_measurement(), 3), d.dxf.dimstyle) for d in doc.modelspace().query("DIMENSION")),
        "papel": (folha.name, folha.dxf.paper_width, folha.dxf.paper_height, folha.dxf.current_style_sheet),
        "layers": {l.dxf.name: (l.rgb, l.dxf.color, l.dxf.lineweight) for l in doc.layers},
        "janelas": [(round(v.dxf.view_height, 3), round(v.dxf.height, 3)) for v in folha.query('VIEWPORT[layer=="GER-VPORT"]')],
    }


@pytest.mark.parametrize("folha", FOLHAS)
def test_dwg_ida_e_volta(tmp_path, oda, folha):
    dxf, _ = _gerar(tmp_path, folha=folha)
    dwg, volta = tmp_path / "ação.dwg", tmp_path / "volta.dxf"
    exportar.dwg(dxf, dwg, oda)
    assert dwg.read_bytes()[:6] == b"AC1027"
    exportar.converter(dwg, volta, oda)
    antes, depois = _resumo(dxf), _resumo(volta)
    for chave, valor in antes.items():
        assert depois[chave] == valor, chave


def test_dwg_guarda_o_texto_original(tmp_path, oda):
    dxf = _gerar_dificil(tmp_path)
    exportar.dwg(dxf, tmp_path / "folha.dwg", oda)
    exportar.converter(tmp_path / "folha.dwg", tmp_path / "volta.dxf", oda)
    assert _resumo(tmp_path / "volta.dxf") == _resumo(dxf)
    doc = ezdxf.readfile(tmp_path / "volta.dxf")
    papel_, modelo = doc.paperspace("A1"), doc.modelspace()
    for espaco in (papel_, modelo):
        assert DIFICIL in [e.plain_text() for e in espaco.query("TEXT")]
    [ref] = papel_.query("INSERT")
    assert {a.dxf.tag: a.plain_text() for a in ref.attribs}["PROJETO"] == DIFICIL
    textos = [e.plain_text(fast=False) for d in modelo.query("DIMENSION") for e in d.virtual_entities() if e.dxftype() == "MTEXT"]
    assert "12 kgf/cm^2 50%%" in textos


# --- arquivos que não abrem

def test_arquivo_de_entrada_que_nao_existe(tmp_path, oda):
    p = prancha_de_teste()
    with pytest.raises(ErroMostravel, match="nao-existe.dxf"):
        exportar.pdf(p, tmp_path / "nao-existe.dxf", tmp_path / "folha.pdf")
    with pytest.raises(ErroMostravel, match="nao-existe.dxf"):
        exportar.dwg(tmp_path / "nao-existe.dxf", tmp_path / "folha.dwg", oda)


@pytest.mark.parametrize("problema, frase", [("pasta", "pasta"), ("aberto", "aberto em outro programa")])
def test_destino_que_nao_grava(tmp_path, oda, problema, frase):
    p, dxf = prancha_de_teste(), tmp_path / "boa.dxf"
    exportar.dxf(p, dxf)

    def destino(nome):
        if problema == "pasta":
            return tmp_path / "nao-existe" / nome
        caminho = tmp_path / nome
        caminho.touch()
        caminho.chmod(0o444)  # o mesmo PermissionError de um arquivo aberto no AutoCAD
        return caminho

    for nome, gravar in (("f.dxf", lambda s: exportar.dxf(p, s)), ("f.pdf", lambda s: exportar.pdf(p, dxf, s)),
                         ("f.svg", lambda s: exportar.svg(p, s)), ("f.dwg", lambda s: exportar.dwg(dxf, s, oda))):
        with pytest.raises(ErroMostravel, match=frase) as erro:
            gravar(destino(nome))
        assert nome in str(erro.value) or problema == "pasta"


# --- SVG

def test_svg_tem_os_itens_clicaveis(tmp_path):
    p = prancha_de_teste()
    exportar.svg(p, tmp_path / "folha.svg")
    raiz = ElementTree.parse(tmp_path / "folha.svg").getroot()
    ns = "{http://www.w3.org/2000/svg}"
    larg = float(raiz.get("viewBox").split()[2])
    assert raiz.get("width") == "841mm"
    grupo = [g for g in raiz.iter(f"{ns}g") if g.get("id") == "itens"][0]
    formas = [(f.get("data-id"), f.get("data-tipo")) for f in grupo]
    assert formas == [(i.id, i.tipo) for i in p.itens]
    [titulo] = [f for f in grupo if f.get("data-id") == "titulo:1"]
    x, y = map(float, titulo.get("points").split()[0].split(","))
    caixa = [i for i in p.itens if i.id == "titulo:1"][0].caixa
    assert caixa[0] - 0.1 <= x / larg * 841 <= caixa[2] + 0.1
    assert caixa[1] - 0.1 <= 594 - y / larg * 841 <= caixa[3] + 0.1
