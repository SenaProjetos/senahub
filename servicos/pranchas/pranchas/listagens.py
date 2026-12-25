"""Listagens do TQS: LDF, GREFOR, listagem do pavimento, vigas, pilares, S0001.DAT e ESTRUTURAL.XML.

Valor que não casa inteiro com o formato medido fica de fora: não lido é informado pelo engenheiro,
errado viraria prancha. Comprimentos em cm, áreas em m², fck em MPa.
"""

import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from dataclasses import asdict, dataclass, field
from datetime import datetime
from pathlib import Path

from pranchas.modelo import DadosLaje, Material, Secao, refazer

TIPOS_XML = {"1": "pilar", "2": "viga", "4": "laje", "5": "sapata"}

# Linha de medidas do LDF: só o que aparece nos modelos medidos. Palavra nova pode mudar a seção.
_N = r"-?\d+(?:\.\d+)?"
LINHA_VIGA = re.compile(
    rf"S1 \S+(?: (?:S\d+ \S+|VOL {_N} {_N}|DFS {_N}|TOR {_N}|INE(?: {_N}){{5}}|PAX {_N}|EXC {_N}))*"
)
_EXTRAS_PILAR = (
    rf"(?: (?:BASE {_N},{_N}|ANG {_N}|HFUN {_N}|EMCONTSOL|DFS {_N}|DFT {_N}|APO '[^']*'"
    rf"|CML(?: {_N}){{3}}|ELA [RT][XYZ] {_N}))*"
)
LINHA_PILAR = re.compile(rf"(?:R (\d+\.\d{{3}})/(\d+\.\d{{3}})|C (\d+\.\d{{3}})){_EXTRAS_PILAR}")
_M = r"(\d+\.\d\d)"
# Conferido no 3D: A B, topo do tronco (colarinho), H e h0 em x e y. Os dois primeiros com uma casa são o
# pilar do dimensionamento, que pode não ser mais o atual; depois do topo vêm as excentricidades.
LINHA_SAPATA = re.compile(
    rf"[RC] \S+{_EXTRAS_PILAR} FUNDACAO 0 [01] \d+\.\d \d+\.\d 1 {_M} {_M} {_M} {_M} -?\d+\.\d\d -?\d+\.\d\d"
    rf" {_M} {_M} {_M}(?: -?\d+\.\d{{3}}){{3}}"
)
LINHA_BLOCO = re.compile(rf"[RC] \S+{_EXTRAS_PILAR} FUNDACAO 1(?: {_N}){{18}}")

MARCAS_VIGA = {"FIC": "ficticia", "PINF": "rampa_de_baixo"}
MARCAS_PILAR = {"FICTICIO": "ficticia", "NAS": "nasce", "MOR": "morre"}
MARCAS_LAJE = {"LANCE": "escada", "PATAMAR": "escada", "INC": "rampa"}  # LANCE também traz INC


@dataclass
class LdfPavimento:
    vigas: dict[str, list[Secao]] = field(default_factory=dict)  # seções distintas, na ordem dos vãos
    pilares: dict[str, Secao] = field(default_factory=dict)
    lajes: dict[str, DadosLaje] = field(default_factory=dict)
    nao_lidos: list[str] = field(default_factory=list)  # estão na listagem, mas a medida não foi reconhecida
    # ficticia, rampa_de_baixo, nasce, morre, escada ou rampa, quando o LDF declara
    marcas: dict[str, str] = field(default_factory=dict)
    # tabela ("vigas", "pilares" ou "lajes") → nome → quantos elementos têm esse nome, quando mais de um
    repetidos: dict[str, dict[str, int]] = field(default_factory=dict)
    # DFS de vigas e lajes, na ordem dos valores: quanto o topo fica abaixo do nível do pavimento
    rebaixos: dict[str, list[float]] = field(default_factory=dict)
    # PAX de vigas e lajes: estão num plano auxiliar, fora do nível do pavimento, e o LDF não traz a altura do plano
    plano_auxiliar: list[str] = field(default_factory=list)
    larguras: dict[str, float] = field(default_factory=dict)  # dos lances de escada


@dataclass
class Sapata:
    A: float
    B: float
    H: float
    h0: float
    px: float | None = None  # pilar do dimensionamento (S0001.DAT)
    py: float | None = None
    topo_a: float | None = None  # topo do tronco, com o colarinho (LDF)
    topo_b: float | None = None


@dataclass
class Listagens:
    ldf: dict[str, LdfPavimento]
    fck: dict[str, float | None]
    cobrimentos: dict[str, set[float]]
    areas: dict[str, dict[str, float]]
    sapatas: dict[str, Sapata]  # do LDF, que é o que o 3D mostra
    sapatas_nao_lidas: list[str]
    sapatas_dimensionadas: dict[str, Sapata]  # do S0001.DAT: pode ser de um dimensionamento antigo
    xml: dict[str, Material] | None
    ausentes: list[str]
    sem_cobrimento: list[str]  # pavimentos com viga no LDF e nenhum cobrimento de viga no ESTRIB.LST
    processado_em: str | None  # data-hora local do LDF mais novo, pelo cabeçalho
    # nível (cm) por número do piso, que é o do 3D; pavimento repetido tem mais de um piso
    cotas: dict[str, dict[str, float]] = field(default_factory=dict)
    # data-hora local de gravação do .E3D. O formato não guarda a data: é a do arquivo, que o tar preserva.
    e3d_em: str | None = None
    blocos: list[str] = field(default_factory=list)  # blocos sobre estacas do LDF, que não têm as medidas lidas


def ler_listagens(pasta: Path, e3d: Path | None = None) -> Listagens:
    """`e3d` é o modelo 3D que vai ser lido junto: a pasta ESPACIAL pode ter versões antigas dele."""
    pasta = Path(pasta)
    r = Listagens({}, {}, ler_cobrimentos(pasta), {}, {}, [], {}, None, [], [], None)
    sapatas_ruins, datas = set(), []
    for pavimento in _pavimentos(pasta):
        nome = pavimento.name
        texto = _texto(pavimento / f"{nome}.LDF")
        if texto is not None:
            datas.append(_data_do_ldf(texto))
        if texto is None:
            r.ausentes.append(f"Falta {nome}/{nome}.LDF")
        elif not _completo(texto):
            r.ausentes.append(f"Incompleto: {nome}/{nome}.LDF")
        else:
            r.ldf[nome] = ler_ldf(texto)
            sapatas, nao_lidas, blocos = ler_fundacoes(texto)
            r.blocos = sorted({*r.blocos, *blocos})
            if _registros(texto, "Dimensões de vigas") and not _cobrimentos_vigas(_estrib(pavimento)):
                r.sem_cobrimento.append(nome)
            for sapata in nao_lidas:
                _guardar(r.sapatas, sapata, None, sapatas_ruins)
            for sapata, medidas in sapatas.items():
                _guardar(r.sapatas, sapata, medidas, sapatas_ruins)
        texto = _texto(pavimento / "GREFOR.LST")
        if texto is None:
            r.ausentes.append(f"Falta {nome}/GREFOR.LST")
        r.fck[nome] = ler_fck(texto or "")
        texto = _texto(pavimento / f"{nome}.LST") or ""
        r.areas[nome] = ler_areas(texto)
        r.cotas[nome] = ler_cotas(texto)
    r.sapatas_nao_lidas = sorted(sapatas_ruins)
    r.sapatas_dimensionadas = ler_sapatas(_texto(pasta / "FUNDAC" / "S0001.DAT") or "")
    if datas and all(datas):  # sem uma das datas não se sabe qual é a mais nova
        r.processado_em = max(datas).isoformat()
    if e3d is not None:
        r.e3d_em = datetime.fromtimestamp(Path(e3d).stat().st_mtime).isoformat(timespec="seconds")
    caminho = pasta / "ESTRUTURAL.XML"
    if caminho.is_file():
        try:
            r.xml = ler_xml(caminho)
        except ET.ParseError as erro:  # só confere: sem ele a geração segue
            print(f"{caminho}: {erro}", file=sys.stderr)
    return r


def listagens_para_json(l: Listagens) -> dict:
    d = asdict(l)
    d["cobrimentos"] = {tipo: sorted(valores) for tipo, valores in l.cobrimentos.items()}
    return d


def listagens_de_json(d: dict) -> Listagens:
    return refazer(Listagens, d)


def _pavimentos(pasta: Path) -> list[Path]:
    """Pastas do próprio edifício: um edifício dentro de outro não tem listagem com o nome da pasta."""
    return sorted(
        (p for p in pasta.iterdir() if p.is_dir()
         and any((p / nome).is_file() for nome in (f"{p.name}.LDF", f"{p.name}.LST", "GREFOR.LST"))),
        key=lambda p: p.name,
    )


def _texto(caminho: Path) -> str | None:
    if not caminho.is_file():
        return None
    return caminho.read_bytes().decode("cp1252", "replace").replace("\r\n", "\n")


def _estrib(pavimento: Path) -> str:
    return _texto(pavimento / "VIGAS" / "ESTRIB.LST") or ""


# LDF ------------------------------------------------------------------------------------------------


def ler_ldf(texto: str) -> LdfPavimento:
    """Chaves = nome que aparece no 3D: o título, quando o elemento tem um (V1004 'V4')."""
    vigas, pilares, lajes = (_registros(texto, f"Dimensões de {t}") for t in ("vigas", "pilares", "lajes"))
    geo_vigas, geo_pilares, geo_lajes = (_registros(texto, f"Geometria de {t}") for t in ("vigas", "pilares", "lajes"))
    fundacoes = _fundacoes(geo_pilares, pilares)
    angulos = {nome: re.search(r" ANG (-?\d+\.\d{3})$", resto) for nome, resto in geo_lajes}

    r, ruins = LdfPavimento(), set()
    titulos = _titulos(geo_vigas)
    for nome, resto in vigas:
        _guardar(r.vigas, titulos.get(nome, nome), _secoes_da_viga(resto), ruins)
    titulos = _titulos(geo_pilares)
    for nome, resto in pilares:
        # PSU é um polígono auxiliar: nos modelos medidos o 3D segue o R ou C da linha do pilar.
        if nome != "PSU" and nome not in fundacoes:
            _guardar(r.pilares, titulos.get(nome, nome), _secao_do_pilar(resto), ruins)
    titulos = _titulos(geo_lajes)
    for nome, resto in lajes:
        angulo = angulos.get(nome)
        _guardar(r.lajes, titulos.get(nome, nome), _dados_da_laje(resto, float(angulo[1]) if angulo else None), ruins)
    r.nao_lidos = sorted(ruins)

    for tabela, linhas, geometria in (("vigas", vigas, geo_vigas), ("pilares", pilares, geo_pilares), ("lajes", lajes, geo_lajes)):
        titulos = _titulos(geometria)
        contagem = Counter(titulos.get(nome, nome) for nome, _ in linhas if nome not in ("PSU", *fundacoes))
        if mais_de_um := {nome: n for nome, n in contagem.items() if n > 1}:
            r.repetidos[tabela] = mais_de_um

    for geometria, linhas in ((geo_vigas, vigas), (geo_lajes, lajes)):
        titulos = _titulos(geometria)
        r.plano_auxiliar += [titulos.get(nome, nome) for nome, resto in linhas if re.search(rf" PAX {_N}(?= |$)", resto)]
        for nome, resto in [*geometria, *linhas]:
            for valor in re.findall(rf" DFS ({_N})(?= |$)", re.sub(r"'[^']*'", "", resto)):
                r.rebaixos.setdefault(titulos.get(nome, nome), []).append(float(valor))
    r.rebaixos = {nome: sorted(set(valores)) for nome, valores in r.rebaixos.items()}
    titulos = _titulos(geo_lajes)
    for nome, resto in geo_lajes:
        # INC de um lance: comprimento, largura e as alturas do pé e da chegada.
        if lance := re.search(rf" LANCE .*? INC {_N} ({_N}) ", resto):
            r.larguras[titulos.get(nome, nome)] = float(lance[1])

    repetidas = set()
    geo_pilares = [(nome, resto) for nome, resto in geo_pilares if nome not in fundacoes]
    for geometria, marcas in ((geo_vigas, MARCAS_VIGA), (geo_pilares, MARCAS_PILAR), (geo_lajes, MARCAS_LAJE)):
        titulos = _titulos(geometria)
        for nome, resto in geometria:
            palavras = re.sub(r"'[^']*'", "", resto).split()
            marca = next((marcas[x] for x in marcas if x in palavras), None)
            if marca:
                _guardar(r.marcas, titulos.get(nome, nome), marca, repetidas)
    return r


def _fundacoes(geometria: list[tuple[str, str]], dimensoes: list[tuple[str, str]]) -> list[str]:
    """Sapata e bloco entram na listagem como pilar com FUNDACAO; pilar fictício apoiado no solo, não é.

    Na ordem do arquivo: a de um set muda de um processo para outro."""
    ficticios = {nome for nome, resto in geometria if "FICTICIO" in resto.split()}
    nomes = dict.fromkeys(nome for nome, resto in geometria + dimensoes if "FUNDACAO" in resto.split())
    return [nome for nome in nomes if nome not in ficticios]


def ler_fundacoes(texto: str) -> tuple[dict[str, Sapata], set[str], set[str]]:
    """Sapatas do LDF, as fundações cuja medida não foi reconhecida e os blocos, só pelo nome."""
    geometria, dimensoes = (_registros(texto, f"{t} de pilares") for t in ("Geometria", "Dimensões"))
    titulos, linhas = _titulos(geometria), {}
    for nome, resto in dimensoes:
        linhas.setdefault(nome, []).append(resto)
    sapatas, ruins, blocos = {}, set(), set()
    for nome in _fundacoes(geometria, dimensoes):
        for resto in linhas.get(nome, [""]):
            if LINHA_BLOCO.fullmatch(resto):
                blocos.add(titulos.get(nome, nome))
            else:
                _guardar(sapatas, titulos.get(nome, nome), _medidas_da_sapata(resto), ruins)
    return sapatas, ruins, blocos


def _medidas_da_sapata(resto: str) -> Sapata | None:
    achado = LINHA_SAPATA.fullmatch(resto)
    if not achado:
        return None
    a, b, topo_a, topo_b, h, h0, h0_outro = map(float, achado.groups())
    if not all((a, b, topo_a, topo_b, h, h0)) or h0 != h0_outro or h0 > h:
        return None
    return Sapata(a, b, h, h0, topo_a=topo_a, topo_b=topo_b)


def _titulos(geometria: list[tuple[str, str]]) -> dict[str, str]:
    achados = ((nome, re.match(r"'([^']+)'(?: |$)", resto)) for nome, resto in geometria)
    return {nome: achado[1].strip() for nome, achado in achados if achado}


def _data_do_ldf(texto: str) -> datetime | None:
    achado = re.match(r"(?:\$.*\n)*?\$ +(\d\d/\d\d/\d{4} - \d\d:\d\d:\d\d)[ \t]*\n", texto)
    try:
        return datetime.strptime(achado[1], "%d/%m/%Y - %H:%M:%S") if achado else None
    except ValueError:
        return None


def _completo(texto: str) -> bool:
    return re.search(r"^DIMENSOES$.*^FIM\s*$", texto, re.M | re.S) is not None


def _registros(texto: str, titulo: str) -> list[tuple[str, str]]:
    """(nome, resto) de cada registro da seção; a linha terminada em "-" continua na seguinte."""
    achado = re.search(rf"^\$ +{titulo}[ \t]*\n\$[ \t]*\n(.*?)(?=^\S|\Z)", texto, re.M | re.S)
    if not achado:
        return []
    registros, continua = [], False
    for linha in achado[1].splitlines():
        conteudo = linha.strip()
        if not conteudo:
            continue
        aberta = continua
        continua = conteudo.endswith("-")
        conteudo = conteudo.removesuffix("-").strip()
        if aberta and not re.match(r" {2}\S", linha):
            registros[-1] += " " + conteudo
        else:
            if aberta:  # a continuação prometida não veio
                registros[-1] += " ?"
            registros.append(conteudo)
    if continua:
        registros[-1] += " ?"
    pares = [re.sub(r"\s+", " ", x).partition(" ") for x in registros]
    return [(nome, resto) for nome, _, resto in pares]


def _guardar(destino: dict, nome: str, valor, ruins: set[str]) -> None:
    """Nome repetido com medidas diferentes não diz qual é qual: não lido."""
    if valor is None or nome in ruins or destino.get(nome, valor) != valor:
        destino.pop(nome, None)
        ruins.add(nome)
    else:
        destino[nome] = valor


def _secoes_da_viga(resto: str) -> list[Secao] | None:
    if not LINHA_VIGA.fullmatch(resto):  # inclui SEC 'W 150 x 13,0': perfil metálico, não é retângulo
        return None
    itens = resto.split(" ")
    secoes = []
    for k, item in enumerate(itens):
        if re.fullmatch(r"S\d+", item):
            medida = re.fullmatch(r"(\d+\.\d)/(\d+\.\d)", itens[k + 1])
            if not medida or item != f"S{len(secoes) + 1}" or not all(map(float, medida.groups())):
                return None
            secoes.append(Secao("R", (float(medida[1]), float(medida[2]))))
    return [s for k, s in enumerate(secoes) if s not in secoes[:k]]


def _secao_do_pilar(resto: str) -> Secao | None:
    achado = LINHA_PILAR.fullmatch(resto)
    if not achado:
        return None
    medidas = tuple(float(x) for x in achado.groups() if x is not None)
    return Secao("RC"[len(medidas) == 1], medidas) if all(medidas) else None


def _dados_da_laje(resto: str, angulo: float | None) -> DadosLaje | None:
    achado = re.match(r"(?:NERV CAPA (\d+\.\d\d) HN (\d+\.\d\d)|(\d+\.\d{3}))(?= [A-Z]|$)", resto)
    if not achado or resto.endswith("?"):
        return None
    capa, nervura, macica = (float(x) if x else None for x in achado.groups())
    if macica:
        return DadosLaje(macica, False, None, angulo)
    return DadosLaje(round(capa + nervura, 2), True, capa, angulo) if capa and nervura else None


# Materiais ------------------------------------------------------------------------------------------


def ler_fck(grefor: str) -> float | None:
    """O fck do edifício e o do cálculo da grelha têm de ser lidos e de concordar."""
    valores = []
    for rotulo in (r"Valor =", r"fck do concreto, MPa +\.+"):
        linhas = re.findall(rf"^{rotulo}(.*)$", grefor, re.M)
        achados = [re.fullmatch(r" +(\d+(?:\.\d+)?)(?: MPa| +\( FCK +\))\s*", linha) for linha in linhas]
        if not achados or not all(achados):
            return None
        valores += [float(achado[1]) for achado in achados]
    return valores[0] or None if len(set(valores)) == 1 else None


def ler_cobrimentos(pasta: Path) -> dict[str, set[float]]:
    """Por tipo de elemento, no edifício. Um valor não reconhecido tira o tipo inteiro: sem ele, os
    outros pareceriam unânimes. As listagens não trazem o cobrimento das lajes."""
    pasta = Path(pasta)
    lidos = {
        "viga": [c for p in _pavimentos(pasta) for c in _cobrimentos_vigas(_estrib(p))],
        # PILAR/<número>/ guarda processamentos antigos; o resumo é do último.
        "pilar": _cobrimentos_pilares(_texto(pasta / "PILAR" / "SELEC.LST") or ""),
        "sapata": _cobrimentos_sapatas(_texto(pasta / "FUNDAC" / "DIMSAP.LST") or ""),
    }
    for tipo, valores in lidos.items():
        if not all(valores):
            print(f"{pasta}: cobrimento de {tipo} não reconhecido", file=sys.stderr)
    return {tipo: set(valores) for tipo, valores in lidos.items() if valores and all(valores)}


def _cobrimentos_vigas(estrib: str) -> list[float | None]:
    formato = r" +VIGA= .* -COBR\.SUPER\.DIFER\.= 0\.0 CM -COBR\.= (\d+\.\d) CM\s*"
    return [_numero(re.fullmatch(formato, linha)) for linha in estrib.splitlines() if "COBR." in linha]


def _cobrimentos_pilares(selec: str) -> list[float | None]:
    valores, colunas = [], None
    for linha in selec.splitlines():
        cabecalho = re.match(r"Lance +Título .* (fck) +(Cobr) ", linha)
        if cabecalho:
            colunas = cabecalho.span(1), cabecalho.span(2)
        elif linha.startswith("---"):
            colunas = colunas if linha.strip("- ") else None
        elif colunas and linha.strip() and not re.match(r" +\[cm\] ", linha):  # a linha das unidades
            # Colunas do meio podem vir em branco: vale a posição, não a ordem.
            fck, cobrimento = (
                [m for m in re.finditer(r"\S+", linha) if m.start() < fim and m.end() > inicio]
                for inicio, fim in colunas
            )
            alinhada = len(fck) == len(cobrimento) == 1 and re.fullmatch(r"\d+\.\d", fck[0][0])
            separada = alinhada and fck[0].end() < cobrimento[0].start()
            lance = separada and re.match(r" *\d+ +\S", linha)
            valores.append(_numero(re.fullmatch(r"(\d+\.\d)", cobrimento[0][0])) if lance else None)
    return valores


def _cobrimentos_sapatas(dimsap: str) -> list[float | None]:
    linhas = re.findall(r"^Cobrimento \(cm\).*$", dimsap, re.M)
    return [_numero(re.fullmatch(r"Cobrimento \(cm\) = +(\d+\.\d)\s*", linha)) for linha in linhas]


def _numero(achado: re.Match | None) -> float | None:
    """Zero nas listagens de cobrimento quer dizer não informado."""
    return float(achado[1]) or None if achado else None


def ler_xml(caminho: Path) -> dict[str, Material]:
    """Chave tipo:pavimento:nome, como o id do modelo (pilar vem sem pavimento). Zero = não informado."""
    materiais = {}
    for elemento in ET.parse(caminho).iter("RESInfoElm"):
        texto = {k: (elemento.findtext(f"m_{k}") or "").strip() for k in ("itipo", "nompav", "titulo", "fck", "cobr")}
        fck, cobrimento = _do_xml(texto["fck"]), _do_xml(texto["cobr"])
        if fck is None and cobrimento is None:
            continue
        chave = f"{TIPOS_XML.get(texto['itipo'], 'outro')}:{texto['nompav']}:{texto['titulo']}"
        antes = materiais.get(chave)
        if antes:  # repetido e diferente: não diz qual é qual
            fck = fck if fck == antes.fck else None
            cobrimento = cobrimento if cobrimento == antes.cobrimento else None
        materiais[chave] = Material(fck, cobrimento, "ESTRUTURAL.XML")
    return materiais


def _do_xml(texto: str) -> float | None:
    return float(texto) or None if re.fullmatch(r"\d\.\d{14}e[+-]\d{3}", texto) else None


# Níveis, áreas e sapatas ----------------------------------------------------------------------------


def ler_cotas(lst: str) -> dict[str, float]:
    """Quadro "Definição de Pisos". Uma linha não reconhecida tira o quadro inteiro."""
    quadro = re.search(r"^Definição de Pisos\n-+\n\nPiso +Título +Cota +P\.D\. .*\n +m +m *\n(.*?)^ *$", lst, re.M | re.S)
    cotas = {}
    for linha in quadro[1].splitlines() if quadro else []:
        numero = r"-?(?:\d+\.\d*|\.\d+)"
        achado = re.fullmatch(rf" *(\d+) {{2,}}\S.*? {{2,}}({numero}) +{numero} +\d+(?: +[A-Z]+)* *", linha)
        if not achado or achado[1] in cotas:
            return {}
        cotas[achado[1]] = round(float(achado[2]) * 100, 3)
    return cotas


def ler_areas(lst: str) -> dict[str, float]:
    """Área estruturada (m²) por elemento e a do pavimento em "Total"."""
    quadro = re.search(r"^Quantitativos\n-+\n(.*?)^Legenda$", lst, re.M | re.S)
    if not quadro:
        return {}
    numero = r"(?:\d+\.\d*|\.\d+|\d+)"
    # O nome tem 6 colunas e pode estar cortado: "VT1 [B26 - B22]" sai "VT1 [B" e "CONT. 1" sai "CONT.".
    # Só é certo que está inteiro sem espaço no meio e com as duas últimas em branco. A área vem depois delas.
    linhas = re.findall(
        rf"^(?: {{3}}(\S{{1,4}}) {{2,}}(?<=^.{{9}})|(Total)) *({numero})(?: +{numero}){{2}}(?=\s)", quadro[1], re.M
    )
    nomes = Counter(nome or total for nome, total, _ in linhas)
    return {nome or total: float(area) for nome, total, area in linhas if nomes[nome or total] == 1}


def ler_sapatas(s0001: str) -> dict[str, Sapata]:
    linhas = s0001.splitlines()
    sapatas, ruins = {}, set()
    for k, linha in enumerate(linhas[:-1]):
        # Número da sapata em 5 colunas, colado no nome: "   17S17".
        cabecalho = re.fullmatch(r"[ \d]{4}\d(?!\d)(\S+) +\d+(?: +\d+){4}\s*", linha)
        if not cabecalho:
            continue
        medidas = None
        if re.fullmatch(r"(?: +\d+\.\d){7}\s*", linhas[k + 1]):
            a, b, h, h0, h0_outro, px, py = map(float, linhas[k + 1].split())
            if all((a, b, h, h0, px, py)) and h0 == h0_outro and h0 <= h:
                medidas = Sapata(a, b, h, h0, px, py)
        _guardar(sapatas, cabecalho[1], medidas, ruins)
    if ruins:
        print(f"S0001.DAT: sapatas não reconhecidas: {sorted(ruins)}", file=sys.stderr)
    return sapatas
