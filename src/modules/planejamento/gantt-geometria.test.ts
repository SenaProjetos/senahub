import { describe, expect, it } from "vitest";
import { avancoNosPedacos, geometriaDasBarras, geometriaDoAgrupamento, segmentosDaBarra } from "./gantt-geometria";

describe("geometriaDasBarras", () => {
  it("planejamento: uma barra de 14 px no topo 7, como sempre foi", () => {
    expect(geometriaDasBarras("planejamento", 28)).toEqual({ execTop: 7, execAltura: 14, baseTop: null, baseAltura: null });
  });

  it("controle: duas barras de 9 px, 2 px entre elas", () => {
    expect(geometriaDasBarras("controle", 28)).toEqual({ execTop: 4, execAltura: 9, baseTop: 15, baseAltura: 9 });
  });

  it("controle: cabe na linha, com 2 px entre as barras e folga igual acima e abaixo", () => {
    const g = geometriaDasBarras("controle", 28);
    expect(g.baseTop! + g.baseAltura!).toBeLessThanOrEqual(28);
    expect(g.execTop + g.execAltura + 2).toBe(g.baseTop);
    expect(g.execTop).toBe(28 - (g.baseTop! + g.baseAltura!));
  });
});

describe("geometriaDoAgrupamento", () => {
  it("planejamento: o desenho de hoje (barra em 8, pontas em 14)", () => {
    expect(geometriaDoAgrupamento("planejamento", 28)).toEqual({ barraTop: 8, barraAltura: 6, pontaTop: 14, pontaAltura: 6 });
  });

  it("controle: encaixado na faixa da execução, sem invadir a faixa da base", () => {
    const exec = geometriaDasBarras("controle", 28);
    const g = geometriaDoAgrupamento("controle", 28);
    expect(g.barraTop).toBeGreaterThanOrEqual(exec.execTop);
    expect(g.pontaTop + g.pontaAltura).toBeLessThanOrEqual(exec.execTop + exec.execAltura);
    expect(g.pontaTop + g.pontaAltura).toBeLessThan(exec.baseTop!);
  });
});

describe("segmentosDaBarra (pausa: barra em pedaços)", () => {
  // Escala de 10 px por dia a partir de 2026-12-07 (segunda).
  const base = Date.UTC(2026, 11, 7);
  const escala = { xDe: (dia: string) => ((Date.parse(`${dia}T00:00:00Z`) - base) / 86_400_000) * 10, pxPorDia: 10 };

  it("2 trechos → 2 pedaços e 1 pausa que começa no fim do 1º pedaço", () => {
    const r = segmentosDaBarra(
      [
        { inicio: "2026-12-07", fim: "2026-12-09" },
        { inicio: "2026-12-14", fim: "2026-12-15" },
      ],
      escala,
    );
    expect(r.pedacos).toEqual([
      { x: 0, largura: 30 },
      { x: 70, largura: 20 },
    ]);
    expect(r.pausas).toEqual([{ x: 30, largura: 40 }]);
    expect(r.pausas[0].x).toBe(r.pedacos[0].x + r.pedacos[0].largura);
  });

  it("1 trecho → 1 pedaço, nenhuma pausa; pedaço de 1 dia tem a largura de um dia", () => {
    expect(segmentosDaBarra([{ inicio: "2026-12-08", fim: "2026-12-08" }], escala)).toEqual({ pedacos: [{ x: 10, largura: 10 }], pausas: [] });
  });

  it("sem trechos → nada", () => {
    expect(segmentosDaBarra([], escala)).toEqual({ pedacos: [], pausas: [] });
  });
});

describe("avancoNosPedacos", () => {
  const pedacos = [
    { x: 0, largura: 30 },
    { x: 70, largura: 20 },
  ];

  it("pinta os pedaços na ordem: 50% de 50 px = 25 px no 1º", () => {
    expect(avancoNosPedacos(pedacos, 50)).toEqual([25, 0]);
  });

  it("passa do 1º para o 2º pedaço", () => {
    expect(avancoNosPedacos(pedacos, 80)).toEqual([30, 10]);
  });

  it("0% e 100% (limitado)", () => {
    expect(avancoNosPedacos(pedacos, 0)).toEqual([0, 0]);
    expect(avancoNosPedacos(pedacos, 130)).toEqual([30, 20]);
  });
});
