"""Folha de teste com dados fictícios."""

from pathlib import Path

from shapely import Polygon

from pranchas.papel import Carimbo, Prancha, Revisao

PADRAO = Path(__file__).parent.parent / "padrao" / "2027-1"


def carimbo(**mudancas) -> Carimbo:
    dados = dict(
        codigo="260000-SENA-EST-BAS-003-FOR", assunto="Planta de formas do Térreo (+3,00)", escala="1:50",
        projeto="Edifício Exemplo", cliente="Cliente Exemplo", endereco="Rua Exemplo, 100 - Recife/PE",
        fase="Projeto Básico", area="Estrutura", data="25/12/2026", folha="03/06",
        rt=("Responsável Exemplo", "CREA 000000"), validado=("Validador Exemplo", "CREA 000001"),
        desenhado=("Desenhista Exemplo", "CFT 000002"),
        revisoes=[Revisao(0, "EMISSÃO INICIAL", "ABC", "25/12/2026")],
    )
    return Carimbo(**{**dados, **mudancas})


def prancha_de_teste(folha: str = "A1", **mudancas) -> Prancha:
    """Folha com um pouco de tudo: texto reto e girado, cotas, hachura, quadro e duas janelas."""
    p = Prancha(folha, carimbo(**mudancas), PADRAO)
    p.janela((40, 200, 340, 560), (250, 200), 50)
    p.janela((360, 300, 560, 560), (250, 200), 75)
    p.poligono("viga:V1", [(0, 0), (500, 0), (500, 20), (0, 20)], "EST-CONC-CORTE")
    p.linha("oculta:1", (0, 200), (500, 200), "EST-CONC-OCULTA")
    p.hachura("hachura:1", Polygon([(0, 20), (20, 20), (20, 300), (0, 300)]))
    p.hachura("hachura:2", Polygon([(480, 20), (500, 20), (500, 300), (480, 300)]), padrao="ANSI31", escala=5)
    p.texto("rotulo:V1", "V1 20/50", (250, 30), 9, "C")
    p.texto("rotulo:V2", "V2 Ø10 ção", (100, 100), 9, "MC", giro=35)
    p.cota("cadeia:x", (0, 0), (500, 0), -40, 50)
    p.cota("cadeia:y", (0, 0), (0, 300), 40, 50)
    p.texto("titulo:1", "PLANTA DE FORMAS - BLOCO A-1 - TÉRREO", (45, 190), 3.5, "L", layer="GER-TITULO", papel=True)
    p.tabela("quadro:1", 45, 170, [("Viga", 20), ("Seção", 25)], [("V1", "20/50"), ("V2", "15/40")], titulo="VIGAS")
    return p
