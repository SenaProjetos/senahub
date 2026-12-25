/**
 * Nomes e frases do arco comuns à memória (`memoria.ts`) e à tela da calculadora: a condição, o título de um caso, o sentido
 * escrito em palavras, o caso para baixo da entrada e o cartão "Método" (spec do arco §6). Puro, sem Zod.
 *
 * Sentido (spec do arco, Global Constraints): com cpi, positivo = sobrepressão, empurra a superfície (4.2.4), negativo =
 * sucção; no caso para baixo, positivo = ↓ comprime a cobertura, negativo = ↑ levanta. A saída sempre escreve o sentido.
 */

import { fmtSinal } from "../unidades";
import { TEXTO_EXTENSAO_ABERTO, type CasoArco } from "./casos";
import type { CasoParaBaixo, EntradaArco } from "./entrada";

const EPS = 1e-9;

/** Em minúsculas, para o meio da frase ("cobertura em arco fechada"). */
export const ROTULO_CONDICAO: Record<EntradaArco["condicao"], string> = {
  fechado: "fechada (com paredes)",
  aberto: "aberta (sem fechamento lateral)",
};

/** "Vento a 90°, cpi −0,30 (quatro faces permeáveis)", "Vento a 90°, cpi +0,8 — obstrução…", "Vento a 90°, Para baixo — …". */
export function tituloDoCasoArco(c: Pick<CasoArco, "direcao" | "tipo" | "rotulo">): string {
  if (c.tipo === "para_baixo") return `Vento a ${c.direcao}°, ${c.rotulo}`;
  return `Vento a ${c.direcao}°, ${c.rotulo.startsWith("cpi") ? c.rotulo : `cpi ${c.rotulo}`}`;
}

/** O sentido de um coeficiente, pressão ou carga normal do caso, em palavras. */
export function sentidoNoArco(valor: number, tipo: CasoArco["tipo"]): string {
  if (Math.abs(valor) < EPS) return "sem carga";
  if (tipo === "para_baixo") return valor > 0 ? "↓ comprime a cobertura" : "↑ levanta a cobertura";
  return valor > 0 ? "sobrepressão, empurra a cobertura" : "sucção, puxa a cobertura";
}

/** Sentido de uma carga normal de terça (envoltória entre casos): positivo empurra a cobertura, negativo puxa. */
export function sentidoDaTerca(valor: number): string {
  if (Math.abs(valor) < EPS) return "sem carga";
  return valor > 0 ? "empurra a cobertura" : "puxa a cobertura";
}

/** Componente horizontal (positivo = +Y, o sentido do vento a 90°) em palavras. */
export const sentidoFh = (fh: number) => (Math.abs(fh) < EPS ? "" : fh > 0 ? "para +Y" : "para −Y");

/** Componente vertical (positivo = para baixo) em palavras. */
export const sentidoFv = (fv: number) => (Math.abs(fv) < EPS ? "" : fv > 0 ? "para baixo" : "para cima");

/** O caso para baixo escolhido, para a tabela da entrada. */
export function descricaoCasoParaBaixo(c: CasoParaBaixo): string {
  switch (c.tipo) {
    case "tab25":
      return "Tabela 25 equivalente (duas águas com tgθeq = 2f/b)";
    case "informado":
      return `Coeficientes informados pelo RT: partes 1–3 = ${fmtSinal(c.partes1a3, 2)}; partes 4–6 = ${fmtSinal(c.partes4a6, 2)}`;
    case "nenhum":
      return "Sem caso para baixo, por decisão do RT";
  }
}

/**
 * As linhas do cartão "Método" (spec do arco §6): a condição, no aberto a extensão por extenso, e os casos. `comCasoParaBaixo`
 * = o resultado tem caso para baixo (a regra do motor): `nenhum` e `tab25` fora de tgθeq não citam o caso.
 */
export function linhasDoMetodoArco(condicao: EntradaArco["condicao"], comCasoParaBaixo: boolean): string[] {
  if (condicao === "fechado") {
    return [
      "Método: cobertura em arco fechada — abóbada de 6.2.3 (Tabelas 15 a 17), paredes pela Tabela 6 e cpi por 6.3.2.",
      "Casos: 90° e 270° (perpendiculares à geratriz, Tabela 15) e 0° e 180° (paralelos à geratriz, Tabela 16), cada um " +
        "com cada hipótese de cpi, todos independentes.",
    ];
  }
  return [
    "Método: cobertura em arco aberta (sem fechamento lateral).",
    TEXTO_EXTENSAO_ABERTO,
    "Casos: 90°/270° (Tabela 15) e 0°/180° (Tabela 16) × cpi +0,8 (obstrução na borda de sotavento) e −0,3 (obstrução na " +
      `borda de barlavento)${comCasoParaBaixo ? ", e o caso para baixo em 90°/270° pela opção do RT" : ""}, todos independentes.`,
  ];
}
