/**
 * Anexo do chat tocado no player de áudio (e que conta para "Ouviram").
 *
 * De 24/08/2026 até a correção de 21/12/2026 o servidor gravava toda nota de voz (WebM só
 * com áudio, do MediaRecorder) como `video/webm`, e o chat a mostrava como arquivo para
 * baixar. Essas mensagens são reconhecidas pelo nome que a gravação dá ao arquivo
 * (`audio-<carimbo>.webm`); as novas já chegam como `audio/webm` (`mimeDoWebm`).
 */
export function ehAudioDoChat(mime: string | null | undefined, nome: string | null | undefined): boolean {
  if (!mime) return false;
  if (mime.startsWith("audio/")) return true;
  return mime === "video/webm" && /^audio-\d+\.webm$/.test(nome ?? "");
}

/** Anexo do chat tocado no player de vídeo da própria tela (o que não é nota de voz). */
export function ehVideoDoChat(mime: string | null | undefined, nome: string | null | undefined): boolean {
  const base = (mime ?? "").split(";")[0].trim().toLowerCase();
  return (base === "video/mp4" || base === "video/webm") && !ehAudioDoChat(mime, nome);
}
