import hashlib
import io
import os
import tarfile
import zipfile
from pathlib import Path

import pytest

from pranchas import extracao
from pranchas.extracao import Edificio, extrair, listar
from pranchas.modelo import ErroMostravel


def longo(caminho):
    return "\\\\?\\" + os.path.abspath(caminho)


def criar_zip(caminho, nomes):
    with zipfile.ZipFile(caminho, "w") as z:
        for nome in nomes:
            item = zipfile.ZipInfo("x")
            item.filename = nome  # sem a normalização do ZipInfo
            z.writestr(item, b"conteudo")
    return caminho


def arquivos(pasta):
    raiz = longo(pasta)
    return sorted(
        os.path.relpath(os.path.join(p, f), raiz).replace("\\", "/")
        for p, _, fs in os.walk(raiz)
        for f in fs
    )


def test_zip_com_pasta_a_mais(tmp_path):
    zipado = criar_zip(tmp_path / "a.zip", ["Projeto/Bloco A/EDIFICIO.BDE", "Projeto/Bloco A/PAV/PAV.LDF"])
    [edificio] = listar(zipado)
    assert edificio == Edificio("Bloco A", "Projeto/Bloco A", None)
    pasta = extrair(zipado, edificio, tmp_path / "d")
    assert pasta == tmp_path / "d" / "Bloco A"
    assert arquivos(pasta) == ["EDIFICIO.BDE", "PAV/PAV.LDF"]


def test_edificio_dentro_de_outro(tmp_path):
    zipado = criar_zip(
        tmp_path / "a.zip",
        ["Obra/EDIFICIO.BDE", "Obra/PAV/PAV.LDF", "Obra/Anexo/edificio.bde", "Obra/Anexo/PAV/ANEXO.LDF"],
    )
    edificios = listar(zipado)
    assert [e.pasta for e in edificios] == ["Obra", "Obra/Anexo"]
    assert arquivos(extrair(zipado, edificios[0], tmp_path / "d")) == ["EDIFICIO.BDE", "PAV/PAV.LDF"]
    anexo = extrair(zipado, edificios[1], tmp_path / "e")
    assert anexo == tmp_path / "e" / "Anexo"
    assert arquivos(anexo) == ["PAV/ANEXO.LDF", "edificio.bde"]


def test_edificio_na_raiz(tmp_path):
    zipado = criar_zip(tmp_path / "Guarita.zip", ["EDIFICIO.BDE", "espacial/GUARITA.e3d"])
    [edificio] = listar(zipado)
    assert edificio == Edificio("Guarita", "", "espacial/GUARITA.e3d")
    assert extrair(zipado, edificio, tmp_path / "d") == tmp_path / "d"


def test_e3d_de_outro_nome(tmp_path):
    zipado = criar_zip(
        tmp_path / "a.zip",
        ["Passarela/EDIFICIO.BDE", "Passarela/ESPACIAL/Guarita.E3D", "Passarela/ESPACIAL/Passarela.E3D"],
    )
    assert listar(zipado)[0].e3d == "Passarela/ESPACIAL/Passarela.E3D"


def test_acentos_e_caminho_longo(tmp_path):
    predio = "CONDOMÍNIO " + "Ç" * 150
    relativo = "PAV-ÁTICO/PAV-ÁTICO ção.LDF"
    assert len(f"{predio}/{relativo}") >= 180
    nomes = [f"{predio}/EDIFICIO.BDE", f"{predio}/{relativo}"]
    zipado = criar_zip(tmp_path / "ação.zip", nomes)
    pasta = extrair(zipado, listar(zipado)[0], tmp_path / ("d" * 60))
    assert len(str(pasta / relativo)) > 260
    assert arquivos(pasta) == ["EDIFICIO.BDE", relativo]
    with open(longo(pasta / relativo), "rb") as f:
        assert f.read() == b"conteudo"


def test_tqs_com_nomes_ansi(tmp_path):
    """O .TQS é um zip com nomes em cp1252 e sem a marca de UTF-8."""
    zipado = criar_zip(tmp_path / "a.TQS", ["JOSX/EDIFICIO.BDE", "JOSX/PAV-X/a.LDF"])
    zipado.write_bytes(zipado.read_bytes().replace(b"JOSX", "JOSÉ".encode("cp1252")).replace(b"PAV-X", "PAV-Á".encode("cp1252")))
    [edificio] = listar(zipado)
    assert edificio.nome == "JOSÉ"
    assert arquivos(extrair(zipado, edificio, tmp_path / "d")) == ["EDIFICIO.BDE", "PAV-Á/a.LDF"]


def test_nomes_com_curinga_e_opcao(tmp_path):
    nomes = ["-x.LDF", "@a.LDF", "a[1].LDF", "a1.LDF", "{b}.LDF", "^c$.LDF", "d$"]
    zipado = criar_zip(tmp_path / "a.zip", ["-P [1]/EDIFICIO.BDE"] + [f"-P [1]/{n}" for n in nomes])
    pasta = extrair(zipado, listar(zipado)[0], tmp_path / "d")
    assert arquivos(pasta) == sorted(["EDIFICIO.BDE"] + [n for n in nomes if n.endswith(".LDF")])


@pytest.mark.parametrize("ruim", ["../x.LDF", "P/..\\..\\x.LDF", "C:\\x.LDF", "/x.LDF", "P/a.LDF:fluxo", "P/.. /x.LDF"])
def test_recusa_fuga(tmp_path, ruim):
    zipado = criar_zip(tmp_path / "a.zip", ["P/EDIFICIO.BDE", ruim])
    with pytest.raises(ErroMostravel, match="não são aceitos"):
        listar(zipado)
    with pytest.raises(ErroMostravel, match="não são aceitos"):
        extrair(zipado, Edificio("P", "P", None), tmp_path / "d")
    assert not (tmp_path / "d").exists()
    assert not (tmp_path / "x.LDF").exists()


def test_recusa_atalho(tmp_path):
    zipado = criar_zip(tmp_path / "a.zip", ["P/EDIFICIO.BDE"])
    with zipfile.ZipFile(zipado, "a") as z:
        atalho = zipfile.ZipInfo("P/atalho.LDF")
        atalho.create_system = 3
        atalho.external_attr = 0o120777 << 16
        z.writestr(atalho, "../../x")
    with pytest.raises(ErroMostravel, match="não são aceitos"):
        extrair(zipado, Edificio("P", "P", None), tmp_path / "d")
    assert not (tmp_path / "d").exists()


@pytest.mark.parametrize("tipo", [tarfile.SYMTYPE, tarfile.LNKTYPE])
def test_recusa_link_simbolico_ou_fisico(tmp_path, tipo):
    caminho = tmp_path / "a.tar"
    with tarfile.open(caminho, "w") as t:
        bde = tarfile.TarInfo("P/EDIFICIO.BDE")
        bde.size = 1
        t.addfile(bde, io.BytesIO(b"x"))
        link = tarfile.TarInfo("P/a.LDF")
        link.type = tipo
        link.linkname = "P/EDIFICIO.BDE"
        t.addfile(link)
    with pytest.raises(ErroMostravel, match="não são aceitos"):
        listar(caminho)


def test_so_extensoes(tmp_path):
    nomes = ["P/EDIFICIO.BDE", "P/a.exe", "P/a.dwg", "P/a.LST", "P/a.Dat", "P/a.xml", "P/a.pav"]
    zipado = criar_zip(tmp_path / "a.zip", nomes)
    pasta = extrair(zipado, listar(zipado)[0], tmp_path / "d")
    assert arquivos(tmp_path / "d") == ["P/EDIFICIO.BDE", "P/a.Dat", "P/a.LST", "P/a.pav", "P/a.xml"]
    assert pasta == tmp_path / "d" / "P"


def test_recusa_conteudo_de_pasta_com_extensao(tmp_path):
    """O tar trata o nome pedido também como pasta: o que vier junto não pode ficar."""
    zipado = criar_zip(tmp_path / "a.zip", ["P/EDIFICIO.BDE", "P/a.LDF", "P/a.LDF/b.exe"])
    with pytest.raises(ErroMostravel):
        extrair(zipado, listar(zipado)[0], tmp_path / "d")
    assert not (tmp_path / "d").exists()


def test_teto(tmp_path, monkeypatch):
    zipado = criar_zip(tmp_path / "a.zip", ["P/EDIFICIO.BDE", "P/a.LDF"])
    monkeypatch.setattr(extracao, "TETO_EXTRAIDO", 10)
    with pytest.raises(ErroMostravel, match="grande demais"):
        extrair(zipado, listar(zipado)[0], tmp_path / "d")
    assert not (tmp_path / "d").exists()


def test_senha_ou_corrompido(tmp_path):
    lixo = tmp_path / "lixo.rar"
    lixo.write_bytes(bytes(range(256)) * 4)
    with pytest.raises(ErroMostravel, match="senha ou danificado"):
        listar(lixo)

    zipado = criar_zip(tmp_path / "a.zip", ["P/EDIFICIO.BDE"])
    dados = bytearray(zipado.read_bytes())
    for marca, posicao in ((b"PK\x03\x04", 6), (b"PK\x01\x02", 8)):
        dados[dados.index(marca) + posicao] |= 1  # bit "cifrado"
    zipado.write_bytes(dados)
    with pytest.raises(ErroMostravel, match="senha ou danificado"):
        extrair(zipado, listar(zipado)[0], tmp_path / "d")
    assert not (tmp_path / "d").exists()


@pytest.mark.parametrize("nome", ["P/日本.LDF", "P/Łódź.LDF"])
def test_nome_que_o_tar_nao_devolve(tmp_path, nome):
    zipado = criar_zip(tmp_path / "a.zip", ["P/EDIFICIO.BDE", nome])
    with pytest.raises(ErroMostravel, match="caracteres"):
        extrair(zipado, listar(zipado)[0], tmp_path / "d")
    assert not (tmp_path / "d").exists()


def test_tqs_sem_e3d(tmp_path):
    zipado = criar_zip(tmp_path / "a.TQS", ["P/EDIFICIO.BDE", "P/PAV/PAV.LDF"])
    assert [e.e3d for e in listar(zipado)] == [None]


def modelos_reais():
    return Path(os.environ["PRANCHAS_MODELOS"])


@pytest.mark.real
def test_418_rar(tmp_path):
    arquivo = modelos_reais() / "418.rar"
    [edificio] = listar(arquivo)
    pasta = extrair(arquivo, edificio, tmp_path / "d")
    e3d = pasta / Path(edificio.e3d).relative_to(edificio.pasta)
    with open(longo(e3d), "rb") as f:
        assert hashlib.md5(f.read()).hexdigest().startswith("c30a8ba2")


@pytest.mark.real
def test_418_tqs(tmp_path):
    arquivo = modelos_reais() / "418.TQS"
    [edificio] = listar(arquivo)
    assert edificio.e3d is None
    assert "JOSÉ" in edificio.nome
    pasta = extrair(arquivo, edificio, tmp_path / "d")
    assert (pasta / "EDIFICIO.BDE").stat().st_size == 40249
