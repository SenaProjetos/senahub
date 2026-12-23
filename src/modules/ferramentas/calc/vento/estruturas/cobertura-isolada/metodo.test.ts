import { describe, expect, it } from "vitest";
import { COBERTURA_DE_TESTE, coberturaDeReferencia } from "./cobertura-de-teste";
import { metodoDaCobertura } from "./metodo";

describe("metodoDaCobertura", () => {
  it("o vento1 (h 7,5 < 15) cai no galpão", () => {
    const m = metodoDaCobertura(COBERTURA_DE_TESTE);
    expect(m.tipo).toBe("galpao");
    expect(m.motivo).toBe("h = 7,5 m < 0,5·ℓ2 = 15 m — fora do campo das Tabelas 24 e 25 (7.2.1)");
  });

  it("h = 15 com b = 30 está no campo; 14,99 não", () => {
    const dentro = metodoDaCobertura(coberturaDeReferencia({ h: 15 }));
    expect(dentro.tipo).toBe("tabelas");
    expect(dentro.motivo).toBe("h = 15 m ≥ 0,5·ℓ2 = 15 m e tgθ = 0,141 dentro do campo da Tabela 25");
    expect(metodoDaCobertura(coberturaDeReferencia({ h: 14.99 })).tipo).toBe("galpao");
  });

  it("obstrução força o galpão mesmo com h dentro do campo", () => {
    const m = metodoDaCobertura(coberturaDeReferencia({ h: 20, obstrucao: true }));
    expect(m.tipo).toBe("galpao");
    expect(m.motivo).toContain("obstrução");
  });

  it("duas águas a 5% fica fora da Tab. 25", () => {
    const m = metodoDaCobertura(coberturaDeReferencia({ h: 20, inclinacao: { modo: "porcento", valor: 5 } }));
    expect(m.tipo).toBe("galpao");
    expect(m.motivo).toBe(
      "θ fora da Tab. 25: calculado como edificação fechada (7.2.1), extensão a favor da segurança — confira",
    );
  });

  it("uma água: tgθ 0,5 está na Tab. 24; 0,75 não", () => {
    const base = { cobertura: "uma_agua" as const, h: 20 };
    const dentro = metodoDaCobertura(coberturaDeReferencia({ ...base, inclinacao: { modo: "porcento", valor: 50 } }));
    expect(dentro.tipo).toBe("tabelas");
    expect(dentro.motivo).toContain("Tabela 24");
    const fora = metodoDaCobertura(coberturaDeReferencia({ ...base, inclinacao: { modo: "porcento", valor: 75 } }));
    expect(fora.tipo).toBe("galpao");
    expect(fora.motivo).toContain("θ fora da Tab. 24");
  });

  it("os limites exatos da tabela contam como dentro (0,07 e 0,6; 0 e 0,7)", () => {
    const duas = (v: number) =>
      metodoDaCobertura(coberturaDeReferencia({ h: 20, inclinacao: { modo: "porcento", valor: v } })).tipo;
    expect(duas(7)).toBe("tabelas");
    expect(duas(60)).toBe("tabelas");
    const uma = (v: number) =>
      metodoDaCobertura(
        coberturaDeReferencia({ cobertura: "uma_agua", h: 20, inclinacao: { modo: "porcento", valor: v } }),
      ).tipo;
    expect(uma(70)).toBe("tabelas");
  });
});
