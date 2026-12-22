import { describe, expect, it } from "vitest";
import { galpaoDeReferencia } from "./galpao-de-teste";
import { geometriaGalpao } from "./geometria";
import { atrito } from "./atrito";

const Q = 510.3;

describe("atrito (6.1.5) — memorial, 40 × 30, h 6, q = 510,3 N/m², Ct 0,02", () => {
  const g = geometriaGalpao(galpaoDeReferencia());
  const r = atrito(g, Q, 0.02);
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
    const o = atrito(g, Q, 0.02, [180, 270]);
    expect(o.map((x) => x.direcao)).toEqual([180, 270]);
    expect(o[0]!.total).toBeCloseTo(em(0).total, 12);
    expect(o[1]!.total).toBeCloseTo(em(90).total, 12);
  });
});

describe("atrito — quando não exige e h > ℓ1", () => {
  it("ℓ2/h ≤ 4 e ℓ2/ℓ1 ≤ 4: não exige, forças zero", () => {
    const g = geometriaGalpao(galpaoDeReferencia({ a: 30, b: 30, h: 10 }));
    for (const x of atrito(g, Q, 0.02)) {
      expect(x.exige).toBe(false);
      expect(x.telhado).toBe(0);
      expect(x.paredes).toBe(0);
      expect(x.total).toBe(0);
    }
  });

  it("exige por ℓ2/ℓ1 > 4 mesmo com ℓ2/h ≤ 4; h > ℓ1 usa 4·ℓ1", () => {
    // 0°: ℓ1 = b = 10, ℓ2 = a = 100, h = 40 → ℓ2/h = 2,5, ℓ2/ℓ1 = 10; h > ℓ1 → referência ℓ1.
    const g = geometriaGalpao(galpaoDeReferencia({ a: 100, b: 10, h: 40 }));
    const x = atrito(g, Q, 0.04, [0])[0]!;
    expect(x.exige).toBe(true);
    expect(x.telhado).toBeCloseTo((0.04 * Q * 10 * (100 - 4 * 10)) / 1000, 9);
    expect(x.paredes).toBeCloseTo((0.04 * Q * 2 * 40 * (100 - 4 * 10)) / 1000, 9);
  });
});
