import { describe, expect, it } from "vitest";
import {
  gravarPreferencias,
  LARGURA_MAXIMA_PAINEL,
  LARGURA_MINIMA_PAINEL,
  LARGURA_PADRAO_PAINEL,
  lerPreferencias,
  limitarLargura,
  PREFERENCIAS_PADRAO,
} from "./painel-lateral";

describe("limitarLargura", () => {
  it("prende entre o mínimo e o máximo", () => {
    expect(limitarLargura(100)).toBe(LARGURA_MINIMA_PAINEL);
    expect(limitarLargura(5000)).toBe(LARGURA_MAXIMA_PAINEL);
    expect(limitarLargura(500.4)).toBe(500);
    expect(limitarLargura(Number.NaN)).toBe(LARGURA_PADRAO_PAINEL);
  });
  it("deixa pelo menos 360 px para o modelo, sem passar do mínimo", () => {
    expect(limitarLargura(700, 900)).toBe(540);
    expect(limitarLargura(700, 500)).toBe(LARGURA_MINIMA_PAINEL);
  });
});

describe("preferências", () => {
  it("vazio, estragado ou de outro formato vira o padrão", () => {
    expect(lerPreferencias(null)).toEqual(PREFERENCIAS_PADRAO);
    expect(lerPreferencias("{")).toEqual(PREFERENCIAS_PADRAO);
    expect(lerPreferencias("[1]")).toEqual(PREFERENCIAS_PADRAO);
    expect(lerPreferencias('{"fixado":"sim","largura":"x"}')).toEqual(PREFERENCIAS_PADRAO);
  });
  it("ida e volta, com a largura presa", () => {
    expect(lerPreferencias(gravarPreferencias({ fixado: false, largura: 9999 }))).toEqual({
      fixado: false,
      largura: LARGURA_MAXIMA_PAINEL,
    });
  });
});
