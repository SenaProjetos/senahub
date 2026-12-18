import { describe, expect, it } from "vitest";
import type { LinhaPavimento } from "./edificio";
import { esforcosAcumulados } from "./esforcos";

const linha = (pavimento: number, cota: number, forca: number, cotaTerreno = 0): LinhaPavimento => ({
  pavimento,
  nome: `P${pavimento + 1}`,
  cota,
  z: cota - cotaTerreno,
  classe: "B",
  s1: 1,
  s2: 1,
  vk: 30,
  q: 500,
  area: 30,
  forca,
  excentricidade: 0.75,
  momento: forca * 0.75,
});

describe("esforcosAcumulados", () => {
  const r = esforcosAcumulados([linha(0, 3, 10), linha(1, 6, 10), linha(2, 9, 5)]);

  it("de cima para baixo, com a base por último", () => {
    expect(r.map((x) => x.cota)).toEqual([9, 6, 3, 0]);
    expect(r.map((x) => x.pavimento)).toEqual([2, 1, 0, null]);
  });

  it("cortante = forças do pavimento e dos de cima: 5, 15, 25 e 25 na base", () => {
    expect(r.map((x) => x.cortante)).toEqual([5, 15, 25, 25]);
  });

  it("momento na cota 3 = 10·3 + 5·6 = 60; na base (terreno 0) = 10·3 + 10·6 + 5·9 = 135", () => {
    expect(r.map((x) => x.momento)).toEqual([0, 15, 60, 135]);
  });

  it("a base fica na cota do terreno (cota − z), também com o terreno acima de zero", () => {
    const t = esforcosAcumulados([linha(1, 3, 10, 3), linha(2, 6, 10, 3)]);
    const base = t[t.length - 1];
    expect(base).toEqual({ pavimento: null, cota: 3, cortante: 20, momento: 30 });
  });

  it("sem linhas: vazio", () => {
    expect(esforcosAcumulados([])).toEqual([]);
  });
});
