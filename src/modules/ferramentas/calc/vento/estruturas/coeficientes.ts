/**
 * Tabelas 6 a 9 e o cpi de abertura dominante da NBR 6123:2023, com a leitura delas (interpolação, notas, campo de
 * validade). Puro: sem I/O. Cada função devolve null fora do campo da norma e nunca extrapola.
 *
 * Os valores foram transcritos das páginas renderizadas da norma (Tab. 6 = pág. 20 impressa, Tab. 7 = 21, Tab. 8 = 22,
 * Tab. 9 = 23, cpi 6.3.2 = 43–44). Confira sempre na página, não no texto extraído.
 */

import { interpolarLinear, piorEntreVizinhos } from "./interpolar";

/** Faixas de h/b da Tabela 6 e da Tabela 7. */
export type FaixaHb = "ate_meio" | "ate_1_5" | "ate_6";

/** h/b ≤ 1/2, 1/2 < h/b ≤ 3/2 e 3/2 < h/b ≤ 6. Acima de 6 a norma não tem valor (null). */
export function faixaHb(hb: number): FaixaHb | null {
  if (hb <= 0.5) return "ate_meio";
  if (hb <= 1.5) return "ate_1_5";
  if (hb <= 6) return "ate_6";
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela 6 — paredes de edificações de planta retangular
// ---------------------------------------------------------------------------------------------------------------

/** [A1B1, A2B2, C, D, A, B, C1D1, C2D2, cpeMedio]; linhas: faixa de h/b × (a/b 1–3/2 | 2–4). */
const TAB6: Record<FaixaHb, { curta: readonly number[]; longa: readonly number[] }> = {
  ate_meio: {
    curta: [-0.8, -0.5, 0.7, -0.4, 0.7, -0.4, -0.8, -0.4, -0.9],
    longa: [-0.8, -0.4, 0.7, -0.3, 0.7, -0.5, -0.9, -0.5, -1.0],
  },
  ate_1_5: {
    curta: [-0.9, -0.5, 0.7, -0.5, 0.7, -0.5, -0.9, -0.5, -1.1],
    longa: [-0.9, -0.4, 0.7, -0.3, 0.7, -0.6, -0.9, -0.5, -1.1],
  },
  ate_6: {
    curta: [-1.0, -0.6, 0.8, -0.6, 0.8, -0.6, -1.0, -0.6, -1.2],
    longa: [-1.0, -0.5, 0.8, -0.3, 0.8, -0.6, -1.0, -0.6, -1.2],
  },
};

export type CeParedes = {
  a0: { A1B1: number; A2B2: number; A3B3: number; C: number; D: number };
  a90: { A: number; B: number; C1D1: number; C2D2: number };
  cpeMedio: number;
};

/**
 * Tabela 6. a ≥ b é garantido pelo chamador. a/b de 1 a 3/2 usa a linha curta; de 3/2 a 2 interpola entre as duas
 * linhas (Nota 2); de 2 a 4 usa a longa; acima de 4 também usa a longa (o aviso é do chamador). A3B3 pela Nota 3:
 * interpola entre A2B2 em a/b = 1 e −0,2 em a/b ≥ 2.
 */
export function ceParedes(hb: number, ab: number): CeParedes | null {
  const faixa = faixaHb(hb);
  if (faixa === null || ab < 1) return null;
  const { curta, longa } = TAB6[faixa];
  let v: number[];
  if (ab <= 1.5) v = [...curta];
  else if (ab >= 2) v = [...longa];
  else v = curta.map((c, i) => interpolarLinear(ab, [[1.5, c], [2, longa[i]!]]));
  const a2b2EmAb1 = curta[1]!;
  const a3b3 = ab >= 2 ? -0.2 : interpolarLinear(ab, [[1, a2b2EmAb1], [2, -0.2]]);
  return {
    a0: { A1B1: v[0]!, A2B2: v[1]!, A3B3: a3b3, C: v[2]!, D: v[3]! },
    a90: { A: v[4]!, B: v[5]!, C1D1: v[6]!, C2D2: v[7]! },
    cpeMedio: v[8]!,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela 7 — telhados de duas águas
// ---------------------------------------------------------------------------------------------------------------

/** θ: [EFI, GHJ, EG, FH, oitão, cantoBeiral, beiral, cumeeira]; null = célula vazia ou "—". */
type LinhaT7 = readonly (number | null)[];
const TAB7: Record<FaixaHb, Record<number, LinhaT7>> = {
  ate_meio: {
    0: [-0.8, -0.4, -0.8, -0.4, -2.0, -2.0, -2.0, null],
    5: [-0.9, -0.4, -0.8, -0.4, -1.4, -1.2, -1.2, -1.0],
    10: [-1.2, -0.4, -0.8, -0.6, -1.4, -1.4, null, -1.2],
    15: [-1.0, -0.4, -0.8, -0.6, -1.4, -1.2, null, -1.2],
    20: [-0.4, -0.4, -0.7, -0.6, -1.0, null, null, -1.2],
    30: [0, -0.4, -0.7, -0.6, -0.8, null, null, -1.1],
    45: [0.3, -0.5, -0.7, -0.6, null, null, null, -1.1],
    60: [0.7, -0.6, -0.7, -0.6, null, null, null, -1.1],
  },
  ate_1_5: {
    0: [-0.8, -0.6, -1.0, -0.6, -2.0, -2.0, -2.0, null],
    5: [-0.9, -0.6, -0.9, -0.6, -2.0, -2.0, -1.5, -1.0],
    10: [-1.1, -0.6, -0.8, -0.6, -2.0, -2.0, -1.5, -1.2],
    15: [-1.0, -0.6, -0.8, -0.6, -1.8, -1.5, -1.5, -1.2],
    20: [-0.7, -0.5, -0.8, -0.6, -1.5, -1.5, -1.5, -1.0],
    30: [-0.2, -0.5, -0.8, -0.8, -1.0, null, null, -1.0],
    45: [0.2, -0.5, -0.8, -0.8, null, null, null, null],
    60: [0.6, -0.5, -0.8, -0.8, null, null, null, null],
  },
  ate_6: {
    0: [-0.8, -0.6, -0.9, -0.7, -2.0, -2.0, -2.0, null],
    5: [-0.8, -0.6, -0.8, -0.8, -2.0, -2.0, -1.5, -1.0],
    10: [-0.8, -0.6, -0.8, -0.8, -2.0, -2.0, -1.5, -1.2],
    15: [-0.8, -0.6, -0.8, -0.8, -1.8, -1.8, -1.5, -1.2],
    20: [-0.8, -0.6, -0.8, -0.8, -1.5, -1.5, -1.5, -1.2],
    30: [-1.0, -0.5, -0.8, -0.7, -1.5, null, null, null],
    40: [-0.2, -0.5, -0.8, -0.7, -1.0, null, null, null],
    50: [0.2, -0.5, -0.8, -0.7, null, null, null, null],
    60: [0.5, -0.5, -0.8, -0.7, null, null, null, null],
  },
};

/** θ das linhas da Tabela 7 na faixa de h/b, em ordem (para quem descreve a leitura). h/b > 6: null. */
export function linhasTab7(hb: number): number[] | null {
  const faixa = faixaHb(hb);
  return faixa === null ? null : Object.keys(TAB7[faixa]).map(Number).sort((a, b) => a - b);
}

export type CeDuasAguas = {
  a90: { EFI: number; GHJ: number };
  a0: { EG: number; FH: number; IJ: number };
  cpeMedio: { oitao: number | null; cantoBeiral: number | null; beiral: number | null; cumeeira: number | null };
};

/** Pontos [θ, valor] de uma coluna da Tabela 7, na ordem dos θ. */
function colunaT7(linhas: Record<number, LinhaT7>, coluna: number): [number, number | null][] {
  return Object.keys(linhas)
    .map(Number)
    .sort((a, b) => a - b)
    .map((t) => [t, linhas[t]![coluna] ?? null] as [number, number | null]);
}

/** Ce de uma coluna sem células vazias (as colunas de Ce nunca têm). */
function ceNaColuna(linhas: Record<number, LinhaT7>, coluna: number, theta: number): number {
  const pontos = colunaT7(linhas, coluna).map(([t, v]) => [t, v as number] as [number, number]);
  return interpolarLinear(theta, pontos);
}

/**
 * Tabela 7. Ce interpola em θ (0 a 60°); cpe médio é o mais desfavorável entre as duas linhas vizinhas (decisão 1).
 * `a0.IJ` pela Nota 3: entre FH (a/b = 1) e −0,2 (a/b ≥ 2). θ fora de 0–60° ou h/b > 6: null.
 */
export function ceDuasAguas(hb: number, thetaGraus: number, ab: number): CeDuasAguas | null {
  const faixa = faixaHb(hb);
  if (faixa === null || ab < 1 || thetaGraus < 0 || thetaGraus > 60) return null;
  const linhas = TAB7[faixa];
  const fh = ceNaColuna(linhas, 3, thetaGraus);
  const ij = ab >= 2 ? -0.2 : interpolarLinear(ab, [[1, fh], [2, -0.2]]);
  const cpe = (c: number) => piorEntreVizinhos(thetaGraus, colunaT7(linhas, c));
  return {
    a90: { EFI: ceNaColuna(linhas, 0, thetaGraus), GHJ: ceNaColuna(linhas, 1, thetaGraus) },
    a0: { EG: ceNaColuna(linhas, 2, thetaGraus), FH: fh, IJ: ij },
    cpeMedio: { oitao: cpe(4), cantoBeiral: cpe(5), beiral: cpe(6), cumeeira: cpe(7) },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela 8 — telhados de uma água
// ---------------------------------------------------------------------------------------------------------------

/** θ: [90 HI, 90 LJ, 45 H, 45 L, 0 HLa, 0 HLb, −45 H, −45 L, −90 HI, −90 LJ]. */
const TAB8_CE: Record<number, readonly number[]> = {
  5: [-1.0, -0.5, -1.0, -0.9, -1.0, -0.5, -0.9, -1.0, -0.5, -1.0],
  10: [-1.0, -0.5, -1.0, -0.8, -1.0, -0.5, -0.8, -1.0, -0.4, -1.0],
  15: [-0.9, -0.5, -1.0, -0.7, -1.0, -0.5, -0.6, -1.0, -0.3, -1.0],
  20: [-0.8, -0.5, -1.0, -0.6, -0.9, -0.5, -0.5, -1.0, -0.2, -1.0],
  25: [-0.7, -0.5, -1.0, -0.6, -0.8, -0.5, -0.3, -0.9, -0.1, -0.9],
  30: [-0.5, -0.5, -1.0, -0.6, -0.8, -0.5, -0.1, -0.6, 0, -0.6],
};

/** θ: cpe médio [H1, H2, L1, L2, He, Le]. */
const TAB8_CPE: Record<number, readonly number[]> = {
  5: [-2.0, -1.5, -2.0, -1.5, -2.0, -2.0],
  10: [-2.0, -1.5, -2.0, -1.5, -2.0, -2.0],
  15: [-1.8, -0.9, -1.8, -1.4, -2.0, -2.0],
  20: [-1.8, -0.8, -1.8, -1.4, -2.0, -2.0],
  25: [-1.8, -0.7, -0.9, -0.9, -2.0, -2.0],
  30: [-1.8, -0.5, -0.5, -0.5, -2.0, -2.0],
};

/** θ das linhas da Tabela 8, em ordem. */
export const LINHAS_TAB8: readonly number[] = Object.keys(TAB8_CE).map(Number).sort((a, b) => a - b);

export type CeUmaAgua = {
  a90: { HI: number; LJ: number };
  a45: { H: number; L: number };
  a0: { HLa: number; HLb: number; IJ: number };
  am45: { H: number; L: number };
  am90: { HI: number; LJ: number };
  cpeMedio: { H1: number | null; H2: number | null; L1: number | null; L2: number | null; He: number | null; Le: number | null };
};

function pontosT8(tabela: Record<number, readonly number[]>, coluna: number): [number, number][] {
  return Object.keys(tabela)
    .map(Number)
    .sort((a, b) => a - b)
    .map((t) => [t, tabela[t]![coluna]!] as [number, number]);
}

/**
 * Tabela 8. θ de 5 a 30° (Ce interpola em θ; cpe médio pelo pior dos vizinhos); fora disso, null (θ < 5° pela
 * Tabela 7 é com o chamador). `a0.IJ` pela Nota 1: entre o valor de "H e L ᵃ" (a/b = 1) e −0,2 (a/b ≥ 2).
 */
export function ceUmaAgua(thetaGraus: number, ab: number): CeUmaAgua | null {
  if (thetaGraus < 5 || thetaGraus > 30 || ab < 1) return null;
  const ce = (c: number) => interpolarLinear(thetaGraus, pontosT8(TAB8_CE, c));
  const cpe = (c: number) => piorEntreVizinhos(thetaGraus, pontosT8(TAB8_CPE, c));
  const hla = ce(4);
  const ij = ab >= 2 ? -0.2 : interpolarLinear(ab, [[1, hla], [2, -0.2]]);
  return {
    a90: { HI: ce(0), LJ: ce(1) },
    a45: { H: ce(2), L: ce(3) },
    a0: { HLa: hla, HLb: ce(5), IJ: ij },
    am45: { H: ce(6), L: ce(7) },
    am90: { HI: ce(8), LJ: ce(9) },
    cpeMedio: { H1: cpe(0), H2: cpe(1), L1: cpe(2), L2: cpe(3), He: cpe(4), Le: cpe(5) },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela 9 — calha central (h/b = 0,5)
// ---------------------------------------------------------------------------------------------------------------

/** a/b: faixa de h'p/h → [EF, GH, EG, FH]. */
const TAB9: Record<1 | 2, { ate_0_05: readonly number[]; de_0_1_a_0_2: readonly number[] }> = {
  1: { ate_0_05: [-0.6, -0.2, -0.7, -0.1], de_0_1_a_0_2: [-0.7, -0.4, -0.7, -0.3] },
  2: { ate_0_05: [-0.8, -0.3, -0.4, 0.2], de_0_1_a_0_2: [-0.8, -0.5, -0.5, 0.2] },
};

export type CeCalhaCentral = { a90: { EF: number; GH: number }; a0: { EG: number; FH: number } };

/**
 * Tabela 9, Ce por zona. h'p/h até 0,05 usa a linha "até 0,05"; de 0,05 a 0,2 a linha "0,1 a 0,2"; acima de 0,2,
 * null. a/b de 1 a 2 interpola; fora disso, null. A validade de h/b é do chamador.
 */
export function ceCalhaCentral(ab: number, hpSobreH: number): CeCalhaCentral | null {
  if (ab < 1 || ab > 2 || hpSobreH < 0 || hpSobreH > 0.2) return null;
  const linha = hpSobreH <= 0.05 ? "ate_0_05" : "de_0_1_a_0_2";
  const v = (i: number) => interpolarLinear(ab, [[1, TAB9[1][linha][i]!], [2, TAB9[2][linha][i]!]]);
  return { a90: { EF: v(0), GH: v(1) }, a0: { EG: v(2), FH: v(3) } };
}

export type LocaisCalhaCentral = { beiral: { ate: "y" | "a/4" | "a/2"; cpe: number }[]; empena: number };

/**
 * Tabela 9, cpe médio das figuras (ações locais): trechos ao longo do beiral, a partir da empena de barlavento, e o
 * valor da faixa de empena. Cada chave é a/b | θ | coluna da figura (limite de h'p/h).
 */
const TAB9_LOCAIS: Record<string, LocaisCalhaCentral> = {
  "1|-10|0.10": { beiral: [{ ate: "a/2", cpe: -1.4 }], empena: -1.2 },
  "1|-15|0.05": { beiral: [{ ate: "a/2", cpe: -1.2 }], empena: -1.0 },
  "1|-15|0.10": { beiral: [{ ate: "a/2", cpe: -1.0 }], empena: -0.8 },
  "2|-10|0.10": { beiral: [{ ate: "y", cpe: -1.8 }, { ate: "a/4", cpe: -1.5 }, { ate: "a/2", cpe: -1.0 }], empena: -1.2 },
  "2|-10|0.20": { beiral: [{ ate: "a/4", cpe: -1.2 }, { ate: "a/2", cpe: -0.8 }], empena: -1.2 },
  "2|-15|0.10": { beiral: [{ ate: "y", cpe: -1.8 }, { ate: "a/4", cpe: -1.5 }, { ate: "a/2", cpe: -0.8 }], empena: -1.2 },
  "2|-15|0.20": { beiral: [{ ate: "a/4", cpe: -1.2 }, { ate: "a/2", cpe: -0.8 }], empena: -1.0 },
};

/** Colunas (limites de h'p/h) com figura, por a/b e θ. As demais combinações até 0,2 são "sem ações locais". */
const COLUNAS_LOCAIS: Record<string, readonly number[]> = {
  "1|-10": [0.1],
  "1|-15": [0.05, 0.1],
  "2|-10": [0.1, 0.2],
  "2|-15": [0.1, 0.2],
};

/**
 * Ações locais da calha central. θ entre −10° e −15°: a figura do θ mais próximo (empate: −15°). a/b entre 1 e 2:
 * usa a/b = 2 (decisão 9). h'p/h entre as colunas: a de cima. "Sem ações locais" (a figura não traz valor) e fora do
 * campo (θ fora de −15…−10, a/b fora de 1–2, h'p/h > 0,2) devolvem null.
 */
export function locaisCalhaCentral(ab: number, thetaGraus: number, hpSobreH: number): LocaisCalhaCentral | null {
  if (ab < 1 || ab > 2 || thetaGraus < -15 || thetaGraus > -10 || hpSobreH < 0 || hpSobreH > 0.2) return null;
  const abFigura = ab === 1 ? 1 : 2;
  const thetaFigura = thetaGraus <= -12.5 ? -15 : -10;
  const chave = `${abFigura}|${thetaFigura}`;
  const limite = COLUNAS_LOCAIS[chave]!.find((l) => hpSobreH <= l);
  if (limite === undefined) return null;
  return TAB9_LOCAIS[`${chave}|${limite.toFixed(2)}`] ?? null;
}

// ---------------------------------------------------------------------------------------------------------------
// cpi — abertura dominante a barlavento (6.3.2)
// ---------------------------------------------------------------------------------------------------------------

/** [proporção da área da abertura dominante / área das demais, cpi]; de 6 em diante vale 0,8. */
const CPI_BARLAVENTO: readonly (readonly [number, number])[] = [[1, 0.1], [1.5, 0.3], [2, 0.5], [3, 0.6], [6, 0.8]];

/** Proporções tabeladas do cpi de abertura dominante a barlavento, em ordem. */
export const PROPORCOES_CPI_BARLAVENTO: readonly number[] = CPI_BARLAVENTO.map(([p]) => p);

/** cpi com abertura dominante em face de barlavento, interpolado na proporção das áreas. Proporção < 1: null. */
export function cpiAberturaBarlavento(proporcao: number): number | null {
  if (proporcao < 1) return null;
  if (proporcao >= 6) return 0.8;
  return interpolarLinear(proporcao, CPI_BARLAVENTO);
}
