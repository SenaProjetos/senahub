import { describe, expect, it } from "vitest";
import {
  PASSO_MAXIMO_M,
  idsPorNivel,
  niveisDosPavimentos,
  passoValido,
} from "@/modules/coordenacao/viewer/pisos-moveis";

describe("niveisDosPavimentos", () => {
  it("ordem pela cota, o mais baixo fica parado; mesmo nome em dois modelos é o mesmo andar", () => {
    const r = niveisDosPavimentos(
      new Map([
        [
          "arq",
          [
            { localId: 1, pavimentoNome: "Térreo", pavimentoElevacao: 0 },
            { localId: 2, pavimentoNome: "Superior", pavimentoElevacao: 3 },
            { localId: 3, pavimentoNome: "Cobertura", pavimentoElevacao: 6 },
            { localId: 4, pavimentoNome: null },
          ],
        ],
        ["est", [{ localId: 10, pavimentoNome: " superior ", pavimentoElevacao: 2.9 }]],
      ]),
    );
    expect(r.niveis).toBe(3);
    expect(r.porModelo.get("arq")).toEqual(new Map([[2, 1], [3, 2]]));
    expect(r.porModelo.get("est")).toEqual(new Map([[10, 1]]));
  });
  it("sem cota vai depois dos que têm, pelo nome", () => {
    const r = niveisDosPavimentos(
      new Map([
        [
          "m",
          [
            { localId: 1, pavimentoNome: "Pav 10", pavimentoElevacao: null },
            { localId: 2, pavimentoNome: "Pav 2", pavimentoElevacao: null },
            { localId: 3, pavimentoNome: "Subsolo", pavimentoElevacao: -3 },
          ],
        ],
      ]),
    );
    expect(r.porModelo.get("m")).toEqual(new Map([[2, 1], [1, 2]]));
  });
});

describe("idsPorNivel", () => {
  it("agrupa os que se movem e lista os níveis", () => {
    const m = new Map([[5, 1], [6, 2], [7, 1]]);
    expect(idsPorNivel(m)).toEqual(new Map([[1, [5, 7]], [2, [6]]]));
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
