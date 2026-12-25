import { describe, expect, it } from "vitest";
import { ARCO_ABERTO_DE_TESTE, ARCO_DE_TESTE } from "./arco-de-teste";
import { entradaArcoSchema } from "./entrada-schema";

const sem = (e: object, ...chaves: string[]) =>
  Object.fromEntries(Object.entries(e).filter(([k]) => !chaves.includes(k)));

describe("entradaArcoSchema", () => {
  it("aceita o vento2 fechado e o aberto sem mudar nada", () => {
    for (const entrada of [ARCO_DE_TESTE, ARCO_ABERTO_DE_TESTE]) {
      const r = entradaArcoSchema.safeParse(entrada);
      expect(r.success).toBe(true);
      if (r.success) expect(r.data).toEqual(entrada);
    }
  });

  it("documento sem os campos novos recebe os padrões", () => {
    const r = entradaArcoSchema.safeParse(sem(ARCO_ABERTO_DE_TESTE, "casoParaBaixo", "abas", "ct", "tercasFechamento", "cpi"));
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.casoParaBaixo).toEqual({ tipo: "tab25" });
    expect(r.data.abas).toEqual({ longitudinal: 0, transversal: 0 });
    expect(r.data.ct).toBe(0.01);
    expect(r.data.tercasFechamento).toBe(0);
    expect(r.data.cpi).toEqual({ tipo: "quatro_faces" });
  });

  it("recusa um tipo de caso para baixo desconhecido", () => {
    const r = entradaArcoSchema.safeParse({ ...ARCO_ABERTO_DE_TESTE, casoParaBaixo: { tipo: "outro" } });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].path[0]).toBe("casoParaBaixo");
  });

  it("leva o problema das regras para o campo dele", () => {
    const r = entradaArcoSchema.safeParse({ ...ARCO_DE_TESTE, f: 16 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]).toMatchObject({ path: ["f"] });
  });
});
