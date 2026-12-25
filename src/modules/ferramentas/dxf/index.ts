/**
 * Dispatcher de desenho DXF por ferramenta. Puro (sem server-only).
 * `documentoDxf` retorna o DxfDocumento (geometria estruturada, reusável p/ preview SVG);
 * `desenharDxf` serializa em string DXF (ou null se a ferramenta não gera desenho).
 * A tela importa só `preview.ts` (os desenhos leves); o galpão de vento entra aqui, no servidor.
 */

import type { DxfDocumento } from "@/lib/dxf";
import { calcularArco } from "../calc/vento/estruturas/arco/calcular";
import { entradaArcoSchema } from "../calc/vento/estruturas/arco/entrada-schema";
import { calcularCoberturaIsolada } from "../calc/vento/estruturas/cobertura-isolada/calcular";
import { entradaCoberturaSchema } from "../calc/vento/estruturas/cobertura-isolada/entrada-schema";
import { leiturasDaCobertura } from "../calc/vento/estruturas/cobertura-isolada/leituras";
import { calcularGalpao } from "../calc/vento/estruturas/galpao/calcular";
import { entradaGalpaoSchema } from "../calc/vento/estruturas/galpao/entrada-schema";
import { leiturasDoGalpao } from "../calc/vento/estruturas/galpao/leituras";
import { exigirLeiturasAprovadas } from "../export-util";
import { documentoDxfDaTela } from "./preview";
import { desenharArco } from "./vento-arco";
import { desenharCoberturaIsolada } from "./vento-cobertura-isolada";
import { desenharGalpaoVento } from "./vento-galpao";

/** Monta o documento DXF (geometria) da ferramenta, ou null. Lança se as entradas forem inválidas. */
export function documentoDxf(ferramenta: string, entradas: unknown): DxfDocumento | null {
  if (ferramenta === "vento-galpao-nbr6123-2023") {
    const e = entradaGalpaoSchema.parse(entradas);
    const r = calcularGalpao(e);
    // Mesma regra e mesma frase da memória: com pendência (também a das leituras sem aprovação) não sai desenho.
    exigirLeiturasAprovadas(entradas, r.pendencias, leiturasDoGalpao(e));
    return desenharGalpaoVento(e, r);
  }
  if (ferramenta === "vento-cobertura-isolada-nbr6123-2023") {
    const e = entradaCoberturaSchema.parse(entradas);
    const r = calcularCoberturaIsolada(e);
    exigirLeiturasAprovadas(entradas, r.pendencias, leiturasDaCobertura(e));
    return desenharCoberturaIsolada(e, r);
  }
  if (ferramenta === "vento-arco-nbr6123-2023") {
    const e = entradaArcoSchema.parse(entradas);
    const r = calcularArco(e);
    exigirLeiturasAprovadas(entradas, r.pendencias, r.leituras);
    return desenharArco(e, r);
  }
  return documentoDxfDaTela(ferramenta, entradas);
}

export function desenharDxf(ferramenta: string, entradas: unknown): string | null {
  return documentoDxf(ferramenta, entradas)?.toString() ?? null;
}
