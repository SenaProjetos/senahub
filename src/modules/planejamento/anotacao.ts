/**
 * Anotação da linha da EAP (a aba "Anotações" do MS Project) — regras PURAS, sem I/O (spec
 * `docs/superpowers/specs/2026-12-03-anotacoes-eap-design.md`). É acompanhamento, não plano: não reagenda, não marca a
 * revisão, não entra na linha de base nem no Ctrl+Z. O escritor único é `anotacao-service.ts`.
 */
import { z } from "zod";

export const ANOTACAO_MAX = 5000;

export const MOTIVO_ANOTACAO_MUDOU = "Outra pessoa mudou esta anotação. Recarregue para ver a versão atual.";
export const MOTIVO_ATIVIDADE_DE_OUTRO_PROJETO = "Atividade não encontrada neste projeto.";

export const anotacaoSchema = z.string().max(ANOTACAO_MAX, "A anotação passa de 5.000 caracteres.");

/** O que se grava: sem espaços nas pontas (as quebras de dentro ficam); em branco = sem anotação (`null`). */
export function normalizarAnotacao(texto: string | null | undefined): string | null {
  const t = texto?.trim() ?? "";
  return t === "" ? null : t;
}

/** Como o diário cita a atividade, foto do momento do registro: `ATV-01842 · Modelagem superestrutura`. */
export function rotuloDaAtividade(l: { idCorporativo: string | null; nome: string }): string {
  return l.idCorporativo ? `${l.idCorporativo} · ${l.nome}` : l.nome;
}

/** Começo do texto para dica (`title`) e listas: até `max` caracteres e reticências quando passa. */
export function resumoDaAnotacao(texto: string, max = 300): string {
  return texto.length > max ? `${texto.slice(0, max)}…` : texto;
}
