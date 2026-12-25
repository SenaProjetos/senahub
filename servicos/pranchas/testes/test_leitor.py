import json
import math
import os
import re
import shutil
import struct
import subprocess
from collections import Counter
from functools import cache
from hashlib import md5
from pathlib import Path

import pytest

from leitor.ler_e3d import discretizar, por_faces
from pranchas.listagens import ler_listagens

LEITOR = Path(__file__).parents[1] / "leitor" / "ler_e3d.py"
PYTHON_TQS = [p] if (p := os.environ.get("PRANCHAS_PYTHON_TQS")) else ["py", "-3.13"]
CONTAGENS = {  # viga, pilar, laje
    "2501": (224, 123, 89), "2579": (726, 308, 112), "418": (726, 1353, 223),
    "joao-aldeia": (341, 96, 102), "lote39": (396, 103, 121),
}


@cache
def motivo_sem_tqs() -> str | None:
    if not shutil.which(PYTHON_TQS[0]):
        return f"sem o Python do TQS: {PYTHON_TQS[0]}"
    r = subprocess.run([*PYTHON_TQS, "-c", "import TQS.TQSM3d"], capture_output=True)
    return f"sem o pacote TQS em {' '.join(PYTHON_TQS)}" if r.returncode else None


def ler(e3d: Path, saida: Path) -> dict:
    if motivo := motivo_sem_tqs():
        pytest.skip(motivo)
    r = subprocess.run([*PYTHON_TQS, str(LEITOR), str(e3d), str(saida)], capture_output=True, timeout=300)
    resposta = json.loads(saida.read_text(encoding="utf-8"))
    assert r.returncode == (0 if resposta["ok"] else 1)
    return resposta


def e3d_do_edificio(pasta: Path) -> Path:
    """A pasta foi renomeada para o apelido: o nome do edifício está no cabeçalho do LDF."""
    ldf = next(p for p in pasta.glob("*/*.LDF") if p.stem == p.parent.name)
    return pasta / "ESPACIAL" / (re.search(r"Edifício +(.*?) +Projeto", ldf.read_text("cp1252"))[1] + ".E3D")


def test_arco_a_cada_7_graus_e_meio():
    # Círculo de raio 20 como o TQS grava: dois vértices e o centro depois de cada um.
    circulo = discretizar([(20, 0, 5, 0), (0, 0, 5, 1), (-20, 0, 5, 0), (0, 0, 5, 1)])
    assert len(circulo) == 48
    assert all(math.dist(p[:2], (0, 0)) == pytest.approx(20, abs=1e-3) and p[2] == 5 for p in circulo)
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(circulo, circulo[1:] + circulo[:1])) / 2
    assert area == pytest.approx(math.pi * 400, rel=0.01)
    assert len(discretizar([(20, 0, 5, 0), (0, 0, 5, -1)])) == 48  # um vértice só: volta inteira


def test_arco_no_sentido_horario():
    quarto = discretizar([(20, 0, 0, 0), (0, 0, 0, -1), (0, -20, 0, 0), (0, 0, 0, 0)])
    assert all(x > -1e-6 and y < 1e-6 for x, y, _ in quarto)


def test_prisma_inclinado_vira_solido_por_faces():
    faces = por_faces([[(0, 0, 0), (1, 0, 0), (0, 0, 1)]], (0, 10, 2))
    assert len(faces) == 2 + 3
    assert faces[1] == [(0, 10, 2), (1, 10, 2), (0, 10, 3)]
    assert {p for f in faces for p in f} == {*faces[0], *faces[1]}


def test_arquivo_que_nao_e_e3d(tmp_path):
    ruim = tmp_path / "ruim.E3D"
    ruim.write_bytes(b"nada disso")
    assert ler(ruim, tmp_path / "s.json") == {"ok": False, "erro": "O arquivo não é um modelo 3D do TQS."}
    ruim.write_bytes(struct.pack("<d", 24.1))
    assert ler(ruim, tmp_path / "s.json")["ok"] is False


@pytest.mark.real
@pytest.mark.parametrize("apelido", CONTAGENS)
def test_le_os_cinco(apelido, tmp_path):
    pasta = Path(os.environ["PRANCHAS_MODELOS"], apelido)
    e3d = e3d_do_edificio(pasta)
    antes = md5(e3d.read_bytes()).hexdigest()
    cru = ler(e3d, tmp_path / "s.json")
    assert md5(e3d.read_bytes()).hexdigest() == antes
    assert cru["versao_tqs"] == "24.1"
    tipos = Counter(e["tipo"] for e in cru["elementos"])
    assert tuple(tipos[t] for t in ("TIPOVIGA", "TIPOPILAR", "TIPOLAJE")) == CONTAGENS[apelido]
    assert all(e["faces"] and all(e["faces"]) for e in cru["elementos"])

    ldf = ler_listagens(pasta).ldf
    assert {e["pavimento"] for e in cru["elementos"]} == set(ldf)
    sem_listagem = set()
    for e in cru["elementos"]:
        tabela = {"TIPOVIGA": "vigas", "TIPOPILAR": "pilares", "TIPOLAJE": "lajes"}.get(e["tipo"])
        pavimento = ldf[e["pavimento"]]
        if tabela and e["titulo"] not in getattr(pavimento, tabela) and e["titulo"] not in pavimento.nao_lidos:
            sem_listagem.add(e["titulo"])
    # No 2501 o 3D e as listagens são de processamentos diferentes.
    assert sem_listagem == ({"CONT. 1", "CONT.2", "CONT.3"} if apelido == "2501" else set())


@pytest.mark.real
@pytest.mark.parametrize("apelido, quantas", [("2579", 88), ("418", 119), ("lote39", 27), ("joao-aldeia", 21)])
def test_sapatas_do_ldf_conferem_com_o_3d(apelido, quantas, tmp_path):
    pasta = Path(os.environ["PRANCHAS_MODELOS"], apelido)
    solidos = {}
    for e in ler(e3d_do_edificio(pasta), tmp_path / "s.json")["elementos"]:
        if e["tipo"] == "TIPOFUND":
            solidos.setdefault(e["titulo"], {})[e["hz"] is None] = e
    sapatas = ler_listagens(pasta).sapatas
    assert set(sapatas) == set(solidos) and len(sapatas) == quantas
    for nome, s in sapatas.items():
        base, tronco = solidos[nome][False], solidos[nome][True]
        nivel_topo = max(p[2] for f in tronco["faces"] for p in f)
        topo = next(f for f in tronco["faces"] if all(p[2] == nivel_topo for p in f))
        assert lados(base["faces"][0]) == pytest.approx(sorted((s.A, s.B)), abs=0.01), nome
        assert lados(topo) == pytest.approx(sorted((s.topo_a, s.topo_b)), abs=0.01), nome
        assert -base["hz"] == s.h0, nome
        assert nivel_topo - base["faces"][0][0][2] - base["hz"] == pytest.approx(s.H), nome


def lados(face) -> list[float]:
    return sorted(math.dist(face[k][:2], face[k + 1][:2]) for k in (0, 1))
