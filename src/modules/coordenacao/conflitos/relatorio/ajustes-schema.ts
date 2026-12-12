/** Formato dos ajustes do relatório (Zod) — fora de `ajustes.ts`, que a tela importa, para o Zod não ir ao navegador. */
import { z } from "zod";
import { AJUSTES_PADRAO, LOGOS_RELATORIO, MOTIVO_LIMITES, type AjustesRelatorio } from "./ajustes";

const cm = z.number({ message: MOTIVO_LIMITES }).min(0.1, MOTIVO_LIMITES).max(100, MOTIVO_LIMITES);

export const ajustesSchema = z
  .object({ leveAteCm: cm, mediaAteCm: cm, logo: z.enum(LOGOS_RELATORIO, { message: "Escolha um dos logos da lista." }) })
  .refine((a) => a.mediaAteCm > a.leveAteCm, { message: MOTIVO_LIMITES, path: ["mediaAteCm"] });

/** O valor do banco como ajustes; qualquer coisa fora do formato volta ao padrão. */
export function lerAjustes(valor: unknown): AjustesRelatorio {
  const r = ajustesSchema.safeParse(valor);
  return r.success ? r.data : AJUSTES_PADRAO;
}
