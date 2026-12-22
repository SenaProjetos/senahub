/**
 * Pórticos transversais do galpão (NBR 6123:2023): posição e faixa de influência de cada pórtico, carga em kN/m por
 * barra (colunas e águas), grupos de pórticos de mesma carga, envoltória por barra e forças nos nós das terças. Puro.
 *
 * A carga vem das pressões das ZONAS (q da estrutura principal), nunca das ações locais (essas são da vedação, da telha
 * e da terça). Só as colunas (paredes longas `parede_y0`/`parede_yb`) e as águas carregam o pórtico; as empenas
 * carregam o travamento do oitão, não os pórticos transversais, e ficam de fora.
 *
 * Convenção de sinais (4.2.4): positivo = sobrepressão (empurra a superfície), negativo = sucção.
 *
 * Eixos das barras, medidos a partir do apoio na coluna:
 * - coluna: `z`, do chão ao topo da parede (h; na uma água, H no lado alto);
 * - água: projeção em `y` desde o topo da coluna. `agua_1` parte de y = 0; `agua_2` parte de y = b e anda para o meio.
 *   Na uma água só existe `agua_1` (do beiral alto, y = 0, ao baixo, y = b). O comprimento inclinado é a projeção
 *   dividida por cosθ; a carga em kN/m é por metro de barra (a pressão é normal à água).
 */

import type { CasoCarga } from "./casos";
import type { Cobertura, GeometriaGalpao } from "./entrada";
import type { Superficie } from "./zonas";

export type Barra = "coluna_y0" | "coluna_yb" | "agua_1" | "agua_2";

/** Carga uniforme `kNm` (kN/m) entre `de` e `ate` (m, no eixo da barra). */
export type TrechoDeCarga = { de: number; ate: number; kNm: number };

export type CargaBarra = { barra: Barra; trechos: TrechoDeCarga[] };

/**
 * Um pórtico: `x` é a posição, `largura` a largura de influência (metade do vão de cada lado) e `de`..`ate` a faixa
 * de influência em x (fecha o comprimento sem buraco, também com vão desigual no fim).
 */
export type PosicaoPortico = { x: number; largura: number; de: number; ate: number };

export type NoDoPortico = {
  barra: Barra;
  /** Coluna: z (m). Água: distância ao longo do comprimento inclinado desde a coluna (m). */
  posicao: number;
  /** Força concentrada (kN), perpendicular à superfície, positiva = sobrepressão. */
  kN: number;
};

const EPS = 1e-9;
const RAD = Math.PI / 180;

const SUPERFICIE: Record<Barra, Superficie> = {
  coluna_y0: "parede_y0",
  coluna_yb: "parede_yb",
  agua_1: "agua_1",
  agua_2: "agua_2",
};

const barrasDa = (cobertura: Cobertura): Barra[] =>
  cobertura === "uma_agua"
    ? ["coluna_y0", "coluna_yb", "agua_1"]
    : ["coluna_y0", "coluna_yb", "agua_1", "agua_2"];

/** Pórticos em 0, s, 2s… e um em a se o último vão sobrar; a largura é a metade do vão de cada lado. */
export function posicoesDosPorticos(a: number, s: number): PosicaoPortico[] {
  if (!(a > 0) || !(s > 0) || !Number.isFinite(a) || !Number.isFinite(s)) return [];
  const xs = [0];
  for (let k = 1; k * s < a - EPS; k++) xs.push(k * s);
  xs.push(a);
  return xs.map((x, i) => {
    const de = i === 0 ? 0 : (xs[i - 1]! + x) / 2;
    const ate = i === xs.length - 1 ? a : (x + xs[i + 1]!) / 2;
    return { x, largura: ate - de, de, ate };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Carga por barra
// ---------------------------------------------------------------------------------------------------------------

/** Junta trechos vizinhos de mesma carga. */
function juntarTrechos(trechos: TrechoDeCarga[]): TrechoDeCarga[] {
  const saida: TrechoDeCarga[] = [];
  for (const t of trechos) {
    const ultimo = saida[saida.length - 1];
    if (ultimo && Math.abs(ultimo.ate - t.de) < EPS && Math.abs(ultimo.kNm - t.kNm) < EPS) ultimo.ate = t.ate;
    else saida.push({ ...t });
  }
  return saida;
}

/** kN/m de uma barra: integral da pressão das zonas da superfície na faixa [de, ate] em x, por trecho do eixo da barra. */
function trechosDaBarra(caso: CasoCarga, barra: Barra, de: number, ate: number, g: GeometriaGalpao): TrechoDeCarga[] {
  const invertida = barra === "agua_2";
  const partes: TrechoDeCarga[] = [];
  for (const z of caso.zonas) {
    if (z.superficie !== SUPERFICIE[barra]) continue;
    const ov = Math.min(ate, z.ret.u1) - Math.max(de, z.ret.u0);
    if (ov <= EPS) continue;
    partes.push({
      de: invertida ? g.b - z.ret.v1 : z.ret.v0,
      ate: invertida ? g.b - z.ret.v0 : z.ret.v1,
      kNm: (z.pressao * ov) / 1000,
    });
  }
  if (partes.length === 0) return [];
  const cortes = [...new Set(partes.flatMap((p) => [p.de, p.ate]))].sort((m, n) => m - n);
  const trechos: TrechoDeCarga[] = [];
  for (let i = 0; i + 1 < cortes.length; i++) {
    const t0 = cortes[i]!;
    const t1 = cortes[i + 1]!;
    if (t1 - t0 <= EPS) continue;
    const meio = (t0 + t1) / 2;
    const cobrem = partes.filter((p) => p.de <= meio && meio <= p.ate);
    if (cobrem.length === 0) continue;
    trechos.push({ de: t0, ate: t1, kNm: cobrem.reduce((s, p) => s + p.kNm, 0) });
  }
  return juntarTrechos(trechos);
}

/**
 * Carga (kN/m) em cada barra de um pórtico: ∫ pressão na faixa de influência ÷ 1000. Sem `faixa`, a faixa é centrada
 * em `x` com a `largura` dada; na extremidade (x = 0 ou x = a) ela fica toda para dentro, e sempre é recortada em
 * [0, a]. Um pórtico entre duas zonas recebe a média ponderada pela largura. Para pórticos de vão desigual use a
 * `faixa` exata de `posicoesDosPorticos`. Barra sem zona (fora da tabela) não sai.
 */
export function cargasDoPortico(
  caso: CasoCarga,
  x: number,
  largura: number,
  g: GeometriaGalpao,
  cobertura: Cobertura,
  faixa?: { de: number; ate: number },
): CargaBarra[] {
  let de: number;
  let ate: number;
  if (faixa) {
    de = faixa.de;
    ate = faixa.ate;
  } else if (x <= EPS) {
    de = 0;
    ate = largura;
  } else if (x >= g.a - EPS) {
    de = g.a - largura;
    ate = g.a;
  } else {
    de = x - largura / 2;
    ate = x + largura / 2;
  }
  de = Math.max(0, de);
  ate = Math.min(g.a, ate);
  const saida: CargaBarra[] = [];
  for (const barra of barrasDa(cobertura)) {
    const trechos = trechosDaBarra(caso, barra, de, ate, g);
    if (trechos.length > 0) saida.push({ barra, trechos });
  }
  return saida;
}

const cargasDaPosicao = (caso: CasoCarga, p: PosicaoPortico, g: GeometriaGalpao, cobertura: Cobertura) =>
  cargasDoPortico(caso, p.x, p.largura, g, cobertura, { de: p.de, ate: p.ate });

// ---------------------------------------------------------------------------------------------------------------
// Grupos e envoltória
// ---------------------------------------------------------------------------------------------------------------

/** Arredonda a 0,001 sem -0 (chave de comparação). */
const r3 = (n: number) => (Math.round(n * 1000) / 1000 + 0).toFixed(3);

const chaveDasCargas = (cargas: CargaBarra[]) =>
  cargas
    .map((c) => `${c.barra}:${c.trechos.map((t) => `${r3(t.de)}-${r3(t.ate)}=${r3(t.kNm)}`).join(",")}`)
    .join("|");

/**
 * Grupos de pórticos de um caso (decisão 4): pórticos com a mesma carga em todas as barras (arredondada a 0,001 kN/m).
 * `porticos` são índices (base 0) em `posicoes`; a ordem dos grupos é a do primeiro pórtico de cada um, e `cargas` é a
 * carga do primeiro.
 */
export function gruposDePorticos(
  caso: CasoCarga,
  posicoes: PosicaoPortico[],
  g: GeometriaGalpao,
  cobertura: Cobertura,
): { porticos: number[]; cargas: CargaBarra[] }[] {
  const grupos = new Map<string, { porticos: number[]; cargas: CargaBarra[] }>();
  posicoes.forEach((p, i) => {
    const cargas = cargasDaPosicao(caso, p, g, cobertura);
    const chave = chaveDasCargas(cargas);
    const existente = grupos.get(chave);
    if (existente) existente.porticos.push(i);
    else grupos.set(chave, { porticos: [i], cargas });
  });
  return [...grupos.values()];
}

/** Envoltória por barra: o maior e o menor kN/m entre todos os pórticos, trechos e casos (a linha à parte da spec). */
export function envoltoriaDasBarras(
  casos: CasoCarga[],
  posicoes: PosicaoPortico[],
  g: GeometriaGalpao,
  cobertura: Cobertura,
): { barra: Barra; max: number; min: number }[] {
  const mapa = new Map<Barra, { barra: Barra; max: number; min: number }>();
  for (const caso of casos) {
    for (const p of posicoes) {
      for (const c of cargasDaPosicao(caso, p, g, cobertura)) {
        for (const t of c.trechos) {
          const atual = mapa.get(c.barra);
          if (!atual) mapa.set(c.barra, { barra: c.barra, max: t.kNm, min: t.kNm });
          else {
            atual.max = Math.max(atual.max, t.kNm);
            atual.min = Math.min(atual.min, t.kNm);
          }
        }
      }
    }
  }
  return [...mapa.values()];
}

// ---------------------------------------------------------------------------------------------------------------
// Nós
// ---------------------------------------------------------------------------------------------------------------

const integral = (trechos: TrechoDeCarga[], lo: number, hi: number) =>
  trechos.reduce((s, t) => s + t.kNm * Math.max(0, Math.min(hi, t.ate) - Math.max(lo, t.de)), 0);

/**
 * Forças nos nós de um pórtico: carga linear × comprimento de influência (faixa até o meio do caminho para os nós
 * vizinhos), perpendicular à superfície.
 * - Coluna: nós nas longarinas z = e, 2e… e no topo da parede; a base não é nó (a meia faixa de baixo vai direto para o
 *   apoio e não entra aqui).
 * - Água: nós no beiral (posição 0), nas terças e na cumeeira (ou na calha), ao longo do comprimento inclinado; a soma
 *   dos nós é a carga inteira da água.
 * `espTercaCob` é a distância entre terças ao longo da água; `espTercaFech`, entre longarinas da coluna. Espaçamento
 * não positivo ou barra sem carga: sem nós dessa barra.
 */
export function nosDoPortico(
  cargas: CargaBarra[],
  g: GeometriaGalpao,
  espTercaCob: number,
  espTercaFech: number,
): NoDoPortico[] {
  const inclinacao = 1 / Math.cos(g.theta * RAD);
  const saida: NoDoPortico[] = [];
  for (const carga of cargas) {
    const coluna = carga.barra.startsWith("coluna");
    const esp = coluna ? espTercaFech : espTercaCob;
    if (!(esp > 0) || carga.trechos.length === 0) continue;
    const trechos = coluna ? carga.trechos : carga.trechos.map((t) => ({ ...t, de: t.de * inclinacao, ate: t.ate * inclinacao }));
    const comprimento = trechos[trechos.length - 1]!.ate;
    const nos: number[] = coluna ? [] : [0];
    for (let k = 1; k * esp < comprimento - EPS; k++) nos.push(k * esp);
    nos.push(comprimento);
    nos.forEach((posicao, i) => {
      const baixo = i > 0 ? (nos[i - 1]! + posicao) / 2 : coluna ? Math.max(0, posicao - esp / 2) : 0;
      const alto = i < nos.length - 1 ? (posicao + nos[i + 1]!) / 2 : comprimento;
      saida.push({ barra: carga.barra, posicao, kN: integral(trechos, baixo, alto) });
    });
  }
  return saida;
}
