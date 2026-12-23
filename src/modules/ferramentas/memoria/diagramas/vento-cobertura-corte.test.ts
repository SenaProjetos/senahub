import { describe, expect, it } from "vitest";
import { calcularCoberturaIsolada } from "../../calc/vento/estruturas/cobertura-isolada/calcular";
import { coberturaDeReferencia } from "../../calc/vento/estruturas/cobertura-isolada/cobertura-de-teste";
import { fmtSinal } from "../../calc/vento/estruturas/unidades";
import { svgCoberturaCorte } from "./vento-cobertura-corte";
import { coresForaDaPaleta } from "./vento-comum";

const UMA_AGUA = coberturaDeReferencia({ cobertura: "uma_agua", h: 16, inclinacao: { modo: "graus", valor: 10 } });
const DUAS_AGUAS = coberturaDeReferencia({ h: 16 });

describe("svgCoberturaCorte", () => {
  it("uma água: escreve os dois valores de borda do trapézio e fica na paleta", () => {
    const r = calcularCoberturaIsolada(UMA_AGUA);
    expect(r.metodo.tipo).toBe("tabelas");
    const carga = r.tabelas!.porticos[0]!.grupos[0]!.cargas[0]!;
    expect(carga.inicio).not.toBeCloseTo(carga.fim, 3);
    const svg = svgCoberturaCorte(r.geometria, "uma_agua", r.tabelas!.porticos[0]!.grupos[0]!.cargas, "Corte — teste");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain(fmtSinal(carga.inicio, 3));
    expect(svg).toContain(fmtSinal(carga.fim, 3));
    expect(svg).toContain("Corte — teste");
    expect(svg).toContain("↑ levanta a cobertura");
    expect(svg).not.toMatch(/NaN|Infinity|undefined/);
    expect(coresForaDaPaleta(svg)).toEqual([]);
  });

  it("duas águas: um valor por água", () => {
    const r = calcularCoberturaIsolada(DUAS_AGUAS);
    const cargas = r.tabelas!.porticos[0]!.grupos[0]!.cargas;
    expect(cargas).toHaveLength(2);
    const svg = svgCoberturaCorte(r.geometria, "duas_aguas", cargas, "t");
    for (const c of cargas) expect(svg).toContain(fmtSinal(c.inicio, 3));
    expect(svg.match(/data-barra=/g)).toHaveLength(2);
  });

  it("todos os grupos de todos os casos desenham sem NaN; sem cargas, só o perfil", () => {
    for (const e of [UMA_AGUA, DUAS_AGUAS]) {
      const r = calcularCoberturaIsolada(e);
      for (const p of r.tabelas!.porticos) {
        for (const g of p.grupos) {
          const svg = svgCoberturaCorte(r.geometria, e.cobertura, g.cargas, "t");
          expect(svg).not.toMatch(/NaN|Infinity|undefined/);
          expect(coresForaDaPaleta(svg)).toEqual([]);
        }
      }
      expect(svgCoberturaCorte(r.geometria, e.cobertura, [], "t")).not.toMatch(/NaN|Infinity|data-barra/);
    }
  });
});
