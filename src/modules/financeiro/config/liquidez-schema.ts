/** Formato da configuração do planejador (Zod) — fora de `liquidez.ts`, que a tela importa, para o Zod não ir ao navegador. */
import { z } from "zod";
import { CONFIG_LIQUIDEZ_PADRAO, type ConfigLiquidez } from "./liquidez";

export const configLiquidezSchema = z.object({
  reservaMinima: z.number().int().min(0).max(100_000_000_000),
  horizontePadraoDias: z.union([z.literal(30), z.literal(60), z.literal(90), z.literal(180)]),
  diasParaIncerta: z.number().int().min(1).max(365),
  distribuirDesde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data inicial.").nullable().default(null),
});

/** Lê o JSON guardado campo a campo; o que faltar ou vier inválido volta ao padrão. */
export function normalizarConfigLiquidez(valor: unknown): ConfigLiquidez {
  if (typeof valor !== "object" || valor === null) return { ...CONFIG_LIQUIDEZ_PADRAO };
  const v = valor as Record<string, unknown>;
  const campo = <K extends keyof ConfigLiquidez>(k: K): ConfigLiquidez[K] => {
    const r = configLiquidezSchema.shape[k].safeParse(v[k]);
    return (r.success ? r.data : CONFIG_LIQUIDEZ_PADRAO[k]) as ConfigLiquidez[K];
  };
  return {
    reservaMinima: campo("reservaMinima"),
    horizontePadraoDias: campo("horizontePadraoDias"),
    diasParaIncerta: campo("diasParaIncerta"),
    distribuirDesde: campo("distribuirDesde"),
  };
}
