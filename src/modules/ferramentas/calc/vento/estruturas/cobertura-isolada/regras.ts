/**
 * Regras da entrada da cobertura isolada (NBR 6123:2023), num lugar só: o Zod (`entrada-schema.ts`) e a tela chamam estas
 * funções. Puro e sem Zod. Segue `problemasDoGalpao`, sem a regra a ≥ b (a cobertura não a exige).
 */

import { DIRECOES } from "../../tipos";
import { problemasDoS1, type ProblemaDaEntrada } from "../../regras-entrada";
import { thetaDaInclinacao } from "../galpao/geometria";
import type { EntradaCobertura } from "./entrada";

export type { ProblemaDaEntrada };

const positivo = (n: number) => Number.isFinite(n) && n > 0;

/** Todos os problemas da entrada da cobertura isolada; lista vazia = o motor aceita. */
export function problemasDaCobertura(e: EntradaCobertura): ProblemaDaEntrada[] {
  const saida: ProblemaDaEntrada[] = [];
  const erro = (mensagem: string, caminho: (string | number)[]) => saida.push({ mensagem, caminho });

  if (!positivo(e.v0)) erro("A velocidade básica V0 deve ser maior que zero.", ["v0"]);
  for (const d of DIRECOES) {
    for (const p of problemasDoS1(e.s1[d])) erro(p.mensagem, ["s1", d, ...p.caminho]);
  }
  if (!e.categoria) erro("Escolha a categoria de rugosidade.", ["categoria"]);

  if (!positivo(e.a)) erro("O comprimento a deve ser maior que zero.", ["a"]);
  if (!positivo(e.b)) erro("A largura b deve ser maior que zero.", ["b"]);
  if (!positivo(e.h)) erro("A altura livre h deve ser maior que zero.", ["h"]);

  if (!positivo(e.espacamentoPorticos)) {
    erro("O espaçamento entre pórticos deve ser maior que zero.", ["espacamentoPorticos"]);
  } else if (positivo(e.a) && e.espacamentoPorticos > e.a) {
    erro("O espaçamento entre pórticos não pode passar do comprimento a.", ["espacamentoPorticos"]);
  }
  if (!positivo(e.tercas)) erro("O espaçamento das terças deve ser maior que zero.", ["tercas"]);

  const valor = e.inclinacao.valor;
  if (!Number.isFinite(valor)) {
    erro("Informe a inclinação da cobertura.", ["inclinacao", "valor"]);
  } else if (valor <= 0) {
    erro("A inclinação da cobertura deve ser maior que zero.", ["inclinacao", "valor"]);
  } else if (e.inclinacao.modo === "graus" && valor >= 90) {
    erro("A inclinação da cobertura deve ser menor que 90°.", ["inclinacao", "valor"]);
  } else if (e.inclinacao.modo === "altura" && !positivo(e.b)) {
    // Sem b a altura não vira ângulo; o erro de b já foi dado.
  } else if (!Number.isFinite(thetaDaInclinacao(e))) {
    erro("Informe a inclinação da cobertura.", ["inclinacao", "valor"]);
  }

  if (!(Number.isFinite(e.abas.longitudinal) && e.abas.longitudinal >= 0)) {
    erro("A altura da aba longitudinal deve ser zero ou maior.", ["abas", "longitudinal"]);
  }
  if (!(Number.isFinite(e.abas.transversal) && e.abas.transversal >= 0)) {
    erro("A altura da aba transversal deve ser zero ou maior.", ["abas", "transversal"]);
  }

  return saida;
}
