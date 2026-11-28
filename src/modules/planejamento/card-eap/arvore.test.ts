import { describe, expect, it } from "vitest";
import { chaveDoPar, efetivasDaArvore } from "./arvore";

describe("efetivasDaArvore", () => {
  it("filha sem disciplina/fase herda do ancestral", () => {
    const m = efetivasDaArvore([
      { id: "F", parentId: null, disciplinaId: null, etapaId: "BS" },
      { id: "E", parentId: "F", disciplinaId: "ele", etapaId: null },
      { id: "M", parentId: "E", disciplinaId: null, etapaId: null },
    ]);
    expect(m.get("E")).toEqual({ disciplinaId: "ele", etapaId: "BS" });
    expect(m.get("M")).toEqual({ disciplinaId: "ele", etapaId: "BS" });
    expect(m.get("F")).toEqual({ disciplinaId: null, etapaId: "BS" });
  });

  it("valor próprio vence o do ancestral", () => {
    const m = efetivasDaArvore([
      { id: "F", parentId: null, disciplinaId: "ele", etapaId: "BS" },
      { id: "E", parentId: "F", disciplinaId: null, etapaId: "EX" },
    ]);
    expect(m.get("E")).toEqual({ disciplinaId: "ele", etapaId: "EX" });
    expect(m.get("F")).toEqual({ disciplinaId: "ele", etapaId: "BS" });
  });

  it("não depende da ordem da lista (filha antes do pai)", () => {
    const m = efetivasDaArvore([
      { id: "M", parentId: "E", disciplinaId: null, etapaId: null },
      { id: "E", parentId: "F", disciplinaId: "ele", etapaId: null },
      { id: "F", parentId: null, disciplinaId: null, etapaId: "BS" },
    ]);
    expect(m.get("M")).toEqual({ disciplinaId: "ele", etapaId: "BS" });
  });

  it("pai fora da lista conta como raiz", () => {
    const m = efetivasDaArvore([
      { id: "A", parentId: "X", disciplinaId: null, etapaId: null },
    ]);
    expect(m.get("A")).toEqual({ disciplinaId: null, etapaId: null });
  });

  it("ciclo não trava e devolve todas as linhas", () => {
    const m = efetivasDaArvore([
      { id: "B", parentId: "C", disciplinaId: "ele", etapaId: null },
      { id: "C", parentId: "B", disciplinaId: null, etapaId: "BS" },
    ]);
    expect(m.size).toBe(2);
    expect(m.get("B")).toEqual({ disciplinaId: "ele", etapaId: "BS" });
    expect(m.get("C")).toEqual({ disciplinaId: "ele", etapaId: "BS" });
  });

  it("linha que aponta para si mesma não trava", () => {
    const m = efetivasDaArvore([
      { id: "A", parentId: "A", disciplinaId: null, etapaId: null },
    ]);
    expect(m.get("A")).toEqual({ disciplinaId: null, etapaId: null });
  });
});

describe("chaveDoPar", () => {
  it("junta disciplina e fase", () => {
    expect(chaveDoPar("ele", "BS")).toBe("ele:BS");
  });
});
