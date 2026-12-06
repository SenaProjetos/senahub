import { describe, expect, it } from "vitest";
import { modulosDoQr, quadradoDoQr, retangulosDoQr } from "./desenho";

describe("quadradoDoQr", () => {
  it("25 mm centrado no marcador, em pontos", () => {
    const q = quadradoDoQr({ x: 500, y: 300 }, 25);
    expect(q.lado).toBeCloseTo(70.866, 2);
    expect(q.x).toBeCloseTo(464.567, 2);
    expect(q.y).toBeCloseTo(264.567, 2);
  });

  it("MediaBox com origem deslocada (coordenada negativa) continua centrada", () => {
    const q = quadradoDoQr({ x: -1000, y: -50 }, 20);
    expect(q.x + q.lado / 2).toBeCloseTo(-1000, 6);
    expect(q.y + q.lado / 2).toBeCloseTo(-50, 6);
  });
});

describe("modulosDoQr", () => {
  it("matriz quadrada com os três quadrados de posição", () => {
    const m = modulosDoQr("https://exemplo.com/q/7KX2M9PQRT/3");
    const n = m.length;
    expect(n).toBeGreaterThanOrEqual(21);
    for (const linha of m) expect(linha).toHaveLength(n);
    expect(m[0][0]).toBe(true);
    expect(m[0][n - 1]).toBe(true);
    expect(m[n - 1][0]).toBe(true);
    expect(m[n - 1][n - 1]).toBe(false);
  });
});

describe("retangulosDoQr", () => {
  it("tudo dentro do quadrado, com zona branca de 2 módulos", () => {
    const quadrado = { x: 10, y: 20, lado: 100 };
    const m = modulosDoQr("https://exemplo.com/q/7KX2M9PQRT/3");
    const r = retangulosDoQr(m, quadrado);
    const modulo = 100 / (m.length + 4);
    expect(r.length).toBe(m.flat().filter(Boolean).length);
    for (const ret of r) {
      expect(ret.x).toBeGreaterThanOrEqual(10 + 2 * modulo - 1e-9);
      expect(ret.y).toBeGreaterThanOrEqual(20 + 2 * modulo - 1e-9);
      expect(ret.x + ret.w).toBeLessThanOrEqual(110 - 2 * modulo + 1e-9);
      expect(ret.y + ret.h).toBeLessThanOrEqual(120 - 2 * modulo + 1e-9);
    }
    // módulo [0][0] = canto superior esquerdo (y do PDF cresce para cima)
    const primeiro = r[0];
    expect(primeiro.x).toBeCloseTo(10 + 2 * modulo, 9);
    expect(primeiro.y + primeiro.h).toBeCloseTo(120 - 2 * modulo, 9);
  });
});
