/**
 * Dispatcher de desenho DXF por ferramenta. Puro (sem server-only).
 * `documentoDxf` retorna o DxfDocumento (geometria estruturada, reusável p/ preview SVG);
 * `desenharDxf` serializa em string DXF (ou null se a ferramenta não gera desenho).
 * A tela importa só `preview.ts` (os desenhos leves); o galpão de vento entra aqui, no servidor.
 */

import type { DxfDocumento } from "@/lib/dxf";
import { calcularCoberturaIsolada } from "../calc/vento/estruturas/cobertura-isolada/calcular";
import { entradaCoberturaSchema } from "../calc/vento/estruturas/cobertura-isolada/entrada-schema";
import { calcularGalpao } from "../calc/vento/estruturas/galpao/calcular";
import { entradaGalpaoSchema } from "../calc/vento/estruturas/galpao/entrada-schema";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "../calc/vento/pendencias";
import { MemoriaBloqueadaError } from "../export-util";
import { documentoDxfDaTela } from "./preview";
import { desenharCoberturaIsolada } from "./vento-cobertura-isolada";
import { desenharGalpaoVento } from "./vento-galpao";

/** Monta o documento DXF (geometria) da ferramenta, ou null. Lança se as entradas forem inválidas. */
export function documentoDxf(ferramenta: string, entradas: unknown): DxfDocumento | null {
  if (ferramenta === "vento-galpao-nbr6123-2023") {
    const e = entradaGalpaoSchema.parse(entradas);
    const r = calcularGalpao(e);
    // Mesma regra e mesma frase da memória: com pendência não sai desenho.
    if (r.pendencias.length > 0) {
      throw new MemoriaBloqueadaError(`${MOTIVO_EXPORTAR_COM_PENDENCIAS} ${r.pendencias.map((p) => p.mensagem).join(" ")}`);
    }
    return desenharGalpaoVento(e, r);
  }
  if (ferramenta === "vento-cobertura-isolada-nbr6123-2023") {
    const e = entradaCoberturaSchema.parse(entradas);
    const r = calcularCoberturaIsolada(e);
    if (r.pendencias.length > 0) {
      throw new MemoriaBloqueadaError(`${MOTIVO_EXPORTAR_COM_PENDENCIAS} ${r.pendencias.map((p) => p.mensagem).join(" ")}`);
    }
    return desenharCoberturaIsolada(e, r);
  }
  return documentoDxfDaTela(ferramenta, entradas);
}

export function desenharDxf(ferramenta: string, entradas: unknown): string | null {
  return documentoDxf(ferramenta, entradas)?.toString() ?? null;
}
