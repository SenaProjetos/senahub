import { describe, expect, it } from "vitest";
import { calcularGalpao } from "../../calc/vento/estruturas/galpao/calcular";
import { GALPAO_DE_TESTE, galpaoDeReferencia } from "../../calc/vento/estruturas/galpao/galpao-de-teste";
import { coresForaDaPaleta } from "./vento-comum";
import { svgGalpaoPlanta } from "./vento-galpao-planta";

const r = calcularGalpao(GALPAO_DE_TESTE);
const caso = (id: string) => r.casos.find((c) => c.id === id)!;

describe("svgGalpaoPlanta — galpão do memorial", () => {
  const svg = svgGalpaoPlanta(caso("0|-0.3"), r.geometria);

  it("é um <svg> com um grupo por zona do caso, sem NaN", () => {
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.match(/data-zona=/g)).toHaveLength(caso("0|-0.3").zonas.length);
    expect(svg).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("escreve o nome da zona e a pressão com sinal", () => {
    expect(svg).toContain("A1");
    expect(svg).toContain("−0,26");
    expect(svg).toContain("0°");
  });

  it("toda cor vem da paleta do vento", () => {
    expect(coresForaDaPaleta(svg)).toEqual([]);
  });
});

describe("svgGalpaoPlanta — as outras direções e coberturas", () => {
  it("as oito combinações do galpão de teste, sem cor fora da paleta nem NaN", () => {
    for (const c of r.casos) {
      const s = svgGalpaoPlanta(c, r.geometria);
      expect(coresForaDaPaleta(s), c.id).toEqual([]);
      expect(s, c.id).not.toMatch(/NaN|Infinity|undefined/);
    }
  });

  it("uma água e calha central desenham sem lançar", () => {
    const casos = [
      galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } }),
      galpaoDeReferencia({ cobertura: "calha_central", h: 15, platibanda: 1.5, inclinacao: { modo: "graus", valor: 12 } }),
    ];
    for (const e of casos) {
      const res = calcularGalpao(e);
      expect(res.casos.length).toBeGreaterThan(0);
      for (const c of res.casos) {
        const s = svgGalpaoPlanta(c, res.geometria);
        expect(coresForaDaPaleta(s)).toEqual([]);
        expect(s).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });

  it("caso sem zonas desenha só o contorno", () => {
    const vazio = { ...caso("0|-0.3"), zonas: [] };
    const s = svgGalpaoPlanta(vazio, r.geometria);
    expect(s.startsWith("<svg")).toBe(true);
    expect(s).not.toMatch(/NaN|Infinity/);
  });
});
