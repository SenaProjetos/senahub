import { describe, expect, it } from "vitest";
import { galpaoDeReferencia } from "./galpao-de-teste";
import { problemasDoGalpao } from "./regras";

const caminhos = (e: ReturnType<typeof galpaoDeReferencia>) => problemasDoGalpao(e).map((p) => p.caminho.join("."));

describe("problemasDoGalpao", () => {
  it("o galpão de referência não tem problema", () => {
    expect(problemasDoGalpao(galpaoDeReferencia())).toEqual([]);
  });

  it("a menor que b: pendência no campo a", () => {
    const p = problemasDoGalpao(galpaoDeReferencia({ a: 20, b: 30 }));
    expect(p).toEqual([{ mensagem: "a é o comprimento (a ≥ b): troque os valores.", caminho: ["a"] }]);
  });

  it("a, b, h, V0 e espaçamentos precisam ser positivos", () => {
    const c = caminhos(
      galpaoDeReferencia({ a: 0, b: -1, h: 0, v0: 0, espacamentoPorticos: 0, tercasCobertura: 0, tercasFechamento: -2 }),
    );
    for (const campo of ["a", "b", "h", "v0", "espacamentoPorticos", "tercasCobertura", "tercasFechamento"]) {
      expect(c).toContain(campo);
    }
  });

  it("platibanda: número ≥ 0", () => {
    expect(caminhos(galpaoDeReferencia({ cobertura: "calha_central", inclinacao: { modo: "graus", valor: 12 }, platibanda: 0.5 }))).toEqual([]);
    expect(caminhos(galpaoDeReferencia({ platibanda: -0.1 }))).toEqual(["platibanda"]);
    expect(caminhos(galpaoDeReferencia({ platibanda: Number.NaN }))).toEqual(["platibanda"]);
  });

  it("espaçamento dos pórticos maior que a", () => {
    expect(caminhos(galpaoDeReferencia({ espacamentoPorticos: 41 }))).toEqual(["espacamentoPorticos"]);
  });

  it("calha com θ = −8° fica fora da Tabela 9; −12° passa; positivo vale como negativo", () => {
    const calha = (valor: number) => galpaoDeReferencia({ cobertura: "calha_central", inclinacao: { modo: "graus", valor } });
    expect(problemasDoGalpao(calha(-8))).toEqual([
      { mensagem: "A Tabela 9 vale para inclinação de −10° a −15°.", caminho: ["inclinacao", "valor"] },
    ]);
    expect(problemasDoGalpao(calha(8))).toHaveLength(1);
    expect(problemasDoGalpao(calha(-12))).toEqual([]);
    expect(problemasDoGalpao(calha(12))).toEqual([]);
    expect(problemasDoGalpao(calha(10))).toEqual([]);
    expect(problemasDoGalpao(calha(15))).toEqual([]);
    expect(problemasDoGalpao(calha(15.5))).toHaveLength(1);
  });

  it("calha em porcento e por altura usa o θ derivado", () => {
    const calha = (inclinacao: { modo: "porcento" | "altura"; valor: number }) =>
      galpaoDeReferencia({ cobertura: "calha_central", inclinacao });
    expect(problemasDoGalpao(calha({ modo: "porcento", valor: -21.25 }))).toEqual([]); // ≈ −12°
    expect(problemasDoGalpao(calha({ modo: "porcento", valor: 14.05 }))).toHaveLength(1); // 8°
    expect(problemasDoGalpao(calha({ modo: "altura", valor: 3.2 }))).toEqual([]); // atan(3,2/15) ≈ 12°
    expect(problemasDoGalpao(calha({ modo: "altura", valor: 1 }))).toHaveLength(1);
  });

  it("calha em graus ou porcento não depende de b válido; por altura depende", () => {
    const calha = (modo: "graus" | "porcento" | "altura", valor: number) =>
      galpaoDeReferencia({ cobertura: "calha_central", b: 0, inclinacao: { modo, valor } });
    expect(caminhos(calha("graus", -12))).toEqual(["b"]);
    expect(caminhos(calha("porcento", -21.25))).toEqual(["b"]);
    expect(caminhos(calha("altura", 3.2)).sort()).toEqual(["b", "inclinacao.valor"]);
  });

  it("duas águas e uma água: inclinação positiva e menor que 90°", () => {
    const duas = (valor: number, modo: "graus" | "porcento" | "altura" = "graus") =>
      galpaoDeReferencia({ inclinacao: { modo, valor } });
    expect(caminhos(duas(0))).toEqual(["inclinacao.valor"]);
    expect(caminhos(duas(-5))).toEqual(["inclinacao.valor"]);
    expect(caminhos(duas(90))).toEqual(["inclinacao.valor"]);
    expect(caminhos(duas(0, "porcento"))).toEqual(["inclinacao.valor"]);
    expect(caminhos(duas(0, "altura"))).toEqual(["inclinacao.valor"]);
    expect(caminhos(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 0 } }))).toEqual([
      "inclinacao.valor",
    ]);
  });

  it("S1 inválido: caminho por direção", () => {
    const e = galpaoDeReferencia();
    e.s1 = { ...e.s1, 90: { tipo: "direto", valor: 0 } };
    expect(problemasDoGalpao(e)).toEqual([
      { mensagem: "O S1 informado deve ser maior que zero.", caminho: ["s1", 90, "valor"] },
    ]);
  });

  it("categoria obrigatória", () => {
    const e = { ...galpaoDeReferencia(), categoria: undefined } as unknown as ReturnType<typeof galpaoDeReferencia>;
    expect(problemasDoGalpao(e)).toEqual([{ mensagem: "Escolha a categoria de rugosidade.", caminho: ["categoria"] }]);
  });

  it("cortes: cada um maior que zero; cortes acima de h são ignorados em silêncio", () => {
    expect(caminhos(galpaoDeReferencia({ cortes: [0, 3, -1] }))).toEqual(["cortes.0", "cortes.2"]);
    expect(problemasDoGalpao(galpaoDeReferencia({ cortes: [3, 50] }))).toEqual([]);
  });

  it("cpi com abertura dominante a barlavento: proporção a partir de 1", () => {
    expect(problemasDoGalpao(galpaoDeReferencia({ cpi: { tipo: "barlavento", proporcao: 0.8 } }))).toEqual([
      {
        mensagem: "A proporção da abertura dominante a barlavento começa em 1; abaixo disso use a condição de quatro faces.",
        caminho: ["cpi", "proporcao"],
      },
    ]);
    expect(problemasDoGalpao(galpaoDeReferencia({ cpi: { tipo: "barlavento", proporcao: 1 } }))).toEqual([]);
  });

  it("cpi informado: justificativa de 10 caracteres e valores entre −1,5 e +1,0", () => {
    const informado = (valores: number[], justificativa: string) =>
      galpaoDeReferencia({ cpi: { tipo: "informado", valores, justificativa } });
    expect(problemasDoGalpao(informado([0.3, -0.5], "Portão aberto a sotavento"))).toEqual([]);
    expect(caminhos(informado([0.3], "curta"))).toEqual(["cpi.justificativa"]);
    expect(caminhos(informado([0.3], "         x         "))).toEqual(["cpi.justificativa"]);
    expect(caminhos(informado([0.3, 1.2, -1.6], "Portão aberto a sotavento"))).toEqual(["cpi.valores.1", "cpi.valores.2"]);
    expect(caminhos(informado([1, -1.5], "Portão aberto a sotavento"))).toEqual([]);
    expect(caminhos(informado([], "Portão aberto a sotavento"))).toEqual(["cpi.valores"]);
  });
});
