/** Zod da aprovação das leituras gravada no cálculo da calculadora (fora de `leituras.ts`: Zod não vai ao navegador). */

import { z } from "zod";

export const aprovacaoLeiturasSchema = z.object({
  assinatura: z.string().max(200_000),
  por: z.string().max(200),
  em: z.string().max(40),
  justificativa: z.string().max(2000).optional(),
});
