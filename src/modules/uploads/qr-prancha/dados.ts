import "server-only";
import { prisma } from "@/lib/prisma";
import { CHAVE_CONFIG_QR_PRANCHA, normalizarConfigQr, type ConfigQrPrancha } from "./config";
import { gerarCodigoQr } from "./codigo";

/** Configuração em vigor (`ConfigSistema` `arquivos.qrPrancha`; sem linha = desligado). */
export async function lerConfigQrPrancha(): Promise<ConfigQrPrancha> {
  const c = await prisma.configSistema.findUnique({ where: { chave: CHAVE_CONFIG_QR_PRANCHA } });
  return normalizarConfigQr(c?.valor);
}

function ehP2002(e: unknown): boolean {
  return typeof e === "object" && e !== null && "code" in e && (e as { code?: unknown }).code === "P2002";
}

/**
 * Código do QR do documento, criado na primeira vez. Dois downloads ao mesmo tempo: quem perde recebe
 * P2002 em `documentoId` e relê o código que venceu. P2002 sem linha do documento = o código sorteado já
 * existia em outro documento; sorteia de novo.
 */
export async function garantirCodigoQr(documentoId: string): Promise<string> {
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const existente = await prisma.qrPrancha.findUnique({ where: { documentoId }, select: { codigo: true } });
    if (existente) return existente.codigo;
    try {
      const criado = await prisma.qrPrancha.create({ data: { documentoId, codigo: gerarCodigoQr() }, select: { codigo: true } });
      return criado.codigo;
    } catch (e) {
      if (!ehP2002(e)) throw e;
    }
  }
  throw new Error(`Não foi possível criar o código do QR do documento ${documentoId}.`);
}
