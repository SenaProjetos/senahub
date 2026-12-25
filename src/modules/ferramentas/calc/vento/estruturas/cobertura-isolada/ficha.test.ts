/**
 * Os números do método 1 que a ficha de validação imprime (docs/engenharia/validacao/vento-cobertura-isolada-nbr6123-2023.md,
 * §5), com o arredondamento dela. Mudou um número aqui? Refaça a ficha.
 */
import { describe, expect, it } from "vitest";

import { calcularCoberturaIsolada } from "./calcular";
import { coberturaDeReferencia } from "./cobertura-de-teste";

const perto = (valor: number, esperado: number, casas: number) => expect(valor).toBeCloseTo(esperado, casas);

describe("ficha §5 — duas águas, Tab. 25 (vento1 com h = 16 m)", () => {
  const r = calcularCoberturaIsolada(coberturaDeReferencia({ h: 16 }));
  const t = r.tabelas!;
  const caso = (id: string) => t.casos.find((c) => c.id === id)!;
  const cp = (id: string, agua: string) => caso(id).panos.find((p) => p.agua === agua)!;
  const interno = (id: string, barra: string) =>
    t.porticos.find((p) => p.caso === id)!.grupos.find((g) => g.porticos.length === 7)!.cargas.find((c) => c.barra === barra)!.inicio;

  it("método, q da estrutura e da vedação", () => {
    expect(r.metodo.motivo).toBe("h = 16 m ≥ 0,5·ℓ2 = 15 m e tgθ = 0,141 dentro do campo da Tabela 25");
    perto(r.q![90].estrutura.q, 589.6, 1);
    perto(r.q![90].estrutura.z1, 18.11, 2);
    perto(r.q![90].estrutura.s2, 1.0338, 4);
    perto(r.q![90].vedacao.q, 610.3, 1);
    expect(t.casos.map((c) => c.id)).toEqual(["90|C1", "90|C2", "270|C1", "270|C2"]);
  });

  it("90°: cp, panos (kN/m²) e pórtico interno (kN/m)", () => {
    perto(cp("90|C1", "agua_1").cp, 0.937, 3);
    perto(cp("90|C1", "agua_2").cp, -0.078, 3);
    perto(cp("90|C1", "agua_1").pressao / 1000, 0.553, 3);
    perto(cp("90|C1", "agua_2").pressao / 1000, -0.046, 3);
    perto(interno("90|C1", "agua_1"), 2.763, 3);
    perto(interno("90|C1", "agua_2"), -0.231, 3);
    perto(cp("90|C2", "agua_1").cp, -0.656, 3);
    perto(cp("90|C2", "agua_2").cp, -1.0, 3);
    perto(cp("90|C2", "agua_1").pressao / 1000, -0.387, 3);
    perto(cp("90|C2", "agua_2").pressao / 1000, -0.59, 3);
    perto(interno("90|C2", "agua_1"), -1.933, 3);
    perto(interno("90|C2", "agua_2"), -2.948, 3);
  });

  it("270° é o espelho de 90°", () => {
    expect(interno("270|C1", "agua_2")).toBeCloseTo(interno("90|C1", "agua_1"), 9);
    expect(interno("270|C2", "agua_1")).toBeCloseTo(interno("90|C2", "agua_2"), 9);
  });

  it("envoltória, terças, atrito e vedações", () => {
    for (const e of t.envoltoria) {
      perto(e.baixo, 2.763, 3);
      perto(e.cima, -2.948, 3);
    }
    expect(t.tercas).toHaveLength(15);
    for (const terca of t.tercas) {
      perto(terca.baixo, 1.43, 3);
      perto(terca.cima, -1.526, 3);
      const agua1 = terca.posicao < 15 - 1e-6;
      const agua2 = terca.posicao > 15 + 1e-6;
      if (agua1) expect(terca.governa).toEqual({ baixo: "90|C1", cima: "270|C2" });
      if (agua2) expect(terca.governa).toEqual({ baixo: "270|C1", cima: "90|C2" });
    }
    perto(r.atrito[0]!.ft / 1000, 353.77, 2);
    perto(r.atrito[0]!.porPortico[0]!.ft / 1000, 22.11, 2);
    perto(r.atrito[0]!.porPortico[4]!.ft / 1000, 44.22, 2);
    perto(r.vedacoes!.pressao / 1000, 1.221, 3);
  });
});

describe("ficha §5 — uma água, Tab. 24 (a 20, b 10, h 6, θ 10°)", () => {
  const r = calcularCoberturaIsolada(
    coberturaDeReferencia({ cobertura: "uma_agua", a: 20, b: 10, h: 6, inclinacao: { modo: "graus", valor: 10 } }),
  );
  const caso = (id: string) => r.tabelas!.casos.find((c) => c.id === id)!;

  it("método e q da estrutura", () => {
    expect(r.metodo.motivo).toBe("h = 6 m ≥ 0,5·ℓ2 = 5 m e tgθ = 0,176 dentro do campo da Tabela 24");
    expect(r.pendencias).toEqual([]);
    perto(r.q![90].estrutura.q, 506.2, 1);
  });

  it("cortes dos panos nas terças a 2,462 m em planta", () => {
    const cortes = caso("90|C1").panos.map((p) => p.v1);
    expect(cortes.map((v) => Math.round(v * 1000) / 1000)).toEqual([2.462, 4.924, 7.386, 9.848, 10]);
  });

  const casos: [string, [number, number], number[]][] = [
    ["90|C1", [-2.0, -0.176], [-1.776, -1.327, -0.878, -0.429, -0.19]],
    ["90|C2", [2.0, 0.176], [1.776, 1.327, 0.878, 0.429, 0.19]],
    ["270|C1", [2.0, 0.176], [0.401, 0.85, 1.299, 1.748, 1.986]],
    ["270|C2", [-2.0, -0.176], [-0.401, -0.85, -1.299, -1.748, -1.986]],
  ];
  it.each(casos)("%s: bordas e cp no meio de cada pano", (id, [barlavento, sotavento], meios) => {
    const c = caso(id);
    perto(c.bordas[0]!.barlavento, barlavento, 3);
    perto(c.bordas[0]!.sotavento, sotavento, 3);
    expect(c.panos).toHaveLength(5);
    c.panos.forEach((p, i) => {
      perto(p.cp, meios[i]!, 3);
      expect(p.pressao).toBeCloseTo(p.cp * c.q, 9);
    });
  });
});
