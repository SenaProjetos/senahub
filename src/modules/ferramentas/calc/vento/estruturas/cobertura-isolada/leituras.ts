/**
 * Leituras de tabela da cobertura isolada (NBR 6123:2023, spec da fase 3 §3.2). Puro.
 * - Método 1 (Tabelas 24/25): nenhuma; as tabelas são fórmula contínua.
 * - Método 2 (edificação fechada sem paredes): as leituras do galpão sem a Tabela 6, e, quando o método vem de θ fora da
 *   Tab. 24/25 com h dentro do campo, a extensão de norma (`cob.tg007` abaixo do campo, `cob.tg.acima` acima), com o motivo
 *   por extenso no `texto` — o mesmo aviso que o resultado já traz, que `avisosSemLeituras` tira de quem mostra.
 */

import { fmtFixo } from "../../../../memoria";
import { leiturasDoGalpao } from "../galpao/leituras";
import { geometriaGalpao } from "../galpao/geometria";
import { juntarLeituras, type Leitura } from "../leituras";
import type { EntradaCobertura } from "./entrada";
import { CAMPO_TG, metodoDaCobertura, metodoPorThetaFora } from "./metodo";
import { paraGalpao } from "./para-galpao";
import { problemasDaCobertura } from "./regras";

export function leiturasDaCobertura(e: EntradaCobertura): Leitura[] {
  if (problemasDaCobertura(e).length > 0) return [];
  const metodo = metodoDaCobertura(e);
  if (metodo.tipo === "tabelas") return [];
  const galpao = paraGalpao(e);
  const extensao: Leitura[] = [];
  if (metodoPorThetaFora(metodo)) {
    const campo = CAMPO_TG[e.cobertura];
    const tg = Math.tan((geometriaGalpao(galpao).theta * Math.PI) / 180);
    const abaixo = tg < campo.min;
    extensao.push({
      chave: abaixo ? "cob.tg007" : "cob.tg.acima",
      tabela: `Tab. ${campo.tabela}`,
      tipo: "extensao",
      grandeza: "Método da cobertura isolada (7.2.1)",
      entrada: `tgθ = ${fmtFixo(tg, 3)}`,
      base: `Tab. ${campo.tabela}: ${fmtFixo(campo.min, 2)} ≤ tgθ ≤ ${fmtFixo(campo.max, 2)}`,
      resultado: "como edificação fechada (método 2)",
      texto: metodo.motivo,
    });
  }
  return juntarLeituras(leiturasDoGalpao(galpao, { semParedes: true }), extensao);
}
