/**
 * Nomes e frases da cobertura isolada comuns à memória (`memoria.ts`) e à tela da calculadora: o tipo de cobertura, a
 * tabela do método 1, as bordas e os tipos de aba, o título de um caso do método 1 e o cartão "Método". Puro, sem Zod.
 */

import type { BordaAba, TipoAba } from "./complementos";
import type { CoberturaIsolada } from "./entrada";
import type { Metodo } from "./metodo";
import type { CasoTabela } from "./metodo-tabelas";

/** Em minúsculas, para o meio da frase ("cobertura isolada de duas águas"). */
export const ROTULO_COBERTURA_ISOLADA: Record<CoberturaIsolada, string> = { duas_aguas: "duas águas", uma_agua: "uma água" };

/** Tabela do método 1 (7.2.1). */
export const TABELA_METODO_1: Record<CoberturaIsolada, string> = { uma_agua: "Tabela 24", duas_aguas: "Tabela 25" };

export const ROTULO_BORDA_ABA: Record<BordaAba, string> = {
  y0: "Longitudinal y = 0",
  yb: "Longitudinal y = b",
  x0: "Transversal x = 0",
  xa: "Transversal x = a",
};

export const ROTULO_TIPO_ABA: Record<TipoAba, string> = {
  perpendicular_barlavento: "Perpendicular ao vento, a barlavento",
  perpendicular_sotavento: "Perpendicular ao vento, a sotavento",
  paralela: "Paralela ao vento (a meia altura)",
};

/** "Vento a 90°, carregamento 1". */
export const tituloDoCaso = (c: Pick<CasoTabela, "direcao" | "carregamento">) =>
  `Vento a ${c.direcao}°, carregamento ${c.carregamento}`;

const pontoFinal = (t: string) => (t.endsWith(".") ? t : `${t}.`);

/** As três linhas do cartão "Método" (spec §8): método, motivo e casos de carga. */
export function linhasDoMetodo(cobertura: CoberturaIsolada, metodo: Metodo): [string, string, string] {
  const motivo = `Motivo: ${pontoFinal(metodo.motivo)}`;
  if (metodo.tipo === "tabelas") {
    return [
      `Método: ${TABELA_METODO_1[cobertura]} da cobertura isolada de ${ROTULO_COBERTURA_ISOLADA[cobertura]} (7.2.1).`,
      motivo,
      "Casos: 90° e 270° (perpendiculares à geratriz) × carregamentos 1 e 2, cada um independente; 0° e 180° (paralelos " +
        "à geratriz) só têm o atrito (7.2.2).",
    ];
  }
  return [
    "Método: edificação fechada com cpi de obstrução (7.2.1).",
    motivo,
    "Casos: 90°/270° e 0°/180° × cpi +0,8 (obstrução na borda de sotavento) e −0,3 (obstrução na borda de " +
      "barlavento), cada um independente; a cobertura inteira recebe os dois casos, a favor da segurança.",
  ];
}
