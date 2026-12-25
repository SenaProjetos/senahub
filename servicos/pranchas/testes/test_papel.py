import math
import re
import shutil
import struct
import zlib

import ezdxf
import pytest
from ezdxf.addons import text2path
from ezdxf.document import Drawing
from ezdxf.enums import TextEntityAlignment
from ezdxf.math import Vec2
from shapely import box

from pranchas import papel
from pranchas.modelo import ErroMostravel
from pranchas.papel import FOLHAS, Prancha, Revisao
from testes.fabrica_prancha import PADRAO, carimbo, prancha_de_teste


def _folha(p: Prancha):
    return p.doc.paperspace()


def _atributos(p: Prancha) -> dict:
    [ref] = _folha(p).query('INSERT[name=="CARIMBO_SENA"]')
    return {a.dxf.tag: a for a in ref.attribs}


def _textos(p: Prancha) -> dict[str, str]:
    return {tag: a.dxf.text for tag, a in _atributos(p).items()}


def _caixa_real(entidade):
    """Contorno das letras desenhadas pelo ezdxf, sem passar pelas contas de papel.py."""
    b = text2path.make_path_from_entity(entidade).bbox()
    return b.extmin.x, b.extmin.y, b.extmax.x, b.extmax.y


@pytest.mark.parametrize("folha", FOLHAS)
def test_tamanho_moldura_e_ctb(folha):
    larg, alt = FOLHAS[folha]
    p = Prancha(folha, carimbo(), PADRAO)
    dxf = _folha(p).dxf
    assert _folha(p).name == folha
    assert (dxf.paper_width, dxf.paper_height) == (larg, alt)
    assert dxf.current_style_sheet == "SENA-ESTRUTURAL.ctb"
    assert dxf.plot_layout_flags & 32, "sem o sinal de usar as penas, o CTB não vale"
    assert p.doc.header["$PSTYLEMODE"] == 1  # penas por cor (CTB), não por estilo com nome (STB)
    [moldura] = _folha(p).query('LWPOLYLINE[layer=="GER-FOLHA-MARGEM"]')
    xs, ys = zip(*moldura.get_points("xy"))
    assert (min(xs), min(ys), max(xs), max(ys)) == (25, 10, larg - 10, alt - 10)
    [ref] = _folha(p).query('INSERT[name=="CARIMBO_SENA"]')
    assert ref.dxf.insert.x == larg - 10 and ref.dxf.insert.y == 10
    [item] = [i for i in p.itens if i.tipo == "carimbo"]
    assert item.caixa == pytest.approx((larg - 10 - 179.5, 10.5, larg - 10, 160), abs=0.1)


def test_folha_desconhecida():
    with pytest.raises(ErroMostravel, match="A9"):
        Prancha("A9", carimbo(), PADRAO)


def test_atributos_do_carimbo():
    t = _textos(Prancha("A1L", carimbo(assunto="Planta\nCortes"), PADRAO))
    assert t["CODIGO"] == "260000-SENA-EST-BAS-003-FOR"
    assert (t["ASSUNTO1"], t["ASSUNTO2"], t["ASSUNTO3"]) == ("Planta", "Cortes", "")
    assert (t["PROJETO"], t["CLIENTE"]) == ("Edifício Exemplo", "Cliente Exemplo")
    assert (t["FASE"], t["AREA"], t["ESCALA"], t["FOLHA"]) == ("Projeto Básico", "Estrutura", "1:50", "03/06")
    assert (t["RT_NOME"], t["RT_REG"]) == ("Responsável Exemplo", "CREA 000000")
    assert (t["VAL_NOME"], t["DES_REG"]) == ("Validador Exemplo", "CFT 000002")
    assert (t["DATA"], t["UNIDADE"], t["IDIOMA"]) == ("25/12/2026", "cm", "pt-BR")
    assert t["FORMATO"] == "A1L (1189x594)"
    assert t["REVISAO"] == "00"


@pytest.mark.parametrize("campo, tag", [("projeto", "PROJETO"), ("endereco", "ENDERECO"), ("cliente", "CLIENTE")])
def test_nome_de_120_caracteres_cabe(campo, tag):
    nome = ("Edifício Residencial e Comercial Engenheiro Agrônomo Maximiliano Wanderley " * 2)[:119] + "W"
    p = Prancha("A1", carimbo(**{campo: nome}), PADRAO)
    a = _atributos(p)[tag]
    assert a.dxf.text == nome
    x0, _, x1, _ = _caixa_real(a)
    assert x1 - x0 <= papel.LARGURAS[tag]
    assert a.dxf.height >= 1.5  # a altura dos rótulos do próprio carimbo


def test_nome_curto_fica_na_altura_do_padrao():
    a = _atributos(Prancha("A1", carimbo(), PADRAO))["PROJETO"]
    assert (a.dxf.height, a.dxf.width) == (4.4, 1)


def test_nome_ilegivel_de_tao_longo_da_erro():
    with pytest.raises(ErroMostravel, match="projeto"):
        Prancha("A1", carimbo(projeto="Edifício " * 60), PADRAO)


def test_assunto_longo_quebra_e_seis_linhas_dao_erro():
    longo = "Planta de formas do pavimento térreo com detalhes das lajes nervuradas, dos capitéis e das vigas de borda "
    t = _textos(Prancha("A1", carimbo(assunto=longo * 2), PADRAO))
    assert " ".join(t[f"ASSUNTO{i}"] for i in range(1, 6)).split() == (longo * 2).split()
    with pytest.raises(ErroMostravel, match="assunto"):
        Prancha("A1", carimbo(assunto="\n".join("123456")), PADRAO)


def _quadro(revisoes):
    t = _textos(Prancha("A1", carimbo(revisoes=revisoes), PADRAO))
    return t["REVISAO"], [(t[f"REV{i}_NUMERO"], t[f"REV{i}_DESCRICAO"]) for i in range(1, 6)]


def _revisoes(*descricoes, desde=0):
    return [Revisao(n, d, "ABC", "25/12/2026") for n, d in enumerate(descricoes, desde)]


def test_quadro_conta_a_partir_da_emissao_inicial():
    # Como nas folhas entregues: a linha 01 é a emissão inicial (R00).
    assert _quadro(_revisoes("Emissão inicial", "Muda P1", "Muda V2")) == (
        "02", [("01", "Emissão inicial"), ("02", "Muda P1"), ("03", "Muda V2"), ("04", ""), ("05", "")])


def test_quadro_sem_emissao_inicial_usa_o_numero_da_revisao():
    assert _quadro(_revisoes("Para aprovação", "Muda P1"))[1][:3] == [("00", "Para aprovação"), ("01", "Muda P1"), ("02", "")]


def test_quadro_com_mais_de_cinco_guarda_a_emissao_inicial():
    revisao, linhas = _quadro(_revisoes("EMISSÃO INICIAL", "a", "b", "c", "d", "e", "f"))
    assert revisao == "06"
    assert linhas == [("01", "EMISSÃO INICIAL"), ("04", "c"), ("05", "d"), ("06", "e"), ("07", "f")]


def test_emissao_inicial_so_na_r00():
    with pytest.raises(ErroMostravel, match="Emissão inicial"):
        Prancha("A1", carimbo(revisoes=_revisoes("Para aprovação", "Emissão inicial.")), PADRAO)


@pytest.mark.parametrize("al", papel.ALINHAMENTOS)
@pytest.mark.parametrize("giro", [0, 35, 90])
def test_caixa_do_texto_no_papel(al, giro):
    p = Prancha("A1", carimbo(), PADRAO)
    p.texto("reto", "Viga ÇV12 (20/50)", (300, 300), 2.5, al, papel=True)
    p.texto("t", "Viga ÇV12 (20/50)", (300, 300), 2.5, al, giro=giro, papel=True)
    [item] = [i for i in p.itens if i.id == "t"]
    x0, y0, x1, y1 = _caixa_real(_folha(p).query("TEXT")[-2])
    esperado = [Vec2(300, 300) + (Vec2(c) - Vec2(300, 300)).rotate_deg(giro) for c in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    # Centralizado e à direita, o text2path alinha pelo contorno e o desenho pelo avanço: até 0,15 mm.
    for canto in esperado:
        assert min(canto.distance(Vec2(c)) for c in item.contorno) < 0.15
    xs, ys = [c.x for c in esperado], [c.y for c in esperado]
    assert item.caixa == pytest.approx((min(xs), min(ys), max(xs), max(ys)), abs=0.15)


def test_caixa_dentro_da_janela():
    p = Prancha("A1", carimbo(), PADRAO)
    p.texto("t", "L1", (1000, 2000), 10, "L", giro=90)  # antes da janela: a ordem não importa
    p.janela((100, 200, 300, 400), (1000, 2000), 50)
    [item] = [i for i in p.itens if i.id == "t"]
    [e] = p.doc.modelspace().query("TEXT")
    esperado = [c + (v - m) / 5 for v, m, c in zip(_caixa_real(e), (1000, 2000) * 2, (200, 300) * 2)]
    assert item.caixa == pytest.approx(esperado, abs=0.01)
    assert not item.cortado


def test_item_em_duas_janelas_cortado_e_fora():
    p = Prancha("A1", carimbo(), PADRAO)
    p.janela((100, 100, 200, 200), (0, 0), 50)
    p.janela((300, 100, 400, 200), (0, 0), 100)
    p.linha("dentro", (-10, 0), (10, 0), "GER-COTA")
    p.linha("passa", (0, 0), (300, 0), "GER-COTA")  # 60 mm na 1:50, 30 mm na 1:100
    p.linha("fora", (900, 900), (950, 900), "GER-COTA")
    por_id = {}
    for i in p.itens:
        por_id.setdefault(i.id, []).append((tuple(round(v, 6) for v in i.caixa), i.cortado))
    assert por_id["dentro"] == [((148, 150, 152, 150), False), ((349, 150, 351, 150), False)]
    assert por_id["passa"] == [((150, 150, 200, 150), True), ((350, 150, 380, 150), False)]
    assert "fora" not in por_id


def test_cota_inclinada_mede_a_distancia_e_tem_a_caixa_do_texto():
    p = Prancha("A1", carimbo(), PADRAO)
    p.janela((100, 100, 300, 300), (0, 0), 25)
    a = math.radians(25)
    p.cota("c", (0, 0), (20 * math.cos(a), 20 * math.sin(a)), 15, 25)
    [d] = p.doc.modelspace().query("DIMENSION")
    assert d.dxf.dimstyle == "SENA-25"
    [t] = [e for e in d.virtual_entities() if e.dxftype() == "MTEXT"]
    assert t.text == "20"
    [item] = [i for i in p.itens if i.id == "c"]
    cx, cy = (item.caixa[0] + item.caixa[2]) / 2, (item.caixa[1] + item.caixa[3]) / 2
    assert (cx, cy) == pytest.approx((200 + t.dxf.insert.x / 2.5, 200 + t.dxf.insert.y / 2.5), abs=0.1)
    assert item.tipo == "cota"


@pytest.mark.parametrize("escala", [100, 75, 50, 25, 10])
def test_texto_da_cota_tem_a_mesma_altura_no_papel(escala):
    estilo = Prancha("A1", carimbo(), PADRAO).doc.dimstyles.get(f"SENA-{escala}")
    assert estilo.dxf.dimtxt * 10 / escala == pytest.approx(1.8)
    assert estilo.dxf.dimtxsty == "SENA"


def test_tabela_devolve_a_base_e_registra_a_caixa():
    p = Prancha("A1", carimbo(), PADRAO)
    base = p.tabela("q", 50, 300, [("Pilar", 20), ("Observação", 30)], [("P1", "x" * 80)], altura_linha=5)
    assert base == 290
    [item] = [i for i in p.itens if i.id == "q"]
    assert item.caixa == (50, 290, 100, 300)
    celula = [e for e in _folha(p).query("TEXT") if e.dxf.text == "x" * 80][0]
    x0, _, x1, _ = _caixa_real(celula)
    assert 70 <= x0 and x1 <= 100


@pytest.mark.parametrize("padrao", [None, "ANSI31"])
def test_hachura_usa_a_cor_do_layer(padrao):
    p = Prancha("A1", carimbo(), PADRAO)
    p.hachura("h", box(0, 0, 10, 10) - box(2, 2, 4, 4), padrao=padrao)
    [h] = p.doc.modelspace().query("HATCH")
    assert (h.dxf.color, h.dxf.solid_fill, len(h.paths)) == (256, padrao is None, 2)


def test_linhas_do_carimbo_na_pena_fina_e_moldura_na_grossa():
    # As linhas do bloco estão no layer 0 e herdam a cor do layer em que ele é inserido.
    p = Prancha("A1", carimbo(), PADRAO)
    [ref] = _folha(p).query('INSERT[name=="CARIMBO_SENA"]')
    assert p.doc.layers.get(ref.dxf.layer).dxf.color == 7


def test_id_vazio_nao_registra():
    p = Prancha("A1", carimbo(), PADRAO)
    p.texto(None, "solto", (100, 100), 2, "L", papel=True)
    assert [i.tipo for i in p.itens] == ["carimbo"]


def test_layer_fora_do_padrao():
    with pytest.raises(ValueError, match="LAYER-X"):
        Prancha("A1", carimbo(), PADRAO).linha("a", (0, 0), (1, 1), "LAYER-X")


def test_janelas_nao_plotam():
    p = prancha_de_teste()
    assert p.doc.layers.get("GER-VPORT").dxf.plot == 0
    assert len(_folha(p).query('VIEWPORT[layer=="GER-VPORT"]')) == 2


def test_sem_arial_da_frase(monkeypatch, tmp_path):
    monkeypatch.setattr(papel, "ARIAL", tmp_path / "arial.ttf")
    with pytest.raises(ErroMostravel, match="Arial"):
        Prancha("A1", carimbo(), PADRAO)


def test_padrao_versionado_so_tem_o_carimbo_e_vem_vazio():
    import ezdxf

    doc: Drawing = ezdxf.readfile(PADRAO / "carimbo.dxf")
    assert [b.name for b in doc.blocks if not b.is_any_layout] == ["CARIMBO_SENA"]
    assert len(doc.modelspace()) == len(doc.paperspace()) == 0
    bloco = doc.blocks.get("CARIMBO_SENA")
    assert {a.dxf.text for a in bloco.query("ATTDEF")} == {""}
    fixos = {e.dxf.text if e.dxftype() == "TEXT" else e.text for e in bloco.query("TEXT MTEXT")}
    assert fixos == {
        "REV.", "DESCRIÇÃO", "AUTOR", "DATA", "PROJETO", "CLIENTE", "ÁREA", "FASE", "ASSUNTO", "EMISSÃO INICIAL",
        "ESCALA", "UNIDADE", "IDIOMA", "FORMATO (mm)", "RESPONSÁVEL TÉCNICO", "VALIDADO", "DESENHADO",
        "CÓDIGO DO DOCUMENTO", "REVISÃO:", "FOLHA", "QR-SENAHUB",
    }


# --- texto do usuário

DIFICEIS = ["fck 300 kgf/cm^2 e 50%%", "50%%c", "^2", "a^ b", "%%%", "100% e 5%%%%", "%%u%%^J"]


@pytest.mark.parametrize("t", DIFICEIS)
def test_circunflexo_e_porcento_nao_viram_codigo(t):
    p = Prancha("A1", carimbo(projeto=t), PADRAO)
    p.texto("t", t, (100, 300), 3, "L", papel=True)
    [entidade] = [e for e in _folha(p).query("TEXT") if e.dxf.insert.x == 100]
    assert entidade.plain_text() == t
    assert _atributos(p)["PROJETO"].plain_text() == t
    [item] = [i for i in p.itens if i.id == "t"]
    assert item.caixa == pytest.approx(_caixa_real(entidade), abs=0.05)  # mede o original, não o código


def test_codigos_do_autocad_como_eles_sao_gravados():
    # `%%%` é o jeito do AutoCAD de escrever um `%`; `^` seguido de espaço, o de escrever `^`.
    p = Prancha("A1", carimbo(projeto="cm^2 50%%"), PADRAO)
    assert _textos(p)["PROJETO"] == "cm^ 2 50%%%%%%"


@pytest.mark.parametrize("t", [*DIFICEIS, r"a\P{b}\\c"])
def test_cota_com_texto_proprio(t):
    p = Prancha("A1", carimbo(), PADRAO)
    p.janela((100, 100, 300, 300), (0, 0), 25)
    p.cota("c", (0, 0), (200, 0), 15, 25, texto=t)
    [d] = p.doc.modelspace().query("DIMENSION")
    [m] = [e for e in d.virtual_entities() if e.dxftype() == "MTEXT"]
    assert m.plain_text(fast=False) == t
    [item] = [i for i in p.itens if i.id == "c"]
    _, x0, _, x1, _ = papel._medida(t)
    assert item.caixa[2] - item.caixa[0] == pytest.approx((x1 - x0) * 1.8, abs=0.01)


def test_circunflexo_no_fim_da_frase():
    # O ezdxf o apagaria no PDF e na prévia, calado; no DWG ele ficaria.
    with pytest.raises(ErroMostravel, match="termina em"):
        Prancha("A1", carimbo(projeto="kgf/cm^"), PADRAO)


def test_caractere_que_a_fonte_nao_tem():
    with pytest.raises(ErroMostravel, match="漢"):
        Prancha("A1", carimbo(cliente="Cliente 漢"), PADRAO)
    p = Prancha("A1", carimbo(), PADRAO)
    with pytest.raises(ErroMostravel, match="漢"):
        p.texto("t", "nota 漢", (100, 300), 3, "L", papel=True)
    with pytest.raises(ErroMostravel, match="漢"):
        p.cota("c", (0, 0), (200, 0), 15, 25, texto="漢")
    with pytest.raises(ErroMostravel, match=r"U\+000A"):
        p.texto("t", "duas\nlinhas", (100, 300), 3, "L", papel=True)


# --- campos que faltam e avisos

@pytest.mark.parametrize("mudanca, nome", [
    ({"revisoes": []}, "revisões"), ({"revisoes": None}, "revisões"), ({"cliente": None}, "cliente"),
    ({"assunto": None}, "assunto"), ({"rt": None}, "responsável técnico"), ({"desenhado": ("Fulano", None)}, "desenhado por"),
    ({"revisoes": [Revisao(0, None, "ABC", "25/12/2026")]}, "descrição"),
    ({"revisoes": [Revisao(0, "EMISSÃO INICIAL", "ABC", "25/12/2026"), Revisao(1, "Muda a V1", None, "26/12/2026")]}, "autor"),
])
def test_campo_vazio_no_carimbo_da_o_nome(mudanca, nome):
    with pytest.raises(ErroMostravel, match=nome):
        Prancha("A1", carimbo(**mudanca), PADRAO)


def test_letra_pequena_no_carimbo_vira_aviso():
    assert Prancha("A1", carimbo(), PADRAO).avisos == []  # os números do quadro têm 1,5 mm no padrão, sem encolher
    [aviso] = Prancha("A1", carimbo(rt=("Nome Muito Comprido " * 4, "CREA 0")), PADRAO).avisos
    assert "responsável técnico" in aviso


# --- penas

def test_autocad_usa_a_cor_das_penas():
    # Lido cru: o ezdxf ignora estes sinais e mostra a cor certa mesmo quando o AutoCAD plota colorido.
    bruto = (PADRAO / papel.CTB).read_bytes()
    soma, tamanho, comprimido = struct.unpack("<3I", bruto[48:60])
    texto = zlib.decompress(bruto[60:]).decode("latin-1")
    assert (soma, tamanho, comprimido) == (zlib.adler32(bruto[60:]), len(texto), len(bruto) - 60)
    penas = re.findall(r"\n  color=(-?\d+)\n  mode_color=(-?\d+)\n  color_policy=(\d+)\n", texto)
    assert len(penas) == 255
    for cor, cor_do_modo, politica in penas:
        assert (int(cor) & 0xFFFFFFFF) >> 24 == 0xC3  # cor explícita
        assert cor == cor_do_modo
        assert int(politica) & 4  # usar a cor da pena, não a do objeto


def test_espessura_do_layer_e_a_da_pena():
    # O número da pena no CTB conta a partir de 1 (0 = a do objeto). O AutoCAD usa a pena; o PDF e a prévia, a do layer.
    texto = zlib.decompress((PADRAO / papel.CTB).read_bytes()[60:]).decode("latin-1")
    tabela = [float(v) for v in re.findall(r"^ \d+=([\d.]+)$", texto, re.M)]
    penas = [int(n) for n in re.findall(r"\n  lineweight=(\d+)\n", texto)]
    for layer in Prancha("A1", carimbo(), PADRAO).doc.layers:
        if layer.dxf.name.startswith(("GER-", "EST-", "SENA_")):
            assert layer.dxf.lineweight == round(tabela[penas[layer.dxf.color - 1] - 1] * 100), layer.dxf.name


# --- o que o AutoCAD lê diferente do ezdxf

@pytest.mark.parametrize("giro", [0, 35])
@pytest.mark.parametrize("al", papel.ALINHAMENTOS)
def test_ponto_de_insercao_do_texto_alinhado(al, giro):
    # No DWG o AutoCAD desenha a partir do início da linha de base (`insert`), sem refazer a conta do alinhamento.
    p = Prancha("A1", carimbo(), PADRAO)
    p.texto("t", "Seção 20/50", (300, 300), 5, al, giro=giro, papel=True, fator=0.8)
    [e] = [e for e in _folha(p).query("TEXT") if e.dxf.text == "Seção 20/50"]
    antes = _caixa_real(e)
    e.dxf.halign = e.dxf.valign = 0
    assert _caixa_real(e) == pytest.approx(antes, abs=0.3)  # o ezdxf alinha pela tinta da letra


def test_ponto_de_insercao_no_carimbo():
    p = Prancha("A1", carimbo(rt=("Nome Muito Comprido Mesmo Para Caber No Campo", "CREA 0")), PADRAO)
    textos = [a for a in _atributos(p).values() if a.dxf.text] + list(p.doc.blocks.get(papel.CARIMBO).query("TEXT"))
    assert {"RT_NOME", "REV1_DATA"} <= {a.dxf.tag for a in textos if a.dxftype() == "ATTRIB" and a.dxf.halign}
    for a in textos:
        antes = _caixa_real(a)
        a.dxf.halign = a.dxf.valign = 0
        assert _caixa_real(a) == pytest.approx(antes, abs=0.3), a.dxf.text


def test_hachura_do_carimbo_sem_recorte_de_texto():
    # O AutoCAD deixa um buraco branco onde havia texto quando a hachura foi feita; o ezdxf não mostra.
    for h in Prancha("A1", carimbo(), PADRAO).doc.blocks.get(papel.CARIMBO).query("HATCH"):
        assert not [c for c in h.paths if c.path_type_flags & ezdxf.const.BOUNDARY_PATH_TEXTBOX]


def test_cabecalho_do_quadro_em_cinza_opaco_por_baixo_do_texto():
    # O AutoCAD não plota transparência por padrão: o cinza sairia escuro.
    p = Prancha("A1", carimbo(), PADRAO)
    p.tabela("q", 50, 300, [("Pilar", 20), ("Seção", 30)], [("P1", "20/50")])
    entidades = list(_folha(p))
    [fundo] = [e for e in entidades if e.dxftype() == "HATCH"]
    assert fundo.rgb == (213, 213, 213) and fundo.dxf.solid_fill
    quadro = [e for e in entidades if e.dxf.layer == "GER-TITULO" or e.dxftype() == "TEXT"]
    assert len(quadro) > 5 and all(entidades.index(fundo) < entidades.index(e) for e in quadro)


def test_nada_na_folha_e_transparente():
    p = prancha_de_teste()
    entidades = [e for espaco in (*p.doc.layouts, *p.doc.blocks) for e in espaco]
    assert not [e for e in entidades if e.dxf.hasattr("transparency") and e.transparency]
    assert not [l.dxf.name for l in p.doc.layers if l.transparency]


def test_alinhamento_do_carimbo_que_nao_e_suportado(tmp_path):
    for nome in ("layers.dxf", papel.CTB):
        shutil.copyfile(PADRAO / nome, tmp_path / nome)
    doc = ezdxf.readfile(PADRAO / "carimbo.dxf")
    [campo] = doc.blocks.get(papel.CARIMBO).query('ATTDEF[tag=="PROJETO"]')
    campo.set_placement(campo.dxf.insert, align=TextEntityAlignment.TOP_LEFT)
    doc.saveas(tmp_path / "carimbo.dxf")
    with pytest.raises(ErroMostravel, match="campo projeto"):
        Prancha("A1", carimbo(), tmp_path)
