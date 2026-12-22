import { describe, expect, it } from "vitest";
import { casosDeCpi } from "./casos";
import type { CondicaoCpi } from "./tipos";

describe("casosDeCpi", () => {
  it("duas faces nas empenas: +0,2 com vento a 0/180, −0,3 a 90/270", () => {
    const c = { tipo: "duas_faces", facesPermeaveis: "empenas" } as const;
    expect(casosDeCpi(c, 0).map((x) => x.cpi)).toEqual([0.2]);
    expect(casosDeCpi(c, 180).map((x) => x.cpi)).toEqual([0.2]);
    expect(casosDeCpi(c, 90).map((x) => x.cpi)).toEqual([-0.3]);
    expect(casosDeCpi(c, 270).map((x) => x.cpi)).toEqual([-0.3]);
  });
  it("duas faces nas laterais: +0,2 com vento a 90/270, −0,3 a 0/180", () => {
    const c = { tipo: "duas_faces", facesPermeaveis: "laterais" } as const;
    expect(casosDeCpi(c, 90).map((x) => x.cpi)).toEqual([0.2]);
    expect(casosDeCpi(c, 270).map((x) => x.cpi)).toEqual([0.2]);
    expect(casosDeCpi(c, 0).map((x) => x.cpi)).toEqual([-0.3]);
  });
  it("quatro faces: −0,3 e 0", () => {
    expect(casosDeCpi({ tipo: "quatro_faces" }, 0).map((x) => x.cpi)).toEqual([-0.3, 0]);
  });
  it("estanque: −0,2 e 0", () => {
    expect(casosDeCpi({ tipo: "estanque" }, 90).map((x) => x.cpi)).toEqual([-0.2, 0]);
  });
  it("abertura a barlavento: interpola na proporção", () => {
    expect(casosDeCpi({ tipo: "barlavento", proporcao: 2 }, 0).map((x) => x.cpi)).toEqual([0.5]);
    expect(casosDeCpi({ tipo: "barlavento", proporcao: 1 }, 0).map((x) => x.cpi)).toEqual([0.1]);
  });
  it("abertura a barlavento com proporção < 1: nenhum caso (a pendência é de quem valida)", () => {
    expect(casosDeCpi({ tipo: "barlavento", proporcao: 0.5 }, 0)).toEqual([]);
  });
  it("informado: os valores, na ordem", () => {
    const c: CondicaoCpi = { tipo: "informado", valores: [-0.5, 0.3], justificativa: "x" };
    expect(casosDeCpi(c, 0).map((x) => x.cpi)).toEqual([-0.5, 0.3]);
  });
  it("cada caso tem rótulo", () => {
    for (const c of casosDeCpi({ tipo: "quatro_faces" }, 0)) expect(c.rotulo.length).toBeGreaterThan(0);
  });
});
