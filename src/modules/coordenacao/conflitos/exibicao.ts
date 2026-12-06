/**
 * A barra "Exibição" dos resultados (Display settings do Clash Detective): as cores dos dois elementos, o que acontece
 * com o resto do modelo e se a câmera vai até o conflito. Fica no navegador da pessoa. Puro.
 */

export type Isolamento = "esmaecer" | "ocultar" | "nenhum";

export type PreferenciasExibicao = {
  /** Cor do elemento da Seleção A, "#rrggbb". */
  corA: string;
  corB: string;
  isolamento: Isolamento;
  /** Ao escolher um conflito, a câmera vai até ele. */
  cameraAcompanha: boolean;
};

/** Vermelho e azul — os mesmos do relatório. */
export const EXIBICAO_PADRAO: PreferenciasExibicao = {
  corA: "#dc2626",
  corB: "#2563eb",
  isolamento: "esmaecer",
  cameraAcompanha: true,
};

export const ROTULO_ISOLAMENTO: Record<Isolamento, string> = {
  esmaecer: "Esmaecer o resto",
  ocultar: "Ocultar o resto",
  nenhum: "Não mexer no resto",
};

export const CHAVE_EXIBICAO = "senahub:coordenacao:conflitos:exibicao";

const HEX = /^#[0-9a-f]{6}$/i;

export function lerExibicao(texto: string | null | undefined): PreferenciasExibicao {
  if (!texto) return EXIBICAO_PADRAO;
  try {
    const r = JSON.parse(texto) as Record<string, unknown>;
    if (!r || typeof r !== "object") return EXIBICAO_PADRAO;
    return {
      corA: typeof r.corA === "string" && HEX.test(r.corA) ? r.corA.toLowerCase() : EXIBICAO_PADRAO.corA,
      corB: typeof r.corB === "string" && HEX.test(r.corB) ? r.corB.toLowerCase() : EXIBICAO_PADRAO.corB,
      isolamento:
        r.isolamento === "esmaecer" || r.isolamento === "ocultar" || r.isolamento === "nenhum"
          ? r.isolamento
          : EXIBICAO_PADRAO.isolamento,
      cameraAcompanha: typeof r.cameraAcompanha === "boolean" ? r.cameraAcompanha : EXIBICAO_PADRAO.cameraAcompanha,
    };
  } catch {
    return EXIBICAO_PADRAO;
  }
}

/** "#dc2626" → 0xdc2626, o formato do motor. */
export function corParaNumero(hex: string): number {
  return HEX.test(hex) ? parseInt(hex.slice(1), 16) : 0;
}
