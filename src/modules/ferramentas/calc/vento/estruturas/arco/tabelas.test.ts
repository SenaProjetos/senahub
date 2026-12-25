import { describe, expect, it } from "vitest";
import { faixaTab16, leituraCampoEnsaios, TAB16, TAB17_LOCAL, tab15 } from "./tabelas";

const LINHA_5_0 = [0.3, -0.3, -0.6, -0.7, -0.6, -0.2];
const LINHA_5_QUARTO = [-0.9, -0.6, -0.8, -0.8, -0.4, -0.2];
const LINHA_5_MEIO = [-1.2, -0.7, -0.9, -0.8, -0.3, -0.2];
const LINHA_10_OITAVO = [-1.0, -0.4, -0.4, -0.4, -0.4, -0.3];
const LINHA_10_MEIO = [-1.5, -1.0, -0.7, -0.5, -0.4, -0.3];

function perto(atual: readonly number[], esperado: readonly number[]) {
  expect(atual).toHaveLength(6);
  atual.forEach((v, i) => expect(v).toBeCloseTo(esperado[i]!, 9));
}

describe("tab15", () => {
  it("interpola em h/b na linha 1/10", () => {
    const r = tab15(0.1, 0.2);
    perto(r.cpe, [-1.12, -0.46, -0.4, -0.4, -0.4, -0.3]);
    const p1 = r.leituras.find((l) => l.chave === "tab15.p1");
    expect(p1?.tipo).toBe("interpolacao");
    expect(p1?.tabela).toBe("Tab. 15");
    expect(p1?.base).toContain("1/8");
    expect(p1?.base).toContain("1/4");
    expect(p1?.base).toBe("h/b 1/8 e 1/4; f/b = 1/10");
    expect(p1?.resultado).toBe("−1,12");
    // As partes 3 a 6 têm o mesmo valor nas duas linhas: não há leitura (convenção do galpão).
    expect(r.leituras.map((l) => l.chave)).toEqual(["tab15.p1", "tab15.p2"]);
  });

  it("linha tabelada exata não gera leitura", () => {
    const r = tab15(0.2, 0.25);
    perto(r.cpe, LINHA_5_QUARTO);
    expect(r.leituras).toEqual([]);
  });

  it("f/b = 1/5 aceita h/b = 0 sem leitura", () => {
    const r = tab15(0.2, 0);
    perto(r.cpe, LINHA_5_0);
    expect(r.leituras).toEqual([]);
  });

  it("f/b = 1/10 com h/b = 0 usa a linha 1/8 e extrapola as seis partes", () => {
    const r = tab15(0.1, 0);
    perto(r.cpe, LINHA_10_OITAVO);
    expect(r.leituras).toHaveLength(6);
    expect(r.leituras.every((l) => l.tipo === "extrapolacao")).toBe(true);
    expect(r.leituras.map((l) => l.chave)).toEqual(["tab15.p1", "tab15.p2", "tab15.p3", "tab15.p4", "tab15.p5", "tab15.p6"]);
  });

  it("f/b entre linhas com h/b = 2: a linha 1/10 para em 1, a 1/5 interpola entre 1 e 5", () => {
    const r = tab15(0.15, 2);
    expect(r.cpe[0]).toBeCloseTo((-1.6 + (-1.4 + 0.25 * -0.4)) / 2, 9);
    expect(r.cpe[0]).toBeCloseTo(-1.55, 9);
    expect(r.leituras).toHaveLength(6);
    expect(r.leituras.every((l) => l.tipo === "extrapolacao")).toBe(true);
    expect(r.leituras[0]!.base).toContain("1/10 e 1/5");
  });

  it("f/b acima de 1/5 usa a linha 1/5", () => {
    const r = tab15(0.3, 0.5);
    perto(r.cpe, LINHA_5_MEIO);
    expect(r.leituras).toHaveLength(6);
    expect(r.leituras.every((l) => l.tipo === "extrapolacao")).toBe(true);
  });

  it("f/b abaixo de 1/10 usa a linha 1/10", () => {
    const r = tab15(0.05, 0.5);
    perto(r.cpe, LINHA_10_MEIO);
    expect(r.leituras).toHaveLength(6);
    expect(r.leituras.every((l) => l.tipo === "extrapolacao")).toBe(true);
  });

  it("h/b logo acima de 1/8 interpola", () => {
    const r = tab15(0.1, 0.126);
    expect(r.leituras.length).toBeGreaterThan(0);
    expect(r.leituras.every((l) => l.tipo === "interpolacao")).toBe(true);
  });

  it("f/b entre linhas e h/b tabelado interpola em f/b", () => {
    const r = tab15(0.15, 0.5);
    // parte 1: média de −1,5 e −1,2; parte 6: média de −0,3 e −0,2.
    expect(r.cpe[0]).toBeCloseTo(-1.35, 9);
    expect(r.cpe[5]).toBeCloseTo(-0.25, 9);
    expect(r.leituras.every((l) => l.tipo === "interpolacao")).toBe(true);
    // parte 4: −0,5 e −0,8, difere; todas as partes diferem entre as linhas em h/b = 1/2.
    expect(r.leituras).toHaveLength(6);
  });

  it("tolera ruído de 1e-9 nas fronteiras", () => {
    const r = tab15(0.2 + 1e-12, 0.25 - 1e-12);
    perto(r.cpe, LINHA_5_QUARTO);
    expect(r.leituras).toEqual([]);
  });
});

describe("Tab. 16 e 17", () => {
  it("valores", () => {
    expect(TAB16).toEqual({ A: -0.8, B: -0.6, C: -0.3, D: -0.2 });
    expect(TAB17_LOCAL).toBe(-1.8);
  });

  it("faixas a partir do barlavento em x = 0", () => {
    expect(faixaTab16(0, 40, true)).toBe("A");
    expect(faixaTab16(9.99, 40, true)).toBe("A");
    expect(faixaTab16(10, 40, true)).toBe("B");
    expect(faixaTab16(20, 40, true)).toBe("C");
    expect(faixaTab16(39, 40, true)).toBe("D");
    expect(faixaTab16(40, 40, true)).toBe("D");
  });

  it("faixas a partir do barlavento em x = a", () => {
    expect(faixaTab16(39, 40, false)).toBe("A");
    expect(faixaTab16(30, 40, false)).toBe("B");
    expect(faixaTab16(1, 40, false)).toBe("D");
    expect(faixaTab16(0, 40, false)).toBe("D");
  });
});

describe("leituraCampoEnsaios", () => {
  it("fora de 0,5·b < a < 3·b é extrapolação", () => {
    const l = leituraCampoEnsaios(15, 30);
    expect(l).toHaveLength(1);
    expect(l[0]!.tipo).toBe("extrapolacao");
    expect(l[0]!.chave).toBe("campo.623");
    expect(l[0]!.texto).toContain("fora do campo dos ensaios de 6.2.3");
    expect(leituraCampoEnsaios(40, 30)).toEqual([]);
    expect(leituraCampoEnsaios(90, 30)[0]!.tipo).toBe("extrapolacao");
    expect(leituraCampoEnsaios(89.9, 30)).toEqual([]);
    expect(leituraCampoEnsaios(15.1, 30)).toEqual([]);
  });
});
