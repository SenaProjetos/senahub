import { describe, expect, it } from "vitest";
import {
  ceCalhaCentral,
  ceDuasAguas,
  ceParedes,
  ceUmaAgua,
  cpiAberturaBarlavento,
  faixaHb,
  locaisCalhaCentral,
} from "./coeficientes";
import { interpolarLinear, piorEntreVizinhos } from "./interpolar";

describe("interpolar", () => {
  it("interpola linearmente e lança fora da faixa", () => {
    expect(interpolarLinear(1.5, [[1, 0], [2, 10]])).toBe(5);
    expect(interpolarLinear(2, [[1, 0], [2, 10]])).toBe(10);
    expect(() => interpolarLinear(0.9, [[1, 0], [2, 10]])).toThrow(RangeError);
    expect(() => interpolarLinear(2.1, [[1, 0], [2, 10]])).toThrow(RangeError);
  });

  it("piorEntreVizinhos segue a decisão 1", () => {
    expect(piorEntreVizinhos(8, [[5, -1.2], [10, null]])).toBe(-1.2);
    expect(piorEntreVizinhos(8, [[5, -1.0], [10, -1.2]])).toBe(-1.2);
    expect(piorEntreVizinhos(8, [[5, null], [10, null]])).toBeNull();
    expect(piorEntreVizinhos(10, [[5, -1.0], [10, null]])).toBeNull(); // no ponto vale a própria linha
    expect(piorEntreVizinhos(5, [[5, -1.0], [10, null]])).toBe(-1.0);
    expect(piorEntreVizinhos(11, [[5, -1.0], [10, -1.2]])).toBeNull();
  });
});

describe("faixaHb", () => {
  it("separa as faixas de h/b da Tabela 6", () => {
    expect(faixaHb(0.5)).toBe("ate_meio");
    expect(faixaHb(0.51)).toBe("ate_1_5");
    expect(faixaHb(1.5)).toBe("ate_1_5");
    expect(faixaHb(1.51)).toBe("ate_6");
    expect(faixaHb(6)).toBe("ate_6");
    expect(faixaHb(6.01)).toBeNull();
  });
});

describe("Tabela 6 — paredes", () => {
  it("lê as linhas curta e longa", () => {
    expect(ceParedes(0.2, 1.33)).toMatchObject({
      a0: { A1B1: -0.8, A2B2: -0.5, C: 0.7, D: -0.4 },
      a90: { A: 0.7, B: -0.4, C1D1: -0.8, C2D2: -0.4 },
      cpeMedio: -0.9,
    });
    expect(ceParedes(0.2, 3)).toMatchObject({ a0: { A2B2: -0.4, D: -0.3 }, cpeMedio: -1.0 });
    expect(ceParedes(0.2, 6)).toMatchObject({ a0: { A2B2: -0.4 }, cpeMedio: -1.0 }); // a/b > 4 usa 2–4
  });

  it("A3B3 pela Nota 3", () => {
    expect(ceParedes(0.2, 1.33)!.a0.A3B3).toBeCloseTo(-0.5 + (1.33 - 1) * (-0.2 + 0.5), 6);
    expect(ceParedes(0.2, 1)!.a0.A3B3).toBeCloseTo(-0.5, 6);
    expect(ceParedes(0.2, 2)!.a0.A3B3).toBeCloseTo(-0.2, 6);
    expect(ceParedes(0.2, 3)!.a0.A3B3).toBeCloseTo(-0.2, 6);
  });

  it("interpola entre 3/2 e 2 pela Nota 2", () => {
    expect(ceParedes(1, 1.75)!.a0.A2B2).toBeCloseTo(-0.45, 6);
    expect(ceParedes(1, 1.5)!.a0.A2B2).toBeCloseTo(-0.5, 6);
    expect(ceParedes(1, 2)!.a0.A2B2).toBeCloseTo(-0.4, 6);
  });

  it("fora do campo devolve null", () => {
    expect(ceParedes(7, 1)).toBeNull();
    expect(ceParedes(1, 0.9)).toBeNull();
  });
});

describe("Tabela 7 — duas águas", () => {
  it("interpola Ce em θ", () => {
    expect(ceDuasAguas(0.2, 8, 1.33)!.a90.EFI).toBeCloseTo(-1.08, 6);
    expect(ceDuasAguas(0.2, 8, 1.33)!.a90.GHJ).toBeCloseTo(-0.4, 6);
  });

  it("cpe médio pelo pior dos vizinhos", () => {
    expect(ceDuasAguas(0.2, 8, 1.33)!.cpeMedio).toEqual({ oitao: -1.4, cantoBeiral: -1.4, beiral: -1.2, cumeeira: -1.2 });
    expect(ceDuasAguas(1, 0, 1)!.cpeMedio.cumeeira).toBeNull();
    expect(ceDuasAguas(0.2, 45, 1)!.cpeMedio.oitao).toBeNull();
  });

  it("IJ pela Nota 3: entre FH (a/b = 1) e −0,2", () => {
    const um = ceDuasAguas(0.2, 10, 1)!;
    expect(um.a0.IJ).toBeCloseTo(um.a0.FH, 6);
    expect(ceDuasAguas(0.2, 10, 1.5)!.a0.IJ).toBeCloseTo((um.a0.FH + -0.2) / 2, 6);
    expect(ceDuasAguas(0.2, 10, 2)!.a0.IJ).toBeCloseTo(-0.2, 6);
    expect(ceDuasAguas(0.2, 10, 3)!.a0.IJ).toBeCloseTo(-0.2, 6);
  });

  it("linhas próprias do bloco ate_6 e limites de θ", () => {
    expect(ceDuasAguas(3, 40, 1)!.a90.EFI).toBeCloseTo(-0.2, 6);
    expect(ceDuasAguas(3, 45, 1)!.a90.EFI).toBeCloseTo(0.0, 6); // entre 40 (−0,2) e 50 (0,2)
    expect(ceDuasAguas(0.2, 61, 1)).toBeNull();
    expect(ceDuasAguas(0.2, -1, 1)).toBeNull();
    expect(ceDuasAguas(7, 10, 1)).toBeNull();
  });
});

describe("Tabela 8 — uma água", () => {
  it("interpola Ce em θ", () => {
    expect(ceUmaAgua(12.5, 1)!.a90).toEqual({ HI: -0.95, LJ: -0.5 });
    expect(ceUmaAgua(12.5, 1)!.a45).toEqual({ H: -1.0, L: -0.75 });
  });

  it("cpe médio pelo pior dos vizinhos", () => {
    expect(ceUmaAgua(25, 1)!.cpeMedio).toEqual({ H1: -1.8, H2: -0.7, L1: -0.9, L2: -0.9, He: -2.0, Le: -2.0 });
    expect(ceUmaAgua(22, 1)!.cpeMedio).toEqual({ H1: -1.8, H2: -0.8, L1: -1.8, L2: -1.4, He: -2.0, Le: -2.0 });
  });

  it("IJ pela Nota 1: entre H e L ᵃ e −0,2", () => {
    const a = ceUmaAgua(10, 1)!;
    expect(a.a0.HLa).toBeCloseTo(-1.0, 6);
    expect(a.a0.HLb).toBeCloseTo(-0.5, 6);
    expect(a.a0.IJ).toBeCloseTo(-1.0, 6);
    expect(ceUmaAgua(10, 1.5)!.a0.IJ).toBeCloseTo(-0.6, 6);
    expect(ceUmaAgua(10, 2)!.a0.IJ).toBeCloseTo(-0.2, 6);
    expect(ceUmaAgua(10, 4)!.a0.IJ).toBeCloseTo(-0.2, 6);
  });

  it("fora do campo devolve null", () => {
    expect(ceUmaAgua(31, 1)).toBeNull();
    expect(ceUmaAgua(4.9, 1)).toBeNull();
    expect(ceUmaAgua(10, 0.9)).toBeNull();
  });
});

describe("Tabela 9 — calha central", () => {
  it("Ce por faixa de h'p/h e a/b", () => {
    expect(ceCalhaCentral(1, 0.05)).toEqual({ a90: { EF: -0.6, GH: -0.2 }, a0: { EG: -0.7, FH: -0.1 } });
    expect(ceCalhaCentral(1, 0.1)).toEqual({ a90: { EF: -0.7, GH: -0.4 }, a0: { EG: -0.7, FH: -0.3 } });
    expect(ceCalhaCentral(2, 0.2)).toEqual({ a90: { EF: -0.8, GH: -0.5 }, a0: { EG: -0.5, FH: 0.2 } });
    const meio = ceCalhaCentral(1.5, 0.05)!;
    expect(meio.a90.EF).toBeCloseTo(-0.7, 6);
    expect(meio.a0.FH).toBeCloseTo(0.05, 6);
  });

  it("fora do campo devolve null", () => {
    expect(ceCalhaCentral(1, 0.21)).toBeNull();
    expect(ceCalhaCentral(0.9, 0.05)).toBeNull();
    expect(ceCalhaCentral(2.1, 0.05)).toBeNull();
  });

  it("ações locais pelas figuras", () => {
    expect(locaisCalhaCentral(1, -10, 0.1)).toEqual({ beiral: [{ ate: "a/2", cpe: -1.4 }], empena: -1.2 });
    expect(locaisCalhaCentral(1, -15, 0.05)).toEqual({ beiral: [{ ate: "a/2", cpe: -1.2 }], empena: -1.0 });
    expect(locaisCalhaCentral(1, -15, 0.1)).toEqual({ beiral: [{ ate: "a/2", cpe: -1.0 }], empena: -0.8 });
    expect(locaisCalhaCentral(1, -10, 0.2)).toBeNull(); // sem ações locais
    expect(locaisCalhaCentral(1, -15, 0.2)).toBeNull();
    expect(locaisCalhaCentral(2, -10, 0.1)!.beiral).toHaveLength(3);
    expect(locaisCalhaCentral(2, -10, 0.2)).toEqual({ beiral: [{ ate: "a/4", cpe: -1.2 }, { ate: "a/2", cpe: -0.8 }], empena: -1.2 });
    expect(locaisCalhaCentral(2, -15, 0.2)!.empena).toBe(-1.0);
  });

  it("θ entre as figuras usa a mais próxima (empate −15°), a/b intermediário usa 2, h'p/h entre colunas usa a de cima", () => {
    expect(locaisCalhaCentral(2, -12, 0.1)).toEqual(locaisCalhaCentral(2, -10, 0.1));
    expect(locaisCalhaCentral(2, -12.5, 0.1)).toEqual(locaisCalhaCentral(2, -15, 0.1));
    expect(locaisCalhaCentral(1.5, -10, 0.1)).toEqual(locaisCalhaCentral(2, -10, 0.1));
    expect(locaisCalhaCentral(2, -10, 0.15)).toEqual(locaisCalhaCentral(2, -10, 0.2));
    expect(locaisCalhaCentral(1, -15, 0.07)).toEqual(locaisCalhaCentral(1, -15, 0.1));
  });

  it("fora do campo devolve null", () => {
    expect(locaisCalhaCentral(2, -9, 0.1)).toBeNull();
    expect(locaisCalhaCentral(2, -16, 0.1)).toBeNull();
    expect(locaisCalhaCentral(2, -10, 0.3)).toBeNull();
    expect(locaisCalhaCentral(2.5, -10, 0.1)).toBeNull();
    expect(locaisCalhaCentral(0.9, -10, 0.1)).toBeNull();
  });
});

describe("cpi com abertura dominante a barlavento (6.3.2)", () => {
  it("interpola entre os pontos da norma", () => {
    expect(cpiAberturaBarlavento(1)).toBeCloseTo(0.1, 6);
    expect(cpiAberturaBarlavento(2.5)).toBeCloseTo(0.55, 6);
    expect(cpiAberturaBarlavento(6)).toBeCloseTo(0.8, 6);
    expect(cpiAberturaBarlavento(10)).toBeCloseTo(0.8, 6);
    expect(cpiAberturaBarlavento(0.8)).toBeNull();
  });
});
