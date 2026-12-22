/**
 * Lista de números digitada numa linha (alturas de corte, valores de cpi informados) — **pura**, sem Zod: roda no
 * editor. Separada por ponto e vírgula ou espaço, porque a vírgula é a decimal; aceita o "−" tipográfico.
 */

import { lerNumeroBR } from "../cargas-demanda/numero-br";

/** Os números da linha; `[]` quando vazia e `null` quando algum pedaço não é número (a tela não grava). */
export function lerLista(texto: string): number[] | null {
  const pedacos = texto
    .replace(/−/g, "-")
    .split(/[;\s]+/)
    .filter((p) => p !== "");
  const numeros: number[] = [];
  for (const p of pedacos) {
    const n = lerNumeroBR(p);
    if (n === null || n === undefined) return null;
    numeros.push(n);
  }
  return numeros;
}

/** A lista de volta ao texto: vírgula decimal, separada por "; ". */
export function textoDaLista(numeros: readonly number[]): string {
  return numeros.map((n) => String(n).replace(".", ",")).join("; ");
}
