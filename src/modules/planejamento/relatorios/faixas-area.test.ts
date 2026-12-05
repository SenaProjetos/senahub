import { describe, expect, it } from "vitest";
import { FAIXAS_AREA_PADRAO, faixaDaArea, rotuloDaFaixa, validarLimites } from "./faixas-area";

describe("faixaDaArea", () => {
  it("padrão: até 150 · 150–500 · 500–2.000 · 2.000–10.000 · acima de 10.000", () => {
    expect(FAIXAS_AREA_PADRAO).toEqual([150, 500, 2000, 10000]);
    expect(faixaDaArea(200, FAIXAS_AREA_PADRAO)).toBe("150-500");
    expect(faixaDaArea(150, FAIXAS_AREA_PADRAO)).toBe("0-150");
    expect(faixaDaArea(10000, FAIXAS_AREA_PADRAO)).toBe("2000-10000");
    expect(faixaDaArea(10000.5, FAIXAS_AREA_PADRAO)).toBe("10000+");
  });

  it("projeto sem área não tem faixa", () => {
    expect(faixaDaArea(null, FAIXAS_AREA_PADRAO)).toBeNull();
    expect(faixaDaArea(0, FAIXAS_AREA_PADRAO)).toBeNull();
  });
});

describe("rotuloDaFaixa", () => {
  it("rótulos com milhar", () => {
    expect(rotuloDaFaixa("0-150")).toBe("até 150 m²");
    expect(rotuloDaFaixa("2000-10000")).toBe("2.000–10.000 m²");
    expect(rotuloDaFaixa("10000+")).toBe("acima de 10.000 m²");
  });
});

describe("validarLimites", () => {
  it("aceita lista crescente de 1 a 10 positivos", () => {
    expect(validarLimites([150, 500])).toBeNull();
    expect(validarLimites([100])).toBeNull();
  });

  it("recusa fora de ordem, repetido, zero, vazio e mais de 10", () => {
    expect(validarLimites([500, 150])).toBe("Os limites devem ser números positivos e crescentes.");
    expect(validarLimites([150, 150])).toBe("Os limites devem ser números positivos e crescentes.");
    expect(validarLimites([0, 150])).toBe("Os limites devem ser números positivos e crescentes.");
    expect(validarLimites([])).toBe("Informe de 1 a 10 limites.");
    expect(validarLimites([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])).toBe("Informe de 1 a 10 limites.");
  });
});
