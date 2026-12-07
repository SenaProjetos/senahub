/**
 * PIX copia e cola (BR Code, padrão EMV do BACEN): campos TLV (id de 2 dígitos, tamanho de 2, valor) e o CRC16
 * (CCITT-FALSE: polinômio 0x1021, início 0xFFFF) sobre tudo até o "6304" inclusive. Puro.
 */
import type { LeituraDocumento } from "./tipos";

export function crc16(texto: string): string {
  let crc = 0xffff;
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Campos de primeiro nível do BR Code; `null` se a estrutura não fecha. */
export function camposTlv(texto: string): Map<string, string> | null {
  const m = new Map<string, string>();
  let i = 0;
  while (i < texto.length) {
    const id = texto.slice(i, i + 2);
    const n = Number(texto.slice(i + 2, i + 4));
    if (!/^\d{2}$/.test(id) || !Number.isInteger(n) || i + 4 + n > texto.length) return null;
    m.set(id, texto.slice(i + 4, i + 4 + n));
    i += 4 + n;
  }
  return m;
}

/** O BR Code com CRC conferido, ou `null`. Aceita quebras de linha no meio (copiado de PDF). */
export function brCodeValido(entrada: string): string | null {
  const t = entrada.replace(/[\r\n]+/g, "").trim();
  if (!t.startsWith("000201")) return null;
  const pos = t.lastIndexOf("6304");
  if (pos < 0 || t.length !== pos + 8) return null;
  if (crc16(t.slice(0, pos + 4)) !== t.slice(pos + 4).toUpperCase()) return null;
  return camposTlv(t) ? t : null;
}

export function lerPix(brCode: string): LeituraDocumento {
  const c = camposTlv(brCode)!;
  const nome = (c.get("59") ?? "").trim();
  const cidade = (c.get("60") ?? "").trim();
  const conta = camposTlv(c.get("26") ?? "");
  const chave = conta?.get("01") ?? null;
  const leitura: LeituraDocumento = {
    origem: "pix",
    rotulo: "PIX copia e cola",
    forma: { valor: "PIX", confianca: "exato" },
    emitente: { valor: { documento: null, nome: nome || null }, confianca: "exato" },
    notas: [`Recebedor: ${nome || "sem nome"}${cidade ? ` · ${cidade}` : ""}${chave ? ` · chave ${chave}` : ""}.`],
  };
  const valor = Number(c.get("54"));
  if (c.has("54") && Number.isFinite(valor) && valor > 0) leitura.valor = { valor: Math.round(valor * 100) / 100, confianca: "exato" };
  else leitura.notas.push("Este PIX não traz valor: preencha o valor.");
  if (nome) leitura.descricao = { valor: `PIX — ${nome}`, confianca: "exato" };
  return leitura;
}
