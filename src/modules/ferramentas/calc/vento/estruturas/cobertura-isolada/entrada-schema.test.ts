import { describe, expect, it } from "vitest";
import { COBERTURA_DE_TESTE, coberturaDeReferencia } from "./cobertura-de-teste";
import { entradaCoberturaSchema } from "./entrada-schema";

describe("entradaCoberturaSchema", () => {
  it("aceita o vento1 sem mudar nada", () => {
    const r = entradaCoberturaSchema.safeParse(COBERTURA_DE_TESTE);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual(COBERTURA_DE_TESTE);
  });

  it("recusa h ≤ 0 no campo h", () => {
    const r = entradaCoberturaSchema.safeParse(coberturaDeReferencia({ h: 0 }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]).toMatchObject({ path: ["h"] });
  });

  it("aceita abas 0 e recusa aba negativa", () => {
    expect(entradaCoberturaSchema.safeParse(coberturaDeReferencia({ abas: { longitudinal: 0, transversal: 0 } })).success).toBe(true);
    const r = entradaCoberturaSchema.safeParse(coberturaDeReferencia({ abas: { longitudinal: -1, transversal: 0 } }));
    expect(r.success).toBe(false);
  });

  it("não exige a ≥ b", () => {
    expect(entradaCoberturaSchema.safeParse(coberturaDeReferencia({ a: 20, b: 30 })).success).toBe(true);
  });

  it("recusa forma errada (calha central não é cobertura isolada)", () => {
    expect(entradaCoberturaSchema.safeParse({ ...COBERTURA_DE_TESTE, cobertura: "calha_central" }).success).toBe(false);
  });
});
