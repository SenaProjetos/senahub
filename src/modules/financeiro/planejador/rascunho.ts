/**
 * Rascunho da simulação guardado na sessão do navegador (spec §10: a simulação vive na tela, não no
 * banco). Puro e sem Zod: a leitura, que valida o que voltar do `sessionStorage`, fica em
 * `rascunho-leitura.ts` e a tela a carrega à parte, para o Zod não ir no carregamento da página.
 */
import { EIXOS_PADRAO, type Eixos } from "@/modules/financeiro/liquidez/cenario";
import type { AjusteSimulado } from "@/modules/financeiro/liquidez/ajustes";

export const CHAVE_RASCUNHO = "senahub:planejador-caixa:rascunho:v1";

export type Rascunho = { eixos: Eixos; ajustes: AjusteSimulado[] };

export const RASCUNHO_VAZIO: Rascunho = { eixos: EIXOS_PADRAO, ajustes: [] };

export function escreverRascunho(r: Rascunho): string {
  return JSON.stringify(r);
}
