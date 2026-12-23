import { describe, expect, it } from "vitest";
import { AVISO_TAB24_CARREG2_NULO, sentido, tab24, tab25 } from "./tabelas";

describe("tab25 (duas águas)", () => {
  it("carregamento 1 em tgθ 0,141 dá 0,94 e −0,08", () => {
    const r = tab25(0.141, 1)!;
    expect(r.cpb).toBeCloseTo(0.9384, 4);
    expect(r.cps).toBeCloseTo(-0.077, 4);
  });

  it("carregamento 2 em tgθ 0,141 dá −0,66 e −1,0", () => {
    const r = tab25(0.141, 2)!;
    expect(r.cpb).toBeCloseTo(-0.6554, 4);
    expect(r.cps).toBeCloseTo(-1.0, 6);
  });

  it("cpb do carregamento 1 tem teto 2,0", () => {
    expect(tab25(0.6, 1)!.cpb).toBe(2.0);
  });

  it("cps do carregamento 1 vale +0,7 de 0,4 a 0,6", () => {
    expect(tab25(0.5, 1)!.cps).toBeCloseTo(0.7, 9);
  });

  it("carregamento 2 na faixa de 0,4 a 0,6", () => {
    const r = tab25(0.5, 2)!;
    expect(r.cpb).toBeCloseTo(6.5 * 0.5 - 3.1, 9);
    expect(r.cps).toBeCloseTo(5.0 * 0.5 - 3.0, 9);
  });

  it.each([1, 2] as const)("é contínua em tgθ = 0,4 no carregamento %i", (c) => {
    const a = tab25(0.4 - 1e-9, c)!;
    const b = tab25(0.4, c)!;
    expect(a.cpb).toBeCloseTo(b.cpb, 6);
    expect(a.cps).toBeCloseTo(b.cps, 6);
  });

  it("devolve null fora de 0,07 ≤ tgθ ≤ 0,6", () => {
    expect(tab25(0.06, 1)).toBeNull();
    expect(tab25(0.61, 1)).toBeNull();
    expect(tab25(0.06, 2)).toBeNull();
    expect(tab25(0.61, 2)).toBeNull();
  });

  it("aceita os limites 0,07 e 0,6", () => {
    expect(tab25(0.07, 1)).not.toBeNull();
    expect(tab25(0.6, 2)).not.toBeNull();
  });
});

describe("tab24 (uma água)", () => {
  it("carregamento 1, vento do lado alto: ↑ 2,0 na borda alta, tgθ na baixa", () => {
    const r = tab24(0.1, 1, "alto")!;
    expect(r.barlavento).toBeCloseTo(-2.0, 9);
    expect(r.sotavento).toBeCloseTo(-0.1, 9);
  });

  it("carregamento 1, vento do lado baixo: ↓ 2,0 na borda baixa, tgθ na alta", () => {
    const r = tab24(0.1, 1, "baixo")!;
    expect(r.barlavento).toBeCloseTo(2.0, 9);
    expect(r.sotavento).toBeCloseTo(0.1, 9);
  });

  it("carregamento 2, vento do lado alto, até 0,2", () => {
    const r = tab24(0.1, 2, "alto")!;
    expect(r.barlavento).toBeCloseTo(2.0, 9);
    expect(r.sotavento).toBeCloseTo(0.1, 9);
  });

  it("carregamento 2 de 0,2 a 0,3 usa 6 − 20·tgθ e 0,6 − 2·tgθ", () => {
    const alto = tab24(0.25, 2, "alto")!;
    expect(alto.barlavento).toBeCloseTo(1.0, 9);
    expect(alto.sotavento).toBeCloseTo(0.1, 9);
    const baixo = tab24(0.25, 2, "baixo")!;
    expect(baixo.barlavento).toBeCloseTo(-1.0, 9);
    expect(baixo.sotavento).toBeCloseTo(-0.1, 9);
  });

  it("carregamento 2 é contínuo em tgθ = 0,2", () => {
    const a = tab24(0.2 - 1e-9, 2, "alto")!;
    const b = tab24(0.2, 2, "alto")!;
    expect(a.barlavento).toBeCloseTo(b.barlavento, 6);
    expect(a.sotavento).toBeCloseTo(b.sotavento, 6);
  });

  it("carregamento 2 é nulo a partir de tgθ = 0,3", () => {
    expect(tab24(0.3, 2, "alto")).toBeNull();
    expect(tab24(0.5, 2, "baixo")).toBeNull();
    expect(AVISO_TAB24_CARREG2_NULO).toBe("Carregamento 2 nulo para tgθ ≥ 0,3 (Tab. 24)");
  });

  it("vale de 0 a 0,7 e devolve null fora", () => {
    expect(tab24(0, 1, "alto")).not.toBeNull();
    expect(tab24(0.7, 1, "alto")).not.toBeNull();
    expect(tab24(0.71, 1, "alto")).toBeNull();
    expect(tab24(-0.01, 1, "alto")).toBeNull();
  });
});

describe("sentido", () => {
  it("positivo comprime, negativo levanta", () => {
    expect(sentido(0.94)).toBe("↓ comprime a cobertura");
    expect(sentido(-0.66)).toBe("↑ levanta a cobertura");
  });
  it("zero não carrega", () => {
    expect(sentido(0)).toBe("sem carga");
    expect(sentido(-0)).toBe("sem carga");
  });
});
