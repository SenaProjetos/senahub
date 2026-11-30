/**
 * Link do YouTube → ID do vídeo, e as URLs que o catálogo monta a partir do ID. Puro: roda no navegador (cadastro)
 * e no servidor (prévia e schema).
 */

/** ID de vídeo do YouTube: 11 caracteres de [A-Za-z0-9_-]. */
export const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;

export const MOTIVO_LINK_INVALIDO = "Cole o link de um vídeo do YouTube (youtu.be/… ou youtube.com/watch?v=…).";

const HOSTS_YOUTUBE = new Set(["youtube.com", "youtube-nocookie.com"]);
const ROTAS_COM_ID = new Set(["embed", "shorts", "live"]);

/** ID do vídeo num link do YouTube (ou o ID solto). Link de canal, playlist ou de outro site = `null`. */
export function extrairIdDoYoutube(texto: string): string | null {
  const limpo = texto.trim();
  if (!limpo) return null;
  if (ID_YOUTUBE.test(limpo)) return limpo;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(limpo) ? limpo : `https://${limpo}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, "");
  const segmentos = url.pathname.split("/").filter(Boolean);

  let candidato: string | null = null;
  if (host === "youtu.be") {
    candidato = segmentos[0] ?? null;
  } else if (HOSTS_YOUTUBE.has(host)) {
    if (segmentos[0] === "watch") candidato = url.searchParams.get("v");
    else if (ROTAS_COM_ID.has(segmentos[0] ?? "")) candidato = segmentos[1] ?? null;
  }
  return candidato && ID_YOUTUBE.test(candidato) ? candidato : null;
}

export function urlDaMiniatura(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/** Link curto do vídeo, opcionalmente num tempo (segundos). */
export function linkNoYoutube(id: string, inicioSeg?: number): string {
  const base = `https://youtu.be/${id}`;
  return inicioSeg && inicioSeg > 0 ? `${base}?t=${Math.floor(inicioSeg)}` : base;
}
