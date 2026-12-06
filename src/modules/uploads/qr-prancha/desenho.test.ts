import { describe, expect, it } from "vitest";
import { caminhoDoQr, modulosDoQr, quadradoDoQr } from "./desenho";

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

describe("caminhoDoQr", () => {
  it("um subcaminho por trecho escuro da linha, com a zona branca, em coordenadas do topo", () => {
    const m = [
      [true, true, false],
      [false, false, false],
      [true, false, true],
    ];
    expect(caminhoDoQr(m, 7)).toBe("M2 2h2v1h-2Z M2 4h1v1h-1Z M4 4h1v1h-1Z");
  });

  it("QR real: só caminhos fechados, nenhum número inválido", () => {
    const c = caminhoDoQr(modulosDoQr("https://exemplo.com/q/7KX2M9PQRT/3"), 70.866);
    expect(c).toMatch(/^M/);
    expect(c).not.toMatch(/NaN|Infinity/);
  });
});
