/**
 * Entrada de teste da cobertura isolada (só os testes importam): o memorial `vento1` — duas águas, a 40, b 30, h 7,5,
 * θ 8°, pórticos a 5 m, terças de 2,5 m, V0 30, S1 1, categoria II, S3 grupo "3", classe B, sem obstrução e sem abas.
 * As escolhas do vento são as do galpão de referência.
 */

import { galpaoDeReferencia } from "../galpao/galpao-de-teste";
import type { EntradaCobertura } from "./entrada";

export function coberturaDeReferencia(sobre: Partial<EntradaCobertura> = {}): EntradaCobertura {
  const { v0, s1, categoria, classe, grupoS3, reduzirS3Vedacao } = galpaoDeReferencia();
  return {
    v0,
    s1,
    categoria,
    classe,
    grupoS3,
    reduzirS3Vedacao,
    cobertura: "duas_aguas",
    a: 40,
    b: 30,
    h: 7.5,
    inclinacao: { modo: "graus", valor: 8 },
    espacamentoPorticos: 5,
    tercas: 2.5,
    obstrucao: false,
    abas: { longitudinal: 0, transversal: 0 },
    ...sobre,
  };
}

export const COBERTURA_DE_TESTE: EntradaCobertura = coberturaDeReferencia();
