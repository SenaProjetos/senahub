import json
import os
import subprocess
import sys
from datetime import datetime
from pathlib import Path

import pytest

from pranchas.listagens import (
    LdfPavimento,
    Sapata,
    ler_areas,
    ler_cobrimentos,
    ler_cotas,
    ler_fck,
    ler_fundacoes,
    ler_ldf,
    ler_listagens,
    ler_sapatas,
    ler_xml,
    listagens_de_json,
    listagens_para_json,
)
from pranchas.modelo import DadosLaje, Material, Secao

# Trechos copiados das listagens dos modelos de teste.
LDF = """\
$------------------------------------------------------------------------------
$     CAD/TQS - Modelador Estrutural
$
$     23/12/2026 - 14:09:00
$     Pavimento Térreo      Projeto 3
$------------------------------------------------------------------------------
GEOMETRIA
$
$     Geometria de vigas
$
  V1     EIXO     2RV216      64N         65N         66N         67N      -
            68N         69N         70N         71N         72N         73 -
        N         15AV219  
  V9     'VT1 [B26 - B22]' EIXO    46P8026     47P8022 
  V1004  'V4' EIXO    44P13       94RV1033  
  V2     EIXO FIC 2 11     84 PF 0 0 15.00 15.00 0 DFS 315.00
  V8002  'VR2' EIXO PINF    76P8003 DFS 0.00
$
$     Geometria de pilares
$
  P5     16 CON
  P28    12 NAS
  P29    'CONT. 1' 13 MOR
  P99    60 FUNDACAO SVENTO NDETALHAR FICTICIO
  P8001  'S1' 18 FUNDACAO RP1 SVENTO
  P8003  'B3' 76 FUNDACAO RP3 SVENTO
$
$     Geometria de lajes
$
  L1      GRE AREA 37033.42    38    43    42    41    35    36    37 -
         ANG 90.000
  L2      GRE AREA 55255.97     5 LIV    25    61    60    59    58 LIV -
            57    56    55    54    53    52    51    50     4 ANG -35.000
  L3      GRE AREA 208315.57    31    32 LIV    63    62    61    25    65 
  L104    GRE PATAMAR AREA 30004.26    89 LIV    90 ANG 305.000 IDENTESC 'Escada-1'
  L8002  'E2' GRE LANCE 25.50 17.50 10 AREA 25630.54 -
         INC 205.00 125.05 157.00 315.00 2 0 305.00    92 DFS 315.00 ANG 305.000
  L8003  'R1' GRE AREA 46038.06 INC 10.00 0.00 5.00 ANG 0.000
$
$     Formas de nervuras
$
VNERV-3678.439453,  990.000001 ANG  90.00000 ESX120.0000 ESY 40.0000 NVD 208

DIMENSOES
$
$     Dimensões de vigas
$
  V1     S1 15.0/45.0 DFS 53.00 S2 15.0/45.0 DFS 53.00 TOR 6.67 -
         VOL 5510.92 247991.62
  V2     S1 15.0/115.0 DFS 35.00 INE 0.0 6.67 0.00 1 1 S2 15.0/75.0 -
         DFS 75.00 INE 0.0 6.67 0.00 1 1 S3 15.0/115.0 DFS 35.00 -
         INE 0.0 6.67 0.00 1 1 TOR 6.67 VOL 3900.00 343500.00
  V3     S1 20.0/40.0 S2 20.0/40.0 S3 20.0/40.0 S4 20.0/40.0 S5 20.0/40.0 S6 -
         20.0/40.0 VOL 51332.00 2053280.00
  V9     S1 14.0/40.0 VOL 4458.74 178349.65
  V22    S1 10.0/14.8 SEC 'W 150 x 13,0' MAT 'ASTM A36 250MPa' NDETALHAR
  V1004  S1 15.0/60.0 DFS -20.00 VOL 4458.74 178349.65
$
$     Dimensões de pilares
$
  P5     R 15.000/30.000  ANG 35.000 BASE 7.499133,22.500646
  P7     C 40.000 BASE 0.376916,-0.074240
  P17    R 15.000/40.000  ANG 35.000 BASE 7.503241,16.575413
  PSU 17  -2536.893612,860.968422; -2524.606331,869.572068; -
         -2541.813624,894.146630; -2554.100905,885.542983; -
         -2536.893612,860.968422;
  P8001  R 40.000/25.000  BASE 20.000000,12.500000 EMCONTSOL -
         FUNDACAO 0 0 0.0 0.0 1 110.00 120.00 40.00 25.00 -0.00 0.00 40.00 20.00 -
         20.00 0.000 0.880 0.353
  P8003  R 70.000/70.000  ANG 358.399 BASE 35.000022,41.026315 DFS 60.000 -
         FUNDACAO 1 0 0.0 0.0 1 70.00 70.00 70.00 1 0 40.00 20.00 0.00 0.00 35.00 400.00 358.399 1.960 0.343
$
$     Dimensões de lajes
$
  L1     10.000 DFS 83.000 LARM 1 1
  L2     NERV CAPA 4.00 HN 8.00 ENCH 0.018 LNX 10.00 DNX 40.00 LSX 0.00 -
         LNY 0.00 DNY 0.00 LSY 0.00 -
         TRELICADA 'EPS Unidirecional' 'H08/40/120' 1 0.0 4.0 14.0 4.0 0 -
         LARM 2 1
  L3     15.000 BALANCO LARM 2 1
FIM
"""


def test_ldf_vigas():
    vigas = ler_ldf(LDF).vigas
    assert vigas["V1"] == [Secao("R", (15.0, 45.0))]
    assert vigas["V2"] == [Secao("R", (15.0, 115.0)), Secao("R", (15.0, 75.0))]
    assert vigas["V3"] == [Secao("R", (20.0, 40.0))]  # a linha quebra entre S6 e a medida


def test_ldf_usa_o_titulo_que_aparece_no_3d():
    vigas = ler_ldf(LDF).vigas
    assert vigas["V4"] == [Secao("R", (15.0, 60.0))]
    assert "VT1 [B26 - B22]" in vigas
    assert not {"V1004", "V9"} & set(vigas)


def test_ldf_pilares():
    # O PSU não troca a seção e a fundação (S1, B3) não é pilar.
    assert ler_ldf(LDF).pilares == {
        "P5": Secao("R", (15.0, 30.0)),
        "P7": Secao("C", (40.0,)),
        "P17": Secao("R", (15.0, 40.0)),
    }


def test_ldf_lajes():
    assert ler_ldf(LDF).lajes == {
        "L1": DadosLaje(10.0, False, None, 90.0),
        "L2": DadosLaje(12.0, True, 4.0, -35.0),
        "L3": DadosLaje(15.0, False, None, None),
    }


def test_ldf_perfil_metalico_nao_vira_retangulo():
    ldf = ler_ldf(LDF)
    assert "V22" not in ldf.vigas
    assert ldf.nao_lidos == ["V22"]


@pytest.mark.parametrize(
    "certo, errado, tabela, nome",
    [
        ("S1 15.0/45.0 DFS 53.00 S2", "S1 15.0/45.0DFS 53.00 S2", "vigas", "V1"),
        ("S1 15.0/45.0 DFS", "S115.0/45.0 DFS", "vigas", "V1"),
        ("S2 15.0/45.0 DFS", "S215.0/45.0 DFS", "vigas", "V1"),
        ("S1 15.0/45.0 DFS", "S1 15.0/45.015.0/45.0 DFS", "vigas", "V1"),
        ("S1 15.0/45.0 DFS", "S1 0.0/45.0 DFS", "vigas", "V1"),
        ("S1 15.0/45.0 DFS", "S1 ****/45.0 DFS", "vigas", "V1"),
        ("DFS 53.00 TOR 6.67", "SEC W150 TOR 6.67", "vigas", "V1"),
        ("DFS 53.00 TOR 6.67", "MIS 60.0 TOR 6.67", "vigas", "V1"),
        ("DFS 53.00 TOR 6.67", "T 60.0 10.0 TOR 6.67", "vigas", "V1"),
        ("ANG 35.000 BASE 7.499133", "MIS 60.0 BASE 7.499133", "pilares", "P5"),
        ("S2 15.0/75.0", "S3 15.0/75.0", "vigas", "V2"),
        ("S6 -\n         20.0/40.0", "S6 -\n         ", "vigas", "V3"),
        ("S6 -\n         20.0/40.0 VOL 51332.00 2053280.00", "S6 20.0/40.0 -", "vigas", "V3"),
        ("R 15.000/30.000  ANG", "R 15.000/30.00035.000  ANG", "pilares", "P5"),
        ("R 15.000/30.000  ANG", "R 15.000/30.000ANG", "pilares", "P5"),
        ("R 15.000/30.000  ANG", "U 15.000/30.000  ANG", "pilares", "P5"),
        ("C 40.000 BASE", "C 0.000 BASE", "pilares", "P7"),
        ("L1     10.000 DFS", "L1     10.00083.000 DFS", "lajes", "L1"),
        ("CAPA 4.00 HN 8.00", "CAPA 4.00 HN 8.000.018", "lajes", "L2"),
        ("CAPA 4.00 HN 8.00", "CAPA 4.00 HN 0.00", "lajes", "L2"),
    ],
)
def test_ldf_fora_do_formato_fica_nao_lido(certo, errado, tabela, nome):
    assert LDF.count(certo) == 1, certo
    antes, depois = ler_ldf(LDF), ler_ldf(LDF.replace(certo, errado))
    esperado = getattr(antes, tabela)
    del esperado[nome]
    antes.nao_lidos = sorted([*antes.nao_lidos, nome])
    assert depois == antes  # e o vizinho continua certo


def test_ldf_nome_repetido_com_medidas_diferentes_fica_nao_lido():
    ldf = ler_ldf(LDF.replace("  V3     S1", "  V1     S1"))
    assert "V1" not in ldf.vigas and "V1" in ldf.nao_lidos


def test_ldf_marcas():
    assert ler_ldf(LDF).marcas == {
        "V2": "ficticia", "VR2": "rampa_de_baixo", "P28": "nasce", "CONT. 1": "morre", "P99": "ficticia",
        "L104": "escada", "E2": "escada", "R1": "rampa",
    }


def test_fundacoes():
    # O bloco (B3) não é sapata. O pilar do dimensionamento pode ser antigo: px e py ficam vazios.
    assert ler_fundacoes(LDF) == ({"S1": Sapata(110.0, 120.0, 40.0, 20.0, topo_a=40.0, topo_b=25.0)}, set(), {"B3"})


@pytest.mark.parametrize(
    "certo, errado",
    [
        ("110.00 120.00 40.00", "110.00120.00 40.00"),
        ("110.00 120.00 40.00", "110.00 0.00 40.00"),
        ("20.00 -\n         20.00 0.000", "20.00 -\n         25.00 0.000"),
        ("EMCONTSOL -", "MIS 60.0 -"),
        ("FUNDACAO 0 0", "FUNDACAO 7 0"),
        ("EMCONTSOL -\n         FUNDACAO 0 0 0.0 0.0 1 110.00 120.00 40.00 25.00 -0.00 0.00 40.00 20.00 -\n"
         "         20.00 0.000 0.880 0.353", "EMCONTSOL"),  # a geometria diz que é fundação; a medida não veio
    ],
)
def test_sapata_do_ldf_fora_do_formato(certo, errado):
    assert LDF.count(certo) == 1
    texto = LDF.replace(certo, errado)
    assert ler_fundacoes(texto)[:2] == ({}, {"S1"})
    assert "S1" not in ler_ldf(texto).pilares


def test_ldf_sem_secoes():
    assert ler_ldf("") == LdfPavimento()
    assert ler_ldf(LDF.replace("Dimensões de lajes", "Outra coisa")).lajes == {}


GREFOR = """\
fck definido no edifício
=========================
Valor =         30 MPa     

fck do concreto, MPa     ........................             30         ( FCK   )
Fator VEC p/cálculo de E em função do fck .......       13900.00         ( VEC   )
"""


def test_fck():
    assert ler_fck(GREFOR) == 30.0
    assert ler_fck(GREFOR.replace(" 30 ", " 35 ")) == 35.0


@pytest.mark.parametrize(
    "texto",
    [
        "",
        "\n".join(GREFOR.splitlines()[3:]),  # só uma das duas leituras
        "\n".join(GREFOR.splitlines()[:3]),
        GREFOR.replace("30 MPa", "35 MPa"),  # os dois não concordam
        GREFOR.replace("30         ( FCK", "3013900.00( FCK"),
        GREFOR.replace("30 MPa", "300 kgf/cm2"),
        GREFOR.replace(" 30 ", " 0 "),
    ],
)
def test_fck_nao_reconhecido(texto):
    assert ler_fck(texto) is None


ESTRIB = """\
       VIGA=     2 - V2                                              -COBR.SUPER.DIFER.= 0.0 CM -COBR.= 2.5 CM
-----------------------------------------------------------------------------------------------------
       VIGA=     3 - V3                                              -COBR.SUPER.DIFER.= 0.0 CM -COBR.= 2.5 CM
"""
SELEC = """\
  Cobr     : Cobrimento utilizado no lance
-----------------------------------------------------------------------------------------------------------------------------------
PILAR:P1                                                                                                  num:  1 Lances:  1 à  11
-----------------------------------------------------------------------------------------------------------------------------------
Lance  Título         Seção         Área   NFer  Bitola PDD      As   Taxa  Estr   C/  PP  fck   Cobr    T  Lbd    Ni  2OrdM
                       [cm]         [cm2]         [mm]  x y    [cm2]   [%]  [mm]  [cm]    (MPa)  (cm)
   9  Patamar2        15.x  35.     525.0    0    12.5  S S      4.9  0.93   6.3          35.0    2.5                               
   2   1o Andar       15.x  35.     525.0    8    10.0  N N      6.3  0.45   5.0  12.0 N  35.0    2.5  19.9  51. 0.0930 ----        
   8  Patamar1        15.x  35.     525.0    4    12.5  S S      4.9  0.93   6.3  15.0 N  35.0    2.5   9.5  74. 0.0381 ----        
-----------------------------------------------------------------------------------------------------------------------------------
"""
DIMSAP = """\
Cobrimento (cm) =   3.0
Cobrimento do pilar (cm) =   2.5
Diferença cobrimento entre Asx e Asy (cm) =   2.0
"""


def gravar(pasta: Path, **arquivos: str) -> Path:
    for nome, texto in arquivos.items():
        caminho = pasta / {
            "ldf": "Térreo/Térreo.LDF", "grefor": "Térreo/GREFOR.LST", "estrib": "Térreo/VIGAS/ESTRIB.LST",
            "selec": "PILAR/SELEC.LST", "velho": "PILAR/0038/SELEC.LST", "dimsap": "FUNDAC/DIMSAP.LST",
            "s0001": "FUNDAC/S0001.DAT", "xml": "ESTRUTURAL.XML", "dentro": "Outro prédio/Térreo/Térreo.LDF",
        }[nome]
        caminho.parent.mkdir(parents=True, exist_ok=True)
        caminho.write_bytes(texto.replace("\n", "\r\n").encode("utf-8" if nome == "xml" else "cp1252"))
    return pasta


def test_cobrimentos(tmp_path):
    velho = SELEC.replace("  2.5", "  3.0")
    gravar(tmp_path, grefor=GREFOR, estrib=ESTRIB, selec=SELEC, velho=velho, dimsap=DIMSAP)
    assert ler_cobrimentos(tmp_path) == {"viga": {2.5}, "pilar": {2.5}, "sapata": {3.0}}


def test_cobrimentos_diferentes_aparecem_todos(tmp_path):
    gravar(tmp_path, grefor=GREFOR, estrib=ESTRIB.replace("COBR.= 2.5", "COBR.= 3.0", 1))
    assert ler_cobrimentos(tmp_path) == {"viga": {2.5, 3.0}}


def test_cobrimento_de_andar_que_comeca_com_numero(tmp_path):
    texto = SELEC.replace("2.5  19.9", "3.0  19.9")
    assert ler_cobrimentos(gravar(tmp_path, selec=texto)) == {"pilar": {2.5, 3.0}}


@pytest.mark.parametrize(
    "arquivo, texto",
    [
        ("estrib", ESTRIB.replace("COBR.= 2.5", "COBR.=12.55", 1)),
        ("estrib", ESTRIB.replace("DIFER.= 0.0", "DIFER.= 1.0", 1)),
        ("selec", SELEC.replace("35.0    2.5   9.5", "35.02.5   9.5")),
        ("selec", SELEC.replace("35.0    2.5   9.5", "35.0          9.5")),
        ("selec", SELEC.replace("2.5   9.5", "0.0   9.5")),
        ("selec", SELEC.replace("   8  Patamar1", "****  Patamar1")),
        ("dimsap", DIMSAP.replace("3.0", "****")),
    ],
)
def test_um_cobrimento_nao_reconhecido_tira_o_tipo(tmp_path, arquivo, texto):
    # Sem isso os valores que sobram pareceriam os de todos os elementos.
    assert ler_cobrimentos(gravar(tmp_path, grefor=GREFOR, **{arquivo: texto})) == {}


LST = """\
Quantitativos
-------------

Elemento     Área        Área de    Volume de     Comprimento     Comprimento
           Estruturada    formas     concreto          linear      médio vãos
              (m2)         (m2)         (m3)             (m)             (m)     
   V1           .55         3.49          .25           3.675           3.675
   V9          2.10        10.26         1.05          10.684           5.342
   VT1 [B       .68         3.42          .27           3.416           3.416
   CONT.        .27        13.50          .88          .16
   VR 2         1.55         3.42          .27           3.416           3.416
   VESC10       .68         3.42          .27           3.416           3.416
   V12         1.2910       6.10
          ---------    ---------    ---------   -------------   -------------
              32.32       246.94        20.34         194.764           3.355
   L2          5.54          .00          .31   H      12 (       8+       4) H08/40/120
   L3         12.97          .00         1.95   H      15
   L3          2.97          .00         1.95   H      15
          ---------    ---------    ---------
Total        272.92       348.85        40.82                              
Espessura média das lajes =           15 cm                    


Legenda
--------
"""


def test_areas():
    assert ler_areas(LST) == {"V1": 0.55, "V9": 2.1, "L2": 5.54, "Total": 272.92}
    assert ler_areas(LST.replace("Quantitativos", "Outra coisa")) == {}


S0001 = """\
   1
                                                                
                                                                    0
    1S1                                                    1   25    1    1    0
     120.0     120.0      40.0      20.0      20.0      30.0      15.0
      0.00      0.00      0.00      0.00      0.00      0.00   20    0
      3.32     -0.07      0.06      0.00     -0.15      0.07
   17S17                                                   1   25    1    1    1
     110.0     145.0      45.0      20.0      20.0      14.0      35.0
      0.00      0.00      0.00      0.00      0.00      0.00    4    0
"""


def test_sapatas():
    assert ler_sapatas(S0001) == {
        "S1": Sapata(120.0, 120.0, 40.0, 20.0, 30.0, 15.0),
        "S17": Sapata(110.0, 145.0, 45.0, 20.0, 14.0, 35.0),
    }


@pytest.mark.parametrize(
    "certo, errado",
    [
        ("     120.0     120.0", "   12120.012120.0"),
        ("     120.0     120.0", "     120.0       0.0"),
        ("     120.0     120.0", "     120.0"),
        ("20.0      20.0      30.0", "20.0      25.0      30.0"),  # duas alturas de borda
    ],
)
def test_sapata_fora_do_formato_fica_de_fora(certo, errado):
    assert S0001.count(certo) == 1
    assert list(ler_sapatas(S0001.replace(certo, errado))) == ["S17"]


def elemento_xml(tipo, pavimento, titulo, fck, cobrimento):
    return (
        f"<RESInfoElm><m_itipo>{tipo}</m_itipo><m_titulo>{titulo}</m_titulo><m_nompav>{pavimento}</m_nompav>"
        f"<m_fck>{fck}</m_fck><m_cobr>{cobrimento}</m_cobr></RESInfoElm>"
    )


TRINTA, DOIS_E_MEIO, ZERO = "3.00000000000000e+001", "2.50000000000000e+000", "0.00000000000000e+000"
XML = "<?xml version='1.0'?><R>{}</R>"


def test_xml(tmp_path):
    texto = XML.format(
        elemento_xml(2, "Térreo", "V1", TRINTA, DOIS_E_MEIO)
        + elemento_xml(1, "", "P1", TRINTA, ZERO)
        + elemento_xml(2, "Térreo", "V2", ZERO, ZERO)
    )
    gravar(tmp_path, xml=texto)
    assert ler_xml(tmp_path / "ESTRUTURAL.XML") == {
        "viga:Térreo:V1": Material(30.0, 2.5, "ESTRUTURAL.XML"),
        "pilar::P1": Material(30.0, None, "ESTRUTURAL.XML"),  # zero no XML = não informado
    }


def test_listagens_ida_e_volta(tmp_path):
    gravar(
        tmp_path, ldf=LDF, grefor=GREFOR, estrib=ESTRIB.replace("COBR.= 2.5", "COBR.= 3.0", 1), s0001=S0001,
        xml=XML.format(elemento_xml(2, "Térreo", "V1", TRINTA, DOIS_E_MEIO)), dentro=LDF,
    )
    lidas = ler_listagens(tmp_path)
    assert list(lidas.ldf) == ["Térreo"]  # o prédio de dentro não entra
    assert lidas.fck == {"Térreo": 30.0}
    assert lidas.ausentes == []
    assert lidas.sapatas == {"S1": Sapata(110.0, 120.0, 40.0, 20.0, topo_a=40.0, topo_b=25.0)}
    assert lidas.sapatas_dimensionadas == ler_sapatas(S0001)
    assert lidas.sapatas_nao_lidas == []
    cru = listagens_para_json(lidas)
    assert cru["cobrimentos"]["viga"] == [2.5, 3.0]
    assert listagens_de_json(json.loads(json.dumps(cru))) == lidas


def test_sapata_nao_lida_e_a_mesma_com_medidas_diferentes(tmp_path):
    gravar(tmp_path, ldf=LDF.replace("110.00 120.00 40.00", "110.00120.00 40.00"), grefor=GREFOR)
    lidas = ler_listagens(tmp_path)
    assert (lidas.sapatas, lidas.sapatas_nao_lidas) == ({}, ["S1"])
    gravar(tmp_path, ldf=LDF)
    outro = tmp_path / "Baixo" / "Baixo.LDF"
    outro.parent.mkdir()
    outro.write_bytes(LDF.replace("110.00 120.00 40.00", "130.00 120.00 40.00").encode("cp1252"))
    lidas = ler_listagens(tmp_path)
    assert (lidas.sapatas, lidas.sapatas_nao_lidas) == ({}, ["S1"])


@pytest.mark.parametrize(
    "outra, esperado",
    [
        ("22/12/2026 - 23:59:59", "2026-12-23T14:09:00"),
        ("02/01/2027 - 08:00:00", "2027-01-02T08:00:00"),
        ("31/02/2027 - 08:00:00", None),  # sem uma das datas não dá para dizer qual é a mais nova
        ("2027-01-02 08:00", None),
    ],
)
def test_processado_em_vem_do_cabecalho_do_ldf_mais_novo(outra, esperado, tmp_path):
    gravar(tmp_path, ldf=LDF, grefor=GREFOR)
    outro = tmp_path / "Baixo" / "Baixo.LDF"
    outro.parent.mkdir()
    outro.write_bytes(LDF.replace("23/12/2026 - 14:09:00", outra).encode("cp1252"))
    assert ler_listagens(tmp_path).processado_em == esperado


def test_data_do_3d(tmp_path):
    gravar(tmp_path, ldf=LDF)
    e3d = tmp_path / "Predio.E3D"
    e3d.write_bytes(b"")
    quando = datetime(2026, 12, 23, 13, 57, 30)
    os.utime(e3d, (quando.timestamp(),) * 2)
    assert ler_listagens(tmp_path, e3d).e3d_em == "2026-12-23T13:57:30"
    assert ler_listagens(tmp_path).e3d_em is None


def test_titulos_repetidos():
    assert ler_ldf(LDF).repetidos == {}
    assert ler_ldf(LDF.replace("V9     'VT1 [B26 - B22]'", "V9     'V4'")).repetidos == {"vigas": {"V4": 2}}


def test_mesma_saida_em_qualquer_processo(tmp_path):
    """A ordem de um set de textos muda de um processo para outro."""
    linhas = LDF.splitlines(keepends=True)
    geometria = next(x for x in linhas if x.startswith("  P8001  'S1'"))
    k = next(i for i, x in enumerate(linhas) if x.startswith("  P8001  R "))
    dimensoes = "".join(linhas[k:k + 3])
    ldf = LDF
    for original, copia in ((geometria, "P81{:02} 'S{}'"), (dimensoes, "P81{:02}")):
        novas = "".join(
            original.replace("P8001  'S1'", copia.format(n, n)).replace("P8001", copia.format(n, n))
            for n in range(20, 2, -1)
        )
        ldf = ldf.replace(original, original + novas)
    gravar(tmp_path, ldf=ldf, grefor=GREFOR, estrib=ESTRIB, s0001=S0001)
    codigo = (
        "import json, sys; from pranchas.listagens import ler_listagens, listagens_para_json;"
        "print(json.dumps(listagens_para_json(ler_listagens(sys.argv[1]))))"
    )
    saidas = [
        subprocess.run(
            [sys.executable, "-c", codigo, str(tmp_path)], cwd=Path(__file__).parents[1], check=True,
            capture_output=True, env={**os.environ, "PYTHONHASHSEED": semente},
        ).stdout
        for semente in ("1", "2")
    ]
    assert saidas[0] == saidas[1]
    assert list(json.loads(saidas[0])["sapatas"]) == ["S1", *(f"S{n}" for n in range(20, 2, -1))]


def test_pavimento_com_viga_e_sem_cobrimento_lido(tmp_path):
    assert ler_listagens(gravar(tmp_path, ldf=LDF)).sem_cobrimento == ["Térreo"]
    assert ler_listagens(gravar(tmp_path, estrib=ESTRIB)).sem_cobrimento == []
    (tmp_path / "Térreo" / "VIGAS" / "ESTRIB.LST").unlink()
    sem_vigas = LDF.replace("Dimensões de vigas", "Outra seção")
    assert ler_listagens(gravar(tmp_path, ldf=sem_vigas)).sem_cobrimento == []


def test_ausentes(tmp_path):
    lidas = ler_listagens(gravar(tmp_path, grefor=GREFOR))
    assert lidas.ausentes == ["Falta Térreo/Térreo.LDF"]  # o S0001.DAT não é obrigatório
    assert lidas.processado_em is None and lidas.sapatas_dimensionadas == {}
    lidas = ler_listagens(gravar(tmp_path / "b", ldf=LDF.replace("FIM\n", ""), s0001=S0001))
    assert lidas.ausentes == ["Incompleto: Térreo/Térreo.LDF", "Falta Térreo/GREFOR.LST"]
    assert lidas.fck == {"Térreo": None} and lidas.ldf == {} and lidas.xml is None


@pytest.mark.real
@pytest.mark.parametrize(
    "apelido, pavimentos, fck, cobrimento, sapatas, dimensionadas, processado",
    [
        ("2501", 8, 30.0, 3.0, 0, 45, "2025-11-13T00:22:56"),
        ("2579", 4, 30.0, 3.0, 88, 88, "2025-12-03T09:03:20"),
        ("418", 13, 35.0, 2.5, 119, 0, "2026-03-18T17:28:32"),
        ("lote39", 5, 30.0, 2.5, 27, 27, "2026-12-23T14:09:14"),
        ("joao-aldeia", 6, 30.0, 3.0, 21, 21, "2025-12-05T10:24:38"),
    ],
)
def test_listagens_reais(apelido, pavimentos, fck, cobrimento, sapatas, dimensionadas, processado):
    lidas = ler_listagens(Path(os.environ["PRANCHAS_MODELOS"], apelido))
    assert len(lidas.ldf) == pavimentos
    assert lidas.fck == dict.fromkeys(lidas.ldf, fck)
    assert lidas.cobrimentos == {t: {cobrimento} for t in ("viga", "pilar", "sapata")}
    assert (len(lidas.sapatas), len(lidas.sapatas_dimensionadas)) == (sapatas, dimensionadas)
    assert lidas.sapatas_nao_lidas == [] and lidas.ausentes == []
    assert lidas.processado_em == processado
    assert lidas.sem_cobrimento == (["Escada 1", "Escada 2"] if apelido == "2501" else [])
    perfis = {"1o Pavimento": ["V15", "V22", "V23", "V90", "V91"]} if apelido == "2501" else {}
    assert {nome: p.nao_lidos for nome, p in lidas.ldf.items() if p.nao_lidos} == perfis
    assert listagens_de_json(json.loads(json.dumps(listagens_para_json(lidas)))) == lidas


@pytest.mark.real
def test_medidas_reais():
    """Conferidas à mão nas listagens."""
    pasta = Path(os.environ["PRANCHAS_MODELOS"])
    lote39, m418, m2579, m2501 = (ler_listagens(pasta / nome) for nome in ("lote39", "418", "2579", "2501"))
    terreo = lote39.ldf["TÉRREO"]
    assert terreo.vigas["V10"] == [Secao("R", (15.0, 115.0)), Secao("R", (15.0, 75.0))]
    assert terreo.pilares["P7"] == Secao("C", (40.0,))
    assert terreo.pilares["P17"] == Secao("R", (15.0, 40.0))
    assert terreo.lajes["L2"] == DadosLaje(12.0, True, 4.0, 35.0)
    assert terreo.lajes["L5"] == DadosLaje(15.0, False, None, 90.0)
    assert lote39.areas["TÉRREO"]["Total"] == 272.92 and lote39.areas["TÉRREO"]["V9"] == 2.1
    assert lote39.sapatas["S17"] == Sapata(200.0, 200.0, 60.0, 25.0, topo_a=25.0, topo_b=50.0)
    assert lote39.ldf["PAV-SUPERIOR"].marcas["V124"] == "ficticia"
    assert m418.ldf["FUNDACAO3"].marcas["VR3"] == "rampa_de_baixo"
    assert m2579.sapatas["S7"] == Sapata(115.0, 135.0, 40.0, 20.0, topo_a=30.0, topo_b=55.0)
    assert m2579.sapatas_dimensionadas["S7"] == Sapata(150.0, 200.0, 40.0, 20.0, 20.0, 45.0)
    assert not [nome for nome in m2501.areas["1o Pavimento"] if nome.startswith("CONT")]


@pytest.mark.real
def test_lote39_confere_com_o_xml():
    lidas = ler_listagens(Path(os.environ["PRANCHAS_MODELOS"], "lote39"))
    vistos = set()
    for chave, material in lidas.xml.items():
        tipo, pavimento, nome = chave.split(":")
        assert material.fck == lidas.fck.get(pavimento, 30.0)
        if tipo in lidas.cobrimentos:
            vistos.add(tipo)
            assert {material.cobrimento} == lidas.cobrimentos[tipo], chave
    assert vistos == {"viga", "pilar", "sapata"}


PISOS = """Definição de Pisos
------------------

Piso    Título           Cota        P.D.      Seção
                          m           m       
 3     1o Pav             5.8         2.8      1    CON        
 4     2o Pav             8.6         2.8      1               
 5     Pav 2.5           -.26         2.8      1    CON  TERREO

"""


def test_cotas_dos_pisos():
    assert ler_cotas(PISOS) == {"3": 580.0, "4": 860.0, "5": -26.0}
    for ruim in ("5,8", "***", "   ", "."):  # uma linha ruim tira o quadro inteiro
        assert ler_cotas(PISOS.replace("5.8", ruim, 1)) == {}
    assert ler_cotas(PISOS.replace(" 4     2o", " 3     2o")) == {}
    assert ler_cotas("") == {}


def test_rebaixos_larguras_e_blocos():
    ldf = ler_ldf(LDF.replace("DFS -20.00 VOL", "DFS -20.00 PAX 1 VOL"))
    assert ldf.plano_auxiliar == ["V4"]
    assert ldf.rebaixos["V1"] == [53.0] and ldf.rebaixos["V2"] == [35.0, 75.0, 315.0] and ldf.rebaixos["V4"] == [-20.0]
    assert ldf.rebaixos["L1"] == [83.0]
    assert ldf.larguras == {"E2": 125.05}
