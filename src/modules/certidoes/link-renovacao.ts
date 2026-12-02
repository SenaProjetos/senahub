/**
 * Link da página do órgão onde a certidão é emitida/renovada online — **puro**.
 *
 * Fonte única do que o schema aceita e do que a tela abre: só `http`/`https` (nunca `javascript:`
 * ou `data:`, que virariam código ao clicar), e endereço digitado sem protocolo ("www.gov.br/…")
 * ganha `https://`, que é como quem copia da barra do navegador costuma colar.
 */

export const LINK_RENOVACAO_MAX = 500;
export const MSG_LINK_RENOVACAO_LONGO = `O endereço aceita até ${LINK_RENOVACAO_MAX} caracteres.`;
export const MSG_LINK_RENOVACAO_INVALIDO =
  "Informe o endereço do site do órgão (ex.: https://www.gov.br/...).";

/** `""`/espaços = sem link (`null`). Sem protocolo ganha `https://`. Não valida — ver `linkRenovacaoValido`. */
export function normalizarLinkRenovacao(bruto: string | null | undefined): string | null {
  const texto = (bruto ?? "").trim();
  if (!texto) return null;
  // `scheme:` seguido de dígito é porta ("www.gov.br:8080/x"), não protocolo.
  return /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(texto) ? texto : `https://${texto}`;
}

/** Endereço que a tela pode abrir: `http(s)`, sem usuário/senha, com um host que tenha ponto (ou `localhost`). */
export function linkRenovacaoValido(link: string): boolean {
  if (link.length > LINK_RENOVACAO_MAX || /\s/.test(link)) return false;
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  // Usuário/senha no endereço ficariam à mostra na lista e na planilha exportada.
  if (url.username || url.password) return false;
  return url.hostname === "localhost" || url.hostname.includes(".");
}

/** O que a tela mostra no lugar do endereço inteiro: o domínio, sem `www.`. */
export function dominioDoLink(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return link;
  }
}
