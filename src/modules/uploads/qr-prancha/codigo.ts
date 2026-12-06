import { randomInt } from "node:crypto";

/**
 * Código curto do QR de uma prancha (spec §6.2). PURO (o sorteio é injetável). Sem 0/O/1/I/L, que se
 * confundem quando alguém digita o endereço lido de uma folha.
 */
export const ALFABETO_CODIGO_QR = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const TAMANHO_CODIGO_QR = 10;

export function gerarCodigoQr(aleatorio: (max: number) => number = randomInt): string {
  let c = "";
  for (let i = 0; i < TAMANHO_CODIGO_QR; i++) c += ALFABETO_CODIGO_QR[aleatorio(ALFABETO_CODIGO_QR.length)];
  return c;
}
