"""Alertas sobre o modelo e as listagens: o que bloqueia, o que bloqueia uma prancha e o que só pede ciência.

Medidas do modelo em cm e áreas das listagens em m². Onde o 3D e a listagem diferem mesmo num modelo
correto, a causa está escrita junto da regra.

Limite conhecido: as listagens lidas não dão a posição dos elementos. Um pilar, uma viga ou uma sapata deslocados sem
mudar de medida (o pilar, igual em todos os lances) não são acusados.
"""

import json
from collections import Counter
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import datetime, timedelta
from hashlib import sha256
from itertools import groupby

from shapely import Polygon, unary_union
from shapely.geometry.base import BaseGeometry

from pranchas.escadas import lances, problema_da_escada
from pranchas.geometria import FOLGA, NO_CONTORNO, limpar
from pranchas.listagens import LdfPavimento, Listagens
from pranchas.modelo import Elemento, ErroMostravel, Modelo, Secao
from pranchas.montagem import pavimento_da_listagem
from pranchas.secoes import (
    MEDIDA, Trecho, face_de_cima, igual, lados, numero, numerados, por_dentro_de, problema_da_planta, problema_da_viga,
    texto,
)

VERSOES_TESTADAS = ("23.4", "24.1")
NIVEIS = ("erro", "erro_prancha", "aviso")

TOLERANCIA_AREA = 0.01
ARREDONDAMENTO = 0.005  # m²: a listagem traz a área com duas casas
FURO_NAO_DESCONTADO = 5000  # cm²: a legenda da listagem diz "exceto furos com menos de .50 m2"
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
            _arquivos, _versao, _pavimentos, _nomes, _fundacoes, _niveis, _areas, _escadas, _secoes, _materiais,
            _pilares_sem_fundacao, _sapatas_nao_lidas, _secoes_nao_conferidas, _datas, _sapatas_dimensionadas,
            _fundacoes_sem_quadro, _alturas_das_lajes, _espelhos, _medidas_nao_lidas, _desconhecidos,
        )
        for alerta in regra(m, listagens) if alerta.regra not in ignorar
    ]
    return sorted(alertas, key=lambda a: NIVEIS.index(a.nivel))


def criar_alerta(regra: str, nivel: str, alvo: str, frase: str, *valores) -> Alerta:
    texto = json.dumps([regra, alvo, valores], ensure_ascii=False)
    return Alerta(regra, nivel, alvo, frase, sha256(texto.encode("utf-8")).hexdigest())


# Backup ---------------------------------------------------------------------------------------------


def _arquivos(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for falta in listagens.ausentes:
        yield criar_alerta("arquivo_ausente", "erro", falta, f"{falta}. {REPROCESSE}")


def _versao(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    if m.versao_tqs not in VERSOES_TESTADAS:
        yield criar_alerta(
            "versao_nao_testada", "erro", m.versao_tqs,
            f"O modelo foi gravado pelo TQS {m.versao_tqs}, que ainda não testamos (testadas: "
            f"{' e '.join(VERSOES_TESTADAS)}). Avise o suporte para testarmos essa versão.",
        )


def _pavimentos(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    no_3d = {pasta for _, pasta in _casados(m, listagens)}
    casados = {nome for nome, _ in _casados(m, listagens)}
    for p in m.pavimentos:
        if p.nome not in casados:
            yield criar_alerta("backup_misturado", "erro", p.nome,
                          f"O pavimento {p.nome} está no modelo 3D e não tem listagem. {REPROCESSE}")
    for pasta in listagens.ldf:
        if pasta not in no_3d:
            yield criar_alerta("backup_misturado", "erro", pasta,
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
            yield criar_alerta(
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
    trocados = _com_numero(elementos, ldf)
    dispensados |= set(trocados.values())
    diferencas, no_3d = [], set(trocados)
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


def _faltas(tabela: str, so_no_3d: set[str], so_na_listagem: set[str]) -> list[str]:
    return [
        f"{tabela} só {onde}: {', '.join(sorted(nomes))}"
        for onde, nomes in (("no modelo 3D", so_no_3d), ("na listagem", so_na_listagem)) if nomes
    ]


def _com_numero(elementos: list[Elemento], ldf: LdfPavimento) -> dict[str, str]:
    return numerados([e for e in elementos if e.tipo == "pilar"], ldf.pilares, ldf.nao_lidos)


def _fundacoes(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    """Sapatas e blocos pelo nome. `montar` chama de bloco toda fundação que não está entre as sapatas da listagem."""
    no_3d = [e for e in m.elementos if e.tipo in ("sapata", "bloco")]
    secoes = {nome: Secao("R", (s.A, s.B)) for nome, s in listagens.sapatas.items()}
    sem_secao = [*listagens.sapatas_nao_lidas, *listagens.blocos]
    trocados = numerados(no_3d, secoes, sem_secao)
    nomes, listados = {e.nome for e in no_3d} - set(trocados), {*secoes, *sem_secao} - set(trocados.values())
    if diferencas := _faltas("fundações", nomes - listados, listados - nomes):
        yield criar_alerta(
            "backup_misturado", "erro", "fundacao",
            f"O modelo 3D e as listagens das fundações são de processamentos diferentes: {'; '.join(diferencas)}. "
            f"{REPROCESSE}", *diferencas,
        )


def _niveis(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    """O topo da maioria das vigas e lajes é o nível do pavimento, descontado o rebaixo que o LDF declara para elas.

    As de plano auxiliar (patamar de escada, em geral) ficam fora: o LDF não traz a altura do plano."""
    for p, pasta in _casados(m, listagens):
        nivel = next(x.nivel for x in m.pavimentos if x.nome == p)
        rebaixos, fora = listagens.ldf[pasta].rebaixos, listagens.ldf[pasta].plano_auxiliar
        topos = [
            (e.z1, e.nome) for e in m.elementos
            if e.pavimento == p and e.tipo in ("viga", "laje") and e.nome not in fora
        ]
        certos = sum(any(igual(z, nivel - r) for r in [0, *rebaixos.get(nome, [])]) for z, nome in topos)
        if 2 * certos < len(topos):
            comum = max(sorted({z for z, _ in topos}), key=lambda z: sum(igual(z, x) for x, _ in topos))
            yield criar_alerta(
                "nivel_diferente", "erro", p,
                f"O nível do pavimento {p} é {numero(nivel)} cm na listagem, e a maioria das vigas e lajes dele tem o "
                f"topo em outro nível no modelo 3D (o mais comum é {numero(comum)} cm). {REPROCESSE}", nivel, comum,
            )


def _areas(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    """O total da listagem é a soma das áreas em planta de vigas, pilares e lajes, com rampas e escadas.

    Onde dois elementos se sobrepõem em planta (viga embaixo da laje, viga sobre viga em outro nível, emenda de viga
    inclinada), a listagem ora conta os dois, ora um só. O 3D dá os dois extremos, a área da planta e a soma dos
    elementos: o total tem de ficar entre eles, com 1 % de tolerância. A área de cada laje é conferida à parte."""
    for nome, pasta in _casados(m, listagens):
        lidas, ldf = listagens.areas.get(pasta, {}), listagens.ldf[pasta]
        if "Total" not in lidas:
            yield criar_alerta("area_nao_lida", "erro", nome,
                          f"Não foi possível ler a área do pavimento {nome} na listagem {pasta}.LST. {REPROCESSE}")
            continue
        elementos = [e for e in m.elementos if e.pavimento == nome]
        # O 3D estende a laje sobre a viga metálica, e a listagem não conta essa faixa.
        metalicas = unary_union([Polygon(e.contorno) for e in elementos if _fora_da_listagem(e, lidas, ldf)])
        total, tipos = lidas["Total"], (*NO_CONTORNO, "escada")
        da_escada = _da_escada(ldf, lidas)
        if da_escada is not None:  # conferida à parte, em `_escadas`
            total, tipos = total - sum(lidas[x] for x in da_escada), NO_CONTORNO
        ocupado = unary_union([metalicas, *(
            Polygon(e.contorno, e.vazios) for e in elementos if e.tipo in ("pilar", "viga", "laje"))])
        plantas = [
            (e, _planta(e, ocupado).difference(metalicas) if e.tipo in ("laje", "rampa") else _planta(e, ocupado))
            for e in elementos if e.tipo in tipos and _no_total(e, lidas, ldf)
        ]
        planta, soma = limpar(unary_union([p for _, p in plantas])).area / 1e4, sum(p.area for _, p in plantas) / 1e4
        area = min(max(total, planta), soma)
        if _areas_diferentes(area, total):
            yield _area_diferente(nome, f"do pavimento {nome}", area, total)
        lajes = {}
        for e, p in plantas:
            if e.tipo in ("laje", "rampa") and e.nome in lidas:
                lajes.setdefault((_id(e), _onde(e), lidas[e.nome]), []).append(p.area / 1e4)
        for (alvo, onde, listada), partes in lajes.items():
            if _areas_diferentes(sum(partes), listada):
                yield _area_diferente(alvo, f"de {onde}", sum(partes), listada)


def _areas_diferentes(no_3d: float, listada: float) -> bool:
    return abs(no_3d - listada) > TOLERANCIA_AREA * listada + ARREDONDAMENTO


def _area_diferente(alvo: str, de_quem: str, no_3d: float, listada: float) -> Alerta:
    modelo, listagem = (f"{x:.2f}".replace(".", ",") for x in (no_3d, listada))
    return criar_alerta(
        "area_diferente", "erro", alvo,
        f"A área {de_quem} é {modelo} m² no modelo 3D e {listagem} m² na listagem. {REPROCESSE}", modelo, listagem,
    )


def _planta(e: Elemento, ocupado: BaseGeometry) -> BaseGeometry:
    if e.tipo in ("laje", "rampa") and all(s.extrusao is None for s in e.solidos):
        # A laje inclinada é um prisma perpendicular à inclinação: em planta, a face de baixo aparece para fora. A
        # listagem mede a de cima.
        return unary_union([face_de_cima(s) for s in e.solidos])
    furos = [Polygon(v) for v in e.vazios]
    # O vazio que outro elemento ocupa (a laje recortada em volta de um pilar) não é furo: é descontado sempre.
    pequenos = unary_union([v for v in furos if v.area < FURO_NAO_DESCONTADO])
    grandes = [v.exterior.coords for v in furos if v.area >= FURO_NAO_DESCONTADO]
    return Polygon(e.contorno, grandes).difference(pequenos.intersection(ocupado))


def _da_escada(ldf: LdfPavimento, lidas: dict[str, float]) -> list[str] | None:
    """Lances e patamares do pavimento, ou None se falta a área de algum."""
    nomes = [x for x, marca in ldf.marcas.items() if marca == "escada"]
    return nomes if all(x in lidas for x in nomes) else None


def _escadas(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for nome, pasta in _casados(m, listagens):
        lidas, ldf = listagens.areas.get(pasta, {}), listagens.ldf[pasta]
        escadas = [e for e in m.elementos if e.pavimento == nome and e.tipo == "escada"]
        da_escada = _da_escada(ldf, lidas)
        if not escadas or not da_escada:
            continue  # escada só de um lado é com `_nomes`; sem área lida, ela fica no total do pavimento
        larguras = [ldf.larguras[x] for x in da_escada if x in ldf.larguras]
        problema = problema_da_escada(escadas, sum(lidas[x] for x in da_escada), larguras)
        if problema:
            no_3d, listada = problema
            yield criar_alerta(
                "escada_diferente", "erro", f"escada:{nome}",
                f"A escada de {nome} tem {no_3d} no modelo 3D e {listada} na listagem. {REPROCESSE}", no_3d, listada,
            )


def _no_total(e: Elemento, lidas: dict[str, float], ldf: LdfPavimento) -> bool:
    """A listagem deixa de fora a viga de perfil metálico e, em uns pavimentos, o pilar que nasce ou que só passa, sem
    seguir a altura do lance no 3D: vale o que ela lista."""
    if e.nome in lidas:
        return e.tipo != "pilar" or lidas[e.nome] > 0
    # Título repetido ou com mais de 4 letras não é lido na tabela de áreas (ver `ler_areas`): não dá para saber.
    if len(e.nome) > 4 or e.nome in ldf.repetidos.get("pilares", {}):
        return e.tipo != "pilar" or e.z1 > e.z0
    return e.tipo != "pilar" and not _fora_da_listagem(e, lidas, ldf)


def _fora_da_listagem(e: Elemento, lidas: dict[str, float], ldf: LdfPavimento) -> bool:
    return e.tipo == "viga" and len(e.nome) <= 4 and e.nome in ldf.nao_lidos and e.nome not in lidas


# Seções ---------------------------------------------------------------------------------------------


def _trechos(m: Modelo, listagens: Listagens) -> dict[str, list[Trecho]]:
    vigas = {}
    for e in m.elementos:
        if e.tipo == "viga":
            vigas.setdefault(e.pavimento, []).extend(Trecho(e.nome, e.secoes, s) for s in e.solidos)
    for nome, pasta in _casados(m, listagens):
        # A viga da rampa que chega sai no 3D do pavimento de baixo, mas encontra as vigas deste.
        chegam = {x for x, marca in listagens.ldf[pasta].marcas.items() if marca == "rampa_de_baixo"}
        vigas.setdefault(nome, []).extend(
            Trecho(e.nome, e.secoes, s) for e in m.elementos
            if e.tipo == "viga" and e.pavimento != nome and e.nome in chegam for s in e.solidos
        )
    return vigas


def _secoes(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    """Um alerta por nome no pavimento. Sem seção na listagem, quem acusa é outra regra."""
    vigas = _trechos(m, listagens)
    vistos = set()
    for e in m.elementos:
        chave = e.tipo, e.pavimento, e.nome
        if e.tipo == "viga":
            if chave in vistos:
                continue
            vistos.add(chave)
            problema = problema_da_viga(e, vigas[e.pavimento])
            if problema and por_dentro_de(e.nome, vigas[e.pavimento]):
                continue  # não há trecho dela para comparar: `_secoes_nao_conferidas`
        elif e.tipo == "laje":
            altura = e.z1 - e.z0
            confere = not e.laje or igual(altura, e.laje.h)
            problema = None if confere else (f"altura de {numero(altura)} cm", f"{numero(e.laje.h)} cm")
        elif e.tipo in ("pilar", "sapata") and e.secoes:
            problema = problema_da_planta(e, e.secoes[0])
            sapata = listagens.sapatas.get(e.nome) if e.tipo == "sapata" else None
            if not problema and sapata and not igual(e.z1 - e.z0, sapata.H):
                problema = f"altura de {numero(e.z1 - e.z0)} cm", f"{numero(sapata.H)} cm"
        else:
            continue
        if problema:
            no_3d, declarada = problema
            yield criar_alerta(
                "secao_diferente", "erro", _id(e),
                f"{_onde(e)}: {no_3d} no modelo 3D e {declarada} na listagem. {REPROCESSE}", no_3d, declarada,
            )


def _secoes_nao_conferidas(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    vigas, vistos = _trechos(m, listagens), set()
    for e in m.elementos:
        if e.tipo != "viga" or _id(e) in vistos or not problema_da_viga(e, vigas[e.pavimento]):
            continue
        vistos.add(_id(e))
        if outra := por_dentro_de(e.nome, vigas[e.pavimento]):
            declaradas = " e ".join(map(texto, e.secoes))
            yield criar_alerta(
                "secao_nao_conferida", "aviso", _id(e),
                f"{_onde(e)} corre por dentro de {outra} no modelo 3D, e não dá para conferir a seção dela, "
                f"{declaradas} na listagem. Confira as duas vigas no TQS.", outra, declaradas,
            )


# Materiais ------------------------------------------------------------------------------------------


def _materiais(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    """O engenheiro informa por tipo de elemento; o motivo de faltar já está em `origem`."""
    for tipo, material in m.materiais.items():
        for campo, rotulo in (("fck", "O fck"), ("cobrimento", "O cobrimento")):
            if getattr(material, campo) is None:
                motivo = next((x.partition(": ")[2] for x in material.origem.split("; ") if x.startswith(f"{campo}: ")), "")
                yield criar_alerta(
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
            yield criar_alerta(
                "pilar_sem_fundacao", "erro_prancha", e.id,
                f"O pilar {_onde(e)} começa sem fundação e sem apoio embaixo. Lance a fundação dele no TQS, processe e "
                "gere o backup de novo.", e.z0,
            )


def _sapatas_nao_lidas(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for nome in listagens.sapatas_nao_lidas:
        yield criar_alerta(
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
        if not all(map(igual, *medidas)):
            no_modelo, no_calculo = (" x ".join(map(numero, x)) for x in medidas)
            yield criar_alerta(
                "sapata_dimensionada_diferente", "aviso", nome,
                f"A sapata {nome} tem {no_modelo} cm no modelo, que vai para a prancha, e {no_calculo} cm no "
                "dimensionamento (A x B x H). Confira qual vale.", no_modelo, no_calculo,
            )


def _fundacoes_sem_quadro(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for tipo in ("bloco", "estaca"):
        deles = [e for e in m.elementos if e.tipo == tipo]
        if deles:
            yield criar_alerta(
                "fundacao_sem_quadro", "aviso", tipo,
                f"A fundação tem {NOMES[tipo]} ({len(deles)}): a locação mostra o contorno, sem quadro de medidas. "
                "Complete com o projeto de fundação.", *sorted((e.nome, *_medidas(e)) for e in deles),
            )


# Projeto --------------------------------------------------------------------------------------------


def _datas(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    datas = listagens.e3d_em, listagens.processado_em
    if None in datas:
        yield criar_alerta(
            "datas_distantes", "aviso", "edificio",
            "Não foi possível comparar a data do modelo 3D com a das listagens. Confira se os dois são do mesmo "
            "processamento.", *datas,
        )
        return
    do_3d, das_listagens = map(datetime.fromisoformat, datas)
    if abs(do_3d - das_listagens) > INTERVALO:
        yield criar_alerta(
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
                f"{', '.join(nome for _, nome in grupo)} com {numero(h)} cm" for h, grupo in groupby(outras, lambda x: x[0]))
            yield criar_alerta(
                "laje_altura_diferente", "aviso", f"{p.nome}:{tipo}",
                f"Lajes {'nervuradas' if tipo == 'nervurada' else 'maciças'} de {p.nome} com altura diferente da maioria, "
                f"que tem {numero(comum)} cm: {grupos}. Confira se é isso mesmo.", comum, outras,
            )


def _espelhos(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for e in m.elementos:
        if e.tipo != "escada":
            continue
        lajes = [s for x in m.elementos if x.pavimento == e.pavimento and x.tipo == "laje" for s in x.solidos]
        diferentes = [lance for lance in lances(e.solidos, lajes) if max(lance) - min(lance) > MEDIDA]
        if diferentes:
            medidas = [[numero(h) for h in sorted(set(lance))] for lance in sorted(diferentes)]
            yield criar_alerta(
                "espelhos_diferentes", "aviso", e.id,
                f"Escada {_onde(e)} com espelhos diferentes no mesmo lance: "
                f"{'; '.join(' e '.join(lance) + ' cm' for lance in medidas)}. Confira a escada no TQS.", *medidas,
            )


def _medidas_nao_lidas(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for nome, pasta in _casados(m, listagens):
        ldf = listagens.ldf[pasta]
        elementos = [e for e in m.elementos if e.pavimento == nome]
        sem_medida, achados = {*ldf.nao_lidos, *_com_numero(elementos, ldf)}, {}
        for e in elementos:
            if e.nome in sem_medida and e.tipo in ("viga", "pilar", "laje", "rampa") and not e.secoes and not e.laje:
                achados.setdefault(_id(e), []).append(e)
        for alvo, partes in achados.items():
            yield criar_alerta(
                "medida_nao_lida", "aviso", alvo,
                f"A seção de {_onde(partes[0])} na listagem não é de concreto ou não foi reconhecida: na prancha sai o "
                "contorno, sem a medida. Confira e complete se precisar.", *sorted(map(_medidas, partes)),
            )


def _desconhecidos(m: Modelo, listagens: Listagens) -> Iterator[Alerta]:
    for e in m.elementos:
        if e.tipo == "outro":
            yield criar_alerta(
                "elemento_desconhecido", "aviso", e.id,
                f"{_onde(e)} é de um tipo do TQS que não desenhamos ({e.tipo_tqs}). Confira se ele precisa aparecer na "
                "prancha.", e.tipo_tqs, _medidas(e),
            )


# Auxiliares ---------------------------------------------------------------------------------------------


def _medidas(e: Elemento) -> list[float]:
    """Medidas de fora em planta e altura, para a assinatura mudar com elas."""
    return [round(x, 1) for x in (*lados(Polygon(e.contorno)), e.z1 - e.z0)]


def _id(e: Elemento) -> str:
    """O id sem o "#2" do trecho: a listagem fala do nome, não do trecho."""
    return f"{e.tipo}:{e.pavimento}:{e.nome}"


def _onde(e: Elemento) -> str:
    return f"{e.nome or 'elemento sem nome'} ({e.pavimento})"
