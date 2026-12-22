/**
 * Força de atrito do vento no galpão (NBR 6123:2023, 6.1.5). Puro.
 *
 * Só conta quando o vento corre ao longo de uma superfície comprida: ℓ2/h > 4 ou ℓ2/ℓ1 > 4. Com ℓ1 a dimensão em planta
 * perpendicular ao vento e ℓ2 a paralela, a força é Ct·q·(ℓ1 + 2h)·(ℓ2 − 4·min(h, ℓ1)), repartida em telhado
 * (Ct·q·ℓ1·(…)) e paredes (Ct·q·2h·(…)). Mesma conta do edifício (`edificio.ts`). 0° e 180°: vento ao longo de a
 * (ℓ1 = b, ℓ2 = a); 90° e 270°: ao longo de b (ℓ1 = a, ℓ2 = b).
 *
 * A altura h é a da norma (seção 3): até o topo da platibanda ou o nível do beiral.
 * - Duas águas: o pé-direito `g.h` (beiral).
 * - Calha central: o topo da platibanda, h + h'p = `g.H`.
 * - Uma água: o beiral baixo `g.h` e o alto `g.H` são ambos "beiral"; cada parcela (telhado, paredes) usa o h que dá a
 *   MAIOR força e o total é a soma das duas parcelas máximas. A exigência (ℓ2/h > 4) é decidida com o menor h, o mais
 *   exigente.
 */

import type { Direcao } from "../../tipos";
import type { Cobertura, GeometriaGalpao } from "./entrada";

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
  cobertura: Cobertura,
  direcoes: Direcao[] = [0, 90],
): AtritoDaDirecao[] {
  // h da norma (veja o cabeçalho) e os h candidatos a cada parcela.
  const hExige = cobertura === "calha_central" ? g.H : g.h;
  const candidatos = cobertura === "uma_agua" ? [g.h, g.H] : [hExige];
  return direcoes.map((direcao) => {
    const aoLongoDeA = direcao === 0 || direcao === 180;
    const l1 = aoLongoDeA ? g.b : g.a;
    const l2 = aoLongoDeA ? g.a : g.b;
    const exige = l2 / hExige > 4 || l2 / l1 > 4;
    if (!exige) return { direcao, l1, l2, exige, telhado: 0, paredes: 0, total: 0 };
    const util = (h: number) => Math.max(0, l2 - 4 * Math.min(h, l1));
    const telhado = Math.max(...candidatos.map((h) => (ct * q * l1 * util(h)) / 1000));
    const paredes = Math.max(...candidatos.map((h) => (ct * q * 2 * h * util(h)) / 1000));
    return { direcao, l1, l2, exige, telhado, paredes, total: telhado + paredes };
  });
}
