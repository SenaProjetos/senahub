import { describe, expect, it } from "vitest";
import {
  PASSO_MAXIMO_M,
  andaresDosPisos,
  idsPorNivel,
  nivelDaAltura,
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

describe("niveisPorAltura", () => {
  it("nomes diferentes na mesma altura (arquitetura × estrutura) vão juntos", () => {
    const r = niveisPorAltura(
      [
        { modeloId: "arq", ids: [1, 2], pisoY: 0.05 },
        { modeloId: "arq", ids: [3], pisoY: 3.05 },
        { modeloId: "est", ids: [10], pisoY: 2.9 },
        { modeloId: "est", ids: [11], pisoY: 0 },
      ],
      [{ modeloId: "est", localId: 20, baseY: 3.4 }],
    );
    expect(r.andares).toBe(2);
    expect(r.porModelo.get("arq")).toEqual(new Map([[3, 1]]));
    expect(r.porModelo.get("est")).toEqual(new Map([[10, 1], [20, 1]]));
  });
  it("pavimento sem piso medido fica parado", () => {
    const r = niveisPorAltura([{ modeloId: "m", ids: [1], pisoY: Number.POSITIVE_INFINITY }], []);
    expect(r.porModelo.get("m")?.size).toBe(0);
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
