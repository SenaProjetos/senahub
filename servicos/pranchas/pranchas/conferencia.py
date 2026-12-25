"""Confere o desenho contra o modelo: tudo aparece, com nome, no lugar certo e sem invadir o resto da folha."""

import numpy as np
import shapely

from pranchas.modelo import Elemento, Modelo
from pranchas.papel import Item
from pranchas.validacao import Alerta, criar_alerta
from pranchas.vistas.planta import ResultadoVista, massa, pontos_de_controle

DESVIO = 1.0  # cm entre o modelo e o desenho
SOBREPOSTO = 0.12  # da menor das duas caixas
FOLGA_MM = 0.1


def conferir(m: Modelo, esperados: set[str], r: list[ResultadoVista]) -> list[Alerta]:
    """`r` são as vistas do mesmo pavimento, uma por trecho: basta o elemento sair inteiro no conjunto delas."""
    return [*_faltas(m, esperados, r), *_desvios(m, esperados, r), *(a for v in r for a in [*_folha(v), *_sobrepostos(v)])]


def _faltas(m: Modelo, esperados: set[str], r: list[ResultadoVista]):
    elementos = {e.id: e for e in m.elementos}
    for regra, saiu, falta in (
        ("nao_desenhado", {x for v in r for x in v.desenhados}, "não saiu no desenho"),
        ("nao_rotulado", {x for v in r for x in v.rotulados}, "saiu sem nome no desenho"),
    ):
        for id_ in sorted(esperados - saiu):
            yield criar_alerta(regra, "erro_prancha", id_, f"{_nome(elementos[id_])} {falta}. Avise o suporte.")


def _desvios(m: Modelo, esperados: set[str], r: list[ResultadoVista]):
    por_pavimento: dict[str, list[Elemento]] = {}
    for e in m.elementos:
        por_pavimento.setdefault(e.pavimento, []).append(e)
    escondidos = {}
    for e in (e for e in m.elementos if e.id in esperados):
        achados = [np.array(v.vertices[e.id]) for v in r if e.id in v.vertices]
        if not achados:
            continue  # já saiu como não desenhado
        if e.pavimento not in escondidos:
            escondidos[e.pavimento] = massa(por_pavimento[e.pavimento]).buffer(-DESVIO)
        controle = np.array(pontos_de_controle(e))
        desvio = np.min([np.hypot(*(a - controle).T) for a in achados], axis=0)
        # Por dentro de outra viga ou pilar não há linha.
        desvio[shapely.intersects(escondidos[e.pavimento], shapely.points(controle))] = 0
        if (pior := float(desvio.max())) > DESVIO:
            medida = f"{pior:.1f}".replace(".", ",")
            yield criar_alerta("fora_do_lugar", "erro_prancha", e.id,
                               f"{_nome(e)} saiu a {medida} cm do lugar que tem no modelo. Avise o suporte.", medida)


def _folha(v: ResultadoVista):
    """Nada invade o carimbo, os blocos reservados ou a moldura, e as cotas ficam na faixa em volta da planta."""
    livre, faixa = v.livre.buffer(FOLGA_MM), v.faixa.buffer(FOLGA_MM)
    for i in v.itens:
        if i.cortado:
            yield criar_alerta("texto_cortado", "erro_prancha", i.id, f"{_do_item(i)} saiu cortado na beira da janela da planta.")
        area = shapely.Polygon(i.contorno)
        if not livre.covers(area):
            yield criar_alerta("fora_da_area", "erro_prancha", i.id, f"{_do_item(i)} invade o carimbo, as notas ou a margem da folha.")
        elif i.tipo == "cota" and not faixa.covers(area):
            yield criar_alerta("fora_da_area", "erro_prancha", i.id, f"{_do_item(i)} ficou longe da planta, fora da faixa das cotas.")
    for nome in sorted({n for n, t in v.tracos if not livre.covers(t) or (n == "linha de cota" and not faixa.covers(t))}):
        yield criar_alerta("fora_da_area", "erro_prancha", nome, f"Uma linha do desenho ({nome}) sai da área da planta na folha.")


def _sobrepostos(v: ResultadoVista):
    for a, b in sobreposicoes(v.itens):
        nomes = [_do_item(a), _do_item(b)]
        yield criar_alerta("texto_sobreposto", "aviso", f"{a.id} {b.id}",
                           f"{nomes[0]} e {nomes[1][0].lower()}{nomes[1][1:]} se sobrepõem. Mova um deles.")


def sobreposicoes(itens: list[Item]) -> list[tuple[Item, Item]]:
    """Pares de textos em que mais de 12 % da caixa do menor está coberta. As linhas de um rótulo não contam entre si."""
    caixas = np.array([shapely.Polygon(i.contorno) for i in itens])
    a, b = shapely.STRtree(caixas).query(caixas, predicate="intersects") if len(caixas) else ([], [])
    pares = []
    for i, j in sorted(zip(a, b)):
        if i < j and not (itens[i].id == itens[j].id and itens[i].tipo == itens[j].tipo == "texto"):
            if caixas[i].intersection(caixas[j]).area > SOBREPOSTO * min(caixas[i].area, caixas[j].area):
                pares.append((itens[i], itens[j]))
    return pares


def _nome(e: Elemento) -> str:
    return f"{NOMES_NO_SINGULAR.get(e.tipo, 'Elemento')} {e.nome or 'sem nome'} ({e.pavimento})"


NOMES_NO_SINGULAR = {
    "pilar": "O pilar", "viga": "A viga", "laje": "A laje", "sapata": "A sapata", "bloco": "O bloco", "estaca": "A estaca",
    "escada": "A escada", "rampa": "A rampa", "outro": "O elemento",
}


def _do_item(i: Item) -> str:
    partes = i.id.split(":")
    if partes[0] == "rotulo":
        return f"O rótulo {partes[-1].split('@')[0].split('#')[0]}"
    if partes[0] == "cadeia":
        if partes[-1].startswith("total"):
            return "A cota total"
        nomes = partes[-1].split(",")
        return f"A cota de {', '.join(nomes[:4])}{' e outras' if len(nomes) > 4 else ''}"
    if partes[0] == "raio":
        return "A medida do raio"
    return "O título da planta"
