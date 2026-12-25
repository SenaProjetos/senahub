import { describe, expect, it } from "vitest";
import { ARCO_ABERTO_DE_TESTE, ARCO_DE_TESTE, arcoDeReferencia } from "./arco-de-teste";
import type { EntradaArco } from "./entrada";
import { problemasDoArco } from "./regras";

const FLECHA = "A flecha f não pode passar de b/2 (o arco seria mais que um semicírculo).";
const ZERADO = "Informe um coeficiente maior que zero (ou escolha sem caso para baixo).";

const caminhos = (e: EntradaArco) => problemasDoArco(e).map((p) => p.caminho.join("."));
const mensagens = (e: EntradaArco) => problemasDoArco(e).map((p) => p.mensagem);
const informado = (partes1a3: number, partes4a6: number): EntradaArco => ({
  ...ARCO_ABERTO_DE_TESTE,
  casoParaBaixo: { tipo: "informado", partes1a3, partes4a6 },
});

describe("problemasDoArco", () => {
  it("o vento2 fechado e o aberto não têm problema", () => {
    expect(problemasDoArco(ARCO_DE_TESTE)).toEqual([]);
    expect(problemasDoArco(ARCO_ABERTO_DE_TESTE)).toEqual([]);
  });

  it("limita a flecha a b/2", () => {
    expect(mensagens(arcoDeReferencia({ f: 16 }))).toEqual([FLECHA]);
    expect(problemasDoArco(arcoDeReferencia({ f: 15 }))).toEqual([]);
  });

  it("h = 0 passa e a < b passa", () => {
    expect(problemasDoArco(arcoDeReferencia({ h: 0 }))).toEqual([]);
    expect(problemasDoArco(arcoDeReferencia({ a: 20 }))).toEqual([]);
  });

  it.each([
    ["a", { a: 0 }],
    ["b", { b: 0 }],
    ["b", { b: -30 }],
    ["f", { f: 0 }],
    ["f", { f: -3 }],
    ["h", { h: -1 }],
    ["espacamentoPorticos", { espacamentoPorticos: 0 }],
    ["espacamentoPorticos", { espacamentoPorticos: 41 }],
    ["tercasCobertura", { tercasCobertura: 0 }],
    ["tercasFechamento", { tercasFechamento: 0 }],
    ["v0", { v0: 0 }],
    ["categoria", { categoria: undefined as unknown as EntradaArco["categoria"] }],
    ["cpi.proporcao", { cpi: { tipo: "barlavento", proporcao: 0.5 } }],
  ] satisfies [string, Partial<EntradaArco>][])("aponta o problema em %s (%o)", (campo, sobre) => {
    expect(caminhos(arcoDeReferencia(sobre))).toEqual([campo]);
  });

  it("aponta o S1 inválido na direção dele", () => {
    const s1 = { ...ARCO_DE_TESTE.s1, 90: { tipo: "direto", valor: 0 } as const };
    expect(caminhos(arcoDeReferencia({ s1 }))).toEqual(["s1.90.valor"]);
  });

  it("coeficientes informados: de 0 a 3,0, pelo menos um maior que zero", () => {
    expect(mensagens(informado(0, 0))).toEqual([ZERADO]);
    expect(caminhos(informado(3.1, 0))).toEqual(["casoParaBaixo.partes1a3"]);
    expect(caminhos(informado(0.5, -0.1))).toEqual(["casoParaBaixo.partes4a6"]);
    expect(caminhos(informado(Number.NaN, 0.5))).toEqual(["casoParaBaixo.partes1a3"]);
    expect(problemasDoArco(informado(0.5, 0))).toEqual([]);
    expect(problemasDoArco(informado(0, 3))).toEqual([]);
  });

  it("recusa aba negativa no aberto", () => {
    expect(caminhos({ ...ARCO_ABERTO_DE_TESTE, abas: { longitudinal: -1, transversal: 0 } })).toEqual(["abas.longitudinal"]);
    expect(caminhos({ ...ARCO_ABERTO_DE_TESTE, abas: { longitudinal: 0, transversal: -1 } })).toEqual(["abas.transversal"]);
  });

  it("não olha o campo que a condição não lê", () => {
    expect(
      problemasDoArco({ ...ARCO_ABERTO_DE_TESTE, tercasFechamento: 0, cpi: { tipo: "barlavento", proporcao: 0.5 } }),
    ).toEqual([]);
    expect(
      problemasDoArco({
        ...ARCO_DE_TESTE,
        abas: { longitudinal: -1, transversal: -1 },
        casoParaBaixo: { tipo: "informado", partes1a3: 0, partes4a6: 0 },
      }),
    ).toEqual([]);
  });
});
