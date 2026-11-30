import { describe, expect, it } from "vitest";

import { casaBusca } from "./busca";

const video = {
  titulo: "Estudo preliminar – Elétrica",
  descricao: "Como montar o estudo preliminar.",
  capitulos: [{ inicioSeg: 60, titulo: "Quadro de cargas" }],
};

describe("casaBusca", () => {
  it("ignora acento e caixa", () => {
    expect(casaBusca(video, "eletrica")).toBe(true);
    expect(casaBusca(video, "ELÉTRICA")).toBe(true);
  });

  it("exige todos os termos", () => {
    expect(casaBusca(video, "estudo eletri")).toBe(true);
    expect(casaBusca(video, "estudo hidraulica")).toBe(false);
  });

  it("acha termo só no título do capítulo", () => {
    expect(casaBusca(video, "quadro")).toBe(true);
  });

  it("busca vazia casa tudo", () => {
    expect(casaBusca(video, "  ")).toBe(true);
    expect(casaBusca({ ...video, descricao: null }, "")).toBe(true);
  });
});
