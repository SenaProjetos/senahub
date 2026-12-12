/**
 * Leitura do rascunho da simulação: valida o que voltar do `sessionStorage` — texto mexido à mão ou de uma versão
 * antiga vira "sem rascunho", nunca um estado quebrado. Usa o Zod; a tela importa este arquivo com `import()`.
 */
import { z } from "zod";
import { ajusteSchema } from "@/modules/financeiro/liquidez/ajustes-schema";
import type { Rascunho } from "./rascunho";

const rascunhoSchema = z.object({
  eixos: z.object({
    entradas: z.enum(["confirmadas", "provaveis", "estimadas", "todas"]),
    compromissos: z.enum(["todos", "p1p2", "p1"]),
  }),
  ajustes: z.array(ajusteSchema).max(500),
});

/** Texto do `sessionStorage` → rascunho válido, ou `null` (nada guardado ou inválido). */
export function lerRascunho(texto: string | null | undefined): Rascunho | null {
  if (!texto) return null;
  try {
    const r = rascunhoSchema.safeParse(JSON.parse(texto));
    return r.success ? (r.data as Rascunho) : null;
  } catch {
    return null;
  }
}
