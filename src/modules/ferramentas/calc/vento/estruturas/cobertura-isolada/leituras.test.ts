import { describe, expect, it } from "vitest";
import { leiturasDoGalpao } from "../galpao/leituras";
import { COBERTURA_DE_TESTE, coberturaDeReferencia } from "./cobertura-de-teste";
import { leiturasDaCobertura } from "./leituras";
import { metodoDaCobertura } from "./metodo";
import { paraGalpao } from "./para-galpao";

describe("leiturasDaCobertura", () => {
  it("COBERTURA_DE_TESTE (método 2): as leituras do galpão sem a Tab. 6", () => {
    const ls = leiturasDaCobertura(COBERTURA_DE_TESTE);
    expect(ls).toEqual(leiturasDoGalpao(paraGalpao(COBERTURA_DE_TESTE), { semParedes: true }));
    expect(ls.map((l) => l.chave)).toEqual(["tab7.ce", "tab7.ij", "tab7.cpe"]);
    expect(ls.some((l) => l.tabela === "Tab. 6")).toBe(false);
  });

  it("duas águas com i = 5% e h = 20: extensão cob.tg007, com o motivo por extenso", () => {
    const e = coberturaDeReferencia({ h: 20, inclinacao: { modo: "porcento", valor: 5 } });
    const l = leiturasDaCobertura(e).find((x) => x.chave === "cob.tg007");
    expect(l).toMatchObject({ tipo: "extensao", tabela: "Tab. 25", entrada: "tgθ = 0,050", texto: metodoDaCobertura(e).motivo });
  });

  it("duas águas com tgθ = 0,7 (> 0,6) e h = 20: extensão cob.tg.acima", () => {
    const e = coberturaDeReferencia({ h: 20, inclinacao: { modo: "porcento", valor: 70 } });
    expect(metodoDaCobertura(e).tipo).toBe("galpao");
    const ls = leiturasDaCobertura(e);
    expect(ls.find((x) => x.chave === "cob.tg.acima")).toMatchObject({
      tipo: "extensao",
      tabela: "Tab. 25",
      entrada: "tgθ = 0,700",
      texto: metodoDaCobertura(e).motivo,
    });
    expect(ls.some((x) => x.chave === "cob.tg007")).toBe(false);
  });

  it("método 1: lista vazia (Tab. 24/25 são fórmula)", () => {
    const e = coberturaDeReferencia({ h: 16 });
    expect(metodoDaCobertura(e).tipo).toBe("tabelas");
    expect(leiturasDaCobertura(e)).toEqual([]);
  });

  it("entrada com problema: lista vazia", () => {
    expect(leiturasDaCobertura(coberturaDeReferencia({ v0: 0 }))).toEqual([]);
  });
});
