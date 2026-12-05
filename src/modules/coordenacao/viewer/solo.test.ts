import { describe, expect, it } from "vitest";
import {
  FOLGA_ABAIXO_M,
  SOLO_PADRAO,
  chaveDoSolo,
  cotaDigitada,
  lerSoloGuardado,
  planoDoSolo,
} from "@/modules/coordenacao/viewer/solo";

describe("lerSoloGuardado", () => {
  it("lê o que foi guardado", () => {
    expect(lerSoloGuardado(JSON.stringify({ ligado: true, cota: -1.2 }))).toEqual({ ligado: true, cota: -1.2 });
  });
  it("inválido volta ao padrão; cota fora dos limites é limitada", () => {
    expect(lerSoloGuardado(null)).toEqual(SOLO_PADRAO);
    expect(lerSoloGuardado("{quebrado")).toEqual(SOLO_PADRAO);
    expect(lerSoloGuardado(JSON.stringify({ ligado: "sim", cota: "x" }))).toEqual({ ligado: false, cota: 0 });
    expect(lerSoloGuardado(JSON.stringify({ ligado: true, cota: 99999 })).cota).toBe(2000);
  });
  it("chave por projeto", () => {
    expect(chaveDoSolo("p1")).toBe("senahub:viewer-solo:p1");
  });
});

describe("cotaDigitada", () => {
  it("aceita vírgula e sinal", () => {
    expect(cotaDigitada("-1,50")).toBe(-1.5);
    expect(cotaDigitada("2.25")).toBe(2.25);
  });
  it("vazio, texto ou fora dos limites: null", () => {
    expect(cotaDigitada("")).toBeNull();
    expect(cotaDigitada("abc")).toBeNull();
    expect(cotaDigitada("5000")).toBeNull();
  });
});

describe("planoDoSolo", () => {
  it("na cota do IFC mais a base do viewer, um pouco abaixo", () => {
    const p = planoDoSolo(1, { min: [0, 0, -10], max: [20, 6, 0] }, [100, 3, -50]);
    expect(p.centro[1]).toBeCloseTo(4 - FOLGA_ABAIXO_M);
    expect(p.centro[0]).toBe(10);
    expect(p.centro[2]).toBe(-5);
    expect(p.lado).toBe(60);
  });
  it("modelo grande: três vezes o maior lado", () => {
    expect(planoDoSolo(0, { min: [0, 0, 0], max: [100, 1, 40] }, null).lado).toBe(300);
  });
});
