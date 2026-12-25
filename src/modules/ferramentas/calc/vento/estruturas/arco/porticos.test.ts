import { describe, expect, it } from "vitest";
import { posicoesDosPorticos } from "../galpao/porticos";
import { ARCO_ABERTO_DE_TESTE, ARCO_DE_TESTE, arcoDeReferencia } from "./arco-de-teste";
import { casosDaCobertura, type CasoArco } from "./casos";
import type { EntradaArco } from "./entrada";
import { geometriaArco } from "./geometria";
import { cargasDoPorticoArco, envoltoriaArco, gruposDePorticosArco, nosDoArco, type CargaArco } from "./porticos";

const montar = (e: EntradaArco) => {
  const g = geometriaArco(e.a, e.b, e.h, e.f);
  const { casos } = casosDaCobertura(e, g);
  const caso = (id: string): CasoArco => casos.find((c) => c.id === id)!;
  return { g, casos, caso, posicoes: posicoesDosPorticos(e.a, e.espacamentoPorticos) };
};
const naParte = (cargas: CargaArco[], parte: number) => cargas.find((c) => c.parte === parte)!;

describe("cargasDoPorticoArco — fechado (memorial vento2)", () => {
  const { g, caso, posicoes } = montar(ARCO_DE_TESTE);
  const interno = posicoes[1]!; // x = 5, de 2,5 a 7,5

  it("90°, cpi 0: parte 1 = −1,12 × q × 5 ≈ −2,912 kN/m", () => {
    const c = caso("90|0");
    const w = naParte(cargasDoPorticoArco(c, interno, g), 1).w;
    expect(w).toBeCloseTo((-1.12 * c.q * 5) / 1000, 9);
    expect(Math.abs(w - -2.912)).toBeLessThan(0.03);
  });

  it("90°, cpi −0,3: parte 1 ≈ −2,132 kN/m", () => {
    const w = naParte(cargasDoPorticoArco(caso("90|-0.3"), interno, g), 1).w;
    expect(Math.abs(w - -2.132)).toBeLessThan(0.03);
  });

  it("0°, cpi 0: pórtico em x = 5 dentro da faixa A, −0,8 nas seis partes ≈ −2,08 kN/m", () => {
    const c = caso("0|0");
    const cargas = cargasDoPorticoArco(c, interno, g);
    expect(cargas.map((x) => x.parte)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const x of cargas) {
      expect(x.w).toBeCloseTo((-0.8 * c.q * 5) / 1000, 9);
      expect(Math.abs(x.w - -2.08)).toBeLessThan(0.03);
    }
  });

  it("pórtico em x = 10 (de 7,5 a 12,5): média de A e B = −0,7", () => {
    const c = caso("0|0");
    const w = naParte(cargasDoPorticoArco(c, posicoes[2]!, g), 3).w;
    expect(w).toBeCloseTo((-0.7 * c.q * 5) / 1000, 9);
  });

  it("270° espelha 90°: a parte 1 de 270° é a parte 6 de 90°, com o Fh trocado de sinal", () => {
    const p6 = naParte(cargasDoPorticoArco(caso("90|0"), interno, g), 6);
    const p1 = naParte(cargasDoPorticoArco(caso("270|0"), interno, g), 1);
    expect(p1.w).toBeCloseTo(p6.w, 9);
    expect(p1.fv).toBeCloseTo(p6.fv, 9);
    expect(p1.fh).toBeCloseTo(-p6.fh, 9);
  });

  it("Fh e Fv: parte 1 (φ < 0) com sucção, Fh para −Y (para fora) e Fv para cima", () => {
    const p1 = naParte(cargasDoPorticoArco(caso("90|0"), interno, g), 1);
    const phi = g.partes[0]!.phi;
    expect(phi).toBeLessThan(0);
    expect(p1.w).toBeLessThan(0);
    expect(p1.fh).toBeLessThan(0);
    expect(p1.fv).toBeLessThan(0);
    expect(p1.fh).toBeCloseTo(-p1.w * Math.sin(phi), 12);
    expect(p1.fv).toBeCloseTo(p1.w * Math.cos(phi), 12);
  });
});

describe("cargasDoPorticoArco — aberto", () => {
  const { g, caso, posicoes } = montar(ARCO_ABERTO_DE_TESTE);

  it("90°, cpi +0,8: parte 1 ≈ −4,99 kN/m", () => {
    const w = naParte(cargasDoPorticoArco(caso("90|0.8"), posicoes[1]!, g), 1).w;
    expect(Math.abs(w - -4.99)).toBeLessThan(0.05);
  });

  it("informado 0,5 / 0,2: parte 1 do pórtico interno ≈ +1,30 kN/m (↓)", () => {
    const m = montar(arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.2 } }));
    const p1 = naParte(cargasDoPorticoArco(m.caso("90|baixo"), m.posicoes[1]!, m.g), 1);
    expect(Math.abs(p1.w - 1.3)).toBeLessThan(0.02);
    expect(p1.fv).toBeGreaterThan(0);
  });
});

describe("gruposDePorticosArco e envoltoriaArco", () => {
  it("espaçamento 6 em a = 40: a soma das larguras dá 40", () => {
    const { g, caso } = montar(ARCO_DE_TESTE);
    const posicoes = posicoesDosPorticos(40, 6);
    for (const id of ["90|0", "0|0", "180|-0.3"]) {
      const grupos = gruposDePorticosArco(caso(id), posicoes, g);
      expect(grupos.reduce((s, gr) => s + gr.largura * gr.porticos.length, 0)).toBeCloseTo(40, 9);
      expect(grupos.flatMap((gr) => gr.porticos).sort((m, n) => m - n)).toEqual(posicoes.map((_, i) => i));
    }
  });

  it("90° a cada 5 m: extremidades num grupo, internos noutro", () => {
    const { g, caso, posicoes } = montar(ARCO_DE_TESTE);
    const grupos = gruposDePorticosArco(caso("90|0"), posicoes, g);
    expect(grupos.map((gr) => gr.porticos)).toEqual([[0, 8], [1, 2, 3, 4, 5, 6, 7]]);
    expect(grupos.map((gr) => gr.largura)).toEqual([2.5, 5]);
  });

  it("envoltória por parte: o maior e o menor w entre casos e pórticos", () => {
    const { g, casos, posicoes } = montar(ARCO_ABERTO_DE_TESTE);
    const env = envoltoriaArco(casos, posicoes, g);
    expect(env.map((x) => x.parte)).toEqual([1, 2, 3, 4, 5, 6]);
    const p1 = env[0]!;
    expect(Math.abs(p1.min - -4.99)).toBeLessThan(0.05);
    expect(p1.max).toBeGreaterThan(0); // caso para baixo tab25: +1,08 × q × 5
    for (const x of env) expect(x.max).toBeGreaterThanOrEqual(x.min);
  });
});

describe("nosDoArco", () => {
  const { g, caso, posicoes } = montar(ARCO_ABERTO_DE_TESTE);

  for (const id of ["90|0.8", "0|-0.3", "270|baixo"]) {
    it(`${id}: a soma dos nós conserva Σ w × corda, Σ fh × corda e Σ fv × corda`, () => {
      const cargas = cargasDoPorticoArco(caso(id), posicoes[1]!, g);
      const nos = nosDoArco(cargas, g, 2.5);
      const corda = (p: number) => g.partes[p - 1]!.corda;
      const soma = (f: (c: CargaArco) => number) => cargas.reduce((s, c) => s + f(c) * corda(c.parte), 0);
      expect(nos.reduce((s, n) => s + n.kN, 0)).toBeCloseTo(soma((c) => c.w), 6);
      expect(nos.reduce((s, n) => s + n.fh, 0)).toBeCloseTo(soma((c) => c.fh), 6);
      expect(nos.reduce((s, n) => s + n.fv, 0)).toBeCloseTo(soma((c) => c.fv), 6);
    });
  }

  it("nós em s = 0, e, 2e… e no outro arranque", () => {
    const nos = nosDoArco(cargasDoPorticoArco(caso("90|0.8"), posicoes[1]!, g), g, 2.5);
    expect(nos[0]!.s).toBe(0);
    expect(nos[1]!.s).toBeCloseTo(2.5, 12);
    expect(nos[nos.length - 1]!.s).toBeCloseTo(g.comprimentoArco, 9);
    expect(nos).toHaveLength(Math.ceil(g.comprimentoArco / 2.5) + 1);
  });

  it("espaçamento não positivo: sem nós", () => {
    expect(nosDoArco(cargasDoPorticoArco(caso("90|0.8"), posicoes[1]!, g), g, 0)).toEqual([]);
  });
});
