"""Modelos sintéticos para os testes. Comprimentos em cm."""

from copy import deepcopy
from dataclasses import replace

from pranchas.modelo import FORMATO, DadosLaje, Elemento, Material, Modelo, Pavimento, Secao, Solido


def _retangulo(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def _elemento(tipo, nome, pavimento, caixa, z0, z1, secoes=(), laje=None):
    contorno = _retangulo(*caixa)
    base = [(x, y, z0) for x, y in contorno]
    return Elemento(
        id=f"{tipo}:{pavimento}:{nome}", tipo=tipo, nome=nome, pavimento=pavimento,
        contorno=contorno, vazios=[], z0=z0, z1=z1,
        solidos=[Solido(faces=[base], extrusao=z1 - z0)],
        secoes=list(secoes), laje=laje,
    )


def modelo_minimo() -> Modelo:
    terreo, cobertura = "Térreo", "Cobertura"
    # A laje é o vão livre 500 x 400; vigas e pilares ficam por fora dela.
    pilares = [(-20, -40, 0, 0), (500, -40, 520, 0), (500, 400, 520, 440), (-20, 400, 0, 440)]
    vigas = [(0, -15, 500, 0), (0, 400, 500, 415), (-15, 0, 0, 400), (500, 0, 515, 400)]

    elementos = []
    for i, (x0, y0, x1, y1) in enumerate(pilares, 1):
        cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
        elementos.append(_elemento("sapata", f"S{i}", terreo, (cx - 60, cy - 60, cx + 60, cy + 60),
                                   -40, 0, [Secao("R", (120, 120))]))
        elementos.append(_elemento("pilar", f"P{i}", cobertura, (x0, y0, x1, y1), 0, 300,
                                   [Secao("R", (20, 40))]))
    for i, caixa in enumerate(vigas, 1):
        elementos.append(_elemento("viga", f"V{i}", cobertura, caixa, 250, 300, [Secao("R", (15, 50))]))
    elementos.append(_elemento("laje", "L1", cobertura, (0, 0, 500, 400), 288, 300,
                               laje=DadosLaje(h=12, nervurada=False, capa=None, angulo=None)))

    return Modelo(
        formato=FORMATO, edificio="Edifício de teste", versao_tqs="24.1",
        processado_em="2026-01-01T00:00:00",
        pavimentos=[Pavimento(terreo, 0, 0), Pavimento(cobertura, 1, 300)],
        elementos=elementos,
        materiais={t: Material(fck=30, cobrimento=3, origem="teste")
                   for t in ("pilar", "viga", "laje", "sapata")},
    )


def com(modelo: Modelo, **mudancas) -> Modelo:
    """Cópia independente do modelo com os campos trocados."""
    return replace(deepcopy(modelo), **mudancas)
