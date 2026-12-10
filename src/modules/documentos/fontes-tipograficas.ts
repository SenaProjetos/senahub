/**
 * Registry de famílias tipográficas dos documentos (módulo PURO — sem
 * server-only; usado no editor client e no render server/PDF).
 *
 * `id`  → guardado em `estilo.fontFamily` do elemento.
 * `css` → valor aplicado em `font-family` (CSS).
 *
 * Catálogo curado cobrindo sans/serif/mono:
 *  - web-safe (não precisam carregar): Arial, Times New Roman, Georgia,
 *    Courier New, Verdana, Tahoma.
 *  - marca (carregadas via next/font no root layout): Schibsted Grotesk,
 *    Red Hat Mono.
 *  - Google Fonts: Roboto, Lora, Montserrat, Source Serif 4. Carregam SÓ onde
 *    um elemento as usa (`ElementoView` → `FontesGoogle`), nunca no layout: o CSS
 *    externo bloqueava a renderização de toda tela do dashboard.
 *
 * O admin escolhe quais ficam habilitadas (Configurações → Documentos),
 * persistido em ConfigSistema. Ver `fontesHabilitadas()` (server) + filtro no
 * editor (client). Uma Google Font nova precisa de `google` (o nome da família
 * no Google Fonts) — é dele que sai o endereço do <link>.
 */

export type FonteTipografica = {
  id: string;
  label: string;
  css: string;
  /** Nome da família no Google Fonts; ausente = não precisa carregar (web-safe ou marca). */
  google?: string;
};

export const FONTES_TIPOGRAFICAS: FonteTipografica[] = [
  // — Marca —
  {
    id: "schibsted-grotesk",
    label: "Schibsted Grotesk (sans da marca)",
    css: "var(--font-schibsted-grotesk), system-ui, sans-serif",
  },
  {
    id: "red-hat-mono",
    label: "Red Hat Mono (mono da marca)",
    css: "var(--font-red-hat-mono), ui-monospace, monospace",
  },
  // — Web-safe (sem carregamento) —
  {
    id: "arial",
    label: "Arial / Helvetica (sans)",
    css: "Arial, Helvetica, sans-serif",
  },
  {
    id: "verdana",
    label: "Verdana (sans)",
    css: "Verdana, Geneva, sans-serif",
  },
  {
    id: "tahoma",
    label: "Tahoma (sans)",
    css: "Tahoma, Geneva, sans-serif",
  },
  {
    id: "times-new-roman",
    label: "Times New Roman (serif)",
    css: "'Times New Roman', Times, serif",
  },
  {
    id: "georgia",
    label: "Georgia (serif p/ contratos)",
    css: "Georgia, 'Times New Roman', serif",
  },
  {
    id: "courier-new",
    label: "Courier New (mono)",
    css: "'Courier New', Courier, monospace",
  },
  // — Google Fonts (carregadas via <link>, só onde são usadas) —
  {
    id: "roboto",
    label: "Roboto (sans · Google)",
    css: "'Roboto', system-ui, sans-serif",
    google: "Roboto",
  },
  {
    id: "montserrat",
    label: "Montserrat (sans · Google)",
    css: "'Montserrat', system-ui, sans-serif",
    google: "Montserrat",
  },
  {
    id: "lora",
    label: "Lora (serif · Google)",
    css: "'Lora', Georgia, serif",
    google: "Lora",
  },
  {
    id: "source-serif-4",
    label: "Source Serif 4 (serif · Google)",
    css: "'Source Serif 4', Georgia, serif",
    google: "Source Serif 4",
  },
];

/**
 * `<link href>` do Google Fonts com as famílias pedidas (400/700, normal e itálico). `null` quando
 * nenhuma precisa carregar (web-safe e marca ficam de fora).
 */
export function hrefGoogleFonts(fontes: readonly FonteTipografica[]): string | null {
  const familias = fontes.flatMap((f) => (f.google ? [f.google] : []));
  if (familias.length === 0) return null;
  return (
    "https://fonts.googleapis.com/css2?" +
    familias.map((f) => `family=${f.replace(/ /g, "+")}:ital,wght@0,400;0,700;1,400;1,700`).join("&") +
    "&display=swap"
  );
}

/** Todas as Google Fonts do catálogo — para a tela que mostra a lista inteira (Configurações → Documentos). */
export const GOOGLE_FONTS_HREF = hrefGoogleFonts(FONTES_TIPOGRAFICAS) ?? "";

/**
 * `<link href>` só da família de um id, ou `null` se ela não precisa carregar. Um endereço por família:
 * o mesmo elemento pede sempre o mesmo, e o React deduplica `<link precedence>` pelo `href`.
 */
export function hrefGoogleDaFonte(id: string | null | undefined): string | null {
  const f = id ? FONTES_TIPOGRAFICAS.find((x) => x.id === id) : undefined;
  return f ? hrefGoogleFonts([f]) : null;
}

/** Resolve o `font-family` CSS de um id; "" / desconhecido → undefined (herda). */
export function fonteCss(id: string | null | undefined): string | undefined {
  if (!id) return undefined;
  return FONTES_TIPOGRAFICAS.find((f) => f.id === id)?.css;
}
