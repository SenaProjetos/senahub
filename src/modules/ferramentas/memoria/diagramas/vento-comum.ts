/**
 * Base comum dos desenhos do vento (ábaco, perfil, planta, elevação, mapa): a paleta, o escape de texto e a quebra de
 * linha. Puro.
 *
 * Cores fixas em hex (Ruling 15): o SVG vai para o PDF/DOCX sem o CSS do app, então `var(--…)` não serve. São os
 * tokens do SenaHub no tema claro (globals.css) — todo desenho do vento tira a cor DAQUI, e o teste confere.
 */

export const PALETA_VENTO = {
  fundo: "#ffffff",
  /** --foreground / --chart-1 */
  texto: "#1c2d58",
  /** --muted-foreground */
  suave: "#586771",
  /** --border */
  borda: "#cacac8",
  /** --destructive */
  destaque: "#b05050",
  /** --success */
  sucesso: "#3e7d63",
  /** --warning */
  aviso: "#a87e2f",
  /** Uma cor por faixa / série: --chart-1, --chart-3, --chart-4, --chart-5, --chart-2. */
  series: ["#1c2d58", "#2e7d96", "#a87e2f", "#3e7d63", "#576980"],
} as const;

/** Todas as cores da paleta. */
export const CORES_VENTO: ReadonlySet<string> = new Set(
  Object.values(PALETA_VENTO).flatMap((v) => (typeof v === "string" ? [v] : [...v])),
);

/** Cor da série `i` (cicla). */
export const corDaSerie = (i: number): string => PALETA_VENTO.series[((i % 5) + 5) % 5];

/** Família de fonte de todos os desenhos do vento. */
export const FONTE_VENTO = "Segoe UI, Arial, Helvetica, sans-serif";

/** Escape de texto para dentro do SVG (conteúdo e atributos). */
export function escSvg(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Coordenada com uma casa (ponto decimal, que é o do SVG). */
export const c = (n: number): string => (Math.round(n * 10) / 10).toFixed(1);

/**
 * Largura estimada de um texto (px) na fonte dos desenhos: 0,6 da altura por caractere, a favor de caber (a Segoe UI e
 * a Arial ficam perto de 0,5 nos números).
 */
export const larguraDoTexto = (texto: string, fonte: number): number => texto.length * fonte * 0.6;

/** Quebra o texto em linhas de até `largura` caracteres, por palavra. */
export function quebrarTexto(texto: string, largura: number): string[] {
  const linhas: string[] = [];
  let atual = "";
  for (const palavra of texto.split(/\s+/).filter(Boolean)) {
    if (atual && atual.length + 1 + palavra.length > largura) {
      linhas.push(atual);
      atual = palavra;
    } else {
      atual = atual ? `${atual} ${palavra}` : palavra;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/** `<text>` de várias linhas (uma `<tspan>` por linha), com o texto escapado. */
export function textoEmLinhas(
  linhas: string[],
  x: number,
  y: number,
  atributos: string,
  entrelinha = 14,
): string {
  const tspans = linhas.map((l, i) => `<tspan x="${c(x)}" dy="${i === 0 ? 0 : entrelinha}">${escSvg(l)}</tspan>`);
  return `<text x="${c(x)}" y="${c(y)}" ${atributos}>${tspans.join("")}</text>`;
}

/** Abertura do `<svg>` dos desenhos do vento (fundo branco, fonte única). */
export function abrirSvg(largura: number, altura: number, titulo: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largura} ${altura}" width="${largura}" ` +
    `height="${altura}" font-family="${FONTE_VENTO}" role="img" aria-label="${escSvg(titulo)}">` +
    `<rect x="0" y="0" width="${largura}" height="${altura}" fill="${PALETA_VENTO.fundo}"/>`
  );
}

/** Seta de `de` a `para` (linha + ponta cheia de 7 px), na cor dada; coordenadas de tela. */
export function svgSeta(de: readonly [number, number], para: readonly [number, number], cor: string): string {
  const ang = Math.atan2(para[1] - de[1], para[0] - de[0]);
  const ponta = 7;
  return (
    `<line x1="${c(de[0])}" y1="${c(de[1])}" x2="${c(para[0] - (ponta / 2) * Math.cos(ang))}" y2="${c(para[1] - (ponta / 2) * Math.sin(ang))}" stroke="${cor}" stroke-width="1.5"/>` +
    `<polygon points="${c(para[0])},${c(para[1])} ${c(para[0] - ponta * Math.cos(ang - 0.4))},${c(para[1] - ponta * Math.sin(ang - 0.4))} ${c(para[0] - ponta * Math.cos(ang + 0.4))},${c(para[1] - ponta * Math.sin(ang + 0.4))}" fill="${cor}"/>`
  );
}

/**
 * Cores usadas no SVG que não são da paleta (para os testes): todo `#hex` e todo valor de `fill`, `stroke`,
 * `stop-color` e `color` que não seja `none`.
 */
export function coresForaDaPaleta(svg: string): string[] {
  const usadas = new Set<string>();
  for (const m of svg.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) usadas.add(m[0].toLowerCase());
  for (const m of svg.matchAll(/(?:^|[\s"';])(?:fill|stroke|stop-color|color)\s*[=:]\s*"?([^"';\s>]+)/g)) {
    if (m[1] !== "none") usadas.add(m[1].toLowerCase());
  }
  return [...usadas].filter((cor) => !CORES_VENTO.has(cor));
}
