// Regra da trava das datas do card pela EAP (puro: sem Prisma, server-only ou Next).
// Servidor e tela usam as mesmas frases.

import { chaveDoPar, efetivasDaArvore, type LinhaArvore } from "./arvore";

export type StatusAlvo = "aguardando" | "em_andamento" | "em_revisao" | "entregue" | "aprovado";

// Só o alvo "em execução" recebe data do cronograma e só ele trava (D10).
export const emExecucao = (s: StatusAlvo): boolean => s === "aguardando" || s === "em_andamento";

export const MOTIVO_DATAS_DO_CRONOGRAMA =
  "As datas desta fase vêm do cronograma aprovado. Altere na EAP do projeto.";
export const MOTIVO_PRAZO_DO_CRONOGRAMA =
  "O prazo desta disciplina vem do cronograma aprovado. Altere na EAP do projeto.";
export const MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA =
  "Esta fase está no cronograma aprovado. Tire a linha dela da EAP numa revisão antes de excluir a fase.";

/** Pares (disciplina, fase) e disciplinas que têm linha na linha de base, pela árvore efetiva. */
export function alvosNaBase(
  linhas: readonly (LinhaArvore & { naBase: boolean })[],
): { pares: Set<string>; disciplinas: Set<string> } {
  const efetivas = efetivasDaArvore(linhas);
  const pares = new Set<string>();
  const disciplinas = new Set<string>();
  for (const l of linhas) {
    if (!l.naBase) continue;
    const e = efetivas.get(l.id);
    if (!e || e.disciplinaId === null) continue;
    disciplinas.add(e.disciplinaId);
    if (e.etapaId !== null) pares.add(chaveDoPar(e.disciplinaId, e.etapaId));
  }
  return { pares, disciplinas };
}

export function motivoDatasTravadas(p: {
  aprovado: boolean;
  naBase: boolean;
  status: StatusAlvo;
  alvo: "etapa" | "disciplina";
}): string | null {
  if (!(p.aprovado && p.naBase && emExecucao(p.status))) return null;
  return p.alvo === "etapa" ? MOTIVO_DATAS_DO_CRONOGRAMA : MOTIVO_PRAZO_DO_CRONOGRAMA;
}
