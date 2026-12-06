/**
 * Ajustes do relatório de conflitos que valem para todos os projetos: os limites da gravidade pela penetração e o logo da
 * faixa. Guardados em `ConfigSistema` (`coordenacao.relatorioConflitos`); valor ilegível no banco = padrão. PURO.
 * Spec: docs/superpowers/specs/2026-12-06-relatorio-conflitos-melhorias-design.md.
 */
import { z } from "zod";

export const CHAVE_AJUSTES_RELATORIO = "coordenacao.relatorioConflitos";

export const LOGOS_RELATORIO = ["senahub", "sena"] as const;
export type LogoRelatorio = (typeof LOGOS_RELATORIO)[number];

export const ROTULO_LOGO: Record<LogoRelatorio, string> = { senahub: "SenaHub", sena: "Sena Projetos" };

/** Logo claro (para a faixa escura do relatório), servido de `public/`. */
export const ARQUIVO_LOGO: Record<LogoRelatorio, string> = {
  senahub: "/MARCA/logo_completa_dark.svg",
  sena: "/MARCA/logo_sena_completa_dark.svg",
};

export type AjustesRelatorio = { leveAteCm: number; mediaAteCm: number; logo: LogoRelatorio };

/** Decisão do dono (06/12/2026): leve até 2 cm, média até 10 cm, grave acima; logo do SenaHub. */
export const AJUSTES_PADRAO: AjustesRelatorio = { leveAteCm: 2, mediaAteCm: 10, logo: "senahub" };

export const MOTIVO_LIMITES = "A média tem de ser maior que a leve, e as duas entre 0,1 e 100 cm.";

const cm = z.number({ message: MOTIVO_LIMITES }).min(0.1, MOTIVO_LIMITES).max(100, MOTIVO_LIMITES);

export const ajustesSchema = z
  .object({ leveAteCm: cm, mediaAteCm: cm, logo: z.enum(LOGOS_RELATORIO, { message: "Escolha um dos logos da lista." }) })
  .refine((a) => a.mediaAteCm > a.leveAteCm, { message: MOTIVO_LIMITES, path: ["mediaAteCm"] });

/** O valor do banco como ajustes; qualquer coisa fora do formato volta ao padrão. */
export function lerAjustes(valor: unknown): AjustesRelatorio {
  const r = ajustesSchema.safeParse(valor);
  return r.success ? r.data : AJUSTES_PADRAO;
}
