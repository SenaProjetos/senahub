"""Diz se esta máquina, nesta conta, lê os modelos de teste. Uso: sondar.py <pasta> <saida.json>

Roda no Python do TQS: só biblioteca padrão. Cada leitura é um `ler_e3d.py` em processo e pasta
temporária próprios, para uma falha não derrubar as outras. Sai com 0 quando tudo confere.
"""

import json
import os
import platform
import struct
import subprocess
import sys
import tempfile
from collections import Counter
from datetime import datetime
from hashlib import md5
from pathlib import Path

LEITOR = Path(__file__).with_name("ler_e3d.py")
TAR = r"C:\Windows\System32\tar.exe"
TEMPO_LIMITE = 10 * 60  # segundos por arquivo

# apelido: (MD5 do .E3D, vigas, pilares, lajes)
ESPERADO = {
    "2501": ("3aeb59a6ac0ac506015854b28c0088d3", 224, 123, 89),
    "2579": ("2e4d7d972adfa2cb755ffdc65959bbc8", 726, 308, 112),
    "418": ("c30a8ba252f9bf158ec3f8139e479832", 726, 1353, 223),
    "joao-aldeia": ("8a856b07c5cb8bbdc25733f9f8d1b35c", 341, 96, 102),
    "lote39": ("dc4892223c6e1ff9de6df7edcfb482a8", 396, 103, 121),
}
RAR = "418.rar"
TIPOS = {"vigas": "TIPOVIGA", "pilares": "TIPOPILAR", "lajes": "TIPOLAJE"}

IMPORTAR = """
import json
from importlib.metadata import version
from TQS import TQSM3d, TQSUtil
try:
    pacote = version("TQS")
except Exception:
    pacote = None
print(json.dumps({"pacote": pacote, "programas": TQSUtil.ProgramsFolder()}))
"""


def rodar(comando: list[str], **opcoes) -> subprocess.CompletedProcess:
    return subprocess.run(comando, capture_output=True, stdin=subprocess.DEVNULL, timeout=TEMPO_LIMITE, **opcoes)


def texto(saida: bytes) -> str:
    return saida.decode("oem", "replace").strip()


def conta() -> dict:
    try:
        nome, sid = texto(rodar(["whoami", "/user", "/fo", "csv", "/nh"]).stdout).strip('"').split('","')
        return {"conta": nome, "sid": sid}
    except Exception as erro:
        return {"conta": os.environ.get("USERNAME"), "sid": None, "erro_conta": repr(erro)}


def versao_tar() -> str:
    try:
        return texto(rodar([TAR, "--version"]).stdout)
    except Exception as erro:
        return f"erro: {erro!r}"


def tqs() -> dict:
    try:
        r = rodar([sys.executable, "-c", IMPORTAR])
        if r.returncode:
            return {"ok": False, "erro": texto(r.stderr)[-2000:]}
        dados = {"ok": True, **json.loads(r.stdout.decode().splitlines()[-1])}
    except Exception as erro:
        return {"ok": False, "erro": repr(erro)}
    # A versão instalada não aparece no registro; os VERSAO.DAT (EXEC e EXEC\\X64) vão crus.
    exec_x64 = Path(dados["programas"])
    dados["versao_dat"] = {}
    for pasta in (exec_x64.parent, exec_x64):
        try:
            cru = (pasta / "VERSAO.DAT").read_bytes()
            dados["versao_dat"][pasta.name] = list(struct.unpack(f"<{len(cru) // 4}i", cru))
        except Exception:
            dados["versao_dat"][pasta.name] = None
    return dados


def resumo_md5(arquivo: Path) -> str:
    return md5(arquivo.read_bytes()).hexdigest()


def ler(e3d: Path) -> dict:
    """Uma leitura: o MD5 e as contagens, ou o MD5 e o erro."""
    obtido = {"arquivo": e3d.name}
    try:
        obtido["md5"] = resumo_md5(e3d)
        with tempfile.TemporaryDirectory(prefix="sonda-", ignore_cleanup_errors=True) as temp:
            saida = Path(temp, "cru.json")
            r = rodar([sys.executable, str(LEITOR), str(e3d.absolute()), str(saida)])
            if not saida.exists():
                return obtido | {"erro": f"o leitor caiu (código {r.returncode}): {texto(r.stderr)[-2000:]}"}
            cru = json.loads(saida.read_text(encoding="utf-8"))
        if not cru["ok"]:
            detalhe = texto(r.stderr)[-2000:]
            return obtido | {"erro": f"{cru['erro']} {detalhe}".strip()}
        tipos = Counter(e["tipo"] for e in cru["elementos"])
        return obtido | {"versao_e3d": cru["versao_tqs"]} | {nome: tipos[t] for nome, t in TIPOS.items()}
    except subprocess.TimeoutExpired:
        return obtido | {"erro": f"passou de {TEMPO_LIMITE} segundos"}
    except Exception as erro:
        return obtido | {"erro": repr(erro)}


def item(nome: str, apelido: str, e3ds: list[Path]) -> dict:
    """Escolhe o .E3D pelo MD5; havendo só um e diferente, lê assim mesmo, para mostrar o que veio."""
    esperado = dict(zip(("md5", *TIPOS), ESPERADO[apelido]))
    try:
        resumos = {p: resumo_md5(p) for p in e3ds}
        escolhido = next((p for p, r in resumos.items() if r == esperado["md5"]), None)
        if escolhido is None and len(e3ds) == 1:
            escolhido = e3ds[0]
        if escolhido is not None:
            obtido = ler(escolhido)
        elif e3ds:
            obtido = {"erro": "Nenhum .E3D com o MD5 esperado.", "md5_achados": sorted(resumos.values())}
        else:
            obtido = {"erro": "Arquivo não encontrado."}
    except Exception as erro:
        obtido = {"erro": repr(erro)}
    ok = all(obtido.get(chave) == valor for chave, valor in esperado.items())
    return {"item": nome, "ok": ok, "esperado": esperado, "obtido": obtido}


def item_rar(arquivo: Path) -> dict:
    with tempfile.TemporaryDirectory(prefix="sonda-rar-", ignore_cleanup_errors=True) as temp:
        erro = None
        if arquivo.is_file():
            try:
                r = rodar([TAR, "-xf", str(arquivo.absolute()), "-C", temp, "*ESPACIAL/*.E3D"])
                if r.returncode:
                    erro = f"o tar.exe não extraiu: {texto(r.stderr)[-2000:]}"
            except Exception as falha:
                erro = repr(falha)
        resultado = item(RAR, "418", sorted(Path(temp).rglob("*.E3D", case_sensitive=False)))
    if erro:
        resultado |= {"ok": False, "obtido": {"erro": erro}}
    return resultado


def descrever(dados: dict) -> str:
    if "erro" in dados:
        return dados["erro"]
    return ", ".join(f"{dados[nome]} {nome}" for nome in TIPOS)


def sondar(pasta: Path) -> dict:
    resposta = {
        "passou": False,
        "data": datetime.now().astimezone().isoformat(timespec="seconds"),
        "computador": platform.node(),
        **conta(),
        "windows": platform.platform(),
        "python": f"{platform.python_version()} em {sys.executable}",
        "tar": versao_tar(),
        "tqs": tqs(),
        "pasta": str(pasta),
        "itens": [],
        "outros": [],
    }
    print(f"Conta: {resposta['conta']}")
    print(f"tar.exe: {resposta['tar']}")
    estado = resposta["tqs"]
    print(f"Pacote TQS: {estado['pacote']}" if estado["ok"] else f"O TQS NÃO IMPORTOU:\n{estado['erro']}")

    def anotar(resultado: dict) -> None:
        resposta["itens"].append(resultado)
        marca = "OK    " if resultado["ok"] else "FALHOU"
        print(f"{marca} {resultado['item']}: {descrever(resultado['obtido'])}", flush=True)
        if not resultado["ok"] and "erro" not in resultado["obtido"]:
            diferente = [k for k, v in resultado["esperado"].items() if resultado["obtido"].get(k) != v]
            print(f"       diferente do esperado: {', '.join(diferente)}")

    usados = set()
    for apelido in ESPERADO:
        e3ds = sorted(pasta.glob(f"{apelido}/ESPACIAL/*.E3D", case_sensitive=False))
        anotar(item(apelido, apelido, e3ds))
        usados.update(p for p in e3ds if p.name == resposta["itens"][-1]["obtido"].get("arquivo"))
    anotar(item_rar(pasta / RAR))

    # Os demais .E3D são só informação: não mudam o resultado.
    for e3d in sorted(set(pasta.rglob("*.E3D", case_sensitive=False)) - usados):
        obtido = ler(e3d) | {"arquivo": e3d.relative_to(pasta).as_posix()}
        resposta["outros"].append({"ok": "erro" not in obtido, **obtido})
        print(f"extra  {obtido['arquivo']}: {descrever(obtido)}", flush=True)

    resposta["passou"] = estado["ok"] and all(i["ok"] for i in resposta["itens"])
    return resposta


def principal(pasta: str, saida: str) -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # o log é lido como UTF-8
    resposta = sondar(Path(pasta).absolute())
    destino = Path(saida).absolute()
    destino.write_text(json.dumps(resposta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n{'PASSOU' if resposta['passou'] else 'NÃO PASSOU'}. Resultado em {destino}")
    return 0 if resposta["passou"] else 1


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Uso: sondar.py <pasta> <saida.json>")
    sys.exit(principal(sys.argv[1], sys.argv[2]))
