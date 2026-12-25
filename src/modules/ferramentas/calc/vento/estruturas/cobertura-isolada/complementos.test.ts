import { describe, expect, it } from "vitest";
import type { Direcao } from "../../tipos";
import { coberturaDeReferencia } from "./cobertura-de-teste";
import { posicoesDosPorticos } from "../galpao/porticos";
import { abas, atrito722, gruposDoAtrito, vedacoes } from "./complementos";

const qIgual = (q: number): Record<Direcao, number> => ({ 0: q, 90: q, 180: q, 270: q });

describe("atrito722 (7.2.2)", () => {
  it("Ft = 0,5·q·a·b e cada pórtico com Ft × largura de influência ÷ a", () => {
    const r = atrito722(526, 40, 30, posicoesDosPorticos(40, 5));
    expect(r.ft).toBeCloseTo(315600, 6);
    expect(r.porPortico).toHaveLength(9);
    expect(r.porPortico[0]).toMatchObject({ x: 0, largura: 2.5 });
    expect(r.porPortico[0]!.ft).toBeCloseTo((315600 * 2.5) / 40, 6);
    expect(r.porPortico[8]!.ft).toBeCloseTo((315600 * 2.5) / 40, 6);
    for (const p of r.porPortico.slice(1, 8)) expect(p.ft).toBeCloseTo((315600 * 5) / 40, 6);
    expect(r.porPortico.reduce((s, p) => s + p.ft, 0)).toBeCloseTo(r.ft, 6);
  });

  it("espaçamento 6 em a = 40 (último vão de 4 m): a soma das partes dá Ft", () => {
    const r = atrito722(500, 40, 30, posicoesDosPorticos(40, 6));
    expect(r.porPortico.map((p) => p.largura)).toEqual([3, 6, 6, 6, 6, 6, 5, 2]);
    expect(r.porPortico.reduce((s, p) => s + p.ft, 0)).toBeCloseTo(r.ft, 6);
  });

  it("sem pórticos, nenhuma parte", () => {
    expect(atrito722(500, 10, 10, []).porPortico).toEqual([]);
  });
});

describe("gruposDoAtrito", () => {
  it("vãos iguais: extremidades (meio vão) e intermediários, pela largura", () => {
    const r = atrito722(526, 40, 30, posicoesDosPorticos(40, 5));
    const g = gruposDoAtrito(r.porPortico, 40);
    expect(g.map((x) => x.rotulo)).toEqual(["Pórticos de extremidade", "Pórticos intermediários"]);
    expect(g[0]).toMatchObject({ largura: 2.5, porticos: [0, 8] });
    expect(g[1]!.porticos).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(g[1]!.ft).toBeCloseTo((315600 * 5) / 40, 6);
  });

  it("vão final menor: cada largura num grupo", () => {
    const r = atrito722(500, 40, 30, posicoesDosPorticos(40, 6));
    const g = gruposDoAtrito(r.porPortico, 40);
    expect(g.map((x) => [x.rotulo, x.largura])).toEqual([
      ["Pórticos de extremidade", 3],
      ["Pórticos intermediários", 6],
      ["Pórticos intermediários", 5],
      ["Pórticos de extremidade", 2],
    ]);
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
