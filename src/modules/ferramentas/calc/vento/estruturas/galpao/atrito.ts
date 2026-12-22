/**
 * Força de atrito do vento no galpão (NBR 6123:2023, 6.1.5). Puro.
 *
 * Só conta quando o vento corre ao longo de uma superfície comprida: ℓ2/h > 4 ou ℓ2/ℓ1 > 4. Com ℓ1 a dimensão em planta
 * perpendicular ao vento e ℓ2 a paralela, a força é Ct·q·(ℓ1 + 2h)·(ℓ2 − 4·min(h, ℓ1)), repartida em telhado
 * (Ct·q·ℓ1·(…)) e paredes (Ct·q·2h·(…)). Mesma conta do edifício (`edificio.ts`). O h é o pé-direito `g.h` (na uma água,
 * o do beiral baixo; na calha central, o do beiral). 0° e 180°: vento ao longo de a (ℓ1 = b, ℓ2 = a); 90° e 270°: ao
 * longo de b (ℓ1 = a, ℓ2 = b).
 */

import type { Direcao } from "../../tipos";
import type { GeometriaGalpao } from "./entrada";

export type AtritoDaDirecao = {
  direcao: Direcao;
  l1: number;
  l2: number;
  /** ℓ2/h > 4 ou ℓ2/ℓ1 > 4: o atrito entra na análise. Sem isso as três forças saem zeradas. */
  exige: boolean;
  /** Força no telhado (kN). */
  telhado: number;
  /** Força nas duas paredes paralelas ao vento (kN). */
  paredes: number;
  /** telhado + paredes (kN). */
  total: number;
};

/**
 * Atrito por direção. `q` (N/m²) vem de quem chama, que sabe qual é o q da direção; sem `direcoes` saem 0° e 90°
 * (180° e 270° têm a mesma geometria: chame de novo com o q delas).
 */
export function atrito(
  g: GeometriaGalpao,
  q: number,
  ct: number,
  direcoes: Direcao[] = [0, 90],
): AtritoDaDirecao[] {
  return direcoes.map((direcao) => {
    const aoLongoDeA = direcao === 0 || direcao === 180;
    const l1 = aoLongoDeA ? g.b : g.a;
    const l2 = aoLongoDeA ? g.a : g.b;
    const exige = l2 / g.h > 4 || l2 / l1 > 4;
    if (!exige) return { direcao, l1, l2, exige, telhado: 0, paredes: 0, total: 0 };
    const util = Math.max(0, l2 - 4 * Math.min(g.h, l1));
    const telhado = (ct * q * l1 * util) / 1000;
    const paredes = (ct * q * 2 * g.h * util) / 1000;
    return { direcao, l1, l2, exige, telhado, paredes, total: telhado + paredes };
  });
}
