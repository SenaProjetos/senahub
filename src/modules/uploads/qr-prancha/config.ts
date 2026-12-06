import { z } from "zod";

/**
 * Configuração do QR na prancha (spec docs/superpowers/specs/2026-12-06-qr-prancha-design.md §6.1). PURO.
 * Fica desligada até a equipe adotar o carimbo novo com o marcador.
 */
export const CHAVE_CONFIG_QR_PRANCHA = "arquivos.qrPrancha";

export type ConfigQrPrancha = { ativo: boolean; marcador: string; tamanhoMm: number };

export const CONFIG_QR_PADRAO: ConfigQrPrancha = { ativo: false, marcador: "QR-SENAHUB", tamanhoMm: 25 };

export const TAMANHO_QR_MIN_MM = 15;
export const TAMANHO_QR_MAX_MM = 40;

export const configQrSchema = z.object({
  // campo-ok: marcador do carimbo, texto livre (não é campo com formato)
  marcador: z.string({ error: "Informe o texto do marcador." }).trim().min(3, "Use de 3 a 40 caracteres.").max(40, "Use de 3 a 40 caracteres."),
  tamanhoMm: z
    .number({ error: "Use um número inteiro de milímetros." })
    .int("Use um número inteiro de milímetros.")
    .min(TAMANHO_QR_MIN_MM, `Use de ${TAMANHO_QR_MIN_MM} a ${TAMANHO_QR_MAX_MM} mm.`)
    .max(TAMANHO_QR_MAX_MM, `Use de ${TAMANHO_QR_MIN_MM} a ${TAMANHO_QR_MAX_MM} mm.`),
});

/** Valor gravado → configuração. Ausente ou ilegível = padrão; cada campo inválido cai no do padrão. */
export function normalizarConfigQr(valor: unknown): ConfigQrPrancha {
  const v = valor && typeof valor === "object" ? (valor as Record<string, unknown>) : {};
  const marcador = configQrSchema.shape.marcador.safeParse(v.marcador);
  const tamanho = configQrSchema.shape.tamanhoMm.safeParse(v.tamanhoMm);
  return {
    ativo: v.ativo === true,
    marcador: marcador.success ? marcador.data : CONFIG_QR_PADRAO.marcador,
    tamanhoMm: tamanho.success ? tamanho.data : CONFIG_QR_PADRAO.tamanhoMm,
  };
}
