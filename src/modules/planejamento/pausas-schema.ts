/**
 * Formato das pausas e dos trechos (Zod) — só para o servidor: actions, serviços e leitores do banco. Separado de
 * `pausas.ts`, que a tela importa, para o Zod não ir ao navegador (plano
 * docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md).
 */
import { z } from "zod";
import { lerDataDigitada } from "./datas-linha";
import { MAX_PAUSAS, MOTIVO_PAUSA_FORA, MOTIVO_PAUSA_MAX, type Pausa, type Trecho } from "./pausas";

const diaIso = z.string({ error: "Data inválida." }).refine((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && lerDataDigitada(s, "2000-01-01").ok, "Data inválida.");

// Mensagens em pt-BR (a padrão do Zod chegaria em inglês à tela): as mesmas frases da regra da pausa.
export const pausasSchema: z.ZodType<Pausa[]> = z
  .array(
    z.object({
      aposDias: z.number({ error: MOTIVO_PAUSA_FORA }).int(MOTIVO_PAUSA_FORA).min(1, MOTIVO_PAUSA_FORA),
      retomaEm: diaIso,
    }),
    { error: "Lista de pausas inválida." },
  )
  .max(MAX_PAUSAS, MOTIVO_PAUSA_MAX);

/**
 * Toda escrita de pausas vinda da tela manda a lista que leu (`pausasLidas`): sem ela a trava pelo conteúdo não confere
 * nada e uma tela velha sobrescreveria a lista de outra pessoa. Refine dos schemas das actions (definidos FORA do
 * `defineAction`: `.refine` inline num arquivo "use server" quebra o `next build`).
 */
export const pausasComLidas = (v: { pausas?: unknown; pausasLidas?: unknown }) => v.pausas === undefined || v.pausasLidas !== undefined;
export const REFINE_PAUSAS_LIDAS = { message: "Recarregue a tela e tente de novo.", path: ["pausasLidas"] };

/** Lê o JSON gravado: qualquer coisa fora do formato (ou `null`) vira "sem pausa". Devolve ordenado por `aposDias`. */
export function lerPausas(json: unknown): Pausa[] {
  const r = pausasSchema.safeParse(json);
  if (!r.success) return [];
  return [...r.data].sort((a, b) => a.aposDias - b.aposDias);
}

const trechosSchema = z.array(z.object({ inicio: diaIso, fim: diaIso }).refine((t) => t.inicio <= t.fim)).min(1);

/** Lê `EapTarefa.trechosPrevistos`: nulo ou fora do formato = `undefined` (a linha é um pedaço só). Devolve ordenado. */
export function lerTrechos(json: unknown): Trecho[] | undefined {
  const r = trechosSchema.safeParse(json);
  if (!r.success) return undefined;
  return [...r.data].sort((a, b) => a.inicio.localeCompare(b.inicio));
}
