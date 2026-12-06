import { describe, expect, it } from "vitest";
import {
  chaveDoPar,
  contarSituacoes,
  mesclarExecucao,
  motivoParaNaoMudarSituacao,
  situacaoAoReaparecer,
  situacaoAoSumir,
} from "./situacao";

describe("chaveDoPar", () => {
  it("o par nos dois sentidos vira a mesma chave", () => {
    expect(chaveDoPar("z", "a")).toBe("a|z");
    expect(chaveDoPar("a", "z")).toBe("a|z");
  });
});

describe("ciclo da situação", () => {
  it("reaparecer: novo e resolvido viram ativo; os outros ficam", () => {
    expect(situacaoAoReaparecer("novo")).toBe("ativo");
    expect(situacaoAoReaparecer("resolvido")).toBe("ativo");
    expect(situacaoAoReaparecer("ativo")).toBe("ativo");
    expect(situacaoAoReaparecer("revisado")).toBe("revisado");
    expect(situacaoAoReaparecer("aprovado")).toBe("aprovado");
  });
  it("sumir: o que está em aberto vira resolvido; aprovado e resolvido ficam", () => {
    expect(situacaoAoSumir("novo")).toBe("resolvido");
    expect(situacaoAoSumir("ativo")).toBe("resolvido");
    expect(situacaoAoSumir("revisado")).toBe("resolvido");
    expect(situacaoAoSumir("aprovado")).toBe("aprovado");
    expect(situacaoAoSumir("resolvido")).toBe("resolvido");
  });
});

describe("mesclarExecucao", () => {
  it("primeira execução cria tudo, sem repetir chave", () => {
    expect(mesclarExecucao([], ["a", "b", "a"])).toEqual([
      { tipo: "criar", chave: "a" },
      { tipo: "criar", chave: "b" },
    ]);
  });
  it("segunda execução: visto, criado e sumido", () => {
    const m = mesclarExecucao(
      [
        { chave: "a", situacao: "novo" },
        { chave: "b", situacao: "aprovado" },
        { chave: "c", situacao: "ativo" },
        { chave: "d", situacao: "resolvido" },
      ],
      ["a", "d", "e"],
    );
    expect(m).toEqual([
      { tipo: "visto", chave: "a", de: "novo", para: "ativo" },
      { tipo: "visto", chave: "d", de: "resolvido", para: "ativo" },
      { tipo: "criar", chave: "e" },
      { tipo: "sumiu", chave: "b", de: "aprovado", para: "aprovado" },
      { tipo: "sumiu", chave: "c", de: "ativo", para: "resolvido" },
    ]);
  });
});

describe("contarSituacoes", () => {
  it("conta por situação e o total", () => {
    const c = contarSituacoes([{ situacao: "novo" }, { situacao: "novo" }, { situacao: "aprovado" }]);
    expect(c).toMatchObject({ novo: 2, aprovado: 1, ativo: 0, total: 3 });
  });
});

describe("motivoParaNaoMudarSituacao", () => {
  it("só revisado, aprovado e resolvido à mão", () => {
    expect(motivoParaNaoMudarSituacao("novo", "aprovado")).toBeNull();
    expect(motivoParaNaoMudarSituacao("aprovado", "resolvido")).toBeNull();
    expect(motivoParaNaoMudarSituacao("revisado", "ativo")).toMatch(/execução/);
    expect(motivoParaNaoMudarSituacao("aprovado", "novo")).toMatch(/execução/);
  });
});
