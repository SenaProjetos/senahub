import { describe, expect, it } from "vitest";
import { arcosDaRosca, cortarTop, escalaLinear, ticksBonitos } from "./geometria";

describe("geometria dos gráficos", () => {
  it("escala linear", () => {
    const e = escalaLinear([0, 10], [0, 200]);
    expect(e(5)).toBe(100);
    expect(escalaLinear([0, 0], [0, 200])(0)).toBe(0);
  });

  it("ticks bonitos", () => {
    expect(ticksBonitos(11)).toEqual([0, 2, 4, 6, 8, 10, 12]);
    expect(ticksBonitos(0)).toEqual([0, 1]);
    expect(ticksBonitos(100)).toEqual([0, 20, 40, 60, 80, 100]);
  });

  it("rosca: dois valores iguais = dois arcos de 180°", () => {
    const a = arcosDaRosca([1, 1], 50, 12);
    expect(a).toHaveLength(2);
    expect(a[0].fim - a[0].inicio).toBeCloseTo(Math.PI, 6);
    expect(a[1].fim - a[1].inicio).toBeCloseTo(Math.PI, 6);
    expect(a.every((x) => !x.d.includes("NaN"))).toBe(true);
  });

  it("rosca vazia não desenha nada", () => {
    expect(arcosDaRosca([0, 0], 50, 12)).toEqual([]);
  });

  it("rosca com uma fatia só fecha o círculo sem NaN", () => {
    const a = arcosDaRosca([3], 50, 12);
    expect(a).toHaveLength(1);
    expect(a[0].d).not.toContain("NaN");
  });

  it("top N: o resto vira 'outros'", () => {
    const r = cortarTop([5, 4, 3, 2, 1].map((v) => ({ v })), 3, (x) => x.v);
    expect(r.itens.map((x) => x.v)).toEqual([5, 4, 3]);
    expect(r.outros).toBe(3);
  });
});
