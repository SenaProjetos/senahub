"""Modelo neutro do edifício e o JSON dele. Comprimentos em cm."""

import json
import sys
from dataclasses import asdict, dataclass, fields, is_dataclass
from hashlib import sha256
from pathlib import Path
from types import NoneType
from typing import get_args, get_origin, get_type_hints

FORMATO = 1
Ponto = tuple[float, float]


class ErroMostravel(Exception):
    """Falha cuja mensagem pode ser mostrada ao usuário."""


@dataclass
class Pavimento:
    nome: str
    ordem: int
    nivel: float
    repeticoes: int = 1


@dataclass
class Solido:
    faces: list[list[tuple[float, float, float]]]
    extrusao: float | None  # None = sólido por faces


@dataclass
class Secao:
    forma: str  # "R" (b, h), "C" (d,), "L"/"U"/"P" (…)
    medidas: tuple[float, ...]


@dataclass
class DadosLaje:
    h: float
    nervurada: bool
    capa: float | None
    angulo: float | None


@dataclass
class Elemento:
    id: str  # tipo:pavimento:nome; repetidos levam #2, #3 em ordem de centro (x, depois y)
    tipo: str  # pilar viga laje sapata bloco estaca escada rampa outro
    nome: str
    pavimento: str
    contorno: list[Ponto]
    vazios: list[list[Ponto]]
    z0: float
    z1: float
    solidos: list[Solido]
    secoes: list[Secao]
    laje: DadosLaje | None
    tipo_tqs: str | None = None  # só em "outro": o tipo que o TQS declara


@dataclass
class Material:
    fck: float | None
    cobrimento: float | None
    origem: str


@dataclass
class Modelo:
    formato: int
    edificio: str
    versao_tqs: str
    processado_em: str
    pavimentos: list[Pavimento]
    elementos: list[Elemento]
    materiais: dict[str, Material]


def gravar(m: Modelo, caminho: Path) -> str:
    """Grava o JSON e devolve o SHA-256 dos bytes gravados."""
    texto = json.dumps(asdict(m), ensure_ascii=False, allow_nan=False, sort_keys=True, separators=(",", ":"))
    dados = texto.encode("utf-8")
    Path(caminho).write_bytes(dados)
    return sha256(dados).hexdigest()


def abrir(caminho: Path) -> Modelo:
    try:
        cru = json.loads(Path(caminho).read_bytes())
        if cru["formato"] != FORMATO:
            raise ErroMostravel("O modelo foi gravado em um formato que esta versão não lê. Processe o backup de novo.")
        return refazer(Modelo, cru)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as erro:
        print(f"{caminho}: {erro!r}", file=sys.stderr)
        raise ErroMostravel("Não foi possível ler o modelo. Processe o backup de novo.") from erro


def refazer(tipo, valor):
    """Refaz dataclasses, tuplas e conjuntos, que o JSON devolve como objetos e listas."""
    if is_dataclass(tipo):
        tipos = get_type_hints(tipo)
        return tipo(**{f.name: refazer(tipos[f.name], valor[f.name]) for f in fields(tipo)})
    origem, args = get_origin(tipo), get_args(tipo)
    if origem is list:
        return [refazer(args[0], v) for v in valor]
    if origem is set:
        return {refazer(args[0], v) for v in valor}
    if origem is tuple:
        itens = args[:1] * len(valor) if args[-1] is Ellipsis else args
        return tuple(refazer(t, v) for t, v in zip(itens, valor, strict=True))
    if origem is dict:
        return {k: refazer(args[1], v) for k, v in valor.items()}
    if NoneType in args:
        return None if valor is None else refazer(args[0], valor)
    return valor
