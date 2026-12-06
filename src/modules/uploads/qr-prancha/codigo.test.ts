import { describe, expect, it } from "vitest";
import { ALFABETO_CODIGO_QR, gerarCodigoQr } from "./codigo";

describe("gerarCodigoQr", () => {
  it("10 caracteres do alfabeto", () => {
    const c = gerarCodigoQr();
    expect(c).toHaveLength(10);
    for (const ch of c) expect(ALFABETO_CODIGO_QR).toContain(ch);
  });

  it("usa o sorteio recebido", () => {
    expect(gerarCodigoQr(() => 0)).toBe("2222222222");
  });

  it("alfabeto sem caracteres ambíguos", () => {
    for (const ch of ["0", "O", "1", "I", "L"]) expect(ALFABETO_CODIGO_QR).not.toContain(ch);
  });
});
