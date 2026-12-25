/**
 * Pórtico da cobertura em arco (NBR 6123:2023, 6.2.3; spec do arco §5.5): carga em cada uma das seis cordas, grupos de
 * pórticos de mesma carga, envoltória por corda e forças nos nós das terças ao longo do arco. Puro: sem I/O. As colunas do
 * fechado não estão aqui (são as paredes do galpão).
 *
 * Em cada corda, a carga normal w (kN/m por metro de corda, constante) = ∫ pressão dos panos da parte na faixa de influência
 * do pórtico [de, ate] ÷ 1000, isto é, a média ponderada pela largura × largura. Positivo = sobrepressão (no caso para baixo,
 * ↓ comprime): empurra a corda para dentro. Componentes por metro de corda, com φ da parte (normal externa, positivo
 * para +Y): Fh = −w·sen φ (positivo = +Y, o sentido do vento 90°) e Fv = w·cos φ (positivo = para baixo).
 */

import type { PosicaoPortico } from "../galpao/porticos";
import type { CasoArco } from "./casos";
import type { GeometriaArco, ParteGeo } from "./geometria";
import type { Parte } from "./tabelas";

/** As seis cordas do arco. */
export type BarraArco = Parte;

/** Carga de uma corda (kN/m por metro de corda): normal `w` e as componentes `fh` (+Y) e `fv` (↓). */
export type CargaArco = { parte: Parte; w: number; fh: number; fv: number };

/** Nó de terça ao longo do arco: `s` (m, desde o arranque de y = 0); forças em kN. */
export type NoArco = { s: number; kN: number; fh: number; fv: number };

const EPS = 1e-9;

/** Tolerância (m) das posições ao longo do arco: a mesma para os nós e as terças, que precisam coincidir. */
export const TOL_ARCO = 1e-6;

/**
 * Posições ao longo do arco a cada `esp` desde o arranque de y = 0: s = 0, esp, 2·esp… e o outro arranque (s = L). Uma posição
 * a menos de `TOL_ARCO` de L não entra (o arranque já está). Nós e terças usam esta lista.
 */
export function posicoesAoLongoDoArco(L: number, esp: number): number[] {
  const posicoes: number[] = [0];
  for (let k = 1; k * esp < L - TOL_ARCO; k++) posicoes.push(k * esp);
  posicoes.push(L);
  return posicoes;
}

const semMenosZero = (n: number) => n + 0;

const componentes = (w: number, phi: number) => ({ fh: semMenosZero(-w * Math.sin(phi)), fv: semMenosZero(w * Math.cos(phi)) });

/** Carga em cada corda de um pórtico: ∫ pressão na faixa [de, ate] ÷ 1000. Corda sem pano na faixa não sai. */
export function cargasDoPorticoArco(caso: CasoArco, p: PosicaoPortico, g: GeometriaArco): CargaArco[] {
  const de = Math.max(0, p.de);
  const ate = Math.min(g.a, p.ate);
  const saida: CargaArco[] = [];
  for (const parte of g.partes) {
    let integral = 0;
    let tocou = false;
    for (const pano of caso.panos) {
      if (pano.parte !== parte.parte) continue;
      const ov = Math.min(ate, pano.x1) - Math.max(de, pano.x0);
      if (ov <= EPS) continue;
      integral += pano.pressao * ov;
      tocou = true;
    }
    if (!tocou) continue;
    const w = semMenosZero(integral / 1000);
    saida.push({ parte: parte.parte, w, ...componentes(w, parte.phi) });
  }
  return saida;
}

/** Arredonda a 0,001 sem −0 (chave de comparação, a mesma do galpão). */
const r3 = (n: number) => (Math.round(n * 1000) / 1000 + 0).toFixed(3);

const chaveDasCargas = (cargas: CargaArco[]) => cargas.map((c) => `${c.parte}:${r3(c.w)}`).join("|");

/**
 * Grupos de pórticos de um caso: a regra do galpão (mesma carga em todas as cordas, a 0,001 kN/m), com a largura de
 * influência também na chave, para `largura` valer para todo o grupo. `porticos` são índices (base 0) em `posicoes`, na
 * ordem do primeiro pórtico de cada grupo; `cargas` e `largura` são as do primeiro.
 */
export function gruposDePorticosArco(
  caso: CasoArco,
  posicoes: PosicaoPortico[],
  g: GeometriaArco,
): { porticos: number[]; largura: number; cargas: CargaArco[] }[] {
  const grupos = new Map<string, { porticos: number[]; largura: number; cargas: CargaArco[] }>();
  posicoes.forEach((p, i) => {
    const cargas = cargasDoPorticoArco(caso, p, g);
    const chave = `${r3(p.largura)}#${chaveDasCargas(cargas)}`;
    const existente = grupos.get(chave);
    if (existente) existente.porticos.push(i);
    else grupos.set(chave, { porticos: [i], largura: p.largura, cargas });
  });
  return [...grupos.values()];
}

/** Envoltória por corda: o maior e o menor w (kN/m) entre todos os casos e pórticos, na ordem das partes. */
export function envoltoriaArco(
  casos: CasoArco[],
  posicoes: PosicaoPortico[],
  g: GeometriaArco,
): { parte: Parte; max: number; min: number }[] {
  const mapa = new Map<Parte, { parte: Parte; max: number; min: number }>();
  for (const caso of casos) {
    for (const p of posicoes) {
      for (const c of cargasDoPorticoArco(caso, p, g)) {
        const atual = mapa.get(c.parte);
        if (!atual) mapa.set(c.parte, { parte: c.parte, max: c.w, min: c.w });
        else {
          atual.max = Math.max(atual.max, c.w);
          atual.min = Math.min(atual.min, c.w);
        }
      }
    }
  }
  return [...mapa.values()].sort((m, n) => m.parte - n.parte);
}

/**
 * Forças nos nós das terças ao longo do arco (decisão 4 do plano): nós em s = 0, e, 2e… e no outro arranque (s =
 * comprimento do arco). Cada nó leva a integral da carga normal na sua faixa de influência (meio caminho até os vizinhos);
 * a carga de uma parte, w × corda, é distribuída uniformemente ao longo do arco da parte (s0 a s1), então a soma dos nós
 * é Σ w × corda. Fh e Fv são a soma vetorial dos pedaços, cada pedaço com o φ da sua parte. Espaçamento não positivo: [].
 */
export function nosDoArco(cargas: CargaArco[], g: GeometriaArco, espTercas: number): NoArco[] {
  if (!(espTercas > 0) || !Number.isFinite(espTercas)) return [];
  const L = g.comprimentoArco;
  const nos = posicoesAoLongoDoArco(L, espTercas);

  const porParte = new Map<Parte, ParteGeo>(g.partes.map((p) => [p.parte, p]));
  return nos.map((s, i) => {
    const lo = i > 0 ? (nos[i - 1]! + s) / 2 : 0;
    const hi = i < nos.length - 1 ? (s + nos[i + 1]!) / 2 : L;
    const no: NoArco = { s, kN: 0, fh: 0, fv: 0 };
    for (const c of cargas) {
      const parte = porParte.get(c.parte)!;
      const ov = Math.min(hi, parte.s1) - Math.max(lo, parte.s0);
      if (ov <= 0) continue;
      const corda = (parte.corda * ov) / (parte.s1 - parte.s0);
      no.kN += c.w * corda;
      no.fh += c.fh * corda;
      no.fv += c.fv * corda;
    }
    return no;
  });
}
