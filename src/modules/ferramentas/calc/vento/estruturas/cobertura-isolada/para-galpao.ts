/**
 * Monta a `EntradaGalpao` equivalente a uma cobertura isolada, para o método 2 (7.2.1): o galpão calculado sem paredes
 * (`calcularGalpao(…, { semParedes: true })`) com o cpi de obstrução. Puro.
 */

import type { EntradaGalpao } from "../galpao/entrada";
import type { EntradaCobertura } from "./entrada";

export function paraGalpao(e: EntradaCobertura): EntradaGalpao {
  return {
    v0: e.v0,
    s1: e.s1,
    categoria: e.categoria,
    classe: e.classe,
    grupoS3: e.grupoS3,
    reduzirS3Vedacao: e.reduzirS3Vedacao,
    cobertura: e.cobertura,
    a: e.a,
    b: e.b,
    h: e.h,
    platibanda: 0,
    inclinacao: e.inclinacao,
    espacamentoPorticos: e.espacamentoPorticos,
    tercasCobertura: e.tercas,
    tercasFechamento: e.tercas,
    cpi: {
      tipo: "informado",
      valores: [0.8, -0.3],
      justificativa: "7.2.1 — obstrução a sotavento (+0,8) / a barlavento (−0,3)",
    },
    modoQ: "topo",
    cortes: [],
    ct: 0.01,
    altaTurbulencia: false,
  };
}
