/**
 * Regras da entrada do arco (NBR 6123:2023), num lugar só: o Zod (`entrada-schema.ts`) e a tela chamam estas funções.
 * Puro e sem Zod. A flecha é conferida aqui: `geometriaArco` não valida f ≤ 0, f > b/2 nem b ≤ 0. Sem a regra a ≥ b
 * (no fechado, o motor troca os eixos das paredes).
 */

import type { EntradaGalpao } from "../galpao/entrada";
import { problemasDoGalpao, type ProblemaDaEntrada } from "../galpao/regras";
import type { EntradaArco } from "./entrada";

export type { ProblemaDaEntrada };

const positivo = (n: number) => Number.isFinite(n) && n > 0;
const zeroOuMais = (n: number) => Number.isFinite(n) && n >= 0;

const COEFICIENTE_PARA_BAIXO_MAX = 3.0;

/**
 * V0, S1, categoria e cpi são as regras do galpão: a entrada do arco vai como um galpão e só os problemas desses campos
 * voltam (a geometria e o resto do galpão são descartados).
 */
function problemasComoNoGalpao(e: EntradaArco): ProblemaDaEntrada[] {
  const comoGalpao: EntradaGalpao = {
    ...e,
    cobertura: "duas_aguas",
    platibanda: 0,
    inclinacao: { modo: "graus", valor: 10 },
    modoQ: "topo",
    cortes: [],
    altaTurbulencia: false,
  };
  const campos = e.condicao === "fechado" ? ["v0", "s1", "categoria", "cpi"] : ["v0", "s1", "categoria"];
  return problemasDoGalpao(comoGalpao).filter((p) => campos.includes(String(p.caminho[0])));
}

/** Todos os problemas da entrada do arco; lista vazia = o motor aceita. */
export function problemasDoArco(e: EntradaArco): ProblemaDaEntrada[] {
  const saida = problemasComoNoGalpao(e);
  const erro = (mensagem: string, caminho: (string | number)[]) => saida.push({ mensagem, caminho });

  if (!positivo(e.a)) erro("O comprimento a deve ser maior que zero.", ["a"]);
  if (!positivo(e.b)) erro("O vão b deve ser maior que zero.", ["b"]);
  if (!zeroOuMais(e.h)) erro("A altura h até o arranque deve ser zero ou maior.", ["h"]);
  if (!positivo(e.f)) {
    erro("A flecha f deve ser maior que zero.", ["f"]);
  } else if (positivo(e.b) && e.f > e.b / 2) {
    erro("A flecha f não pode passar de b/2 (o arco seria mais que um semicírculo).", ["f"]);
  }

  if (!positivo(e.espacamentoPorticos)) {
    erro("O espaçamento entre pórticos deve ser maior que zero.", ["espacamentoPorticos"]);
  } else if (positivo(e.a) && e.espacamentoPorticos > e.a) {
    erro("O espaçamento entre pórticos não pode passar do comprimento a.", ["espacamentoPorticos"]);
  }
  if (!positivo(e.tercasCobertura)) erro("O espaçamento das terças de cobertura deve ser maior que zero.", ["tercasCobertura"]);

  if (e.condicao === "fechado") {
    if (!positivo(e.tercasFechamento)) erro("O espaçamento das terças de fechamento deve ser maior que zero.", ["tercasFechamento"]);
    return saida;
  }

  if (!zeroOuMais(e.abas.longitudinal)) erro("A altura da aba longitudinal deve ser zero ou maior.", ["abas", "longitudinal"]);
  if (!zeroOuMais(e.abas.transversal)) erro("A altura da aba transversal deve ser zero ou maior.", ["abas", "transversal"]);

  if (e.casoParaBaixo.tipo === "informado") {
    const { partes1a3, partes4a6 } = e.casoParaBaixo;
    for (const [campo, valor] of [["partes1a3", partes1a3], ["partes4a6", partes4a6]] as const) {
      if (!(zeroOuMais(valor) && valor <= COEFICIENTE_PARA_BAIXO_MAX)) {
        erro("O coeficiente para baixo deve ficar entre 0 e 3,0.", ["casoParaBaixo", campo]);
      }
    }
    if (partes1a3 === 0 && partes4a6 === 0) {
      erro("Informe um coeficiente maior que zero (ou escolha sem caso para baixo).", ["casoParaBaixo"]);
    }
  }

  return saida;
}
