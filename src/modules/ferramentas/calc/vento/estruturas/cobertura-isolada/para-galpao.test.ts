import { describe, expect, it } from "vitest";
import { COBERTURA_DE_TESTE } from "./cobertura-de-teste";
import { paraGalpao } from "./para-galpao";

describe("paraGalpao", () => {
  const g = paraGalpao(COBERTURA_DE_TESTE);

  it("usa o cpi informado de obstrução e q no topo", () => {
    expect(g.cpi).toEqual({
      tipo: "informado",
      valores: [0.8, -0.3],
      justificativa: "7.2.1 — obstrução a sotavento (+0,8) / a barlavento (−0,3)",
    });
    expect(g.modoQ).toBe("topo");
    expect(g.cortes).toEqual([]);
  });

  it("leva a geometria, as terças e as constantes do galpão", () => {
    expect(g).toMatchObject({
      cobertura: "duas_aguas",
      a: 40,
      b: 30,
      h: 7.5,
      platibanda: 0,
      espacamentoPorticos: 5,
      tercasCobertura: 2.5,
      tercasFechamento: 2.5,
      ct: 0.01,
      altaTurbulencia: false,
    });
  });

  it("leva as escolhas do vento sem mudar", () => {
    const { v0, s1, categoria, classe, grupoS3, reduzirS3Vedacao } = COBERTURA_DE_TESTE;
    expect(g).toMatchObject({ v0, s1, categoria, classe, grupoS3, reduzirS3Vedacao });
  });
});
