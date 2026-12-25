/**
 * Entrada de teste do arco (só os testes importam): o memorial `vento2` — fechado, a 40, b 30, h 6, f 3, pórticos a 5 m,
 * terças de 2,5 m e de fechamento de 2 m, V0 30, S1 1, categoria II, S3 grupo "3", classe B, quatro faces permeáveis,
 * Ct 0,01. As escolhas do vento são as do galpão de referência. O aberto é a mesma geometria.
 */

import { galpaoDeReferencia } from "../galpao/galpao-de-teste";
import type { EntradaArco } from "./entrada";

export function arcoDeReferencia(sobre: Partial<EntradaArco> = {}): EntradaArco {
  const { v0, s1, categoria, classe, grupoS3, reduzirS3Vedacao } = galpaoDeReferencia();
  return {
    v0,
    s1,
    categoria,
    classe,
    grupoS3,
    reduzirS3Vedacao,
    condicao: "fechado",
    a: 40,
    b: 30,
    h: 6,
    f: 3,
    espacamentoPorticos: 5,
    tercasCobertura: 2.5,
    tercasFechamento: 2,
    cpi: { tipo: "quatro_faces" },
    ct: 0.01,
    abas: { longitudinal: 0, transversal: 0 },
    casoParaBaixo: { tipo: "tab25" },
    ...sobre,
  };
}

export const ARCO_DE_TESTE: EntradaArco = arcoDeReferencia();

export const ARCO_ABERTO_DE_TESTE: EntradaArco = arcoDeReferencia({ condicao: "aberto" });
