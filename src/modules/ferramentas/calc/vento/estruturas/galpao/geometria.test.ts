import { describe, expect, it } from "vitest";
import { galpaoDeReferencia } from "./galpao-de-teste";
import { geometriaGalpao } from "./geometria";

describe("geometriaGalpao", () => {
  it("duas águas a 8° (memorial): c, H, i, x1, y e faixa da parede", () => {
    const g = geometriaGalpao(galpaoDeReferencia());
    expect(g.theta).toBe(8);
    expect(g.c).toBeCloseTo(2.108, 3);
    expect(g.H).toBeCloseTo(8.108, 3);
    expect(g.i).toBeCloseTo(14.05, 2);
    expect(g.x1).toBe(10);
    expect(g.y).toBeCloseTo(4.5, 10);
    expect(g.faixaCpeParede).toBe(6);
    expect(g.hb).toBeCloseTo(0.2, 10);
    expect(g.ab).toBeCloseTo(40 / 30, 10);
    expect(g.comprimentoAgua).toBeCloseTo(15 / Math.cos((8 * Math.PI) / 180), 6);
    expect(g.hp).toBeUndefined();
  });

  it("i = 14,05% dá θ ≈ 8° (modo porcento)", () => {
    const g = geometriaGalpao(galpaoDeReferencia({ inclinacao: { modo: "porcento", valor: 14.05 } }));
    expect(g.theta).toBeCloseTo(8, 2);
    expect(g.i).toBe(14.05);
  });

  it("modo altura: c digitado define θ", () => {
    const g = geometriaGalpao(galpaoDeReferencia({ inclinacao: { modo: "altura", valor: 2.108 } }));
    expect(g.theta).toBeCloseTo(8, 2);
    expect(g.c).toBe(2.108);
  });

  it("uma água: c = b·tgθ, H = h + c e a água inteira é a largura", () => {
    const g = geometriaGalpao(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } }));
    const tg = Math.tan((10 * Math.PI) / 180);
    expect(g.c).toBeCloseTo(30 * tg, 10);
    expect(g.H).toBeCloseTo(6 + 30 * tg, 10);
    expect(g.comprimentoAgua).toBeCloseTo(30 / Math.cos((10 * Math.PI) / 180), 10);
  });

  it("calha central: θ e i negativos, hp = c e H = h + hp, qualquer que seja o sinal digitado", () => {
    for (const valor of [12, -12]) {
      const g = geometriaGalpao(galpaoDeReferencia({ cobertura: "calha_central", inclinacao: { modo: "graus", valor } }));
      const tg = Math.tan((12 * Math.PI) / 180);
      expect(g.theta).toBeCloseTo(-12, 10);
      expect(g.i).toBeCloseTo(-100 * tg, 8);
      expect(g.c).toBeCloseTo(15 * tg, 10);
      expect(g.hp).toBeCloseTo(15 * tg, 10);
      expect(g.H).toBeCloseTo(6 + 15 * tg, 10);
      expect(g.comprimentoAgua).toBeCloseTo(15 / Math.cos((12 * Math.PI) / 180), 10);
    }
  });

  it("modo altura e porcento em uma água e na calha (i negativo na calha)", () => {
    const um = (modo: "altura" | "porcento", valor: number) =>
      geometriaGalpao(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo, valor } }));
    const calha = (modo: "altura" | "porcento", valor: number) =>
      geometriaGalpao(galpaoDeReferencia({ cobertura: "calha_central", inclinacao: { modo, valor } }));

    const ua = um("altura", 5);
    expect(ua.c).toBe(5);
    expect(ua.H).toBe(11);
    expect(ua.i).toBeCloseTo(100 * (5 / 30), 8);
    expect(ua.theta).toBeCloseTo((Math.atan(5 / 30) * 180) / Math.PI, 8);

    const up = um("porcento", 20);
    expect(up.i).toBe(20);
    expect(up.c).toBeCloseTo(6, 10);
    expect(up.H).toBeCloseTo(12, 10);

    for (const sinal of [1, -1]) {
      const ca = calha("altura", sinal * 3.2);
      expect(ca.c).toBe(3.2);
      expect(ca.hp).toBe(3.2);
      expect(ca.H).toBeCloseTo(9.2, 10);
      expect(ca.i).toBeCloseTo(-100 * (3.2 / 15), 8);
      expect(ca.theta).toBeCloseTo(-(Math.atan(3.2 / 15) * 180) / Math.PI, 8);

      const cp = calha("porcento", sinal * 21.25);
      expect(cp.i).toBe(-21.25);
      expect(cp.c).toBeCloseTo(15 * 0.2125, 10);
      expect(cp.H).toBeCloseTo(6 + 15 * 0.2125, 10);
      expect(cp.theta).toBeLessThan(0);
    }
  });

  it("x1: cada termo do min/max manda quando é o que vale", () => {
    // a/4 vence b/3 e 2h não limita: max(10, 15) = 15, 2h = 20
    const a4 = geometriaGalpao(galpaoDeReferencia({ a: 60, b: 30, h: 10 }));
    expect(a4.x1).toBe(15);
    expect(a4.faixaCpeParede).toBe(6); // 0,2·b < h
    expect(a4.y).toBeCloseTo(4.5, 10); // 0,15·b < h
    // b/3 vence a/4 e 2h não limita: max(10, 7,5) = 10
    const b3 = geometriaGalpao(galpaoDeReferencia({ a: 30, b: 30, h: 20 }));
    expect(b3.x1).toBe(10);
    expect(b3.faixaCpeParede).toBe(6);
  });

  it("limites de x1, y e faixa da parede", () => {
    // x1 limitado por 2h; y por h; faixa por h
    const g = geometriaGalpao(galpaoDeReferencia({ a: 90, b: 30, h: 3 }));
    expect(g.x1).toBe(6);
    expect(g.y).toBe(3);
    expect(g.faixaCpeParede).toBe(3);
  });
});
