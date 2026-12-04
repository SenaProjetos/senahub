/**
 * Ações do dicionário de tarefas (ADR-0002) — descritores puros. O que o perfil não permite não entra; o que o estado
 * impede entra desabilitado com a mesma frase do servidor.
 */
import { Check, CircleCheck, CircleOff, Pencil, X } from "lucide-react";
import type { AcaoItem } from "@/components/ui/acoes";
import { CODIGO_GEN, MOTIVO_GEN_FIXO } from "./regras";

export const ACAO_EDITAR = "editar";
export const ACAO_DESATIVAR = "desativar";
export const ACAO_ATIVAR = "ativar";
export const ACAO_ATENDER = "atender";
export const ACAO_RECUSAR = "recusar";

function editarEAtivo(ativo: boolean, desabilitado?: string): AcaoItem[] {
  return [
    { tipo: "acao", id: ACAO_EDITAR, rotulo: "Editar", icone: Pencil, desabilitado },
    ativo
      ? { tipo: "acao", id: ACAO_DESATIVAR, rotulo: "Desativar", icone: CircleOff, desabilitado }
      : { tipo: "acao", id: ACAO_ATIVAR, rotulo: "Ativar", icone: CircleCheck, desabilitado },
  ];
}

export function itensDeItemDicionario(i: { codigo: string; ativo: boolean }, ctx: { podeGerir: boolean }): AcaoItem[] {
  if (!ctx.podeGerir) return [];
  return editarEAtivo(i.ativo, i.codigo === CODIGO_GEN ? MOTIVO_GEN_FIXO : undefined);
}

export function itensDeSistema(s: { ativo: boolean }, ctx: { podeGerir: boolean }): AcaoItem[] {
  if (!ctx.podeGerir) return [];
  return editarEAtivo(s.ativo);
}

/** Pedido de item novo: só o aberto se decide, e só conta principal decide. */
export function itensDeSolicitacao(s: { status: string }, ctx: { podeGerir: boolean }): AcaoItem[] {
  if (!ctx.podeGerir || s.status !== "aberta") return [];
  return [
    { tipo: "acao", id: ACAO_ATENDER, rotulo: "Atender (criar a tarefa)", icone: Check },
    { tipo: "acao", id: ACAO_RECUSAR, rotulo: "Recusar", icone: X },
  ];
}
