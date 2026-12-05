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

export type FaceDosDoisLados = {
  /** Os pontos da face duas vezes: a primeira metade olha para `normal`, a segunda para o lado oposto. */
  posicoes: Float32Array;
  normais: Float32Array;
  triangulos: Uint32Array;
};

/**
 * A face com os dois lados de verdade: cada triângulo uma vez virado para `normal` e outra para o lado oposto, cada
 * lado com a sua normal. O material só desenha a frente, então de qualquer lado a pessoa vê exatamente uma camada —
 * e o buffer de normais do nível Alta (que desenha tudo com um material de frente) enxerga a face e lê uma normal
 * certa. O fragments não garante o sentido dos triângulos; aqui ele é acertado um a um pela normal do plano.
 * Os primeiros pontos continuam na mesma ordem, então o contorno (pares de pontos no começo) segue valendo.
 */
export function faceDosDoisLados(
  posicoes: Float32Array,
  triangulos: Uint32Array,
  normal: readonly [number, number, number],
): FaceDosDoisLados {
  const pontos = posicoes.length / 3;
  const [nx, ny, nz] = normal;
  const dobro = new Float32Array(posicoes.length * 2);
  dobro.set(posicoes, 0);
  dobro.set(posicoes, posicoes.length);
  const normais = new Float32Array(posicoes.length * 2);
  for (let i = 0; i < pontos; i++) {
    normais.set([nx, ny, nz], i * 3);
    normais.set([-nx, -ny, -nz], (pontos + i) * 3);
  }
  const tris = new Uint32Array(triangulos.length * 2);
  for (let t = 0; t + 2 < triangulos.length; t += 3) {
    let a = triangulos[t];
    let b = triangulos[t + 1];
    const c = triangulos[t + 2];
    // Sentido anti-horário visto de `normal` (a regra de frente do WebGL): o produto vetorial aponta para ela.
    const abx = posicoes[b * 3] - posicoes[a * 3];
    const aby = posicoes[b * 3 + 1] - posicoes[a * 3 + 1];
    const abz = posicoes[b * 3 + 2] - posicoes[a * 3 + 2];
    const acx = posicoes[c * 3] - posicoes[a * 3];
    const acy = posicoes[c * 3 + 1] - posicoes[a * 3 + 1];
    const acz = posicoes[c * 3 + 2] - posicoes[a * 3 + 2];
    const sentido = (aby * acz - abz * acy) * nx + (abz * acx - abx * acz) * ny + (abx * acy - aby * acx) * nz;
    if (sentido < 0) [a, b] = [b, a];
    tris.set([a, b, c], t);
    // O verso: mesmo triângulo ao contrário, nos pontos da segunda metade.
    tris.set([pontos + b, pontos + a, pontos + c], triangulos.length + t);
  }
  return { posicoes: dobro, normais, triangulos: tris };
}
