import { describe, expect, it } from "vitest";
import { calcularGalpao } from "../../calc/vento/estruturas/galpao/calcular";
import { GALPAO_DE_TESTE, galpaoDeReferencia } from "../../calc/vento/estruturas/galpao/galpao-de-teste";
import { coresForaDaPaleta } from "./vento-comum";
import { svgGalpaoCorte } from "./vento-galpao-corte";

describe("svgGalpaoCorte", () => {
  const r = calcularGalpao(GALPAO_DE_TESTE);
  const grupo = r.porticos.find((p) => p.caso === "0|-0.3")!.grupos[1]!;

  it("escreve a carga de cada barra com sinal e fica na paleta", () => {
    const svg = svgGalpaoCorte(r.geometria, "duas_aguas", grupo.cargas, "Corte — teste");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("−1,276");
    expect(svg).toContain("Corte — teste");
    expect(svg).not.toMatch(/NaN|Infinity|undefined/);
    expect(coresForaDaPaleta(svg)).toEqual([]);
  });

  it("todos os grupos de todos os casos das três coberturas desenham sem NaN", () => {
    const entradas = [
      GALPAO_DE_TESTE,
      galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } }),
      galpaoDeReferencia({ cobertura: "calha_central", h: 15, platibanda: 1.5, inclinacao: { modo: "graus", valor: 12 } }),
    ];
    for (const e of entradas) {
      const res = calcularGalpao(e);
      for (const p of res.porticos) {
        for (const g of p.grupos) {
          const svg = svgGalpaoCorte(res.geometria, e.cobertura, g.cargas, "t");
          expect(svg).not.toMatch(/NaN|Infinity|undefined/);
          expect(coresForaDaPaleta(svg)).toEqual([]);
        }
      }
    }
  });

  it("sem cargas desenha só o perfil", () => {
    const svg = svgGalpaoCorte(r.geometria, "duas_aguas", [], "t");
    expect(svg).not.toMatch(/NaN|Infinity/);
  });
});
