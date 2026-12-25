import { describe, expect, it } from "vitest";

import { carimbarConfirmacoes, confirmacoesGravadas } from "./carimbo-confirmacoes";

const EM = "2026-12-25T15:00:00.000Z";

describe("carimbarConfirmacoes", () => {
  it("confirmação nova leva o nome de quem grava e a hora do servidor, não o que a tela mandou", () => {
    const r = carimbarConfirmacoes({}, { v0: { assinatura: "a", por: "Outra Pessoa", em: "1999-01-01" } }, "Ana", EM);
    expect(r.v0).toEqual({ assinatura: "a", por: "Ana", em: EM });
  });

  it("confirmação que não mudou fica exatamente como gravada, inclusive a de outra pessoa", () => {
    const gravadas = { v0: { assinatura: "a", por: "Bruno", em: "2026-12-01T10:00:00.000Z" } };
    const r = carimbarConfirmacoes(gravadas, { v0: { assinatura: "a", por: "Ana", em: "2026-12-20" } }, "Ana", EM);
    expect(r.v0).toEqual(gravadas.v0);
  });

  it("assinatura ou justificativa diferente é confirmação nova", () => {
    const gravadas = {
      v0: { assinatura: "a", por: "Bruno", em: "x" },
      leituras_tabela: { assinatura: "L", por: "Bruno", em: "x", justificativa: "antes" },
    };
    const r = carimbarConfirmacoes(
      gravadas,
      { v0: { assinatura: "b", por: "Bruno", em: "x" }, leituras_tabela: { assinatura: "L", por: "Bruno", em: "x", justificativa: "depois" } },
      "Ana",
      EM,
    );
    expect(r.v0).toEqual({ assinatura: "b", por: "Ana", em: EM });
    expect(r.leituras_tabela).toEqual({ assinatura: "L", por: "Ana", em: EM, justificativa: "depois" });
  });

  it("item que saiu do documento sai também", () => {
    const r = carimbarConfirmacoes({ v0: { assinatura: "a", por: "Bruno", em: "x" } }, {}, "Ana", EM);
    expect(r).toEqual({});
  });
});

describe("confirmacoesGravadas", () => {
  it("lê do JSON do banco e descarta o que não tem forma", () => {
    expect(confirmacoesGravadas(null)).toEqual({});
    expect(confirmacoesGravadas({ confirmacoes: [] })).toEqual({});
    expect(
      confirmacoesGravadas({ confirmacoes: { v0: { assinatura: "a", por: "B", em: "x" }, cpi: { assinatura: 1 }, s2: null } }),
    ).toEqual({ v0: { assinatura: "a", por: "B", em: "x" } });
  });
});
