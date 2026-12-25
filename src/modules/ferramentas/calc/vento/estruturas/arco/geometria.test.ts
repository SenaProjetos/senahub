import { describe, expect, it } from "vitest";
import { geometriaArco } from "./geometria";

describe("geometriaArco", () => {
  it("arco de 30 m de vão com 3 m de flecha", () => {
    const g = geometriaArco(40, 30, 6, 3);
    expect(g.R).toBeCloseTo(39, 9);
    expect(g.H).toBe(9);
    expect(g.fb).toBeCloseTo(0.1, 12);
    expect(g.hb).toBeCloseTo(0.2, 12);
    expect(g.ab).toBeCloseTo(40 / 30, 12);
    expect(g.alfa0).toBeCloseTo(Math.asin(15 / 39), 12);
    expect(g.comprimentoArco).toBeCloseTo(2 * 39 * g.alfa0, 9);
    expect(g.partes.map((p) => p.parte)).toEqual([1, 2, 3, 4, 5, 6]);

    const delta = (2 * g.alfa0) / 6;
    for (const p of g.partes) {
      expect(p.s1 - p.s0).toBeCloseTo(g.R * delta, 9);
      expect(p.corda).toBeCloseTo(2 * g.R * Math.sin(delta / 2), 9);
      expect(Math.hypot(p.y1 - p.y0, p.z1 - p.z0)).toBeCloseTo(p.corda, 9);
    }
    const somaCordas = g.partes.reduce((s, p) => s + p.corda, 0);
    expect(somaCordas).toBeLessThan(g.comprimentoArco);

    const [p1, , p3, p4, , p6] = g.partes;
    expect(p1!.phi).toBeLessThan(0);
    expect(p6!.phi).toBeCloseTo(-p1!.phi, 12);
    expect(p3!.phi).toBeCloseTo(-p4!.phi, 12);
    expect(p1!.phi).toBeCloseTo(-g.alfa0 + delta / 2, 12);

    // Arranques e topo.
    expect(p1!.s0).toBe(0);
    expect(p6!.s1).toBeCloseTo(g.comprimentoArco, 9);
    expect(p1!.y0).toBeCloseTo(0, 9);
    expect(p1!.z0).toBeCloseTo(6, 9);
    expect(p6!.y1).toBeCloseTo(30, 9);
    expect(p6!.z1).toBeCloseTo(6, 9);
    expect(p3!.y1).toBeCloseTo(15, 9);
    expect(p3!.z1).toBeCloseTo(9, 9);
    // Continuidade.
    for (let i = 0; i + 1 < 6; i++) {
      expect(g.partes[i]!.y1).toBeCloseTo(g.partes[i + 1]!.y0, 12);
      expect(g.partes[i]!.s1).toBeCloseTo(g.partes[i + 1]!.s0, 12);
    }
  });

  it("semicírculo", () => {
    const g = geometriaArco(40, 30, 0, 15);
    expect(g.R).toBeCloseTo(15, 12);
    expect(g.alfa0).toBeCloseTo(Math.PI / 2, 12);
    expect(g.comprimentoArco).toBeCloseTo(15 * Math.PI, 9);
    const numeros = g.partes.flatMap((p) => [p.s0, p.s1, p.corda, p.phi, p.y0, p.z0, p.y1, p.z1]);
    expect(numeros.every(Number.isFinite)).toBe(true);
    expect(g.partes[0]!.z0).toBeCloseTo(0, 9);
    expect(g.partes[5]!.y1).toBeCloseTo(30, 9);
  });
});
