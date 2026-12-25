"""Alertas sobre o modelo e as listagens: o que bloqueia, o que bloqueia uma prancha e o que só pede ciência.

Medidas do modelo em cm e áreas das listagens em m². Onde o 3D e a listagem diferem mesmo num modelo
correto, a causa está escrita junto da regra.
"""

import json
import math
import re
from collections import Counter
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import datetime, timedelta
from hashlib import sha256
from itertools import groupby

import numpy as np
from shapely import LineString, Polygon, unary_union
from shapely.geometry.base import BaseGeometry

from pranchas.geometria import NO_CONTORNO, limpar
from pranchas.listagens import LdfPavimento, Listagens
from pranchas.modelo import Elemento, ErroMostravel, Modelo, Secao, Solido
from pranchas.montagem import FOLGA, pavimento_da_listagem

VERSOES_TESTADAS = ("23.4", "24.1")
NIVEIS = ("erro", "erro_prancha", "aviso")

TOLERANCIA_AREA = 0.01
ARREDONDAMENTO = 0.005  # m²: a listagem traz a área com duas casas
FURO_NAO_DESCONTADO = 5000  # cm²: a legenda da listagem diz "exceto furos com menos de .50 m2"
MEDIDA = 0.1  # cm
# Comprimento de uma peça de encontro, em larguras de viga: num cruzamento a 15° já é (1 + cos 15°) / sen 15° = 7,6.
ENCONTRO = 8
INTERVALO = timedelta(hours=1)  # em modelos corretos as listagens saem até 30 minutos depois do 3D

REPROCESSE = "Processe o edifício no TQS e gere o backup de novo."
NOMES = {
    "pilar": "pilares", "viga": "vigas", "laje": "lajes", "sapata": "sapatas", "bloco": "blocos", "estaca": "estacas",
    "escada": "escadas", "rampa": "rampas",
}


@dataclass
class Alerta:
    regra: str
    nivel: str  # erro (bloqueia o conjunto), erro_prancha (só aquela folha) ou aviso (pede ciência)
    alvo: str
    frase: str
    assinatura: str  # muda quando os valores que geraram o alerta mudam


def validar(m: Modelo, listagens: Listagens, *, ignorar: frozenset[str] = frozenset()) -> list[Alerta]:
    alertas = [
        alerta for regra in (
            _arquivos, _versao, _pavimentos, _nomes, _areas, _secoes, _materiais, _pilares_sem_fundacao,
            _sapatas_nao_lidas, _datas, _sapatas_dimensionadas, _fundacoes_sem_quadro, _alturas_das_lajes, _espelhos,
            _medidas_nao_lidas, _desconhecidos,
        )
        for alerta in regra(m, listagens) if alerta.regra not in ignorar
    ]
    return sorted(alertas, key=lambda a: NIVEIS.index(a.nivel))


def _alerta(regra: str, nivel: str, alvo: str, frase: str, *valores) -> Alerta:
    texto = json.dumps([regra, alvo, valores], ensure_ascii=False)
    return Alerta(regra, nivel, alvo, frase, sha256(texto.encode("utf-8")).hexdigest())


# Backup ---------------------------------------------------------------------------------------------


def _arquivos(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for falta in listagens.ausentes:
        yield _alerta("arquivo_ausente", "erro", falta, f"{falta}. {REPROCESSE}")


def _versao(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    if m.versao_tqs not in VERSOES_TESTADAS:
        yield _alerta(
            "versao_nao_testada", "erro", m.versao_tqs,
            f"O modelo foi gravado pelo TQS {m.versao_tqs}, que ainda não testamos (testadas: "
            f"{' e '.join(VERSOES_TESTADAS)}). Avise o suporte para testarmos essa versão.",
        )


def _pavimentos(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    no_3d = {pasta for _, pasta in _casados(m, listagens)}
    casados = {nome for nome, _ in _casados(m, listagens)}
    for p in m.pavimentos:
        if p.nome not in casados:
            yield _alerta("backup_misturado", "erro", p.nome,
                          f"O pavimento {p.nome} está no modelo 3D e não tem listagem. {REPROCESSE}")
    for pasta in listagens.ldf:
        if pasta not in no_3d:
            yield _alerta("backup_misturado", "erro", pasta,
                          f"O pavimento {pasta} está nas listagens e não está no modelo 3D. {REPROCESSE}")


def _casados(m: Modelo, listagens: Listagens) -> Iterator[tuple[str, str]]:
    """(pavimento do 3D, nome dele nas listagens); sem par, quem acusa é `_pavimentos`."""
    for p in m.pavimentos:
        try:
            yield p.nome, pavimento_da_listagem(p.nome, listagens)
        except ErroMostravel:
            continue


def _nomes(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for nome, pasta in _casados(m, listagens):
        diferencas = _diferencas([e for e in m.elementos if e.pavimento == nome], listagens.ldf[pasta])
        if diferencas:
            yield _alerta(
                "backup_misturado", "erro", nome,
                f"O modelo 3D e as listagens do pavimento {nome} são de processamentos diferentes: "
                f"{'; '.join(diferencas)}. {REPROCESSE}", *diferencas,
            )


def _diferencas(elementos: list[Elemento], ldf: LdfPavimento) -> list[str]:
    # O que o LDF marca e o 3D do pavimento não tem de trazer: viga e pilar fictícios não são concretados, a viga da
    # rampa que chega sai no pavimento de baixo, e o pilar que nasce aqui só tem lance no pavimento de cima.
    dispensados = {nome for nome, marca in ldf.marcas.items() if marca in ("ficticia", "rampa_de_baixo", "nasce")}
    # O 3D junta lances e patamares numa "Escada-1", sem os nomes da listagem: compara-se só se há escada.
    da_escada = {nome for nome, marca in ldf.marcas.items() if marca == "escada"}
    nao_lidos = set(ldf.nao_lidos)
    trocados, numerados = _numerados(elementos, ldf)
    dispensados |= numerados
    diferencas, no_3d = [], trocados
    for tabela, listados, tipos in (
        ("pilares", ldf.pilares, ("pilar",)), ("vigas", ldf.vigas, ("viga",)), ("lajes", ldf.lajes, ("laje", "rampa")),
    ):
        deles = [e for e in elementos if e.tipo in tipos and not (e.tipo == "pilar" and e.nome in trocados)]
        quantos = Counter(e.nome for e in deles)
        no_3d |= set(quantos)
        diferencas += _faltas(tabela, set(quantos) - set(listados) - nao_lidos,
                              set(listados) - set(quantos) - dispensados - da_escada)
        if tabela == "vigas":
            continue  # o TQS corta a viga em cada pilar: o número de trechos não diz quantas vigas são
        for nome in sorted(set(quantos) & set(listados)):
            esperados = ldf.repetidos.get(tabela, {}).get(nome, 1)
            # Dois de mesmo nome que se encostam viram um elemento só, mas continuam sendo dois sólidos.
            if not quantos[nome] <= esperados <= sum(len(e.solidos) for e in deles if e.nome == nome):
                diferencas.append(f"{tabela} {nome}: {quantos[nome]} no modelo 3D e {esperados} na listagem")
    diferencas += _faltas("elementos", set(), nao_lidos - no_3d - dispensados - da_escada)
    if bool(da_escada) != any(e.tipo == "escada" for e in elementos):
        diferencas.append("escada só na listagem" if da_escada else "escada só no modelo 3D")
    return diferencas


def _numerados(elementos: list[Elemento], ldf: LdfPavimento) -> tuple[set[str], set[str]]:
    """Pilares que a listagem chama de 0001, 0002…: (títulos no 3D, números na listagem).

    É como o LDF traz o pilar de título longo ("PAR. PISCINA 1"; a tabela de áreas mantém o título, cortado). O número
    não diz de quem é, então o par é pela seção; o que o LDF dá só em pontos não tem seção lida e casa com qualquer um."""
    livres = {n for n in [*ldf.pilares, *ldf.nao_lidos] if re.fullmatch(r"\d{4}", n)}
    trocados, numeros = set(), set()
    for e in elementos:
        if e.tipo != "pilar" or e.nome in ldf.pilares or e.nome in ldf.nao_lidos or e.nome in trocados:
            continue
        pares = [n for n in livres if n not in ldf.pilares or not _problema_da_planta(e, ldf.pilares[n])]
        if pares:
            numero = min(pares, key=lambda n: (n not in ldf.pilares, n))
            livres.remove(numero)
            trocados.add(e.nome)
            numeros.add(numero)
    return trocados, numeros


def _faltas(tabela: str, so_no_3d: set[str], so_na_listagem: set[str]) -> list[str]:
    return [
        f"{tabela} só {onde}: {', '.join(sorted(nomes))}"
        for onde, nomes in (("no modelo 3D", so_no_3d), ("na listagem", so_na_listagem)) if nomes
    ]


def _areas(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    """O total da listagem é a soma das áreas em planta de vigas, pilares e lajes, com rampas e escadas.

    Onde dois elementos se sobrepõem em planta (viga embaixo da laje, viga sobre viga em outro nível, emenda de viga
    inclinada), a listagem ora conta os dois, ora um só. O 3D dá os dois extremos, a área da planta e a soma dos
    elementos: o total tem de ficar entre eles, com 1 % de tolerância."""
    for nome, pasta in _casados(m, listagens):
        lidas, ldf = listagens.areas.get(pasta, {}), listagens.ldf[pasta]
        if "Total" not in lidas:
            yield _alerta("area_nao_lida", "erro", nome,
                          f"Não foi possível ler a área do pavimento {nome} na listagem {pasta}.LST. {REPROCESSE}")
            continue
        elementos = [e for e in m.elementos if e.pavimento == nome]
        total, tipos = lidas["Total"], (*NO_CONTORNO, "escada")
        # O 3D desenha a escada em degraus inteiros e a listagem mede o lance traçado: chegam a diferir em 4 cm de
        # comprimento, mais de 1 % num pavimento que é só a escada. Com a área dela lida, sai dos dois lados.
        da_escada = [x for x, marca in ldf.marcas.items() if marca == "escada"]
        if all(x in lidas for x in da_escada):
            total, tipos = total - sum(lidas[x] for x in da_escada), NO_CONTORNO
        plantas = [
            Polygon(e.contorno, [v for v in e.vazios if Polygon(v).area >= FURO_NAO_DESCONTADO])
            for e in elementos if e.tipo in tipos and _no_total(e, lidas, ldf)
        ]
        planta, soma = limpar(unary_union(plantas)).area / 1e4, sum(p.area for p in plantas) / 1e4
        area = min(max(total, planta), soma)
        if abs(area - total) > TOLERANCIA_AREA * total + ARREDONDAMENTO:
            modelo, listagem = f"{area:.2f}".replace(".", ","), f"{total:.2f}".replace(".", ",")
            yield _alerta(
                "area_diferente", "erro", nome,
                f"A área do pavimento {nome} é {modelo} m² no modelo 3D e {listagem} m² na listagem. {REPROCESSE}",
                modelo, listagem,
            )


def _no_total(e: Elemento, lidas: dict[str, float], ldf: LdfPavimento) -> bool:
    """A listagem deixa de fora a viga de perfil metálico e, em uns pavimentos, o pilar que nasce ou que só passa, sem
    seguir a altura do lance no 3D: vale o que ela lista."""
    if e.nome in lidas:
        return e.tipo != "pilar" or lidas[e.nome] > 0
    # Título repetido ou com mais de 4 letras não é lido na tabela de áreas (ver `ler_areas`): não dá para saber.
    if len(e.nome) > 4 or e.nome in ldf.repetidos.get("pilares", {}):
        return e.tipo != "pilar" or e.z1 > e.z0
    return e.tipo != "pilar" and not (e.tipo == "viga" and e.nome in ldf.nao_lidos)


# Seções ---------------------------------------------------------------------------------------------


def _secoes(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    """Um alerta por nome no pavimento. Sem seção na listagem, quem acusa é outra regra."""
    vigas = {}
    for e in m.elementos:
        if e.tipo == "viga":
            vigas.setdefault(e.pavimento, []).extend(_Trecho(e.nome, e.secoes, s) for s in e.solidos)
    for nome, pasta in _casados(m, listagens):
        # A viga da rampa que chega sai no 3D do pavimento de baixo, mas encontra as vigas deste.
        chegam = {x for x, marca in listagens.ldf[pasta].marcas.items() if marca == "rampa_de_baixo"}
        vigas.setdefault(nome, []).extend(
            _Trecho(e.nome, e.secoes, s) for e in m.elementos
            if e.tipo == "viga" and e.pavimento != nome and e.nome in chegam for s in e.solidos
        )
    vistos = set()
    for e in m.elementos:
        chave = e.tipo, e.pavimento, e.nome
        if e.tipo == "viga":
            if chave in vistos:
                continue
            vistos.add(chave)
            problema = _problema_da_viga(e, vigas[e.pavimento])
        elif e.tipo == "laje":
            altura = e.z1 - e.z0
            confere = not e.laje or _igual(altura, e.laje.h)
            problema = None if confere else (f"altura de {_n(altura)} cm", f"{_n(e.laje.h)} cm")
        elif e.tipo in ("pilar", "sapata") and e.secoes:
            problema = _problema_da_planta(e, e.secoes[0])
            sapata = listagens.sapatas.get(e.nome) if e.tipo == "sapata" else None
            if not problema and sapata and not _igual(e.z1 - e.z0, sapata.H):
                problema = f"altura de {_n(e.z1 - e.z0)} cm", f"{_n(sapata.H)} cm"
        else:
            continue
        if problema:
            no_3d, declarada = problema
            yield _alerta(
                "secao_diferente", "erro", _id(e),
                f"{_onde(e)}: {no_3d} no modelo 3D e {declarada} na listagem. {REPROCESSE}", no_3d, declarada,
            )


def _problema_da_planta(e: Elemento, declarada: Secao) -> tuple[str, str] | None:
    planta = Polygon(e.contorno, e.vazios)
    if declarada.forma == "C":
        centro = planta.centroid.coords[0]
        # O círculo chega em trechos retos: os vértices estão nele, os lados não.
        diametro = 2 * max(math.dist(centro, p) for p in e.contorno)
        confere, area = _igual(diametro, declarada.medidas[0]), math.pi * declarada.medidas[0] ** 2 / 4
    else:
        confere = all(map(_igual, _lados(planta), sorted(declarada.medidas)))
        area = math.prod(declarada.medidas)
    # As medidas de fora não distinguem um redondo de um quadrado, nem um retângulo de um L.
    if confere and abs(planta.area - area) <= 0.01 * area:
        return None
    return " x ".join(map(_n, _lados(planta))) + " cm", _secao(declarada)


class _Trecho:
    """Um sólido de viga: medidas de fora em planta (ou da face de cima, na viga inclinada) e altura."""

    def __init__(self, nome: str, secoes: list[Secao], solido: Solido):
        self.nome, self.secoes, self.cunha = nome, secoes, False
        niveis = [p[2] for f in solido.faces for p in f]
        self.z0, self.z1 = min(niveis), max(niveis) + (solido.extrusao or 0)
        if solido.extrusao is not None:
            self.planta = _projecao(solido.faces[0])
            self.lados, self.altura = _lados(self.planta), solido.extrusao
            return
        # Prisma da viga de rampa: uma face e a paralela a ela.
        self.planta = limpar(unary_union([p for f in solido.faces if (p := _projecao(f)).area]))
        self.lados, self.altura, self.cunha = _prisma(solido.faces[0], solido.faces[1])

    def tem(self, secao: Secao) -> bool:
        largura, altura = secao.medidas
        return _igual(self.altura, altura) and (self.cunha or any(_igual(x, largura) for x in self.lados))


def _problema_da_viga(e: Elemento, vigas: list[_Trecho]) -> tuple[str, str] | None:
    """Cada seção declarada tem de aparecer num trecho, e cada trecho tem de ter uma seção declarada.

    A exceção é a peça de encontro: no cruzamento e no canto o TQS corta a viga no contorno da outra, e a peça vai do
    topo mais alto ao fundo mais baixo das que ali se encostam. Ela é curta e tem o topo e o fundo dessas vigas."""
    trechos = [t for t in vigas if t.nome == e.nome]
    declaradas = " e ".join(map(_secao, e.secoes))
    if not e.secoes:
        return None
    comuns = [t for t in trechos if any(t.tem(s) for s in e.secoes)]
    for t in trechos:
        if t not in comuns and not _de_encontro(t, vigas):
            return f"trecho de {_n(t.lados[0])} x {_n(t.altura)} cm", declaradas
    # Viga só de peças de encontro corre toda por dentro de outra: não há trecho dela para comparar.
    for secao in e.secoes if comuns else ():
        if not any(t.tem(secao) and not t.cunha for t in comuns):
            maior = max(comuns, key=lambda t: t.lados[1])
            return f"trecho de {_n(maior.lados[0])} x {_n(maior.altura)} cm", declaradas
    return None


def _de_encontro(t: _Trecho, vigas: list[_Trecho]) -> bool:
    nomes = {o.nome for o in vigas if o.planta.distance(t.planta) <= FOLGA}
    # Só os trechos com a seção declarada dão os níveis: uma peça de encontro não explica outra.
    juntas = [o for o in vigas if o.nome in nomes and any(o.tem(s) for s in o.secoes)]
    return (
        t.lados[1] <= ENCONTRO * max((s.medidas[0] for o in juntas for s in o.secoes), default=0)
        and any(_igual(t.z0, o.z0) for o in juntas) and any(_igual(t.z1, o.z1) for o in juntas)
    )


def _projecao(face: list) -> Polygon:
    pontos = [p[:2] for p in face]
    return Polygon(pontos) if len(set(pontos)) > 2 else Polygon()


def _prisma(face: list, paralela: list) -> tuple[tuple[float, float], float, bool]:
    """Lados da face, no plano dela, altura e se é a cunha que o TQS põe na emenda de dois trechos inclinados.

    Na cunha a face é a lateral: a altura é a vertical, e a largura, cortada na emenda, não é a da viga."""
    pontos, outra = np.array(face), np.array(paralela[0])
    a, b, c = pontos[:3]
    x = (b - a) / np.linalg.norm(b - a)
    normal = np.cross(x, c - a)
    normal /= np.linalg.norm(normal)
    y = np.cross(normal, x)
    lados = _lados(Polygon([((p - a) @ x, (p - a) @ y) for p in pontos]))
    if abs(normal[2]) < 0.01:
        return lados, float(np.ptp(pontos[:, 2])), True
    return lados, abs(float((outra - a) @ normal)), False


def _lados(planta: BaseGeometry) -> tuple[float, float]:
    a, b, c = list(planta.minimum_rotated_rectangle.exterior.coords)[:3]
    return tuple(sorted((math.dist(a, b), math.dist(b, c))))


# Materiais ------------------------------------------------------------------------------------------


def _materiais(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    """O engenheiro informa por tipo de elemento; o motivo de faltar já está em `origem`."""
    for tipo, material in m.materiais.items():
        for campo, rotulo in (("fck", "O fck"), ("cobrimento", "O cobrimento")):
            if getattr(material, campo) is None:
                motivo = next((x.partition(": ")[2] for x in material.origem.split("; ") if x.startswith(f"{campo}: ")), "")
                yield _alerta(
                    f"{campo}_nao_informado", "erro", tipo,
                    f"{rotulo} de {NOMES[tipo]} não saiu das listagens{f' ({motivo})' if motivo else ''}. "
                    "Informe o valor para gerar as pranchas.", motivo,
                )


# Fundação -------------------------------------------------------------------------------------------


def _pilares_sem_fundacao(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    """O pé de cada lance tem de encostar em fundação, ou em pilar, viga ou laje de um pavimento de baixo.

    O pilar que o LDF marca que nasce no pavimento sai de uma viga ou laje desse mesmo pavimento."""
    nascem = {
        (nome, x) for nome, pasta in _casados(m, listagens)
        for x, marca in listagens.ldf[pasta].marcas.items() if marca == "nasce"
    }
    ordem = {p.nome: p.ordem for p in m.pavimentos}
    apoios = [
        (e, Polygon(e.contorno)) for e in m.elementos
        if e.tipo in ("sapata", "bloco", "estaca", "pilar", "viga", "laje", "rampa")
    ]
    for e in m.elementos:
        if e.tipo != "pilar":
            continue
        planta = Polygon(e.contorno)
        if not any(
            a.z0 - FOLGA <= e.z0 <= a.z1 + FOLGA and p.intersects(planta)
            for a, p in apoios
            if a.tipo in ("sapata", "bloco", "estaca") or ordem[a.pavimento] < ordem[e.pavimento]
            or a.pavimento == e.pavimento and a.tipo != "pilar" and (e.pavimento, e.nome) in nascem
        ):
            yield _alerta(
                "pilar_sem_fundacao", "erro_prancha", e.id,
                f"O pilar {_onde(e)} começa sem fundação e sem apoio embaixo. Lance a fundação dele no TQS, processe e "
                "gere o backup de novo.", e.z0,
            )


def _sapatas_nao_lidas(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for nome in listagens.sapatas_nao_lidas:
        yield _alerta(
            "sapata_nao_lida", "erro_prancha", nome,
            f"As medidas da sapata {nome} na listagem não foram reconhecidas e ela ficaria fora do quadro da locação. "
            "Confira a sapata no TQS, processe e gere o backup de novo.",
        )


def _sapatas_dimensionadas(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for nome, modelada in listagens.sapatas.items():
        calculada = listagens.sapatas_dimensionadas.get(nome)
        if not calculada:
            continue
        medidas = [(s.A, s.B, s.H) for s in (modelada, calculada)]
        if not all(map(_igual, *medidas)):
            no_modelo, no_calculo = (" x ".join(map(_n, x)) for x in medidas)
            yield _alerta(
                "sapata_dimensionada_diferente", "aviso", nome,
                f"A sapata {nome} tem {no_modelo} cm no modelo, que vai para a prancha, e {no_calculo} cm no "
                "dimensionamento (A x B x H). Confira qual vale.", no_modelo, no_calculo,
            )


def _fundacoes_sem_quadro(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for tipo in ("bloco", "estaca"):
        nomes = [e.nome for e in m.elementos if e.tipo == tipo]
        if nomes:
            yield _alerta(
                "fundacao_sem_quadro", "aviso", tipo,
                f"A fundação tem {NOMES[tipo]} ({len(nomes)}): a locação mostra o contorno, sem quadro de medidas. "
                "Complete com o projeto de fundação.", *sorted(nomes),
            )


# Projeto --------------------------------------------------------------------------------------------


def _datas(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    datas = listagens.e3d_em, listagens.processado_em
    if None in datas:
        yield _alerta(
            "datas_distantes", "aviso", "edificio",
            "Não foi possível comparar a data do modelo 3D com a das listagens. Confira se os dois são do mesmo "
            "processamento.", *datas,
        )
        return
    do_3d, das_listagens = map(datetime.fromisoformat, datas)
    if abs(do_3d - das_listagens) > INTERVALO:
        yield _alerta(
            "datas_distantes", "aviso", "edificio",
            f"O modelo 3D é de {do_3d:%d/%m/%Y %H:%M} e as listagens são de {das_listagens:%d/%m/%Y %H:%M}. Se o "
            "modelo mudou entre os dois, processe o edifício no TQS e gere o backup de novo.", *datas,
        )


def _alturas_das_lajes(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for p in m.pavimentos:
        for tipo in ("macica", "nervurada"):
            alturas = {
                e.nome: e.laje.h for e in m.elementos
                if e.pavimento == p.nome and e.tipo == "laje" and e.laje and e.laje.nervurada == (tipo == "nervurada")
            }
            if len(set(alturas.values())) < 2:
                continue
            quantas = Counter(alturas.values())
            comum = max(quantas, key=lambda h: (quantas[h], -h))
            outras = sorted((h, nome) for nome, h in alturas.items() if h != comum)
            grupos = "; ".join(
                f"{', '.join(nome for _, nome in grupo)} com {_n(h)} cm" for h, grupo in groupby(outras, lambda x: x[0]))
            yield _alerta(
                "laje_altura_diferente", "aviso", f"{p.nome}:{tipo}",
                f"Lajes {'nervuradas' if tipo == 'nervurada' else 'maciças'} de {p.nome} com altura diferente da maioria, "
                f"que tem {_n(comum)} cm: {grupos}. Confira se é isso mesmo.", comum, outras,
            )


def _espelhos(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for e in m.elementos:
        if e.tipo != "escada":
            continue
        lajes = [s for x in m.elementos if x.pavimento == e.pavimento and x.tipo == "laje" for s in x.solidos]
        diferentes = [lance for lance in _lances(e.solidos, lajes) if max(lance) - min(lance) > MEDIDA]
        if diferentes:
            medidas = [[_n(h) for h in sorted(set(lance))] for lance in sorted(diferentes)]
            yield _alerta(
                "espelhos_diferentes", "aviso", e.id,
                f"Escada {_onde(e)} com espelhos diferentes no mesmo lance: "
                f"{'; '.join(' e '.join(lance) + ' cm' for lance in medidas)}. Confira a escada no TQS.", *medidas,
            )


def _lances(solidos: list[Solido], lajes: list[Solido]) -> list[list[float]]:
    """Os espelhos de cada lance. Degrau é sólido por faces; patamar é laje e separa os lances."""
    patamares = [(_projecao(s.faces[0]), s.faces[0][0][2], s.extrusao) for s in [*solidos, *lajes] if s.extrusao]
    degraus = []
    for s in solidos:
        niveis = [f for f in s.faces if len({p[2] for p in f}) == 1]
        if s.extrusao is not None or not niveis:
            continue
        planta, topo = _projecao(max(niveis, key=lambda f: f[0][2])), max(f[0][2] for f in niveis)
        # O último degrau do lance fica escondido debaixo do patamar: quem se pisa é o patamar.
        for outra, base, altura in patamares:
            if _igual(base, topo) and outra.intersection(planta).area > planta.area / 2:
                topo = base + altura
                break
        degraus.append((planta, topo))

    lances: list[tuple[set[int], list[float]]] = []
    for i, (planta, topo) in enumerate(degraus):
        for k in range(i):
            outra, topo_dela = degraus[k]
            # Um degrau encosta no seguinte pela largura toda; no lance ao lado, só pelo piso.
            if _encosto(planta, outra) < max(_lados(planta)[1], _lados(outra)[1]) / 2:
                continue
            espelho = round(abs(topo - topo_dela), 2)
            juntos = [x for x in lances if x[0] & {i, k}]
            lances = [x for x in lances if x not in juntos]
            lances.append(({i, k}.union(*(x[0] for x in juntos)), [espelho, *(h for x in juntos for h in x[1])]))
    return [espelhos for _, lance in lances if (espelhos := [h for h in lance if h > MEDIDA])]


def _encosto(a: Polygon, b: Polygon) -> float:
    if a.distance(b) > FOLGA:
        return 0.0
    perto, pontos = b.buffer(FOLGA), a.exterior.coords
    return max(LineString(lado).intersection(perto).length for lado in zip(pontos, pontos[1:]))


def _medidas_nao_lidas(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    vistos = set()
    for nome, pasta in _casados(m, listagens):
        ldf = listagens.ldf[pasta]
        sem_medida = {*ldf.nao_lidos, *_numerados([e for e in m.elementos if e.pavimento == nome], ldf)[0]}
        for e in m.elementos:
            if (
                e.pavimento == nome and e.nome in sem_medida and e.tipo in ("viga", "pilar", "laje", "rampa")
                and not e.secoes and not e.laje and _id(e) not in vistos
            ):
                vistos.add(_id(e))
                yield _alerta(
                    "medida_nao_lida", "aviso", _id(e),
                    f"A seção de {_onde(e)} na listagem não é de concreto ou não foi reconhecida: na prancha sai o contorno, "
                    "sem a medida. Confira e complete se precisar.",
                )


def _desconhecidos(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for e in m.elementos:
        if e.tipo == "outro":
            yield _alerta(
                "elemento_desconhecido", "aviso", e.id,
                f"{_onde(e)} é de um tipo do TQS que não desenhamos ({e.tipo_tqs}). Confira se ele precisa aparecer na "
                "prancha.", e.tipo_tqs,
            )


# Textos ---------------------------------------------------------------------------------------------


def _igual(a: float, b: float) -> bool:
    return abs(a - b) <= MEDIDA


def _id(e: Elemento) -> str:
    """O id sem o "#2" do trecho: a listagem fala do nome, não do trecho."""
    return f"{e.tipo}:{e.pavimento}:{e.nome}"


def _onde(e: Elemento) -> str:
    return f"{e.nome or 'elemento sem nome'} ({e.pavimento})"


def _secao(s: Secao) -> str:
    return f"diâmetro {_n(s.medidas[0])} cm" if s.forma == "C" else f"{' x '.join(map(_n, s.medidas))} cm"


def _n(valor: float) -> str:
    return f"{round(valor, 1):g}".replace(".", ",")
