import { describe, expect, it } from "vitest";
import { resumoEstatistico } from "./estatistica";

describe("resumoEstatistico", () => {
  it("lista vazia não tem média nem mediana", () => {
    expect(resumoEstatistico([])).toEqual({ media: null, mediana: null, n: 0 });
  });

  it("dois valores: mediana é a média dos dois do meio", () => {
    expect(resumoEstatistico([6, 5])).toEqual({ media: 5.5, mediana: 5.5, n: 2 });
  });

  it("três valores fora de ordem: mediana é o do meio, não o do índice 1", () => {
    expect(resumoEstatistico([1, 9, 2])).toEqual({ media: 4, mediana: 2, n: 3 });
  });
});
