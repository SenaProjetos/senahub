import type { Resumo } from "./tipos";

/** Média, mediana e quantidade (spec §5.7, R32): as três sempre juntas. PURO. */
export function resumoEstatistico(valores: readonly number[]): Resumo {
  const n = valores.length;
  if (n === 0) return { media: null, mediana: null, n: 0 };
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(n / 2);
  const mediana = n % 2 === 1 ? ordenados[meio] : (ordenados[meio - 1] + ordenados[meio]) / 2;
  return { media: valores.reduce((s, v) => s + v, 0) / n, mediana, n };
}
