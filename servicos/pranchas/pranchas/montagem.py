"""Junta o 3D cru (`leitor/ler_e3d.py`) e as listagens no modelo neutro. Comprimentos em cm.

- `secoes` é a seção declarada no LDF; `z0`, `z1` e `solidos` são do 3D. Podem diferir (peça de encontro tem a
  altura da outra viga) e uma nunca corrige a outra. Sem seção lida, a lista fica vazia.
- Sapata: `secoes` = [R (A, B)]; H é `z1 - z0`; h0 é a `extrusao` do sólido que a tem.
- Pavimento repetido sai um por repetição, com o nome do 3D ("Tipo-001", "Tipo-002"), cada um com o seu nível e
  `repeticoes` = quantos são. A listagem é uma só: procure nela com `pavimento_da_listagem`.
- `materiais` tem uma chave por tipo de elemento que existe no modelo: "pilar", "viga", "laje", "sapata",
  "bloco", "estaca", "escada", "rampa". Campo None = o engenheiro informa; `origem` diz por quê.
"""

import re
import unicodedata
from collections import Counter
from dataclasses import dataclass

from shapely import Polygon, make_valid, set_precision, unary_union
from shapely.geometry.base import BaseGeometry

from pranchas.geometria import FOLGA, limpar, poligonos
from pranchas.listagens import Listagens
from pranchas.modelo import FORMATO, Elemento, ErroMostravel, Material, Modelo, Pavimento, Secao, Solido
from pranchas.secoes import numerados

TIPOS = {
    "TIPOPILAR": "pilar", "TIPOVIGA": "viga", "TIPOLAJE": "laje", "TIPOEST": "estaca", "TIPOESCADA": "escada",
    "TIPORAMPA": "rampa",
    "VIGAMATNP": "viga", "PILARMATNP": "pilar",  # de perfil metálico: no LDF estão entre as vigas e os pilares
}
ORDEM_DOS_TIPOS = ("pilar", "viga", "laje", "sapata", "bloco", "estaca", "escada", "rampa", "outro")


@dataclass
class _Peca:
    solido: Solido
    planta: BaseGeometry
    z0: float
    z1: float


def montar(cru: dict, listagens: Listagens, edificio: str) -> Modelo:
    ordens = {e["pavimento"]: e["nivel_ordem"] for e in cru["elementos"]}
    pastas = {nome: pavimento_da_listagem(nome, listagens) for nome in sorted(ordens, key=ordens.get)}
    repeticoes = Counter(pastas.values())
    pavimentos = [
        Pavimento(nome, ordens[nome], _nivel(nome, listagens.cotas.get(pasta, {}).get(str(ordens[nome]))), repeticoes[pasta])
        for nome, pasta in pastas.items()
    ]

    grupos: dict[tuple[str, str, str, str], list[_Peca]] = {}
    for e in cru["elementos"]:
        tipo = _tipo(e, listagens)
        chave = e["pavimento"], tipo, e["titulo"], e["tipo"] if tipo == "outro" else ""
        grupos.setdefault(chave, []).append(_peca(e))
    elementos, ids = [], Counter()
    for chave in sorted(grupos, key=lambda c: (ordens[c[0]], ORDEM_DOS_TIPOS.index(c[1]), *c[2:])):
        for elemento in _elementos(*chave, grupos[chave], listagens, pastas[chave[0]]):
            ids[elemento.id] += 1
            if ids[elemento.id] > 1:
                elemento.id += f"#{ids[elemento.id]}"
            elementos.append(elemento)
    for nome, pasta in pastas.items():
        pilares = [e for e in elementos if e.pavimento == nome and e.tipo == "pilar"]
        ldf = listagens.ldf[pasta]
        pares = numerados(pilares, ldf.pilares, ldf.nao_lidos)
        for e in pilares:
            if pares.get(e.nome) in ldf.pilares:
                e.secoes = [ldf.pilares[pares[e.nome]]]

    return Modelo(
        formato=FORMATO, edificio=edificio, versao_tqs=cru["versao_tqs"], processado_em=listagens.processado_em or "",
        pavimentos=pavimentos, elementos=elementos, materiais=_materiais(elementos, pastas, listagens),
    )


def pavimento_da_listagem(nome: str, listagens: Listagens) -> str:
    """Nome, nas listagens, do pavimento que o 3D chama de `nome`.

    O 3D numera as repetições ("Tipo-001"), e a pasta pode diferir em maiúsculas e acentos."""
    sem_numero = re.sub(r"-\d{3}$", "", nome)
    for procurado in (nome, sem_numero):
        if procurado in listagens.ldf:
            return procurado
    for procurado in (nome, sem_numero):
        iguais = [p for p in listagens.ldf if _simples(p) == _simples(procurado)]
        if len(iguais) == 1:
            return iguais[0]
    raise ErroMostravel(
        f"O pavimento {nome} está no modelo 3D e não tem listagem (.LDF) correspondente. "
        "Processe o edifício no TQS e gere o backup de novo."
    )


def _simples(nome: str) -> str:
    decomposto = unicodedata.normalize("NFD", nome.strip().casefold())
    return "".join(c for c in decomposto if not unicodedata.combining(c))


def _nivel(nome: str, cota: float | None) -> float:
    if cota is None:
        raise ErroMostravel(
            f"Não foi possível ler o nível do pavimento {nome} na listagem dele. "
            "Processe o edifício no TQS e gere o backup de novo."
        )
    return cota


def _tipo(e: dict, listagens: Listagens) -> str:
    if e["tipo"] == "TIPOFUND":
        return "sapata" if e["titulo"] in listagens.sapatas or e["titulo"] in listagens.sapatas_nao_lidas else "bloco"
    return TIPOS.get(e["tipo"], "outro")


# Sólidos e contornos ----------------------------------------------------------------------------------


def _peca(e: dict) -> _Peca:
    hz = None if e["hz"] is None else float(e["hz"])
    desce = min(hz or 0.0, 0.0)  # o TQS extruda para baixo a partir do topo; aqui a face é sempre a da base
    faces = [[(float(x), float(y), round(z + desce, 3)) for x, y, z in face] for face in e["faces"]]
    projetadas = [_projecao(face) for face in faces]
    if hz is None:
        planta = limpar(unary_union(projetadas))
    else:  # a primeira face é o contorno; as outras, os furos (vãos entre nervuras, aberturas)
        planta = projetadas[0].difference(unary_union(projetadas[1:]))
    if not planta.area:
        raise ErroMostravel(f"Um sólido de {_onde(e['titulo'], e['pavimento'])} não tem área em planta no modelo 3D.")
    zs = [p[2] for face in faces for p in face]
    altura = None if hz is None else abs(hz)
    return _Peca(Solido(faces, altura), planta, min(zs), round(max(zs) + (altura or 0.0), 3))


def _projecao(face: list) -> BaseGeometry:
    pontos = [p[:2] for p in face]
    if len(set(pontos)) < 3:  # face vertical ou degenerada
        return Polygon()
    return unary_union(poligonos(make_valid(Polygon(pontos))))


def _elementos(
    pavimento: str, tipo: str, nome: str, tipo_tqs: str, pecas: list[_Peca], listagens: Listagens, pasta: str
) -> list[Elemento]:
    partes = []
    # Sem nome não há como saber se duas peças encostadas são o mesmo elemento.
    for juntas in _que_se_tocam(pecas) if nome else [[p] for p in pecas]:
        partes += _separar(juntas, _onde(nome, pavimento))
    partes.sort(key=lambda p: (round(p[0].centroid.x, 1), round(p[0].centroid.y, 1), min(x.z0 for x in p[1])))

    ldf = listagens.ldf[pasta]
    if tipo == "viga":
        secoes = ldf.vigas.get(nome, [])
    elif tipo == "pilar":
        secoes = [ldf.pilares[nome]] if nome in ldf.pilares else []
    elif tipo == "sapata" and nome in listagens.sapatas:
        secoes = [Secao("R", (listagens.sapatas[nome].A, listagens.sapatas[nome].B))]
    else:
        secoes = []
    return [
        Elemento(
            id=f"{tipo}:{pavimento}:{nome}", tipo=tipo, nome=nome, pavimento=pavimento,
            contorno=_anel(contorno.exterior), vazios=[_anel(v) for v in contorno.interiors],
            z0=min(p.z0 for p in juntas), z1=max(p.z1 for p in juntas), solidos=[p.solido for p in juntas],
            secoes=list(secoes), laje=ldf.lajes.get(nome) if tipo == "laje" else None, tipo_tqs=tipo_tqs or None,
        )
        for contorno, juntas in partes
    ]


def _que_se_tocam(pecas: list[_Peca]) -> list[list[_Peca]]:
    grupos: list[list[_Peca]] = []
    for peca in pecas:
        juntas, longe = [], []
        for grupo in grupos:
            if any(_tocam(peca, outra) for outra in grupo):
                juntas += grupo
            else:
                longe.append(grupo)
        grupos = [*longe, [*juntas, peca]]
    return grupos


def _tocam(a: _Peca, b: _Peca) -> bool:
    return a.z0 <= b.z1 + FOLGA and b.z0 <= a.z1 + FOLGA and a.planta.distance(b.planta) <= FOLGA


def _separar(pecas: list[_Peca], onde: str) -> list[tuple[Polygon, list[_Peca]]]:
    """Um contorno para as peças juntas; as que só encostam num canto não formam um contorno só."""
    if len(pecas) == 1 and pecas[0].planta.geom_type == "Polygon":
        return [(pecas[0].planta, pecas)]
    # Na precisão do modelo, o contorno que se fecha sobre um ponto só vira dois.
    contornos = poligonos(set_precision(limpar(unary_union([p.planta for p in pecas])), 0.001))
    if len(contornos) == 1:
        return [(contornos[0], pecas)]
    partes = [(c, [p for p in pecas if p.planta.intersection(c).area > p.planta.area / 2]) for c in contornos]
    if sum(len(p) for _, p in partes) != len(pecas) or not all(p for _, p in partes):
        raise ErroMostravel(
            f"{onde} sai em pedaços separados no modelo 3D: um furo corta a peça de lado a lado. "
            "No TQS, divida a peça no lugar do furo ou afaste o furo da borda, processe e gere o backup de novo."
        )
    return partes


def _anel(anel) -> list[tuple[float, float]]:
    """Sem repetir o primeiro ponto, no sentido anti-horário e a partir do menor (x, y)."""
    pontos = [(round(x, 3), round(y, 3)) for x, y in anel.coords[:-1]]
    if not anel.is_ccw:
        pontos.reverse()
    inicio = pontos.index(min(pontos))
    return pontos[inicio:] + pontos[:inicio]


def _onde(nome: str, pavimento: str) -> str:
    return f"{nome or 'elemento sem nome'} ({pavimento})"


# Materiais --------------------------------------------------------------------------------------------


def _materiais(elementos: list[Elemento], pastas: dict[str, str], listagens: Listagens) -> dict[str, Material]:
    materiais = {}
    for tipo in ORDEM_DOS_TIPOS[:-1]:
        # Só os pavimentos em que o tipo existe: o fck da coberta não é o da sapata.
        usados = {e.pavimento for e in elementos if e.tipo == tipo}
        nomes = list(dict.fromkeys(pasta for nome, pasta in pastas.items() if nome in usados))
        if nomes:
            fck, de_onde_fck = _fck(nomes, listagens)
            cobrimento, de_onde_cobrimento = _cobrimento(tipo, nomes, listagens)
            materiais[tipo] = Material(fck, cobrimento, f"fck: {de_onde_fck}; cobrimento: {de_onde_cobrimento}")
    return materiais


def _fck(nomes: list[str], listagens: Listagens) -> tuple[float | None, str]:
    lidos = {nome: listagens.fck.get(nome) for nome in nomes}
    if faltam := [nome for nome, fck in lidos.items() if fck is None]:
        return None, f"não lido em {', '.join(faltam)}"
    if len(set(lidos.values())) > 1:
        return None, "diferente entre pavimentos (" + ", ".join(f"{n} {_numero(v)}" for n, v in lidos.items()) + ")"
    return lidos[nomes[0]], "GREFOR.LST"


def _cobrimento(tipo: str, nomes: list[str], listagens: Listagens) -> tuple[float | None, str]:
    valores = sorted(listagens.cobrimentos.get(tipo, ()))
    if not valores:
        return None, "não está nas listagens"
    if len(valores) > 1:
        return None, f"valores diferentes ({' e '.join(map(_numero, valores))})"
    if tipo == "viga" and (faltam := [nome for nome in nomes if nome in listagens.sem_cobrimento]):
        return None, f"não lido em {', '.join(faltam)}"
    return valores[0], "listagens"


def _numero(valor: float) -> str:
    return f"{valor:g}".replace(".", ",")
