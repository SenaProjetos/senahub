import { describe, expect, it } from "vitest";
import { entradaGalpaoSchema } from "./entrada-schema";
import { galpaoDeReferencia } from "./galpao-de-teste";

describe("entradaGalpaoSchema", () => {
  it("aceita o galpão de referência sem mudar nada", () => {
    const r = entradaGalpaoSchema.safeParse(galpaoDeReferencia());
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual(galpaoDeReferencia());
  });

  it("platibanda ausente (documento antigo) entra como 0", () => {
    const antigo: Partial<ReturnType<typeof galpaoDeReferencia>> = galpaoDeReferencia();
    delete antigo.platibanda;
    const r = entradaGalpaoSchema.safeParse(antigo);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.platibanda).toBe(0);
  });

  it("recusa com a mesma frase das regras puras, no campo certo", () => {
    const r = entradaGalpaoSchema.safeParse(galpaoDeReferencia({ a: 20, b: 30 }));
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues).toHaveLength(1);
      expect(r.error.issues[0]).toMatchObject({ message: "a é o comprimento (a ≥ b): troque os valores.", path: ["a"] });
    }
  });

  it("S1 inválido aparece uma vez só", () => {
    const e = galpaoDeReferencia();
    e.s1 = { ...e.s1, 0: { tipo: "direto", valor: 0 } };
    const r = entradaGalpaoSchema.safeParse(e);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.filter((i) => i.path.join(".") === "s1.0.valor")).toHaveLength(1);
  });

  it("recusa forma errada (cobertura desconhecida, Ct fora dos três valores)", () => {
    expect(entradaGalpaoSchema.safeParse({ ...galpaoDeReferencia(), cobertura: "shed" }).success).toBe(false);
    expect(entradaGalpaoSchema.safeParse({ ...galpaoDeReferencia(), ct: 0.03 }).success).toBe(false);
  });
});
