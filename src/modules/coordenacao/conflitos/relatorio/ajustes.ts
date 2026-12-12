/**
 * Ajustes do relatório de conflitos que valem para todos os projetos: os limites da gravidade pela penetração e o logo da
 * faixa. Guardados em `ConfigSistema` (`coordenacao.relatorioConflitos`); valor ilegível no banco = padrão. PURO, e sem
 * Zod de propósito (a tela importa este arquivo): a leitura do banco vive em `ajustes-schema.ts`.
 * Spec: docs/superpowers/specs/2026-12-06-relatorio-conflitos-melhorias-design.md.
 */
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

