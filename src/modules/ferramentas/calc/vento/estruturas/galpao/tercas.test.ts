import { describe, expect, it } from "vitest";
import { casosDeCarga, type CasoCarga } from "./casos";
import { galpaoDeReferencia } from "./galpao-de-teste";
import { geometriaGalpao } from "./geometria";
import { tercasDaCobertura, tercasDoFechamento } from "./tercas";

const qVedacaoDe = (casos: CasoCarga[]) => casos[0]!.locais[0]!.q;

/** Pressões candidatas da terça em y: zonas das águas com o q da vedação e ações locais cuja faixa a toca. */
function candidatasEmY(casos: CasoCarga[], y: number): number[] {
  const qv = qVedacaoDe(casos);
  const saida: number[] = [];
  for (const c of casos) {
    for (const z of c.zonas) {
      if (z.superficie.startsWith("agua") && z.ret.v0 <= y + 1e-6 && y - 1e-6 <= z.ret.v1) saida.push((z.ce - c.cpi) * qv);
    }
    for (const l of c.locais) {
      if (l.superficie.startsWith("agua") && l.rets.some((r) => r.v0 <= y + 1e-6 && y - 1e-6 <= r.v1)) saida.push(l.pressao);
    }
  }
  return saida;
}

describe("tercasDaCobertura — memorial (duas águas, 40 × 30, h 6, θ 8°, S3 = 1,00)", () => {
  const e = galpaoDeReferencia();
  const g = geometriaGalpao(e);
  const { casos } = casosDeCarga(e, g);
  const tercas = tercasDaCobertura(casos, g, 1.5);
  const qv = qVedacaoDe(casos);

  it("posições pela projeção: espaçamento inclinado × cosθ, nas duas águas, com a cumeeira no meio", () => {
    const passo = 1.5 * Math.cos((8 * Math.PI) / 180);
    expect(tercas[0]!.y).toBe(0);
    expect(tercas[1]!.y).toBeCloseTo(passo, 9);
    expect(tercas.at(-1)!.y).toBeCloseTo(30, 9);
    expect(tercas.map((t) => t.y)).toEqual([...tercas.map((t) => t.y)].sort((m, n) => m - n));
    const cumeeiras = tercas.filter((t) => t.tipo === "cumeeira");
    expect(cumeeiras).toHaveLength(1);
    expect(cumeeiras[0]!.y).toBeCloseTo(15, 9);
    expect(tercas.filter((t) => t.tipo === "borda").map((t) => t.y)).toEqual([0, 30]);
    // simétrico nas duas águas
    expect(tercas).toHaveLength(2 * Math.ceil(15 / passo - 1e-9) + 1);
  });

  it("terça de borda (y = 0): a ação local com cpi, com o q da vedação", () => {
    const borda = tercas[0]!;
    expect(borda.tipo).toBe("borda");
    // Oitão −1,4 (Tab. 7, θ = 8°) com cpi = 0: a pior sucção.
    expect(borda.succaoMax).toBeCloseTo(-1.4 * qv, 6);
    expect(borda.kNmMin).toBeCloseTo((-1.4 * qv * 1.5) / 1000, 9);
  });

  it("kN/m = pressão × espaçamento, e o máximo nunca fica abaixo do mínimo", () => {
    for (const t of tercas) {
      expect(t.kNmMax).toBeCloseTo((t.pressaoMax * 1.5) / 1000, 9);
      expect(t.kNmMin).toBeCloseTo((t.succaoMax * 1.5) / 1000, 9);
      expect(t.pressaoMax).toBeGreaterThanOrEqual(t.succaoMax);
    }
  });

  it("terça comum usa a zona mais nociva ao longo dela, recalculada com o q da vedação", () => {
    // y ≈ 5,94 (4ª terça) fica fora das faixas locais da borda (y = 4,5) e da cumeeira (10,5 a 15).
    const comum = tercas.find((t) => t.tipo === "comum" && t.y > 5.9 && t.y < 6)!;
    expect(comum).toBeDefined();
    // A terça atravessa a faixa de oitão (largura y nas duas pontas), então a ação local de oitão entra.
    const candidatas = candidatasEmY(casos, comum.y);
    expect(comum.succaoMax).toBeCloseTo(Math.min(...candidatas), 6);
    expect(comum.pressaoMax).toBeCloseTo(Math.max(...candidatas), 6);
    expect(comum.succaoMax).toBeCloseTo(-1.4 * qv, 6);
    const soZonas = casos.flatMap((c) => c.zonas.filter((z) => z.superficie === "agua_1").map((z) => (z.ce - c.cpi) * qv));
    expect(comum.pressaoMax).toBeCloseTo(Math.max(...soZonas), 6);
  });

  it("não altera os casos recebidos", () => {
    const antes = JSON.stringify(casos);
    tercasDaCobertura(casos, g, 1.5);
    expect(JSON.stringify(casos)).toBe(antes);
  });

  it("espaçamento inválido: lista vazia", () => {
    expect(tercasDaCobertura(casos, g, 0)).toEqual([]);
  });
});

describe("tercasDaCobertura — terça exatamente no limite de duas zonas", () => {
  it("uma água com a terça em y = b/2: pega a mais nociva das duas zonas, nunca a média", () => {
    const e = galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } });
    const g = geometriaGalpao(e);
    const { casos } = casosDeCarga(e, g);
    const esp = 15 / Math.cos((10 * Math.PI) / 180); // passo na projeção = 15 = b/2
    const tercas = tercasDaCobertura(casos, g, esp);
    expect(tercas.map((t) => t.y.toFixed(6))).toEqual(["0.000000", "15.000000", "30.000000"]);
    const meio = tercas[1]!;
    expect(meio.tipo).toBe("comum");
    const qv = qVedacaoDe(casos);
    // As zonas do lado alto e do lado baixo contêm y = 15: a terça toma o extremo das duas, nunca a média.
    const zonasDoLimite = casos.flatMap((c) =>
      c.zonas.filter((z) => z.superficie === "agua_1" && z.ret.v0 <= 15 && 15 <= z.ret.v1).map((z) => (z.ce - c.cpi) * qv),
    );
    expect(zonasDoLimite.length).toBeGreaterThan(8); // duas zonas por caso (HI e LJ, ...)
    const candidatas = candidatasEmY(casos, 15);
    expect(meio.succaoMax).toBeCloseTo(Math.min(...candidatas), 6);
    expect(meio.pressaoMax).toBeCloseTo(Math.max(...candidatas), 6);
    expect(meio.succaoMax).toBeLessThanOrEqual(Math.min(...zonasDoLimite) + 1e-6);
    expect(meio.pressaoMax).toBeGreaterThanOrEqual(Math.max(...zonasDoLimite) - 1e-6);
    // Uma água não tem cumeeira: as pontas são bordas.
    expect(tercas.filter((t) => t.tipo === "borda").map((t) => Math.round(t.y))).toEqual([0, 30]);
  });

  it("calha central: sem cumeeira, a terça da calha (y = b/2) é comum", () => {
    const e = galpaoDeReferencia({
      cobertura: "calha_central",
      h: 15,
      platibanda: 0,
      inclinacao: { modo: "graus", valor: 10 },
    });
    const g = geometriaGalpao(e);
    const tercas = tercasDaCobertura(casosDeCarga(e, g).casos, g, 1.5);
    expect(tercas.some((t) => t.tipo === "cumeeira")).toBe(false);
    const calha = tercas.find((t) => Math.abs(t.y - 15) < 1e-6)!;
    expect(calha.tipo).toBe("comum");
  });

  it("sem zonas (fora da tabela): sem terças", () => {
    const e = galpaoDeReferencia({ h: 200 });
    const g = geometriaGalpao(e);
    expect(tercasDaCobertura(casosDeCarga(e, g).casos, g, 1.5)).toEqual([]);
  });
});

describe("tercasDoFechamento — paredes longas, memorial", () => {
  const e = galpaoDeReferencia();
  const g = geometriaGalpao(e);
  const { casos } = casosDeCarga(e, g);
  const girts = tercasDoFechamento(casos, g, 1.5);
  const qv = qVedacaoDe(casos);

  it("z = e, 2e… até o topo (sem a base), nas duas paredes; a do topo leva a marca", () => {
    const y0 = girts.filter((t) => t.parede === "parede_y0");
    expect(y0.map((t) => t.z)).toEqual([1.5, 3, 4.5, 6]);
    expect(y0.map((t) => t.tipo)).toEqual(["comum", "comum", "comum", "topo"]);
    expect(girts.filter((t) => t.parede === "parede_yb")).toHaveLength(4);
  });

  it("parede alta da uma água vai até H", () => {
    const e1 = galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } });
    const g1 = geometriaGalpao(e1);
    const t = tercasDoFechamento(casosDeCarga(e1, g1).casos, g1, 1.5);
    expect(t.filter((x) => x.parede === "parede_y0").at(-1)!.z).toBeCloseTo(g1.H, 9);
    expect(t.filter((x) => x.parede === "parede_yb").at(-1)!.z).toBeCloseTo(g1.h, 9);
  });

  it("a ação local (faixa de barlavento, cpe −0,9) e as zonas com q da vedação entram, a pior sobra", () => {
    const t = girts.find((x) => x.parede === "parede_y0" && x.z === 3)!;
    const candidatos: number[] = [];
    for (const c of casos) {
      for (const z of c.zonas.filter((x) => x.superficie === "parede_y0")) candidatos.push((z.ce - c.cpi) * qv);
      for (const l of c.locais.filter((x) => x.superficie === "parede_y0")) candidatos.push(l.pressao);
    }
    expect(t.succaoMax).toBeCloseTo(Math.min(...candidatos), 6);
    expect(t.pressaoMax).toBeCloseTo(Math.max(...candidatos), 6);
    expect(t.succaoMax).toBeLessThanOrEqual(-0.9 * qv + 1e-6);
    expect(t.kNmMin).toBeCloseTo((t.succaoMax * 1.5) / 1000, 9);
    expect(t.kNmMax).toBeCloseTo((t.pressaoMax * 1.5) / 1000, 9);
  });

  it("espaçamento inválido: lista vazia", () => {
    expect(tercasDoFechamento(casos, g, -1)).toEqual([]);
  });
});
