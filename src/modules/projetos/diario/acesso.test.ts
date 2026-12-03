import { describe, expect, it } from "vitest";
import { MOTIVO_SO_COORDENACAO, podeEscreverNaCoordenacao, podeEscreverNoDiario, podeGerirEntrada } from "./acesso";

describe("diario/acesso", () => {
  describe("podeEscreverNoDiario", () => {
    it("responsável da disciplina escreve", () => {
      expect(podeEscreverNoDiario({ atuaEmDisciplinaAlheia: false, ehResponsavelDaDisciplina: true })).toBe(true);
    });
    it("não-responsável comum não escreve", () => {
      expect(podeEscreverNoDiario({ atuaEmDisciplinaAlheia: false, ehResponsavelDaDisciplina: false })).toBe(false);
    });
    it("quem atua em disciplina alheia escreve mesmo sem ser responsável", () => {
      expect(podeEscreverNoDiario({ atuaEmDisciplinaAlheia: true, ehResponsavelDaDisciplina: false })).toBe(true);
    });
  });

  describe("podeEscreverNaCoordenacao", () => {
    it("coordenador do projeto escreve", () => {
      expect(podeEscreverNaCoordenacao({ atuaEmDisciplinaAlheia: false, ehCoordenadorDoProjeto: true })).toBe(true);
    });
    it("projetista comum não escreve", () => {
      expect(podeEscreverNaCoordenacao({ atuaEmDisciplinaAlheia: false, ehCoordenadorDoProjeto: false })).toBe(false);
    });
    it("quem atua em disciplina alheia escreve mesmo sem ser coordenador", () => {
      expect(podeEscreverNaCoordenacao({ atuaEmDisciplinaAlheia: true, ehCoordenadorDoProjeto: false })).toBe(true);
    });
  });

  describe("podeGerirEntrada", () => {
    it("autor edita/exclui a própria entrada", () => {
      expect(podeGerirEntrada({ userId: "u1", atuaEmDisciplinaAlheia: false, autorId: "u1" })).toBe(true);
    });
    it("outra pessoa não mexe na entrada alheia", () => {
      expect(podeGerirEntrada({ userId: "u2", atuaEmDisciplinaAlheia: false, autorId: "u1" })).toBe(false);
    });
    it("quem atua em disciplina alheia gerencia qualquer entrada", () => {
      expect(podeGerirEntrada({ userId: "u2", atuaEmDisciplinaAlheia: true, autorId: "u1" })).toBe(true);
    });
  });
});

describe("MOTIVO_SO_COORDENACAO", () => {
  it("é a frase que a action e o botão \"Registrar no diário\" mostram", () => {
    expect(MOTIVO_SO_COORDENACAO).toBe("Só o coordenador do projeto (ou quem coordena as disciplinas) pode escrever no diário da coordenação.");
  });
});
