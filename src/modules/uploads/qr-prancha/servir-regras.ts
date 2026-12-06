import { createHash } from "node:crypto";
import { normalizarMarcador } from "./localizar";

/**
 * Regras de "este download leva QR?" e do cache das cópias carimbadas (spec §6.4). PURO.
 */

/** Muda quando o desenho do QR muda: as cópias antigas deixam de ser usadas. */
export const VERSAO_CARIMBO_QR = 1;
/** O `pdf-lib` carrega o PDF inteiro na memória; acima disto a prancha sai sem QR. */
export const LIMITE_BYTES_CARIMBO_QR = 50 * 1024 * 1024;

export type MotivoSemQr = "desligado" | "nao_pdf" | "nao_liberada" | "substituido" | "grande";

export function motivoParaNaoCarimbar(e: {
  ativo: boolean;
  nomeArquivo: string;
  tamanho: number;
  revisaoId: string | null;
  revisaoLiberadaObraId: string | null;
  substituido: boolean;
}): MotivoSemQr | null {
  if (!e.ativo) return "desligado";
  if (!e.nomeArquivo.toLowerCase().endsWith(".pdf")) return "nao_pdf";
  if (!e.revisaoId || e.revisaoId !== e.revisaoLiberadaObraId) return "nao_liberada";
  if (e.substituido) return "substituido";
  if (e.tamanho > LIMITE_BYTES_CARIMBO_QR) return "grande";
  return null;
}

/**
 * Testar (Configurações) passa `forcar`: ignora "desligado", "não liberada" e "substituído", mas nunca o que não é
 * PDF nem o limite de tamanho — este é conferido à parte porque o motivo devolvido é só o primeiro que aparece.
 */
export function deveServirOriginal(e: { motivo: MotivoSemQr | null; forcar: boolean; tamanho: number }): boolean {
  if (e.tamanho > LIMITE_BYTES_CARIMBO_QR) return true;
  return e.forcar ? e.motivo === "nao_pdf" : e.motivo !== null;
}

/**
 * `<uploadId>-<hash>`: qualquer mudança no que vai desenhado (código, revisão, marcador, tamanho, endereço do sistema,
 * versão) muda a chave — cópia com o domínio antigo nunca volta a ser servida.
 */
export function chaveDoCache(p: { uploadId: string; codigo: string; numero: number; marcador: string; tamanhoMm: number; appUrl: string }): string {
  const partes = [p.codigo, p.numero, normalizarMarcador(p.marcador), p.tamanhoMm, p.appUrl.replace(/\/+$/, ""), VERSAO_CARIMBO_QR].join("|");
  return `${p.uploadId}-${createHash("sha256").update(partes, "utf8").digest("hex").slice(0, 12)}`;
}

/** `<pasta do upload>/QR/<chave>.pdf` (ou `.sem-marcador`, a resposta "não achei" guardada). */
export function caminhoDoCache(caminhoUpload: string, chave: string, semMarcador: boolean): string {
  const normal = caminhoUpload.replace(/\\/g, "/");
  const corte = normal.lastIndexOf("/");
  const pasta = corte >= 0 ? `${normal.slice(0, corte)}/` : "";
  return `${pasta}QR/${chave}${semMarcador ? ".sem-marcador" : ".pdf"}`;
}

/** URL impressa no QR — formato definitivo (spec §6.2). */
export function urlDoQr(appUrl: string, codigo: string, numero: number): string {
  return `${appUrl.replace(/\/+$/, "")}/q/${codigo}/${numero}`;
}
