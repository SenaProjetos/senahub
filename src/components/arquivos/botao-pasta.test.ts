import { describe, expect, it } from "vitest";
import { botaoDaPasta } from "./botao-pasta";

describe("botaoDaPasta", () => {
  it("disciplina: azul cheio com o nome", () => {
    expect(botaoDaPasta("disciplina", "Elétrico", "Elétrico")).toEqual({
      variante: "default",
      textoLargo: "Baixar Elétrico",
      textoCurto: "Baixar",
      rotuloAcessivel: "Baixar Elétrico (.zip)",
    });
  });

  it("situação: contornado com o rótulo", () => {
    const b = botaoDaPasta("situacao", "Compartilhado", "Compartilhado");
    expect(b.variante).toBe("outline");
    expect(b.textoLargo).toBe("Baixar Compartilhado");
    expect(b.textoCurto).toBe("Baixar");
  });

  it("fase: contornado, só Baixar, caminho completo no nome acessível", () => {
    const b = botaoDaPasta("fase", "EX", "Elétrico / EX");
    expect(b.variante).toBe("outline");
    expect(b.textoLargo).toBe("Baixar");
    expect(b.rotuloAcessivel).toBe("Baixar Elétrico / EX (.zip)");
  });

  it("formato: contornado, só Baixar, caminho completo no nome acessível", () => {
    const b = botaoDaPasta("formato", "PDF", "Elétrico / EX / PDF");
    expect(b.variante).toBe("outline");
    expect(b.textoLargo).toBe("Baixar");
    expect(b.rotuloAcessivel).toBe("Baixar Elétrico / EX / PDF (.zip)");
  });
});
