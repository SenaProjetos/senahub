import { describe, expect, it } from "vitest";
import { COBERTURA_DE_TESTE } from "../calc/vento/estruturas/cobertura-isolada/cobertura-de-teste";
import { GALPAO_DE_TESTE } from "../calc/vento/estruturas/galpao/galpao-de-teste";
import { documentoDxfDaTela } from "./preview";

/**
 * A prévia do DXF na tela (`components/ferramentas/dxf-preview.tsx`) só conhece os desenhos leves: o do galpão e o da
 * cobertura isolada rodam o motor inteiro e ficam no servidor (rota do DXF), fora do pacote do navegador.
 */
describe("documentoDxfDaTela", () => {
  it("desenha as ferramentas da prévia", () => {
    const doc = documentoDxfDaTela("propriedades-secao", { tipo: "retangular", b: 20, h: 50 });
    expect(doc?.cena().length).toBeGreaterThan(0);
  });

  it("o galpão não tem prévia na tela", () => {
    expect(documentoDxfDaTela("vento-galpao-nbr6123-2023", GALPAO_DE_TESTE)).toBeNull();
  });

  it("a cobertura isolada não tem prévia na tela", () => {
    expect(documentoDxfDaTela("vento-cobertura-isolada-nbr6123-2023", COBERTURA_DE_TESTE)).toBeNull();
  });
});
