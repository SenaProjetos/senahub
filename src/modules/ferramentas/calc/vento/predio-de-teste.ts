/**
 * Entradas de teste do vento (só os testes importam): o prédio de referência da Task 6 e um com embasamento e torre.
 * Puro: só dados.
 */

import type { EntradaEdificio } from "./edificio";

const PLANO = { tipo: "plano" } as const;

export const pavimentosDe = (n: number, passo = 3) =>
  Array.from({ length: n }, (_, i) => ({ nome: `P${i + 1}`, cota: i * passo }));

/** 20 (U) × 10 (V), 10 pavimentos de 3 m (cotas 0 a 27), topo 30, terreno plano em 0. */
export function predioDeReferencia(sobre: Partial<EntradaEdificio> = {}): EntradaEdificio {
  const pavimentos = sobre.pavimentos ?? pavimentosDe(10);
  return {
    v0: 30,
    categoria: "IV",
    grupoS3: "3",
    turbulencia: "baixa",
    vizinhanca: false,
    fv: 1,
    ct: 0.01,
    sistema: "concreto_sem_cortinas",
    cotaTerreno: 0,
    topo: 30,
    pavimentos,
    faixas: [{ nome: "Torre", primeiro: 0, ultimo: pavimentos.length - 1, larguraU: 20, larguraV: 10 }],
    s1: { 0: PLANO, 90: PLANO, 180: PLANO, 270: PLANO },
    caManual: {},
    ...sobre,
  };
}

/** Embasamento 20×16 (cotas 0–12) e torre 12×10 (cotas 15–24), topo 27: o embasamento vai a 12 m. */
export function predioComEmbasamento(sobre: Partial<EntradaEdificio> = {}): EntradaEdificio {
  return predioDeReferencia({
    pavimentos: pavimentosDe(9),
    topo: 27,
    faixas: [
      { nome: "Embasamento", primeiro: 0, ultimo: 4, larguraU: 20, larguraV: 16 },
      { nome: "Torre", primeiro: 5, ultimo: 8, larguraU: 12, larguraV: 10 },
    ],
    ...sobre,
  });
}
