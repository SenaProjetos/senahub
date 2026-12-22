import { describe, expect, it } from "vitest";

import { lerLista, textoDaLista } from "./lista";

describe("lista de números digitada (cortes, cpi informado)", () => {
  it("separa por ponto e vírgula ou espaço, com vírgula decimal e sinal", () => {
    expect(lerLista("3; 6,5")).toEqual([3, 6.5]);
    expect(lerLista("−0,5; +0,2")).toEqual([-0.5, 0.2]);
    expect(lerLista("-0,3 0")).toEqual([-0.3, 0]);
  });

  it("vazio é lista vazia; texto que não é número devolve null (a tela não grava)", () => {
    expect(lerLista("  ")).toEqual([]);
    expect(lerLista("3; abc")).toBeNull();
    expect(lerLista("1,2,3")).toBeNull();
  });

  it("volta ao texto com vírgula, separado por ponto e vírgula", () => {
    expect(textoDaLista([3, 6.5, -0.2])).toBe("3; 6,5; -0,2");
    expect(textoDaLista([])).toBe("");
  });
});
