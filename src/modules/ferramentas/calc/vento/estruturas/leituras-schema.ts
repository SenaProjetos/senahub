/** Zod da aprovação das leituras gravada no cálculo da calculadora (fora de `leituras.ts`: Zod não vai ao navegador). */

import { z } from "zod";

export const aprovacaoLeiturasSchema = z.object({
  assinatura: z.string().max(200_000),
  por: z.string().max(200),
  em: z.string().max(40),
  justificativa: z.string().max(2000).optional(),
});

/**
 * A aprovação gravada nas entradas da calculadora (`entradas.aprovacaoLeituras`), para a memória e o DXF. Ausente ou de
 * forma errada conta como sem aprovação: vira a pendência das leituras, nunca um erro do servidor.
 */
export function aprovacaoDasEntradas(entradas: unknown): z.infer<typeof aprovacaoLeiturasSchema> | undefined {
  if (typeof entradas !== "object" || entradas === null) return undefined;
  const r = aprovacaoLeiturasSchema.optional().safeParse((entradas as Record<string, unknown>).aprovacaoLeituras);
  return r.success ? r.data : undefined;
}
