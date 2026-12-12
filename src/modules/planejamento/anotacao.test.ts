import { describe, expect, it } from "vitest";
import { ANOTACAO_MAX, normalizarAnotacao, resumoDaAnotacao, rotuloDaAtividade } from "./anotacao";
import { anotacaoSchema } from "./anotacao-schema";

describe("normalizarAnotacao", () => {
  it("texto só com espaços e quebras vira null", () => {
    expect(normalizarAnotacao("  \n ")).toBeNull();
  });

  it("null e undefined viram null", () => {
    expect(normalizarAnotacao(null)).toBeNull();
    expect(normalizarAnotacao(undefined)).toBeNull();
  });

  it("tira os espaços das pontas e mantém as quebras de dentro", () => {
    expect(normalizarAnotacao("  a\n\nb  ")).toBe("a\n\nb");
  });
});

describe("rotuloDaAtividade", () => {
  it("junta a identidade e o nome", () => {
    expect(rotuloDaAtividade({ idCorporativo: "ATV-01842", nome: "Modelagem superestrutura" })).toBe(
      "ATV-01842 · Modelagem superestrutura",
    );
  });

  it("sem identidade, só o nome", () => {
    expect(rotuloDaAtividade({ idCorporativo: null, nome: "Modelagem superestrutura" })).toBe("Modelagem superestrutura");
  });
});

describe("resumoDaAnotacao", () => {
  it("corta no limite e termina em reticências", () => {
    const r = resumoDaAnotacao("x".repeat(301));
    expect(r).toHaveLength(301);
    expect(r.endsWith("…")).toBe(true);
  });

  it("texto curto fica igual", () => {
    expect(resumoDaAnotacao("abc")).toBe("abc");
  });
});

describe("anotacaoSchema", () => {
  it("aceita até 5.000 caracteres e recusa 5.001", () => {
    expect(ANOTACAO_MAX).toBe(5000);
    expect(anotacaoSchema.safeParse("x".repeat(5000)).success).toBe(true);
    expect(anotacaoSchema.safeParse("x".repeat(5001)).success).toBe(false);
  });
});
