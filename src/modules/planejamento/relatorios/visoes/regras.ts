/**
 * Visões salvas dos relatórios por tarefa (spec §5.12): quem altera o quê. PURO — a mesma frase é o `ActionError` do
 * servidor e o motivo do item desabilitado na tela.
 */

import type { ParametrosRelatorio } from "../parametros";
import type { Alcance } from "../tipos";

export const OPERACOES_VISAO = ["renomear", "atualizar", "compartilhar", "excluir"] as const;
export type OperacaoVisao = (typeof OPERACOES_VISAO)[number];

export const MOTIVO_VISAO_DE_OUTRA_PESSOA = "Só quem criou a visão pode alterá-la.";
export const MOTIVO_NOME_VISAO = "Dê um nome à visão (até 80 caracteres).";
export const MOTIVO_NOME_REPETIDO = "Você já tem uma visão com esse nome.";
export const MOTIVO_VISAO_MUDOU = "A visão mudou. Recarregue a lista.";
export const MOTIVO_VISAO_SUMIU = "A visão não existe mais.";

export const NOME_VISAO_MAX = 80;

/** Teto de visões por pessoa: a lista é um menu, e sem teto um clique repetido enche a tabela. */
export const VISOES_POR_PESSOA_MAX = 50;
export const MOTIVO_VISOES_DEMAIS = `Você já tem ${VISOES_POR_PESSOA_MAX} visões salvas. Exclua uma para salvar outra.`;

/** `qtd` = visões que a pessoa já tem. */
export function motivoParaCriarVisao(qtd: number): string | null {
  return qtd >= VISOES_POR_PESSOA_MAX ? MOTIVO_VISOES_DEMAIS : null;
}

export type VisaoDona = { donoId: string; compartilhada: boolean };
export type QuemAltera = { id: string; contaPrincipal: boolean };

/** Dono pode tudo; a conta principal só exclui visão compartilhada de outra pessoa (limpeza da lista de todos). */
export function motivoParaAlterarVisao(v: VisaoDona, u: QuemAltera, op: OperacaoVisao): string | null {
  if (v.donoId === u.id) return null;
  if (op === "excluir" && u.contaPrincipal && v.compartilhada) return null;
  return MOTIVO_VISAO_DE_OUTRA_PESSOA;
}

/** Nome aparado, de 1 a 80 caracteres; fora disso lança com a frase da tela. */
export function normalizarNomeVisao(nome: string): string {
  const n = nome.trim();
  if (n.length === 0 || n.length > NOME_VISAO_MAX) throw new Error(MOTIVO_NOME_VISAO);
  return n;
}

export const AVISO_VISAO_FORA_DO_ALCANCE = "Alguns filtros desta visão não valem para você.";

/**
 * A visão (de outra pessoa) traz filtro que o servidor vai ignorar para quem abre: pessoa alheia sem ver as horas de
 * todos, ordem por custo sem ver custo, projeto que a pessoa não enxerga, faixa de área que não existe mais (os limites
 * mudaram depois de salvar). Só decide o aviso — quem filtra é a leitura.
 */
export function visaoForaDoAlcance(
  p: ParametrosRelatorio,
  alcance: Alcance,
  projetosVisiveis: ReadonlySet<string>,
  viewerId: string,
  faixasValidas?: ReadonlySet<string>,
): boolean {
  if (alcance.pessoas !== "todas" && p.filtros.pessoa.some((id) => id !== viewerId)) return true;
  if (!alcance.custo && p.ordem === "custo") return true;
  if (faixasValidas && p.filtros.faixaArea.some((id) => !faixasValidas.has(id))) return true;
  return p.filtros.projeto.some((id) => !projetosVisiveis.has(id));
}

/**
 * A visão como ela sai para quem vê: sem ver as horas de todos, os ids de OUTRAS pessoas no filtro de pessoa ficam no
 * servidor (o motor já os ignoraria) e `filtrosOcultos` faz a tela avisar ao abrir.
 */
export function parametrosParaQuemVe(
  p: ParametrosRelatorio,
  alcance: Alcance,
  viewerId: string,
): { parametros: ParametrosRelatorio; filtrosOcultos: boolean } {
  if (alcance.pessoas === "todas" || p.filtros.pessoa.every((id) => id === viewerId)) return { parametros: p, filtrosOcultos: false };
  const pessoa = p.filtros.pessoa.filter((id) => id === viewerId);
  return { parametros: { ...p, filtros: { ...p.filtros, pessoa } }, filtrosOcultos: true };
}
