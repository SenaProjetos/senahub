import { describe, expect, it } from "vitest";
import { porcentagem, restanteMs, rotuloDoRestante } from "@/modules/coordenacao/progresso";

describe("porcentagem", () => {
  it("inteira e limitada", () => {
    expect(porcentagem(1, 3)).toBe(33);
    expect(porcentagem(5, 5)).toBe(100);
    expect(porcentagem(0, 0)).toBe(0);
  });
});

describe("restanteMs", () => {
  it("pela média do que já foi feito", () => {
    expect(restanteMs(10, 40, 5000)).toBe(15000);
  });
  it("sem base ainda: null; acabou: 0", () => {
    expect(restanteMs(0, 40, 5000)).toBeNull();
    expect(restanteMs(3, 40, 500)).toBeNull();
    expect(restanteMs(40, 40, 9000)).toBe(0);
  });
});

describe("rotuloDoRestante", () => {
  it("minutos e horas", () => {
    expect(rotuloDoRestante(20_000)).toBe("menos de 1 min");
    expect(rotuloDoRestante(4 * 60_000)).toBe("cerca de 4 min");
    expect(rotuloDoRestante(80 * 60_000)).toBe("cerca de 1 h 20 min");
    expect(rotuloDoRestante(120 * 60_000)).toBe("cerca de 2 h");
  });
});
