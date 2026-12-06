import { describe, expect, it } from "vitest";
import type { ItemTextoPdf } from "@/lib/ler-texto-pdf";
import { marcadoresNoPdf, normalizarMarcador } from "./localizar";

const item = (p: Partial<ItemTextoPdf>): ItemTextoPdf => ({ str: "QR-SENAHUB", x: 100, y: 200, w: 40, h: 10, pagina: 1, giro: 0, ...p });

describe("normalizarMarcador", () => {
  it("maiúsculas, sem espaços", () => {
    expect(normalizarMarcador(" qr - senahub ")).toBe("QR-SENAHUB");
  });
});

describe("marcadoresNoPdf", () => {
  it("casa sem olhar caixa nem espaços", () => {
    expect(marcadoresNoPdf([item({ str: "qr - senahub" })], "QR-SENAHUB")).toHaveLength(1);
  });

  it("texto maior que o marcador não casa", () => {
    expect(marcadoresNoPdf([item({ str: "QR-SENAHUB-2" })], "QR-SENAHUB")).toEqual([]);
  });

  it("uma ocorrência por página", () => {
    const r = marcadoresNoPdf([item({ pagina: 1 }), item({ str: "outro" }), item({ pagina: 2 })], "QR-SENAHUB");
    expect(r.map((m) => m.pagina)).toEqual([1, 2]);
  });

  it("centro do texto deitado e do texto girado 90°", () => {
    expect(marcadoresNoPdf([item({})], "QR-SENAHUB")[0].centro).toEqual({ x: 120, y: 205 });
    const girado = marcadoresNoPdf([item({ giro: 90 })], "QR-SENAHUB")[0].centro;
    expect(girado.x).toBeCloseTo(95, 6);
    expect(girado.y).toBeCloseTo(220, 6);
  });

  it("sem itens, nada", () => {
    expect(marcadoresNoPdf([], "QR-SENAHUB")).toEqual([]);
  });
});
