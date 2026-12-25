/**
 * Itens do arco fora dos pórticos (NBR 6123:2023; spec do arco §5.3 e §5.4): telhas e o atrito do aberto. Puro. Pressões
 * em N/m², forças em N. As abas do aberto e o atrito do fechado são as peças da cobertura isolada (`abas`) e do galpão
 * (`paredesDoArco`).
 */

import type { AtritoCobertura } from "../cobertura-isolada/calcular";
import { atrito722, vedacoes } from "../cobertura-isolada/complementos";
import type { PosicaoPortico } from "../galpao/porticos";
import type { CasoArco } from "./casos";
import { TAB17_LOCAL } from "./tabelas";

/** Pressões nas telhas (N/m², com sinal): o geral e a sucção do vão extremo (Tab. 17 com o cpi). */
export type TelhasArco = { geral: { pressao: number; succao: number }; extremo: { succao: number } };

/**
 * Telhas: geral = o maior e o menor c·qVedacao dos panos entre os casos; vão extremo = a sucção geral ou a ação local da
 * Tab. 17 (−1,8 − cpi) nos casos 0° e 180°, a mais severa. No aberto entra também o ±2,0 de 7.2.6 com o MAIOR q da vedação
 * entre as direções (como na cobertura isolada).
 */
export function telhasDoArco(casos: CasoArco[], aberto: boolean, qVedacaoMax: number): TelhasArco {
  let pressao = 0;
  let succao = 0;
  let local = 0;
  for (const caso of casos) {
    for (const pano of caso.panos) {
      const p = pano.c * caso.qVedacao;
      pressao = Math.max(pressao, p);
      succao = Math.min(succao, p);
    }
    if (caso.cpi !== null && (caso.direcao === 0 || caso.direcao === 180)) {
      local = Math.min(local, (TAB17_LOCAL - caso.cpi) * caso.qVedacao);
    }
  }
  if (aberto) {
    const v = vedacoes(qVedacaoMax);
    pressao = Math.max(pressao, v.pressao);
    succao = Math.min(succao, v.succao);
  }
  return { geral: { pressao, succao }, extremo: { succao: Math.min(succao, local) } };
}

/**
 * Atrito do aberto (7.2.2, D11): vento paralelo à geratriz (0° e 180°), Ft = 0,5·q·a·b com o q da estrutura da direção, e a
 * parte de cada pórtico pela largura de influência (`atrito722`).
 */
export function atritoDoAberto(
  qEstrutura: Record<0 | 180, number>,
  a: number,
  b: number,
  posicoes: PosicaoPortico[],
): AtritoCobertura[] {
  return ([0, 180] as const).map((direcao) => ({ direcao, q: qEstrutura[direcao], ...atrito722(qEstrutura[direcao], a, b, posicoes) }));
}
