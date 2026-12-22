import { describe, expect, it } from "vitest";
import { galpaoDeReferencia } from "./galpao-de-teste";
import { geometriaGalpao } from "./geometria";
import { atrito } from "./atrito";

const Q = 510.3;

describe("atrito (6.1.5) — memorial, 40 × 30, h 6, q = 510,3 N/m², Ct 0,02", () => {
  const g = geometriaGalpao(galpaoDeReferencia());
  const r = atrito(g, Q, 0.02, "duas_aguas");
  const em = (d: number) => r.find((x) => x.direcao === d)!;

  it("devolve 0° e 90° por padrão", () => {
    expect(r.map((x) => x.direcao)).toEqual([0, 90]);
  });

  it("0°: vento ao longo de a (ℓ1 = b, ℓ2 = a): telhado 4,90, paredes 1,96, total 6,86 kN", () => {
    const x = em(0);
    expect(x.l1).toBe(30);
    expect(x.l2).toBe(40);
    expect(x.exige).toBe(true);
    expect(x.telhado).toBeCloseTo(4.9, 2);
    expect(x.paredes).toBeCloseTo(1.96, 2);
    expect(x.total).toBeCloseTo(6.86, 2);
    expect(x.total).toBeCloseTo(x.telhado + x.paredes, 12);
  });

  it("90°: ℓ1 = a, ℓ2 = b: telhado 2,45, paredes 0,73, total 3,18 kN", () => {
    const x = em(90);
    expect(x.l1).toBe(40);
    expect(x.l2).toBe(30);
    expect(x.exige).toBe(true);
    expect(x.telhado).toBeCloseTo(2.45, 2);
    expect(x.paredes).toBeCloseTo(0.73, 2);
    expect(x.total).toBeCloseTo(3.18, 2);
  });

  it("180° e 270° têm a geometria do 0° e do 90°, com o q de quem chama", () => {
    const o = atrito(g, Q, 0.02, "duas_aguas", [180, 270]);
    expect(o.map((x) => x.direcao)).toEqual([180, 270]);
    expect(o[0]!.total).toBeCloseTo(em(0).total, 12);
    expect(o[1]!.total).toBeCloseTo(em(90).total, 12);
  });
});

describe("atrito — quando não exige e h > ℓ1", () => {
  it("ℓ2/h ≤ 4 e ℓ2/ℓ1 ≤ 4: não exige, forças zero", () => {
    const g = geometriaGalpao(galpaoDeReferencia({ a: 30, b: 30, h: 10 }));
    for (const x of atrito(g, Q, 0.02, "duas_aguas")) {
      expect(x.exige).toBe(false);
      expect(x.telhado).toBe(0);
      expect(x.paredes).toBe(0);
      expect(x.total).toBe(0);
    }
  });

  it("exige por ℓ2/ℓ1 > 4 mesmo com ℓ2/h ≤ 4; h > ℓ1 usa 4·ℓ1", () => {
    // 0°: ℓ1 = b = 10, ℓ2 = a = 100, h = 40 → ℓ2/h = 2,5, ℓ2/ℓ1 = 10; h > ℓ1 → referência ℓ1.
    const g = geometriaGalpao(galpaoDeReferencia({ a: 100, b: 10, h: 40 }));
    const x = atrito(g, Q, 0.04, "duas_aguas", [0])[0]!;
    expect(x.exige).toBe(true);
    expect(x.telhado).toBeCloseTo((0.04 * Q * 10 * (100 - 4 * 10)) / 1000, 9);
    expect(x.paredes).toBeCloseTo((0.04 * Q * 2 * 40 * (100 - 4 * 10)) / 1000, 9);
  });
});

describe("atrito — altura h da norma por cobertura (decisão 12)", () => {
  const forca = (ct: number, h: number, l1: number, l2: number) => {
    const util = l2 - 4 * Math.min(h, l1);
    return { telhado: (ct * Q * l1 * util) / 1000, paredes: (ct * Q * 2 * h * util) / 1000 };
  };

  it("calha central com platibanda: usa H = h + h'p (topo da platibanda), não o beiral", () => {
    const e = galpaoDeReferencia({ cobertura: "calha_central", a: 100, b: 20, h: 10, platibanda: 1, inclinacao: { modo: "graus", valor: 10 } });
    const g = geometriaGalpao(e);
    expect(g.H).toBeCloseTo(11, 9);
    const x = atrito(g, Q, 0.02, "calha_central", [0])[0]!;
    const esperado = forca(0.02, 11, 20, 100);
    expect(x.telhado).toBeCloseTo(esperado.telhado, 9);
    expect(x.paredes).toBeCloseTo(esperado.paredes, 9);
    const comBeiral = forca(0.02, 10, 20, 100);
    expect(x.paredes).not.toBeCloseTo(comBeiral.paredes, 3);
  });

  it("uma água com ℓ2 > 8h (a = 100, b = 20, h = 6): a parcela das paredes usa H, a do telhado usa h", () => {
    const e = galpaoDeReferencia({ cobertura: "uma_agua", a: 100, b: 20, h: 6, inclinacao: { modo: "graus", valor: 10 } });
    const g = geometriaGalpao(e);
    expect(g.H).toBeGreaterThan(9);
    const x = atrito(g, Q, 0.02, "uma_agua", [0])[0]!;
    const baixo = forca(0.02, g.h, 20, 100);
    const alto = forca(0.02, g.H, 20, 100);
    expect(alto.paredes).toBeGreaterThan(baixo.paredes);
    expect(alto.telhado).toBeLessThan(baixo.telhado);
    expect(x.paredes).toBeCloseTo(alto.paredes, 9);
    expect(x.telhado).toBeCloseTo(baixo.telhado, 9);
    expect(x.total).toBeCloseTo(alto.paredes + baixo.telhado, 9);
  });

  it("uma água: a exigência é decidida com o menor h (g.h)", () => {
    // ℓ2/h = 40/6 > 4 com h baixo, mas ℓ2/H = 40/9,6 ≈ 4,2 > 4 também; usa-se um caso em que só o h baixo exige.
    const e = galpaoDeReferencia({ cobertura: "uma_agua", a: 40, b: 30, h: 6, inclinacao: { modo: "graus", valor: 30 } });
    const g = geometriaGalpao(e);
    expect(40 / g.H).toBeLessThan(4);
    const x = atrito(g, Q, 0.02, "uma_agua", [0])[0]!;
    expect(x.exige).toBe(true);
  });

  it("duas águas mantém g.h mesmo com a cumeeira mais alta", () => {
    const g = geometriaGalpao(galpaoDeReferencia({ a: 100, b: 20, h: 6 }));
    const x = atrito(g, Q, 0.02, "duas_aguas", [0])[0]!;
    const esperado = forca(0.02, 6, 20, 100);
    expect(x.paredes).toBeCloseTo(esperado.paredes, 9);
  });
});
