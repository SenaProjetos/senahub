/** Leitura de tabelas da NBR 6123:2023 por interpolação. Puro: sem I/O. */

/** Arredonda ruído de ponto flutuante (1e-9) para que valores tabelados voltem limpos. */
function limpar(v: number): number {
  return Math.round(v * 1e9) / 1e9;
}

/**
 * Interpolação linear entre pontos ordenados por x. x fora da faixa lança RangeError (nunca extrapola).
 */
export function interpolarLinear(x: number, pontos: readonly (readonly [number, number])[]): number {
  const primeiro = pontos[0];
  const ultimo = pontos[pontos.length - 1];
  if (!primeiro || !ultimo || x < primeiro[0] || x > ultimo[0]) {
    throw new RangeError(`Valor ${x} fora da faixa tabelada.`);
  }
  for (let i = 0; i < pontos.length; i++) {
    const [x1, y1] = pontos[i]!;
    if (x === x1) return limpar(y1);
    const prox = pontos[i + 1];
    if (prox && x > x1 && x < prox[0]) {
      const [x2, y2] = prox;
      return limpar(y1 + ((x - x1) / (x2 - x1)) * (y2 - y1));
    }
  }
  throw new RangeError(`Valor ${x} fora da faixa tabelada.`);
}

/**
 * cpe médio (decisão 1): entre duas linhas tabeladas vale o mais desfavorável (o mais negativo) das duas; se a
 * célula de um lado está vazia (null), vale a do outro; se as duas estão vazias, não há faixa (null). Em cima de
 * uma linha tabelada vale a própria linha. Fora da faixa, null.
 */
export function piorEntreVizinhos(x: number, pontos: readonly (readonly [number, number | null])[]): number | null {
  for (let i = 0; i < pontos.length; i++) {
    const [x1, v1] = pontos[i]!;
    if (x === x1) return v1;
    const prox = pontos[i + 1];
    if (prox && x > x1 && x < prox[0]) {
      const v2 = prox[1];
      if (v1 === null) return v2;
      if (v2 === null) return v1;
      return Math.min(v1, v2);
    }
  }
  return null;
}
