import { extrairIdDoYoutube } from "./youtube";

/** Regras do formulário de cadastro do vídeo. Puro: roda no navegador. */

/** O campo do link ainda aponta para o vídeo que está na prévia? Sem isso, salvar gravaria o link anterior. */
export function linkConfere(link: string, youtubeId: string | null): boolean {
  return youtubeId !== null && extrairIdDoYoutube(link) === youtubeId;
}

/**
 * Título depois que a prévia responde. O que a pessoa digitou fica; só se troca o campo vazio ou o título que o
 * próprio formulário tinha preenchido (`automatico`).
 */
export function tituloDepoisDaPrevia(atual: string, sugerido: string | null, automatico: string | null): string {
  if (atual.trim() && atual !== automatico) return atual;
  return sugerido ?? "";
}
