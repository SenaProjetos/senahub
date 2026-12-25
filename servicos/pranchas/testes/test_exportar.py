import json
import os
import re
import shutil
import subprocess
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
