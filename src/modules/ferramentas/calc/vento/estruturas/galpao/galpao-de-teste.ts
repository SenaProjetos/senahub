/**
 * Entrada de teste do galpão (só os testes importam): o galpão do memorial de referência — duas águas, 40 × 30 m,
 * pé-direito 6 m, θ = 8°, grupo S3 "3" (S3 = 1,00, o do memorial: q = 510,3 N/m²). Puro: só dados.
 */

import type { EntradaGalpao } from "./entrada";

const PLANO = { tipo: "plano" } as const;

export function galpaoDeReferencia(sobre: Partial<EntradaGalpao> = {}): EntradaGalpao {
  return {
    v0: 30,
    s1: { 0: PLANO, 90: PLANO, 180: PLANO, 270: PLANO },
    categoria: "II",
    classe: "B",
    grupoS3: "3",
    reduzirS3Vedacao: false,
    cobertura: "duas_aguas",
    a: 40,
    b: 30,
    h: 6,
    platibanda: 0,
    inclinacao: { modo: "graus", valor: 8 },
    espacamentoPorticos: 6,
    tercasCobertura: 1.5,
    tercasFechamento: 1.5,
    cpi: { tipo: "quatro_faces" },
    modoQ: "topo",
    cortes: [],
    ct: 0.01,
    altaTurbulencia: false,
    ...sobre,
  };
}

/**
 * A entrada do memorial `vento0`: duas águas, a 40, b 30, h 6, θ 8°, pórticos a 5 m, terças de 2,5 m, modo topo,
 * Ct 0,02, quatro faces permeáveis. Difere de `galpaoDeReferencia()` só no espaçamento, nas terças e no Ct.
 */
export const GALPAO_DE_TESTE: EntradaGalpao = galpaoDeReferencia({
  espacamentoPorticos: 5,
  tercasCobertura: 2.5,
  tercasFechamento: 2.5,
  ct: 0.02,
});
