import { z } from "zod";

/**
 * Entrada da action `registrarExecucao` (aqui porque arquivo `"use server"` só exporta função
 * assíncrona, e o teste confere as mensagens). Lote 7: `progresso` e `custoRealTerceiro` ausentes =
 * não mudam. As faixas e as recusas são da regra pura (`aplicarExecucao`); aqui só o tipo e o teto.
 */
export const registrarExecucaoSchema = z.object({
  id: z.string().min(1),
  inicioReal: z.string().nullable(),
  fimReal: z.string().nullable(),
  progresso: z.number({ error: "Percentual inválido." }).optional(),
  custoRealTerceiro: z
    .number({ error: "Valor inválido." })
    .min(0, "O valor não pode ser negativo.")
    .max(9_999_999_999, "Valor alto demais.")
    .nullable()
    .optional(),
  /**
   * As datas reais que a tela mostrava ao abrir. Diferentes das gravadas = outra pessoa (ou outra aba) salvou no meio:
   * recusa em vez de sobrescrever as datas dela. Ausente = não confere (chamadas antigas, smoke). O % não entra: a tela
   * mostra o % do motor (agrupamento, data de status), que pode diferir do gravado sem ninguém ter mexido.
   */
  esperado: z.object({ inicioReal: z.string().nullable(), fimReal: z.string().nullable() }).optional(),
});

