import { describe, expect, it } from "vitest";
import {
  ehQualidadeViewer,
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
  it("valor estranho guardado cai no aparelho", () => {
    expect(qualidadeInicial("alta", { memoriaGb: 2 })).toBe("leve");
    expect(qualidadeInicial(null, { memoriaGb: 16, nucleos: 16 })).toBe("normal");
  });
});

describe("perfis", () => {
  it("todo nível listado tem perfil, e o Leve nunca pesa mais que o Normal", () => {
    for (const q of QUALIDADES_VIEWER) expect(ehQualidadeViewer(q.id)).toBe(true);
    const leve = perfilDaQualidade("leve");
    const normal = perfilDaQualidade("normal");
    expect(leve.pixelRatioMaximo).toBeLessThanOrEqual(normal.pixelRatioMaximo);
    expect(leve.qualidadeGrafica).toBeLessThanOrEqual(normal.qualidadeGrafica);
    expect(leve.esperaDaFaceDoCorte).toBeGreaterThanOrEqual(normal.esperaDaFaceDoCorte);
  });
});
