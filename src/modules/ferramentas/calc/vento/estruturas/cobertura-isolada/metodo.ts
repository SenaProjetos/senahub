/**
 * Escolha do método da cobertura isolada (NBR 6123:2023, 7.2.1). Dentro do campo (h ≥ 0,5·ℓ2, tgθ dentro da tabela e
 * sem obstrução) vale a Tabela 24 (uma água) ou 25 (duas águas); fora dele ou com obstrução, a cobertura é calculada
 * como edificação fechada com cpi de obstrução. Quando mais de um motivo se aplica, vale um só, nesta ordem: obstrução,
 * h < 0,5·ℓ2, θ fora da tabela. Puro.
 */

import { fmtNum } from "../../../../memoria";
import { geometriaGalpao } from "../galpao/geometria";
import type { EntradaCobertura } from "./entrada";
import { paraGalpao } from "./para-galpao";

export type Metodo = { tipo: "tabelas" | "galpao"; motivo: string; avisos: string[] };

const EPS = 1e-9;

/** Campo de tgθ de cada tabela (7.2.1). */
export const CAMPO_TG = {
  uma_agua: { min: 0, max: 0.7, tabela: 24 },
  duas_aguas: { min: 0.07, max: 0.6, tabela: 25 },
} as const;

/**
 * O método 2 vem de θ fora da Tab. 24/25 com h dentro do campo: uma extensão da norma (decisão do dono 3 da fase 2), que
 * vira aviso no resultado e leitura `extensao` (`leiturasDaCobertura`).
 */
export const metodoPorThetaFora = (m: Metodo) => m.tipo === "galpao" && m.motivo.startsWith("θ fora da Tab.");

export function metodoDaCobertura(e: EntradaCobertura): Metodo {
  const g = geometriaGalpao(paraGalpao(e));
  const tg = Math.tan((g.theta * Math.PI) / 180);
  const meio = 0.5 * e.b;
  const campo = CAMPO_TG[e.cobertura];

  if (e.obstrucao) {
    return { tipo: "galpao", motivo: "pode haver obstrução sob ou junto à cobertura (7.2.1)", avisos: [] };
  }
  if (e.h < meio - EPS) {
    return {
      tipo: "galpao",
      motivo: `h = ${fmtNum(e.h)} m < 0,5·ℓ2 = ${fmtNum(meio)} m — fora do campo das Tabelas 24 e 25 (7.2.1)`,
      avisos: [],
    };
  }
  if (tg < campo.min - EPS || tg > campo.max + EPS) {
    return {
      tipo: "galpao",
      motivo: `θ fora da Tab. ${campo.tabela}: calculado como edificação fechada (7.2.1), extensão a favor da segurança — confira`,
      avisos: [],
    };
  }
  return {
    tipo: "tabelas",
    motivo: `h = ${fmtNum(e.h)} m ≥ 0,5·ℓ2 = ${fmtNum(meio)} m e tgθ = ${fmtNum(tg, 3)} dentro do campo da Tabela ${campo.tabela}`,
    avisos: [],
  };
}
