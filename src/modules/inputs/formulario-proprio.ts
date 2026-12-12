/**
 * Formulário PRÓPRIO de um projeto (`BriefingProjeto.esquemaProprio`) — regras puras. No primeiro ajuste o projeto
 * ganha uma cópia do formulário que via (como duplicar um Forms) e passa a não receber mudanças do modelo.
 * Mesmas regras do editor de modelos: `validarEsquema`, pergunta existente não muda de grupo de tipo e opção
 * renomeada leva a resposta junto — aqui só nas respostas DESTE projeto.
 */
import type { SecaoBriefing } from "./briefing-schema";
import { migrarRespostas, problemaDosRenomeios, problemasDeEvolucao, validarEsquema, type Renomeio } from "./modelo-schema";

/** O esquema gravado no projeto, ou `null` = o projeto segue o modelo (nunca ajustou, ou o gravado está ilegível). */
export function lerFormularioProprio(bruto: unknown): SecaoBriefing[] | null {
  if (bruto === null || bruto === undefined) return null;
  const v = validarEsquema(bruto);
  return v.ok ? v.esquema : null;
}

export function prepararFormularioProprio({
  atual,
  esquema,
  renomeios,
  respostas,
}: {
  /** O formulário que o projeto mostra hoje (o próprio ou o do modelo). */
  atual: readonly SecaoBriefing[];
  esquema: unknown;
  renomeios: readonly Renomeio[];
  respostas: Record<string, unknown>;
}):
  | { ok: true; esquema: SecaoBriefing[]; respostas: Record<string, unknown>; migradas: number }
  | { ok: false; erro: string } {
  const v = validarEsquema(esquema);
  if (!v.ok) return v;
  const problema = problemasDeEvolucao(atual, v.esquema)[0] ?? problemaDosRenomeios(renomeios, v.esquema, atual);
  if (problema) return { ok: false, erro: problema };
  const m = migrarRespostas(respostas, renomeios);
  return { ok: true, esquema: v.esquema, respostas: m.respostas, migradas: m.alteradas };
}
