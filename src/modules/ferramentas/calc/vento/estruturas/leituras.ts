/**
 * Leituras de tabela (interpolação, leitura entre linhas, extrapolação e extensão de norma) que o motor devolve junto do
 * resultado, e a regra da aprovação do responsável técnico, a mesma na tela e no servidor (spec §3). Puro: sem I/O.
 */

import { assinaturaDoItem } from "../confirmacoes";
import type { Pendencia } from "../pendencias";

export type TipoLeitura = "interpolacao" | "entre_linhas" | "extrapolacao" | "extensao";

/** Rótulo do tipo na tela e na memória. */
export const ROTULO_TIPO_LEITURA: Record<TipoLeitura, string> = {
  interpolacao: "Interpolação",
  entre_linhas: "Entre linhas (o pior dos vizinhos)",
  extrapolacao: "Extrapolação",
  extensao: "Extensão de norma",
};

export type Leitura = {
  /** Estável (`tab7.ce.H`, `tab15.p3`): serve para tirar repetidas. */
  chave: string;
  tabela: string;
  tipo: TipoLeitura;
  grandeza: string;
  entrada: string;
  base: string;
  resultado: string;
  /** A frase por extenso das extensões. */
  texto?: string;
};

export type AprovacaoLeituras = { assinatura: string; por: string; em: string; justificativa?: string };

export type SituacaoLeituras = "sem_leituras" | "aprovado" | "pendente" | "mudou" | "sem_justificativa";

export const PENDENCIA_LEITURAS = "Aprove as interpolações, extrapolações e extensões (responsável técnico).";

const MINIMO_JUSTIFICATIVA = 20;

const GRAVIDADE: Record<TipoLeitura, number> = { entre_linhas: 0, interpolacao: 1, extrapolacao: 2, extensao: 3 };

/** Junta as listas sem repetir a `chave`: fica a primeira. */
export function juntarLeituras(...listas: Leitura[][]): Leitura[] {
  const porChave = new Map<string, Leitura>();
  for (const l of listas.flat()) if (!porChave.has(l.chave)) porChave.set(l.chave, l);
  return [...porChave.values()];
}

export function tipoMaisGrave(a: TipoLeitura, b: TipoLeitura): TipoLeitura {
  return GRAVIDADE[b] > GRAVIDADE[a] ? b : a;
}

export function exigeJustificativa(ls: Leitura[]): boolean {
  return ls.some((l) => l.tipo === "extrapolacao" || l.tipo === "extensao");
}

/** O que a assinatura cobre. */
export function valorDasLeituras(ls: Leitura[]): unknown {
  return ls.map(({ chave, tipo, entrada, resultado }) => ({ chave, tipo, entrada, resultado }));
}

export function assinaturaDasLeituras(ls: Leitura[]): string {
  return assinaturaDoItem("leituras_tabela", valorDasLeituras(ls));
}

/** Null quando pode aprovar; senão a frase do que falta. */
export function motivoParaAprovarLeituras(ls: Leitura[], justificativa: string): string | null {
  if (!exigeJustificativa(ls) || justificativa.trim().length >= MINIMO_JUSTIFICATIVA) return null;
  return `Escreva a justificativa (mínimo de ${MINIMO_JUSTIFICATIVA} caracteres): há extrapolação ou extensão de norma.`;
}

export function situacaoDasLeituras(ls: Leitura[], ap: AprovacaoLeituras | undefined): SituacaoLeituras {
  if (ls.length === 0) return "sem_leituras";
  if (!ap) return "pendente";
  if (ap.assinatura !== assinaturaDasLeituras(ls)) return "mudou";
  return motivoParaAprovarLeituras(ls, ap.justificativa ?? "") ? "sem_justificativa" : "aprovado";
}

export function pendenciaDasLeituras(ls: Leitura[], ap: AprovacaoLeituras | undefined): Pendencia | null {
  const situacao = situacaoDasLeituras(ls, ap);
  if (situacao === "sem_leituras" || situacao === "aprovado") return null;
  return { codigo: "nao_confirmado", alvo: "leituras_tabela", mensagem: PENDENCIA_LEITURAS };
}

/**
 * A aprovação do RT para a lista atual, como a calculadora a grava (justificativa aparada; vazia não é gravada). Lança com a
 * frase de `motivoParaAprovarLeituras` quando a justificativa é exigida e falta.
 */
export function novaAprovacaoLeituras(ls: Leitura[], por: string, em: string, justificativa: string): AprovacaoLeituras {
  const motivo = motivoParaAprovarLeituras(ls, justificativa);
  if (motivo) throw new Error(motivo);
  const j = justificativa.trim();
  return { assinatura: assinaturaDasLeituras(ls), por, em, ...(j ? { justificativa: j } : {}) };
}

/** Guarda do navegador (sem Zod) para a aprovação lida de um cálculo salvo ou de um arquivo importado. */
export function ehAprovacaoLeituras(v: unknown): v is AprovacaoLeituras {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.assinatura === "string" &&
    typeof o.por === "string" &&
    typeof o.em === "string" &&
    (o.justificativa === undefined || typeof o.justificativa === "string")
  );
}
