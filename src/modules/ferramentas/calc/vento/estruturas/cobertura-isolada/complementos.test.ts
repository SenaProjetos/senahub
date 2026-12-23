import { describe, expect, it } from "vitest";
import type { Direcao } from "../../tipos";
import { coberturaDeReferencia } from "./cobertura-de-teste";
import { abas, atrito722, vedacoes } from "./complementos";

const qIgual = (q: number): Record<Direcao, number> => ({ 0: q, 90: q, 180: q, 270: q });

describe("atrito722 (7.2.2)", () => {
  it("Ft = 0,5·q·a·b e a parte de cada pórtico", () => {
    const r = atrito722(526.05, 40, 30, 9);
    expect(r.ft / 1000).toBeCloseTo(315.63, 1);
    expect(r.porPortico / 1000).toBeCloseTo(35.07, 2);
  });

  it("sem pórticos, a parte por pórtico é zero", () => {
    expect(atrito722(500, 10, 10, 0).porPortico).toBe(0);
  });
});

describe("abas (7.2.5)", () => {
  it("sem aba, nada", () => {
    expect(abas(coberturaDeReferencia(), qIgual(500))).toEqual([]);
  });

  it("aba longitudinal 0,5 m em 90°: barlavento y = 0 (1,3) e sotavento y = b (0,8)", () => {
    const r = abas(coberturaDeReferencia({ abas: { longitudinal: 0.5, transversal: 0 } }), qIgual(526));
    const em90 = r.filter((x) => x.direcao === 90);
    expect(em90).toHaveLength(2);
    const barl = em90.find((x) => x.tipo === "perpendicular_barlavento")!;
    const sota = em90.find((x) => x.tipo === "perpendicular_sotavento")!;
    expect(barl).toMatchObject({ borda: "y0", coef: 1.3 });
    expect(sota).toMatchObject({ borda: "yb", coef: 0.8 });
    expect(barl.pressao).toBeCloseTo(1.3 * 526, 9);
    expect(barl.porMetro).toBeCloseTo((1.3 * 526 * 0.5) / 1000, 9);
    expect(sota.porMetro).toBeCloseTo((0.8 * 526 * 0.5) / 1000, 9);
    // 270°: troca de lado; 0° e 180°: paralela, 0,05.
    const em270 = r.filter((x) => x.direcao === 270);
    expect(em270.find((x) => x.tipo === "perpendicular_barlavento")!.borda).toBe("yb");
    const em0 = r.filter((x) => x.direcao === 0);
    expect(em0.map((x) => x.tipo)).toEqual(["paralela", "paralela"]);
    expect(em0[0]!.coef).toBe(0.05);
    expect(em0[0]!.porMetro).toBeCloseTo((0.05 * 526 * 0.5) / 1000, 9);
  });

  it("aba transversal: perpendicular em 0°/180° (x = 0 barlavento em 0°), paralela em 90°/270°", () => {
    const r = abas(coberturaDeReferencia({ abas: { longitudinal: 0, transversal: 0.3 } }), qIgual(400));
    expect(r).toHaveLength(8);
    const em0 = r.filter((x) => x.direcao === 0);
    expect(em0.find((x) => x.borda === "x0")!.tipo).toBe("perpendicular_barlavento");
    expect(em0.find((x) => x.borda === "xa")!.tipo).toBe("perpendicular_sotavento");
    const em180 = r.filter((x) => x.direcao === 180);
    expect(em180.find((x) => x.borda === "xa")!.tipo).toBe("perpendicular_barlavento");
    expect(r.filter((x) => x.direcao === 90).every((x) => x.tipo === "paralela")).toBe(true);
  });

  it("cada direção usa o seu q", () => {
    const r = abas(coberturaDeReferencia({ abas: { longitudinal: 1, transversal: 0 } }), { 0: 100, 90: 200, 180: 300, 270: 400 });
    expect(r.find((x) => x.direcao === 270 && x.coef === 1.3)!.pressao).toBeCloseTo(520, 9);
  });
});

describe("vedacoes (7.2.6)", () => {
  it("±2,0 × q", () => {
    expect(vedacoes(550)).toEqual({ pressao: 1100, succao: -1100 });
  });
});
