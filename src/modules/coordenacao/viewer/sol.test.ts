import { describe, expect, it } from "vitest";
import {
  diasDeReferencia,
  direcaoDoSol,
  forcaDoSol,
  grausDoAnguloComposto,
  instanteDe,
  ladrilhoDe,
  latLonDoLadrilho,
  posicaoDoSol,
  rotuloDaHora,
} from "@/modules/coordenacao/viewer/sol";

describe("posicaoDoSol", () => {
  it("equinócio no equador ao meio-dia solar: sol quase a pino", () => {
    const p = posicaoDoSol(new Date(Date.UTC(2026, 2, 20, 12, 7)), 0, 0);
    expect(p.elevacao).toBeGreaterThan(88);
  });

  it("equinócio no equador às 6h: nascendo a leste", () => {
    const p = posicaoDoSol(new Date(Date.UTC(2026, 2, 20, 6, 7)), 0, 0);
    expect(Math.abs(p.elevacao)).toBeLessThan(3);
    expect(p.azimute).toBeGreaterThan(85);
    expect(p.azimute).toBeLessThan(95);
  });

  it("São Paulo, solstício de inverno ao meio-dia: sol ao norte, uns 43° de altura", () => {
    // 21/06/2026 12h20 em Brasília (15h20 UTC), perto do meio-dia solar em São Paulo.
    const p = posicaoDoSol(new Date(Date.UTC(2026, 5, 21, 15, 20)), -23.55, -46.63);
    expect(p.elevacao).toBeGreaterThan(41);
    expect(p.elevacao).toBeLessThan(45);
    expect(p.azimute < 10 || p.azimute > 350).toBe(true);
  });

  it("São Paulo, solstício de verão ao meio-dia: quase a pino, um pouco ao sul", () => {
    const p = posicaoDoSol(new Date(Date.UTC(2026, 11, 21, 15, 10)), -23.55, -46.63);
    expect(p.elevacao).toBeGreaterThan(85);
  });

  it("de madrugada o sol está abaixo do horizonte", () => {
    expect(posicaoDoSol(new Date(Date.UTC(2026, 5, 21, 6, 0)), -23.55, -46.63).elevacao).toBeLessThan(0);
  });
});

describe("direcaoDoSol", () => {
  it("norte do projeto alinhado: azimute 0 aponta para +Y, 90 para +X", () => {
    const n = direcaoDoSol({ azimute: 0, elevacao: 0 }, 0);
    expect(n[0]).toBeCloseTo(0);
    expect(n[1]).toBeCloseTo(1);
    const l = direcaoDoSol({ azimute: 90, elevacao: 0 }, 0);
    expect(l[0]).toBeCloseTo(1);
    expect(l[1]).toBeCloseTo(0);
  });
  it("o norte girado 90° no horário leva o sol do norte para +X do modelo", () => {
    const d = direcaoDoSol({ azimute: 0, elevacao: 0 }, 90);
    expect(d[0]).toBeCloseTo(1);
    expect(d[1]).toBeCloseTo(0);
  });
  it("a pino aponta para cima e é unitário", () => {
    const d = direcaoDoSol({ azimute: 123, elevacao: 90 }, 37);
    expect(d[2]).toBeCloseTo(1);
    expect(Math.hypot(...d)).toBeCloseTo(1);
  });
});

describe("forcaDoSol", () => {
  it("zero à noite, cheia acima de 10°, suave no meio", () => {
    expect(forcaDoSol(-5)).toBe(0);
    expect(forcaDoSol(0)).toBe(0);
    expect(forcaDoSol(30)).toBe(1);
    expect(forcaDoSol(5)).toBeCloseTo(0.5);
  });
});

describe("hora e dia", () => {
  it("instante no fuso de Brasília", () => {
    expect(instanteDe("2026-06-21", 12.5)?.toISOString()).toBe("2026-06-21T15:30:00.000Z");
    expect(instanteDe("21/06/2026", 12)).toBeNull();
  });
  it("rótulo da hora", () => {
    expect(rotuloDaHora(13.5)).toBe("13:30");
    expect(rotuloDaHora(6)).toBe("06:00");
    expect(rotuloDaHora(17.75)).toBe("17:45");
  });
  it("solstícios do hemisfério sul", () => {
    expect(diasDeReferencia(2026)).toEqual({ verao: "2026-12-21", inverno: "2026-06-21" });
  });
});

describe("grausDoAnguloComposto", () => {
  it("graus, minutos, segundos e milionésimos (sinal em todos)", () => {
    expect(grausDoAnguloComposto([-23, -33, -0, -0])).toBeCloseTo(-23.55);
    expect(grausDoAnguloComposto([46, 37, 48])).toBeCloseTo(46.63);
  });
  it("valor que não é ângulo composto vira null", () => {
    expect(grausDoAnguloComposto(null)).toBeNull();
    expect(grausDoAnguloComposto([1, 2])).toBeNull();
    expect(grausDoAnguloComposto(["a", 1, 2])).toBeNull();
    expect(grausDoAnguloComposto([500, 0, 0])).toBeNull();
  });
});

describe("mapa (Web Mercator)", () => {
  it("ida e volta pelo ladrilho", () => {
    const t = ladrilhoDe(-22.9, -43.2333, 15);
    const p = latLonDoLadrilho(t.x, t.y, 15);
    expect(p.latitude).toBeCloseTo(-22.9, 6);
    expect(p.longitude).toBeCloseTo(-43.2333, 6);
  });
  it("zoom 0: o mundo num ladrilho; Greenwich no meio", () => {
    expect(ladrilhoDe(0, 0, 0)).toEqual({ x: 0.5, y: 0.5 });
    expect(ladrilhoDe(0, 180, 1).x).toBe(2);
  });
});
