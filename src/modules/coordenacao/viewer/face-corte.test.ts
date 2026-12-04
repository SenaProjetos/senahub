import { describe, expect, it } from "vitest";
import { geometriaDaFace } from "@/modules/coordenacao/viewer/face-corte";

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
