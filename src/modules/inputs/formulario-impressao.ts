import type { SecaoBriefing } from "./briefing-schema";

/**
 * Impressão do formulário que a tela abriu. Quem ainda segue o modelo salva uma CÓPIA dele: se o modelo (ou o padrão,
 * ou o do cliente) mudou enquanto o editor estava aberto, a cópia nasceria velha — o servidor compara e recusa.
 */
export function impressaoDoFormulario(secoes: readonly SecaoBriefing[]): string {
  const texto = JSON.stringify(secoes);
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  return `${texto.length}-${(h >>> 0).toString(16)}`;
}
