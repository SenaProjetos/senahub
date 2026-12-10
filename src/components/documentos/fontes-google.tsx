/**
 * Carrega o CSS de Google Fonts onde ele é usado. JSX puro (server e client): o React 19 sobe o
 * `<link precedence>` para o `<head>`, deduplica pelo `href` e segura a pintura do trecho até a fonte
 * chegar — o preview e o PDF (Puppeteer imprime o preview) saem já com a família certa.
 *
 * Antes o `<link>` com TODAS as famílias ficava no layout do dashboard, bloqueando a renderização de
 * toda tela por causa de um recurso que só o Estúdio usa; e a proposta pública (fora do dashboard)
 * nunca carregava as fontes.
 */
export function FontesGoogle({ href }: { href: string | null }) {
  if (!href) return null;
  return <link rel="stylesheet" href={href} precedence="fontes-documento" />;
}
