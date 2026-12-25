"""Lê o .E3D com a biblioteca oficial do TQS e grava um JSON. Uso: ler_e3d.py <arquivo.E3D> <saida.json>

Roda no Python em que o pacote TQS está instalado, não no .venv: só biblioteca padrão e TQS.
Só lê: nunca chama Save nem OpenModel. Comprimentos em cm.
"""

import json
import math
import os
import struct
import sys
from pathlib import Path

PASSO = math.radians(7.5)


class ErroLeitura(Exception):
    """Falha cuja mensagem pode ser mostrada ao usuário."""


def ler(caminho: Path) -> dict:
    versao = ler_versao(caminho)
    from TQS import TQSM3d

    modelo = TQSM3d.Model3D()
    if modelo.file.ReadFileE3D(str(caminho).replace("/", "\\")):
        raise ErroLeitura("O modelo 3D está danificado. Processe o edifício no TQS e gere o backup de novo.")
    tipos = {getattr(TQSM3d, k): k.removeprefix("E3D_") for k in dir(TQSM3d) if k.startswith("E3D_")}
    converter = modelo.iterator._ConvertDxobj

    def converter_ou_recusar(objeto):
        # A biblioteca pula em silêncio o sólido que não conhece: o elemento sumiria sem aviso.
        if (convertido := converter(objeto)) is None:
            raise ErroLeitura("O modelo 3D tem um tipo de sólido que ainda não lemos.")
        return convertido

    modelo.iterator._ConvertDxobj = converter_ou_recusar
    modelo.iterator.ReadBegin()
    elementos = []
    while (objeto := modelo.iterator.ReadNext()) is not None:
        elementos.append(_elemento(objeto, tipos))
    if not elementos:
        raise ErroLeitura("O modelo 3D está vazio. Processe o edifício no TQS e gere o backup de novo.")
    return {"ok": True, "versao_tqs": versao, "elementos": elementos}


def ler_versao(caminho: Path) -> str:
    """Os 8 primeiros bytes do .E3D são a versão de quem gravou (24.1)."""
    with open(caminho, "rb") as arquivo:
        inicio = arquivo.read(8)
    versao = struct.unpack("<d", inicio)[0] if len(inicio) == 8 else 0.0
    if not 1 <= versao < 1000 or abs(versao * 10 - round(versao * 10)) > 1e-6:
        raise ErroLeitura("O arquivo não é um modelo 3D do TQS.")
    return f"{versao:.1f}"


def _elemento(objeto, tipos: dict[int, str]) -> dict:
    atributos = objeto.attrib
    faces = []
    if hasattr(objeto, "face"):
        faces = [objeto.face]
    elif hasattr(objeto, "NumFaces"):
        faces = [objeto.GetFace(k) for k in range(objeto.NumFaces())]
    faces = [_pontos(f) for f in faces]
    vetor = getattr(objeto, "heightVector", None)
    altura = None if vetor is None else round(vetor.z, 3)
    if vetor is not None and math.hypot(vetor.x, vetor.y) > 1e-3:
        faces, altura = por_faces(faces, (vetor.x, vetor.y, vetor.z)), None
    return {
        "cls": type(objeto).__name__,
        "tipo": tipos.get(atributos.elemType, str(atributos.elemType)),
        "pavimento": atributos.floorName,
        "nivel_ordem": atributos.level,
        "titulo": atributos.title,
        "faces": faces,
        "hz": altura,  # None = sólido por faces
    }


def por_faces(faces: list[list], vetor: tuple[float, float, float]) -> list[list]:
    """Prisma que não sobe na vertical (viga de rampa, perfil metálico): bases e lados, sem `hz`."""
    topos = [[tuple(round(c + d, 3) for c, d in zip(p, vetor)) for p in face] for face in faces]
    lados = [
        [base[k - 1], base[k], topo[k], topo[k - 1]]
        for base, topo in zip(faces, topos)
        for k in range(len(base))
    ]
    return [*faces, *topos, *lados]


def _pontos(face) -> list[tuple[float, float, float]]:
    lidos = []
    for k in range(face.NumVertices()):
        vertice, _, arco = face.ReadVertex(k)
        lidos.append((vertice.x, vertice.y, vertice.z, arco))
    return discretizar(lidos)


def discretizar(vertices: list[tuple[float, float, float, int]]) -> list[tuple[float, float, float]]:
    """Troca cada centro de arco (4º valor ≠ 0; o sinal é o sentido) por pontos a cada 7,5°."""
    pontos = []
    for k, (x, y, z, arco) in enumerate(vertices):
        if not arco:
            pontos.append((round(x, 3), round(y, 3), round(z, 3)))
            continue
        antes, depois = vertices[k - 1], vertices[(k + 1) % len(vertices)]
        raio = math.dist(antes[:2], (x, y))
        inicio = math.atan2(antes[1] - y, antes[0] - x)
        fim = math.atan2(depois[1] - y, depois[0] - x)
        giro = (fim - inicio) % math.tau if arco > 0 else -((inicio - fim) % math.tau)
        if math.dist(antes[:2], depois[:2]) < 1e-6:  # volta inteira
            giro = math.copysign(math.tau, arco)
        partes = max(2, math.ceil(abs(giro) / PASSO - 1e-6))
        for i in range(1, partes):
            angulo = inicio + giro * i / partes
            pontos.append((round(x + raio * math.cos(angulo), 3), round(y + raio * math.sin(angulo), 3), round(z, 3)))
    return pontos


def principal(entrada: str, saida: str) -> int:
    origem, destino = Path(entrada).absolute(), Path(saida).absolute()
    try:
        os.chdir(destino.parent)  # o TQS larga um NE3DMODEL.DAT na pasta corrente
        resposta = ler(origem)
    except ErroLeitura as erro:
        resposta = {"ok": False, "erro": str(erro)}
    except Exception as erro:
        print(f"{entrada}: {erro!r}", file=sys.stderr)
        resposta = {"ok": False, "erro": "Não foi possível ler o modelo 3D do TQS."}
    destino.write_text(json.dumps(resposta, ensure_ascii=False, allow_nan=False), encoding="utf-8")
    return 0 if resposta["ok"] else 1


if __name__ == "__main__":
    codigo = principal(sys.argv[1], sys.argv[2])
    sys.stdout.flush()
    sys.stderr.flush()
    os._exit(codigo)  # sai sem descarregar a DLL do TQS
