import { describe, expect, it } from "vitest";
import {
  PASSO_MAXIMO_M,
  andaresDosPisos,
  idsPorNivel,
  NIVEL_MAXIMO,
  nivelDaAltura,
  nivelEtrechos,
  niveisPorAltura,
  passoValido,
} from "@/modules/coordenacao/viewer/pisos-moveis";

describe("andaresDosPisos", () => {
  it("pisos próximos (laje e piso acabado) são o mesmo andar", () => {
    expect(andaresDosPisos([3.0, 0, 3.12, 6.05, 5.95, 0.1])).toEqual([0, 3, 5.95]);
  });
  it("sem piso medido fica fora", () => {
    expect(andaresDosPisos([Number.POSITIVE_INFINITY, 0])).toEqual([0]);
  });
});

describe("nivelDaAltura", () => {
  const andares = [0, 3, 6];
  it("o andar mais alto que começa até a altura", () => {
    expect(nivelDaAltura(0.2, andares)).toBe(0);
    expect(nivelDaAltura(2.5, andares)).toBe(1); // dentro da tolerância do andar 3
    expect(nivelDaAltura(4, andares)).toBe(1);
    expect(nivelDaAltura(9, andares)).toBe(2);
    expect(nivelDaAltura(-5, andares)).toBe(0);
  });
});

describe("nivelEtrechos", () => {
  const andares = [0, 3, 6, 9];
  it("pelo pavimento; sem pavimento, pela base da caixa", () => {
    expect(nivelEtrechos(1, { minY: 3, maxY: 5.8 }, andares)).toEqual({ nivel: 1, trechos: null });
    expect(nivelEtrechos(null, { minY: 6.1, maxY: 8 }, andares)).toEqual({ nivel: 2, trechos: null });
    expect(nivelEtrechos(null, null, andares)).toEqual({ nivel: 0, trechos: null });
  });
  it("lançado no pavimento de baixo mas em pé no de cima: sobe para onde está", () => {
    // Janela do 2º andar (peitoril 1,1 m) no pavimento térreo.
    expect(nivelEtrechos(0, { minY: 4.1, maxY: 5.3 }, andares).nivel).toBe(1);
    // Laje do andar 6 (base 0,05 abaixo) lançada no pavimento 3.
    expect(nivelEtrechos(1, { minY: 5.95, maxY: 6 }, andares).nivel).toBe(2);
  });
  it("forro e viga sob a laje de cima ficam no andar deles", () => {
    expect(nivelEtrechos(0, { minY: 2.6, maxY: 2.65 }, andares).nivel).toBe(0);
    expect(nivelEtrechos(1, { minY: 5.4, maxY: 6 }, andares)).toEqual({ nivel: 1, trechos: null });
  });
  it("pilar contínuo (base no térreo, topo no último): um trecho por andar", () => {
    expect(nivelEtrechos(0, { minY: -0.5, maxY: 10 }, andares).trechos).toEqual([
      { nivel: 0, de: null, ate: 3 },
      { nivel: 1, de: 3, ate: 6 },
      { nivel: 2, de: 6, ate: 9 },
      { nivel: 3, de: 9, ate: null },
    ]);
  });
  it("parede até a laje de cima não é cortada (folga da tolerância)", () => {
    expect(nivelEtrechos(0, { minY: 0, maxY: 3.5 }, andares).trechos).toBeNull();
    expect(nivelEtrechos(0, { minY: 0, maxY: 6 }, andares).trechos).toEqual([
      { nivel: 0, de: null, ate: 3 },
      { nivel: 1, de: 3, ate: null },
    ]);
  });
  it("caixa inválida fica no nível do pavimento, sem trechos", () => {
    expect(nivelEtrechos(2, { minY: Number.NaN, maxY: 1 }, andares)).toEqual({ nivel: 2, trechos: null });
  });
  it("nível limitado ao que cabe em 1 byte", () => {
    const muitos = Array.from({ length: 300 }, (_, i) => i * 3);
    expect(nivelEtrechos(null, { minY: 299 * 3, maxY: 299 * 3 + 1 }, muitos).nivel).toBe(NIVEL_MAXIMO);
  });
});

describe("niveisPorAltura", () => {
  it("nomes diferentes na mesma altura (arquitetura × estrutura) vão juntos; sem pavimento, pela caixa", () => {
    const r = niveisPorAltura(
      [
        { modeloId: "arq", ids: [1, 2], pisoY: 0.05 },
        { modeloId: "arq", ids: [3], pisoY: 3.05 },
        { modeloId: "est", ids: [10], pisoY: 2.9 },
        { modeloId: "est", ids: [11], pisoY: 0 },
      ],
      new Map([["est", new Map([[20, { minY: 3.4, maxY: 3.6 }]])]]),
    );
    expect(r.andares).toBe(2);
    expect(r.porModelo.get("arq")).toEqual(new Map([[3, 1]]));
    expect(r.porModelo.get("est")).toEqual(new Map([[10, 1], [20, 1]]));
    expect(r.trechos.size).toBe(0);
  });
  it("pilar contínuo lançado no pavimento mais baixo vira trechos", () => {
    const r = niveisPorAltura(
      [
        { modeloId: "est", ids: [1], pisoY: 0 },
        { modeloId: "est", ids: [2], pisoY: 3 },
      ],
      new Map([["est", new Map([[1, { minY: 0, maxY: 6 }], [2, { minY: 2.6, maxY: 3 }]])]]),
    );
    expect(r.porModelo.get("est")).toEqual(new Map([[2, 1]]));
    expect(r.trechos.get("est")?.get(1)).toEqual([
      { nivel: 0, de: null, ate: 3 },
      { nivel: 1, de: 3, ate: null },
    ]);
  });
  it("pavimento sem piso medido fica parado", () => {
    const r = niveisPorAltura([{ modeloId: "m", ids: [1], pisoY: Number.POSITIVE_INFINITY }], new Map());
    expect(r.porModelo.get("m")).toBeUndefined();
  });
});

describe("idsPorNivel", () => {
  it("agrupa os que se movem", () => {
    expect(idsPorNivel(new Map([[5, 1], [6, 2], [7, 1]]))).toEqual(new Map([[1, [5, 7]], [2, [6]]]));
  });
});

describe("passoValido", () => {
  it("limita e zera o inválido", () => {
    expect(passoValido(3)).toBe(3);
    expect(passoValido(-1)).toBe(0);
    expect(passoValido(Number.NaN)).toBe(0);
    expect(passoValido(99)).toBe(PASSO_MAXIMO_M);
  });
});
