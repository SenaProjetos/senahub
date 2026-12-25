import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from leitor.sondar import ESPERADO, RAR
from testes.test_leitor import PYTHON_TQS, motivo_sem_tqs

SONDA = Path(__file__).parents[1] / "leitor" / "sondar.py"


def sondar(python: list[str], pasta: Path, saida: Path) -> dict:
    r = subprocess.run([*python, str(SONDA), str(pasta), str(saida)], capture_output=True, timeout=1800)
    resposta = json.loads(saida.read_text(encoding="utf-8"))
    assert r.returncode == (0 if resposta["passou"] else 1)
    return resposta


def test_sem_tqs_e_sem_arquivos_o_json_diz(tmp_path):
    # O Python do .venv não tem o pacote TQS: é o caso do servidor mal instalado.
    (tmp_path / "joao-aldeia" / "ESPACIAL").mkdir(parents=True)
    (tmp_path / "joao-aldeia" / "ESPACIAL" / "x.E3D").write_bytes(b"nada disso")
    resposta = sondar([sys.executable], tmp_path, tmp_path / "s.json")
    assert resposta["passou"] is False
    assert resposta["tqs"]["ok"] is False and "TQS" in resposta["tqs"]["erro"]
    assert resposta["conta"] and resposta["tar"]
    itens = {i["item"]: i for i in resposta["itens"]}
    assert set(itens) == {*ESPERADO, RAR}
    assert not any(i["ok"] for i in itens.values())
    assert itens["joao-aldeia"]["esperado"]["vigas"] == 341
    assert itens["joao-aldeia"]["obtido"]["erro"]  # um arquivo ruim não derruba os outros
    assert itens["2501"]["obtido"] == {"erro": "Arquivo não encontrado."}


@pytest.mark.real
def test_rodada_completa_passa(tmp_path):
    if motivo := motivo_sem_tqs():
        pytest.skip(motivo)
    resposta = sondar(PYTHON_TQS, Path(os.environ["PRANCHAS_MODELOS"]), tmp_path / "s.json")
    assert resposta["passou"], [i for i in resposta["itens"] if not i["ok"]]


@pytest.mark.real
def test_e3d_alterado_nao_passa(tmp_path):
    if motivo := motivo_sem_tqs():
        pytest.skip(motivo)
    origem = Path(os.environ["PRANCHAS_MODELOS"], "joao-aldeia", "ESPACIAL")
    shutil.copytree(origem, tmp_path / "joao-aldeia" / "ESPACIAL")
    copia = next((tmp_path / "joao-aldeia" / "ESPACIAL").glob("*.E3D"))
    with open(copia, "ab") as arquivo:
        arquivo.write(b"\0")
    resposta = sondar(PYTHON_TQS, tmp_path, tmp_path / "s.json")
    item = next(i for i in resposta["itens"] if i["item"] == "joao-aldeia")
    assert resposta["passou"] is False and item["ok"] is False
    assert item["obtido"]["md5"] != item["esperado"]["md5"]
