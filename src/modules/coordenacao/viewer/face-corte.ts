/**
 * Face cortada (a "tampa" do plano de corte): o fragments devolve, por modelo, as linhas onde o plano cruza os
 * elementos (pares de pontos num buffer de tamanho fixo, `index` = quantos pontos valem) e os triângulos que
 * preenchem os contornos fechados (`fillsIndices`, índices de ponto nesse mesmo buffer). Aqui só se recorta o que
 * vale — o buffer vem com 600 mil posições, quase todas zero. Puro, sem three.
 */

export type SecaoBruta = { buffer: Float32Array; index: number; fillsIndices: readonly number[] };

export type GeometriaDaFace = {
  /** xyz por ponto, no espaço do modelo. */
  posicoes: Float32Array;
  /** Triângulos do preenchimento (vazio = só contorno, sem polígono fechado). */
  triangulos: Uint32Array;
  /** Quantos pontos formam as linhas do contorno (pares). */
  pontosDasLinhas: number;
};

/** Null = o plano não cruza nada que se veja. */
export function geometriaDaFace(secao: SecaoBruta): GeometriaDaFace | null {
  const capacidade = Math.floor(secao.buffer.length / 3);
  const pontos = Math.min(Math.max(0, Math.floor(secao.index)), capacidade);
  const pontosDasLinhas = pontos - (pontos % 2);
  if (pontosDasLinhas === 0) return null;

  // Triângulo com índice fora do trecho válido (buffer cheio, contorno cortado no meio) sai inteiro.
  const validos: number[] = [];
  const f = secao.fillsIndices;
  for (let i = 0; i + 2 < f.length; i += 3) {
    const a = f[i];
    const b = f[i + 1];
    const c = f[i + 2];
    if (a < pontos && b < pontos && c < pontos && a >= 0 && b >= 0 && c >= 0) validos.push(a, b, c);
  }

  return {
    posicoes: secao.buffer.slice(0, pontos * 3),
    triangulos: Uint32Array.from(validos),
    pontosDasLinhas,
  };
}
