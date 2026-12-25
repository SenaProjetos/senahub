import json
import math
from collections import Counter
from hashlib import sha256

import pytest

from pranchas.modelo import FORMATO, ErroMostravel, Pavimento, abrir, gravar
from testes.fabrica import com, modelo_minimo


def test_ida_e_volta(tmp_path):
    m = modelo_minimo(); h = gravar(m, tmp_path / "m.json")
    assert abrir(tmp_path / "m.json") == m
    assert gravar(m, tmp_path / "n.json") == h


def test_hash_e_do_arquivo_e_regravar_o_aberto_nao_muda(tmp_path):
    h = gravar(modelo_minimo(), tmp_path / "m.json")
    assert h == sha256((tmp_path / "m.json").read_bytes()).hexdigest()
    assert gravar(abrir(tmp_path / "m.json"), tmp_path / "n.json") == h


def test_formato_desconhecido(tmp_path):
    (tmp_path / "x.json").write_text('{"formato": 99}', "utf-8")
    with pytest.raises(ErroMostravel): abrir(tmp_path / "x.json")


@pytest.mark.parametrize("conteudo", ["{", "[]", json.dumps({"formato": FORMATO})])
def test_arquivo_estragado(tmp_path, conteudo):
    (tmp_path / "x.json").write_text(conteudo, "utf-8")
    with pytest.raises(ErroMostravel): abrir(tmp_path / "x.json")


def test_arquivo_ausente(tmp_path):
    with pytest.raises(ErroMostravel): abrir(tmp_path / "nao-existe.json")


def test_nao_grava_numero_invalido(tmp_path):
    m = com(modelo_minimo(), pavimentos=[Pavimento("Térreo", 0, math.nan)])
    with pytest.raises(ValueError): gravar(m, tmp_path / "m.json")


def test_modelo_minimo():
    m = modelo_minimo()
    assert [p.nivel for p in m.pavimentos] == [0, 300]
    assert Counter(e.tipo for e in m.elementos) == {"pilar": 4, "viga": 4, "laje": 1, "sapata": 4}
    assert len({e.id for e in m.elementos}) == len(m.elementos)


def test_com_nao_altera_o_original():
    m = modelo_minimo()
    outro = com(m, edificio="Outro")
    outro.elementos.pop()
    assert (m.edificio, len(m.elementos)) == ("Edifício de teste", 13)
    assert outro.edificio == "Outro"
