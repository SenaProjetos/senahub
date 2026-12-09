/**
 * Fase da disciplina começa sozinha quando uma tarefa dela começa (pedido do dono, 2026-12-09: "se uma tarefa
 * começou, a disciplina é pra começar automaticamente"). A tarefa começa quando o card sai da primeira coluna do
 * quadro para uma coluna de trabalho (Em andamento, Em revisão, Concluído…) ou quando alguém aponta hora nela no ponto.
 *
 * PURO: sem Prisma/Next. O serviço (`fase-pela-tarefa-service.ts`) lê, chama isto e grava.
 *
 * Só leva a fase de "aguardando" a "em_andamento": fase já andando, entregue, em revisão ou aprovada não muda, e o
 * status da disciplina segue pelo recálculo das fases (`status-pelas-fases.ts`). Voltar o card para "A fazer" não
 * devolve a fase — começar é um fato, como o início real pelo ponto.
 */
import type { StatusDisciplina } from "@/generated/prisma/enums";

export type ColunaDoQuadro = { id: string; nome: string; concluido: boolean };

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

/** "Cancelada" é terminal sem ser conclusão e não tem marca própria no cadastro: reconhecida pelo nome. */
export function colunaDeCancelamento(nome: string): boolean {
  return semAcento(nome).startsWith("cancel");
}

/**
 * O card entrar nesta coluna quer dizer que a tarefa começou? Sim para qualquer coluna depois da primeira (a de
 * "A fazer", onde todo card nasce), concluída inclusive — quem pula direto para Concluído também começou. Cancelada não.
 */
export function colunaIndicaInicio(destino: ColunaDoQuadro, primeiraColunaId: string | null): boolean {
  if (destino.concluido) return true;
  if (colunaDeCancelamento(destino.nome)) return false;
  return primeiraColunaId != null && destino.id !== primeiraColunaId;
}

export type FaseDaDisciplina = { id: string; etapaId: string; status: StatusDisciplina };

/**
 * Qual fase a tarefa inicia. A fase é a da linha da EAP do card (própria ou herdada do agrupamento). Card sem fase
 * (manual, ou linha fora de qualquer fase) só decide quando a disciplina tem UMA fase — com mais de uma, adivinhar
 * poderia começar o Executivo por uma tarefa do Básico. Devolve `null` quando nada muda.
 */
export function faseQueATarefaInicia(p: { etapaId: string | null; fases: readonly FaseDaDisciplina[] }): FaseDaDisciplina | null {
  const alvo = p.etapaId ? p.fases.find((f) => f.etapaId === p.etapaId) : p.fases.length === 1 ? p.fases[0] : undefined;
  return alvo && alvo.status === "aguardando" ? alvo : null;
}
