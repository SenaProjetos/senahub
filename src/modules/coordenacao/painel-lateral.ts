/**
 * Preferências do painel lateral do visualizador 3D (dock à esquerda, no jeito do Navisworks): fixado ou flutuante e a
 * largura. Puro — a tela guarda no `localStorage` e lê de volta por aqui, então um valor velho ou estragado nunca quebra
 * a tela.
 */

export const LARGURA_MINIMA_PAINEL = 320;
export const LARGURA_MAXIMA_PAINEL = 760;
export const LARGURA_PADRAO_PAINEL = 420;
/** Passo das setas do teclado na alça de largura. */
export const PASSO_LARGURA_PAINEL = 16;

export const CHAVE_PREFERENCIAS_PAINEL = "senahub:coordenacao:painel-lateral";

export type PreferenciasPainel = { fixado: boolean; largura: number };

export const PREFERENCIAS_PADRAO: PreferenciasPainel = { fixado: true, largura: LARGURA_PADRAO_PAINEL };

/** Largura dentro dos limites e, se der, sem comer o modelo: o modelo fica com pelo menos 360 px. */
export function limitarLargura(largura: number, larguraDoQuadro?: number): number {
  let maximo = LARGURA_MAXIMA_PAINEL;
  if (larguraDoQuadro !== undefined && Number.isFinite(larguraDoQuadro)) {
    maximo = Math.min(maximo, Math.max(LARGURA_MINIMA_PAINEL, larguraDoQuadro - 360));
  }
  if (!Number.isFinite(largura)) return Math.min(LARGURA_PADRAO_PAINEL, maximo);
  return Math.round(Math.min(maximo, Math.max(LARGURA_MINIMA_PAINEL, largura)));
}

export function lerPreferencias(texto: string | null | undefined): PreferenciasPainel {
  if (!texto) return PREFERENCIAS_PADRAO;
  try {
    const bruto = JSON.parse(texto) as unknown;
    if (!bruto || typeof bruto !== "object") return PREFERENCIAS_PADRAO;
    const r = bruto as Record<string, unknown>;
    return {
      fixado: typeof r.fixado === "boolean" ? r.fixado : PREFERENCIAS_PADRAO.fixado,
      largura: typeof r.largura === "number" ? limitarLargura(r.largura) : PREFERENCIAS_PADRAO.largura,
    };
  } catch {
    return PREFERENCIAS_PADRAO;
  }
}

export function gravarPreferencias(p: PreferenciasPainel): string {
  return JSON.stringify({ fixado: p.fixado, largura: limitarLargura(p.largura) });
}
