"""Listar e extrair o backup do TQS (.rar, .zip, .TQS) com o tar.exe do Windows.

O arquivo vem de upload: tudo é conferido na listagem, antes de qualquer gravação.
"""

import os
import re
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path, PurePosixPath

from pranchas.modelo import ErroMostravel

EXTENSOES = {".e3d", ".ldf", ".lst", ".dat", ".xml", ".pav", ".bde"}
TETO_EXTRAIDO = 6 * 1024**3
TAR = r"C:\Windows\System32\tar.exe"
TEMPO_LIMITE = 30 * 60  # segundos por chamada do tar
ASSINATURAS = (b"Rar!", b"PK")

# Linha de -tvf: permissões, links, dono, grupo, tamanho, mês, dia, ano ou hora, nome.
LINHA = re.compile(r"(\S)\S{9}\s+\d+\s+\S+\s+\S+\s+(\d+)\s+\S+\s+\d+\s+[\d:]+ (.*)")

ILEGIVEL = "O backup está protegido por senha ou danificado. Gere o backup de novo, sem senha."
CARACTERES = (
    "O backup tem nomes de arquivo com caracteres que não conseguimos ler. "
    "Renomeie as pastas ou os arquivos e gere o backup de novo."
)
RECUSADO = "O backup tem caminhos ou atalhos que não são aceitos. Gere o backup de novo pelo TQS."


@dataclass
class Edificio:
    nome: str
    pasta: str
    e3d: str | None  # caminhos dentro do arquivo


def listar(arquivo: Path) -> list[Edificio]:
    return _edificios(arquivo, _entradas(arquivo))


def _edificios(arquivo: Path, entradas: dict[str, int | None]) -> list[Edificio]:
    nomes = [n for n, tamanho in entradas.items() if tamanho is not None]
    por_caixa = {n.casefold(): n for n in nomes}
    edificios = []
    for nome in nomes:
        caminho = PurePosixPath(nome)
        if caminho.name.casefold() != "edificio.bde":
            continue
        pasta = "/".join(caminho.parts[:-1])
        predio = caminho.parent.name or Path(arquivo).stem
        e3d = por_caixa.get(str(PurePosixPath(pasta, "ESPACIAL", f"{predio}.E3D")).casefold())
        # Na raiz o nome do arquivo (upload) não diz o do edifício: quem diz é o .E3D.
        if not pasta and not e3d:
            soltos = [
                n for n in nomes
                if PurePosixPath(n.casefold()).parent == PurePosixPath("espacial") and n.casefold().endswith(".e3d")
            ]
            if len(soltos) > 1:
                _falhar(
                    "O backup tem mais de um edifício em ESPACIAL. Compacte a pasta do edifício e envie de novo.",
                    f"E3D na raiz: {soltos}",
                )
            if soltos:
                e3d, predio = soltos[0], PurePosixPath(soltos[0]).stem
        edificios.append(Edificio(predio, pasta, e3d))
    return sorted(edificios, key=lambda e: e.pasta)


def extrair(arquivo: Path, edificio: Edificio, destino: Path) -> Path:
    """Extrai o edifício em `destino`, que não pode existir, e devolve a pasta dele.

    Passe um destino curto (`<temp>\\p-<8 hex>`): quem lê depois tem o limite de 260 caracteres.
    """
    entradas = _entradas(arquivo)
    pastas = [e.pasta for e in _edificios(arquivo, entradas)]
    if edificio.pasta not in pastas:
        raise ErroMostravel("O edifício escolhido não está no backup.")
    base = PurePosixPath(edificio.pasta).parts
    de_dentro = [
        p for p in (PurePosixPath(x).parts for x in pastas)
        if len(p) > len(base) and p[:len(base)] == base
    ]
    escolhidos = {}
    for nome, tamanho in entradas.items():
        caminho = PurePosixPath(nome)
        partes = caminho.parts
        if (
            tamanho is not None
            and caminho.suffix.casefold() in EXTENSOES
            and partes[:len(base)] == base
            and not any(partes[:len(p)] == p for p in de_dentro)
        ):
            escolhidos[nome] = tamanho
    if not escolhidos:  # com a lista -T vazia o tar extrairia tudo
        raise ErroMostravel("Não há arquivos do edifício no backup.")
    if sum(escolhidos.values()) > TETO_EXTRAIDO:
        raise ErroMostravel("O edifício é grande demais para processar.")

    destino = Path(destino)
    cortar = max(len(base) - 1, 0)  # fica só a pasta do próprio edifício
    destino.mkdir(parents=True)
    try:
        with tempfile.TemporaryDirectory() as temp:
            lista = Path(temp, "lista.txt")
            # O tar lê cada linha como padrão: os curingas do nome são escapados.
            lista.write_bytes("".join(re.sub(r"([*?\[\]^$])", r"\\\1", n) + "\n" for n in escolhidos).encode("mbcs"))
            # -n: um nome pedido não traz junto o que estiver "dentro" dele.
            _tar(arquivo, "-xf", "-n", "-C", str(destino), "--strip-components", str(cortar), "-T", str(lista))
        _conferir(destino, {"/".join(PurePosixPath(n).parts[cortar:]): t for n, t in escolhidos.items()})
    except BaseException:
        shutil.rmtree(_longo(destino), ignore_errors=True)
        raise
    return destino.joinpath(*base[cortar:])


def _entradas(arquivo: Path) -> dict[str, int | None]:
    """Nome de cada entrada e o tamanho dela (None para pasta). Recusa o que não for seguro."""
    with open(arquivo, "rb") as f:
        inicio = f.read(4)
    if not inicio.startswith(ASSINATURAS):
        _falhar(ILEGIVEL, f"assinatura {inicio!r}")
    # Os dois saem na mesma ordem; o -tf diz onde começa o nome na linha do -tvf.
    nomes = _tar(arquivo, "-tf")
    detalhes = _tar(arquivo, "-tvf")
    if len(nomes) != len(detalhes):
        _falhar(RECUSADO, "as duas listagens não batem")
    entradas, vistos = {}, set()
    for nome, linha in zip(nomes, detalhes):
        achado = LINHA.fullmatch(linha)
        # Num atalho ou link a linha traz "nome -> alvo" ou "nome link to alvo".
        if not achado or achado[1] not in "-d" or achado[3] != nome or not _seguro(nome):
            _falhar(RECUSADO, linha)
        if achado[1] == "-":
            # Repetido, um esconderia o tamanho do outro na soma do teto.
            if nome.casefold() in vistos:
                _falhar(RECUSADO, f"nome repetido: {nome}")
            vistos.add(nome.casefold())
        entradas[nome] = int(achado[2]) if achado[1] == "-" else None
    return entradas


def _seguro(nome: str) -> bool:
    # "\" só aparece em nome que o tar escapou; ":" é unidade ou fluxo alternativo.
    if nome.startswith("/") or ":" in nome or "\\" in nome:
        return False
    return all(parte.strip(". ") or parte in ("", ".") for parte in nome.split("/"))


def _tar(arquivo: Path, modo: str, *resto: str) -> list[str]:
    # O .TQS é um zip com nomes em ANSI; sem isto o tar os lê como OEM e perde os acentos.
    opcoes = ["--options", "zip:hdrcharset=CP1252"] if Path(arquivo).suffix.casefold() == ".tqs" else []
    comando = [TAR, *opcoes, modo, str(arquivo), *resto]
    try:
        r = subprocess.run(comando, capture_output=True, stdin=subprocess.DEVNULL, timeout=TEMPO_LIMITE)
    except subprocess.TimeoutExpired as erro:
        _falhar("O backup demorou demais para abrir. Gere o backup de novo, só com o edifício.", str(erro))
    if r.returncode:
        erro = r.stderr.decode("mbcs", "replace")
        ilegivel_no_nome = "unreadable filename" in erro or "Not found in archive" in erro
        _falhar(CARACTERES if ilegivel_no_nome else ILEGIVEL, erro)
    return r.stdout.decode("mbcs").splitlines()


def _conferir(destino: Path, esperados: dict[str, int]) -> None:
    """O que foi gravado tem de ser exatamente o que foi pedido, sem atalho no caminho."""
    raiz = _longo(destino)
    achados = {}
    for pasta, subpastas, arquivos in os.walk(raiz):
        for nome in subpastas + arquivos:
            caminho = os.path.join(pasta, nome)
            if os.path.islink(caminho) or os.path.isjunction(caminho):
                _falhar(RECUSADO, caminho)
        for nome in arquivos:
            caminho = os.path.join(pasta, nome)
            achados[os.path.relpath(caminho, raiz).replace("\\", "/").casefold()] = os.path.getsize(caminho)
    pedidos = {nome.casefold(): tamanho for nome, tamanho in esperados.items()}
    if achados != pedidos:
        _falhar(ILEGIVEL, f"gravado diferente do listado: {sorted(set(achados.items()) ^ set(pedidos.items()))[:5]}")


def _longo(caminho: Path) -> str:
    return "\\\\?\\" + os.path.abspath(caminho)


def _falhar(mensagem: str, detalhe: str):
    print(f"backup: {detalhe}", file=sys.stderr)
    raise ErroMostravel(mensagem)
