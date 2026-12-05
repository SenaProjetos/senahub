import { describe, expect, it } from "vitest";
import {
  AMOSTRAS_PARA_DECIDIR,
  ehQualidadeViewer,
  giroLento,
  nivelAbaixo,
  pixelRatioDoQuadro,
  perfilDaQualidade,
  qualidadeDoAparelho,
  qualidadeInicial,
  QUALIDADES_VIEWER,
} from "@/modules/coordenacao/viewer/qualidade";

describe("qualidadeDoAparelho", () => {
  it("até 4 GB de memória começa no Leve", () => {
    expect(qualidadeDoAparelho({ memoriaGb: 4, nucleos: 8 })).toBe("leve");
    expect(qualidadeDoAparelho({ memoriaGb: 2 })).toBe("leve");
  });
  it("até 4 núcleos começa no Leve", () => {
    expect(qualidadeDoAparelho({ memoriaGb: 8, nucleos: 4 })).toBe("leve");
  });
  it("aparelho maior ou sem informação fica no Normal", () => {
    expect(qualidadeDoAparelho({ memoriaGb: 8, nucleos: 8 })).toBe("normal");
    expect(qualidadeDoAparelho({})).toBe("normal");
    expect(qualidadeDoAparelho({ memoriaGb: null, nucleos: 0 })).toBe("normal");
  });
});

describe("qualidadeInicial", () => {
  it("a escolha guardada vence o aparelho", () => {
    expect(qualidadeInicial("normal", { memoriaGb: 2 })).toBe("normal");
    expect(qualidadeInicial("leve", { memoriaGb: 16, nucleos: 16 })).toBe("leve");
  });
  it("Alta guardada vale mesmo em aparelho fraco (foi escolha da pessoa)", () => {
    expect(qualidadeInicial("alta", { memoriaGb: 2 })).toBe("alta");
  });
  it("valor estranho guardado cai no aparelho", () => {
    expect(qualidadeInicial("ultra", { memoriaGb: 2 })).toBe("leve");
    expect(qualidadeInicial(null, { memoriaGb: 16, nucleos: 16 })).toBe("normal");
  });
});

describe("perfis", () => {
  it("o aparelho nunca começa na Alta", () => {
    expect(qualidadeDoAparelho({ memoriaGb: 64, nucleos: 32 })).toBe("normal");
  });
  it("só a Alta liga o pós-processamento, e ela não pesa menos que o Normal", () => {
    expect(QUALIDADES_VIEWER.filter((q) => perfilDaQualidade(q.id).posProcessamento).map((q) => q.id)).toEqual(["alta"]);
    const normal = perfilDaQualidade("normal");
    const alta = perfilDaQualidade("alta");
    expect(alta.qualidadeGrafica).toBeGreaterThanOrEqual(normal.qualidadeGrafica);
    expect(alta.pixelRatioMaximo).toBeGreaterThanOrEqual(normal.pixelRatioMaximo);
  });
  it("todo nível listado tem perfil, e o Leve nunca pesa mais que o Normal", () => {
    for (const q of QUALIDADES_VIEWER) expect(ehQualidadeViewer(q.id)).toBe(true);
    const leve = perfilDaQualidade("leve");
    const normal = perfilDaQualidade("normal");
    expect(leve.pixelRatioMaximo).toBeLessThanOrEqual(normal.pixelRatioMaximo);
    expect(leve.qualidadeGrafica).toBeLessThanOrEqual(normal.qualidadeGrafica);
    expect(leve.esperaDaFaceDoCorte).toBeGreaterThanOrEqual(normal.esperaDaFaceDoCorte);
  });
  it("sombra do sol: nenhuma no Leve, e a Alta nunca com mapa menor que o Normal", () => {
    expect(perfilDaQualidade("leve").sombra).toBe(0);
    expect(perfilDaQualidade("normal").sombra).toBeGreaterThan(0);
    expect(perfilDaQualidade("alta").sombra).toBeGreaterThanOrEqual(perfilDaQualidade("normal").sombra);
  });
});

describe("pixelRatioDoQuadro", () => {
  const tela = { larguraCss: 1200, alturaCss: 700, maiorLadoDaPlaca: 16384 };
  it("andando, o do nível; parado, multiplicado pelo fator", () => {
    expect(pixelRatioDoQuadro({ base: 1, fator: 2, parado: false, ...tela })).toBe(1);
    expect(pixelRatioDoQuadro({ base: 1, fator: 2, parado: true, ...tela })).toBe(2);
    expect(pixelRatioDoQuadro({ base: 2, fator: 1.5, parado: true, ...tela })).toBe(3);
  });
  it("nunca passa do teto nem do que a placa aceita, e nunca cai abaixo do nível", () => {
    expect(pixelRatioDoQuadro({ base: 2, fator: 2, parado: true, ...tela })).toBe(3);
    expect(pixelRatioDoQuadro({ base: 1, fator: 2, parado: true, larguraCss: 3000, alturaCss: 1000, maiorLadoDaPlaca: 4096 })).toBeCloseTo(4096 / 3000);
    expect(pixelRatioDoQuadro({ base: 2, fator: 2, parado: true, larguraCss: 3000, alturaCss: 1000, maiorLadoDaPlaca: 4096 })).toBe(2);
  });
  it("o Leve não refina", () => {
    expect(perfilDaQualidade("leve").fatorAoParar).toBe(1);
    expect(pixelRatioDoQuadro({ base: 1, fator: perfilDaQualidade("leve").fatorAoParar, parado: true, ...tela })).toBe(1);
  });
});

describe("qualidade automática", () => {
  it("desce um nível por vez e para no Leve", () => {
    expect(nivelAbaixo("alta")).toBe("normal");
    expect(nivelAbaixo("normal")).toBe("leve");
    expect(nivelAbaixo("leve")).toBeNull();
  });
  it("lento pela mediana, só com amostras suficientes", () => {
    const lentas = new Array(AMOSTRAS_PARA_DECIDIR).fill(60);
    expect(giroLento(lentas)).toBe(true);
    expect(giroLento(lentas.slice(0, 10))).toBe(false);
    const comSoluco = new Array(AMOSTRAS_PARA_DECIDIR).fill(16);
    comSoluco[0] = 500;
    comSoluco[1] = 400;
    expect(giroLento(comSoluco)).toBe(false);
  });
});
