import { describe, expect, it } from "vitest";
import { ARCO_ABERTO_DE_TESTE, ARCO_DE_TESTE } from "../../calc/vento/estruturas/arco/arco-de-teste";
import { calcularArco } from "../../calc/vento/estruturas/arco/calcular";
import { fmtSinal } from "../../calc/vento/estruturas/unidades";
import { svgArcoCorte } from "./vento-arco-corte";
import { coresForaDaPaleta } from "./vento-comum";

describe("svgArcoCorte", () => {
  it("vento a 90°, cpi 0: seis partes, seis valores escritos e na paleta", () => {
    const r = calcularArco(ARCO_DE_TESTE);
    const caso = r.casos.find((c) => c.id === "90|0")!;
    const cargas = r.porticos.find((p) => p.caso === caso.id)!.grupos[1]!.cargas;
    expect(cargas).toHaveLength(6);
    const svg = svgArcoCorte(r.geometria, cargas, "Corte — teste", caso.tipo);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.match(/data-parte=/g)).toHaveLength(6);
    const escritos = svg.match(/data-valor="[^"]+"/g) ?? [];
    expect(escritos).toHaveLength(6);
    for (const c of cargas) expect(svg).toContain(`>${fmtSinal(c.w, 3)}<`);
    expect(cargas[0]!.w).toBeCloseTo(-2.912, 2);
    expect(svg).toContain("Corte — teste");
    expect(svg).toContain("sucção");
    expect(svg).not.toMatch(/NaN|Infinity|undefined/);
    expect(coresForaDaPaleta(svg)).toEqual([]);
  });

  it("caso para baixo: a legenda diz ↓ comprime", () => {
    const r = calcularArco(ARCO_ABERTO_DE_TESTE);
    const caso = r.casos.find((c) => c.tipo === "para_baixo")!;
    const cargas = r.porticos.find((p) => p.caso === caso.id)!.grupos[0]!.cargas;
    const svg = svgArcoCorte(r.geometria, cargas, "t", caso.tipo);
    expect(svg).toContain("↓ comprime a cobertura");
    expect(svg.match(/data-valor=/g)).toHaveLength(6);
  });

  it("todos os grupos de todos os casos desenham sem NaN; sem cargas, só o perfil", () => {
    for (const e of [ARCO_DE_TESTE, ARCO_ABERTO_DE_TESTE, { ...ARCO_DE_TESTE, h: 0 }]) {
      const r = calcularArco(e);
      for (const p of r.porticos) {
        const caso = r.casos.find((c) => c.id === p.caso)!;
        for (const g of p.grupos) {
          const svg = svgArcoCorte(r.geometria, g.cargas, "t", caso.tipo);
          expect(svg).not.toMatch(/NaN|Infinity|undefined/);
          expect(coresForaDaPaleta(svg)).toEqual([]);
        }
      }
      expect(svgArcoCorte(r.geometria, [], "t", "cpi")).not.toMatch(/NaN|Infinity|data-valor/);
    }
  });
});
