import { describe, expect, it } from "vitest";
import { CONFIG_QR_PADRAO, configQrSchema, normalizarConfigQr } from "./config";

describe("normalizarConfigQr", () => {
  it("sem valor gravado = padrão desligado", () => {
    expect(normalizarConfigQr(undefined)).toEqual({ ativo: false, marcador: "QR-SENAHUB", tamanhoMm: 25 });
    expect(normalizarConfigQr(null)).toEqual(CONFIG_QR_PADRAO);
    expect(normalizarConfigQr("lixo")).toEqual(CONFIG_QR_PADRAO);
  });

  it("campo inválido cai no padrão, o resto fica", () => {
    expect(normalizarConfigQr({ ativo: true, tamanhoMm: 99 })).toEqual({ ativo: true, marcador: "QR-SENAHUB", tamanhoMm: 25 });
    expect(normalizarConfigQr({ ativo: true, marcador: "  " }).marcador).toBe("QR-SENAHUB");
    expect(normalizarConfigQr({ tamanhoMm: 20.5 }).tamanhoMm).toBe(25);
  });

  it("valores válidos passam", () => {
    expect(normalizarConfigQr({ ativo: true, marcador: " QR-OBRA ", tamanhoMm: 15 })).toEqual({
      ativo: true,
      marcador: "QR-OBRA",
      tamanhoMm: 15,
    });
  });
});

describe("configQrSchema", () => {
  it("aceita 15 a 40 mm e marcador de 3 a 40 caracteres", () => {
    expect(configQrSchema.safeParse({ marcador: "QR-SENAHUB", tamanhoMm: 40 }).success).toBe(true);
    expect(configQrSchema.safeParse({ marcador: "QR-SENAHUB", tamanhoMm: 41 }).success).toBe(false);
    expect(configQrSchema.safeParse({ marcador: "QR-SENAHUB", tamanhoMm: 14 }).success).toBe(false);
    expect(configQrSchema.safeParse({ marcador: " Q ", tamanhoMm: 25 }).success).toBe(false);
  });
});
