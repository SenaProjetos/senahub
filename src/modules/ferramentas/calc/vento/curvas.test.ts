import { describe, expect, it } from "vitest";
import { maisProximoNasCurvas, valorEntreCurvas, type Curva } from "./curvas";

/** Duas retas horizontais: y = 0 (nível 1) e y = 1 (nível 2). */
const DUAS_RETAS: Curva[] = [
  { valor: 1, pontos: [[-1, 0], [2, 0]] },
  { valor: 2, pontos: [[-1, 1], [2, 1]] },
];

describe("valorEntreCurvas", () => {
  it("interpola pela distância às duas curvas vizinhas", () => {
    const r = valorEntreCurvas([0.5, 0.25], DUAS_RETAS, 1);
    expect(r).not.toBeNull();
    expect(r!.valor).toBeCloseTo(1.25, 10);
    expect(r!.curvaMaisProxima).toBe(1);
    expect(r!.vizinha).toBe(2);
  });

  it("ponto sobre uma curva devolve o nível dela", () => {
    expect(valorEntreCurvas([0.5, 1], DUAS_RETAS, 1)!.valor).toBe(2);
    expect(valorEntreCurvas([1.7, 0], DUAS_RETAS, 1)!.valor).toBe(1);
  });

  it("além do nível extremo devolve o nível extremo", () => {
    const acima = valorEntreCurvas([0.5, 3], DUAS_RETAS, 1)!;
    expect(acima.valor).toBe(2);
    expect(acima.curvaMaisProxima).toBe(2);
    expect(acima.vizinha).toBe(2);
    expect(valorEntreCurvas([0.5, -2], DUAS_RETAS, 1)!.valor).toBe(1);
  });

  it("sem curvas devolve null", () => {
    expect(valorEntreCurvas([0, 0], [], 1)).toBeNull();
  });

  it("um nível com várias polilinhas usa a mais próxima", () => {
    const curvas: Curva[] = [
      { valor: 1, pontos: [[0, 0], [1, 0]] },
      { valor: 1, pontos: [[0, 4], [1, 4]] },
      { valor: 2, pontos: [[0, 1], [1, 1]] },
    ];
    // nível 1 a 0,5 (reta y = 4); nível 2 a 2,5
    expect(valorEntreCurvas([0.5, 3.5], curvas, 1)!.valor).toBeCloseTo(1 + 0.5 / 3, 10);
  });

  it("só considera vizinho o nível c* ± passo", () => {
    const curvas: Curva[] = [
      { valor: 1, pontos: [[0, 0], [1, 0]] },
      { valor: 2, pontos: [[0, 1], [1, 1]] },
      { valor: 5, pontos: [[0, 4], [1, 4]] },
    ];
    // entre 2 e 5 não há nível 3: fica no 2
    expect(valorEntreCurvas([0.5, 1.5], curvas, 1)!.valor).toBe(2);
  });

  it("reconhece o vizinho com passo decimal (0,7 → 0,8)", () => {
    const curvas: Curva[] = [
      { valor: 0.7, pontos: [[0, 0], [1, 0]] },
      { valor: 0.8, pontos: [[0, 1], [1, 1]] },
    ];
    expect(valorEntreCurvas([0.5, 0.5], curvas, 0.1)!.valor).toBeCloseTo(0.75, 10);
  });
});

describe("maisProximoNasCurvas", () => {
  it("ponto mais próximo e a distância; sem curva, Infinity", () => {
    const r = maisProximoNasCurvas([0.5, 0.25], DUAS_RETAS);
    expect(r.d).toBeCloseTo(0.25, 10);
    expect(r.q[0]).toBeCloseTo(0.5, 10);
    expect(r.q[1]).toBeCloseTo(0, 10);
    expect(maisProximoNasCurvas([3, 0], DUAS_RETAS).d).toBeCloseTo(1, 10);
    expect(maisProximoNasCurvas([0, 0], []).d).toBe(Infinity);
  });
});
