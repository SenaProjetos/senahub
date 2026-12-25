/**
 * Terças da cobertura em arco (NBR 6123:2023, 6.2.3; spec do arco §5.3): a envoltória por terça entre todos os casos. Puro.
 *
 * Terças ao longo do arco a partir do arranque de y = 0, em s = 0, e, 2e… e no outro arranque (as posições dos nós do
 * pórtico). Carga (kN/m) = c da parte onde a terça está × q da VEDAÇÃO (classe A, decisão 1 do plano) × distância entre
 * terças ÷ 1000. A terça corre o comprimento a inteiro, então em 0°/180° ela toma todas as faixas da Tab. 16 da sua parte;
 * a terça em cima da divisa de duas partes toma as duas. Sentido: positivo = ↓ (sobrepressão ou caso para baixo),
 * negativo = ↑. `baixo` é a maior carga ↓ (≥ 0) e `cima` a maior ↑ (≤ 0), como nas terças da cobertura isolada.
 *
 * Vão extremo: além disso, a ação local da Tab. 17 (A1 e D1 = −1,8, faixas de 0,1·b nas duas extremidades de a) com o cpi
 * do caso, nos casos 0° e 180°. A ação local nunca entra no pórtico.
 */

import type { CasoArco } from "./casos";
import type { EntradaArco } from "./entrada";
import type { GeometriaArco } from "./geometria";
import { TAB17_LOCAL, type Parte } from "./tabelas";

export type TercaArco = {
  /** Posição ao longo do arco (m), desde o arranque de y = 0. */
  s: number;
  /** A parte onde a terça está, ou as duas da divisa. */
  parte: Parte | [Parte, Parte];
  /** Maior carga ↓ (kN/m, ≥ 0) e maior ↑ (kN/m, ≤ 0) entre os casos. */
  baixo: number;
  cima: number;
  /** O mesmo no vão extremo, com a ação local da Tab. 17 nos casos 0° e 180°. */
  baixoExtremo: number;
  cimaExtremo: number;
  /** Id do caso que dá `baixo` e `cima`; "" quando nenhum caso tem carga nesse sentido. */
  governa: { baixo: string; cima: string };
};

const TOL = 1e-6;

const semMenosZero = (n: number) => n + 0;

/** As partes que contêm s (uma, ou as duas da divisa). */
function partesEm(s: number, g: GeometriaArco): Parte[] {
  return g.partes.filter((p) => s >= p.s0 - TOL && s <= p.s1 + TOL).map((p) => p.parte);
}

export function tercasDoArco(casos: CasoArco[], g: GeometriaArco, e: EntradaArco): TercaArco[] {
  const esp = e.tercasCobertura;
  if (!(esp > 0) || !Number.isFinite(esp)) return [];
  const L = g.comprimentoArco;
  const posicoes: number[] = [0];
  for (let k = 1; k * esp < L - TOL; k++) posicoes.push(k * esp);
  posicoes.push(L);

  return posicoes.map((s) => {
    const partes = partesEm(s, g);
    const terca: TercaArco = {
      s,
      parte: partes.length === 2 ? [partes[0]!, partes[1]!] : partes[0]!,
      baixo: 0,
      cima: 0,
      baixoExtremo: 0,
      cimaExtremo: 0,
      governa: { baixo: "", cima: "" },
    };
    const kNm = (c: number, caso: CasoArco) => semMenosZero((c * caso.qVedacao * esp) / 1000);
    const extremo = (v: number) => {
      terca.baixoExtremo = Math.max(terca.baixoExtremo, v);
      terca.cimaExtremo = Math.min(terca.cimaExtremo, v);
    };
    for (const caso of casos) {
      for (const pano of caso.panos) {
        if (!partes.includes(pano.parte)) continue;
        const v = kNm(pano.c, caso);
        if (v > terca.baixo) {
          terca.baixo = v;
          terca.governa.baixo = caso.id;
        }
        if (v < terca.cima) {
          terca.cima = v;
          terca.governa.cima = caso.id;
        }
        extremo(v);
      }
      if (caso.cpi !== null && (caso.direcao === 0 || caso.direcao === 180)) extremo(kNm(TAB17_LOCAL - caso.cpi, caso));
    }
    return terca;
  });
}
