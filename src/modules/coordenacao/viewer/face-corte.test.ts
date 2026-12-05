import { describe, expect, it } from "vitest";
import { faceDosDoisLados, geometriaDaFace } from "@/modules/coordenacao/viewer/face-corte";

/** Buffer de tamanho fixo como o do fragments, com `pontos` preenchidos. */
function buffer(pontos: number[][], capacidade = 10): Float32Array {
  const b = new Float32Array(capacidade * 3);
  pontos.forEach((p, i) => b.set(p, i * 3));
  return b;
}

// Quadrado 1×1 no plano y=0: 4 arestas = 8 pontos (pares), 2 triângulos.
const QUADRADO = [
  [0, 0, 0], [1, 0, 0],
  [1, 0, 0], [1, 0, 1],
  [1, 0, 1], [0, 0, 1],
  [0, 0, 1], [0, 0, 0],
];

describe("geometriaDaFace", () => {
  it("recorta só os pontos válidos e mantém os triângulos", () => {
    const g = geometriaDaFace({ buffer: buffer(QUADRADO), index: 8, fillsIndices: [0, 1, 3, 1, 3, 5] });
    expect(g).not.toBeNull();
    expect(g!.posicoes.length).toBe(24);
    expect(g!.pontosDasLinhas).toBe(8);
    expect([...g!.triangulos]).toEqual([0, 1, 3, 1, 3, 5]);
  });

  it("nada cortado = null", () => {
    expect(geometriaDaFace({ buffer: buffer([]), index: 0, fillsIndices: [] })).toBeNull();
  });

  it("triângulo que aponta para fora do trecho válido é descartado inteiro", () => {
    const g = geometriaDaFace({ buffer: buffer(QUADRADO), index: 8, fillsIndices: [0, 1, 3, 1, 3, 9, 2, 4] });
    expect([...g!.triangulos]).toEqual([0, 1, 3]);
  });

  it("ponto solto no fim (index ímpar) não vira linha; index além do buffer é limitado", () => {
    const g = geometriaDaFace({ buffer: buffer(QUADRADO, 8), index: 11, fillsIndices: [] });
    expect(g!.posicoes.length).toBe(24);
    expect(g!.pontosDasLinhas).toBe(8);
    const impar = geometriaDaFace({ buffer: buffer(QUADRADO), index: 7, fillsIndices: [] });
    expect(impar!.pontosDasLinhas).toBe(6);
  });

  it("contorno sem polígono fechado: linhas sem preenchimento", () => {
    const g = geometriaDaFace({ buffer: buffer(QUADRADO.slice(0, 4)), index: 4, fillsIndices: [] });
    expect(g!.triangulos.length).toBe(0);
    expect(g!.pontosDasLinhas).toBe(4);
  });
});

/** Normal do triângulo (a, b, c) pela ordem dos pontos — a frente no WebGL. */
function normalDaOrdem(p: Float32Array, a: number, b: number, c: number): number[] {
  const v = (i: number) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
  const [pa, pb, pc] = [v(a), v(b), v(c)];
  const ab = pb.map((x, i) => x - pa[i]);
  const ac = pc.map((x, i) => x - pa[i]);
  return [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
}

describe("faceDosDoisLados", () => {
  // Dois triângulos no plano y=0, um em cada sentido (o fragments não garante o sentido).
  const posicoes = Float32Array.from([0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1]);
  const triangulos = Uint32Array.from([0, 1, 2, 0, 3, 2]);

  it("duplica os pontos sem mexer na ordem dos primeiros (o contorno continua valendo)", () => {
    const f = faceDosDoisLados(posicoes, triangulos, [0, 1, 0]);
    expect(f.posicoes.length).toBe(posicoes.length * 2);
    expect(Array.from(f.posicoes.slice(0, posicoes.length))).toEqual(Array.from(posicoes));
    expect(Array.from(f.posicoes.slice(posicoes.length))).toEqual(Array.from(posicoes));
  });

  it("a primeira metade olha para a normal dada e a segunda para o lado oposto, nos pontos e na ordem", () => {
    const f = faceDosDoisLados(posicoes, triangulos, [0, 1, 0]);
    expect(Array.from(f.normais.slice(0, 3))).toEqual([0, 1, 0]);
    expect(Array.from(f.normais.slice(12, 15))).toEqual([-0, -1, -0]);
    expect(f.triangulos.length).toBe(12);
    for (let t = 0; t < 6; t += 3) {
      const n = normalDaOrdem(f.posicoes, f.triangulos[t], f.triangulos[t + 1], f.triangulos[t + 2]);
      expect(n[1]).toBeGreaterThan(0);
      expect(Math.max(f.triangulos[t], f.triangulos[t + 1], f.triangulos[t + 2])).toBeLessThan(4);
    }
    for (let t = 6; t < 12; t += 3) {
      const n = normalDaOrdem(f.posicoes, f.triangulos[t], f.triangulos[t + 1], f.triangulos[t + 2]);
      expect(n[1]).toBeLessThan(0);
      expect(Math.min(f.triangulos[t], f.triangulos[t + 1], f.triangulos[t + 2])).toBeGreaterThanOrEqual(4);
    }
  });

  it("sem triângulo (só contorno) devolve a face vazia", () => {
    const f = faceDosDoisLados(posicoes, new Uint32Array(0), [0, 0, 1]);
    expect(f.triangulos.length).toBe(0);
  });
});
