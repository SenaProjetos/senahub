/**
 * Qualidade do visualizador 3D (Coordenação e portal do cliente): o que cada nível liga e qual nível o aparelho
 * recebe na primeira vez. Puro — o engine aplica, a tela escolhe e guarda a escolha neste navegador.
 */

export type QualidadeViewer = "leve" | "normal";

export const QUALIDADES_VIEWER: readonly { id: QualidadeViewer; rotulo: string; descricao: string }[] = [
  { id: "leve", rotulo: "Leve", descricao: "Para celular e computador mais simples: menos detalhe ao longe." },
  { id: "normal", rotulo: "Normal", descricao: "Resolução da tela e mais detalhe nos elementos pequenos." },
];

export type PerfilQualidade = {
  /** Teto do devicePixelRatio do canvas. */
  pixelRatioMaximo: number;
  /**
   * `graphicsQuality` do fragments (0 a 1). Quanto maior, menores na tela os elementos que ele ainda desenha e
   * mais perto vira a troca para a geometria simplificada.
   */
  qualidadeGrafica: number;
  /** Espera (ms) depois do último movimento do corte antes de calcular a face cortada. */
  esperaDaFaceDoCorte: number;
};

const PERFIS: Record<QualidadeViewer, PerfilQualidade> = {
  // O mesmo detalhe de antes desta opção existir (graphicsQuality 0, o padrão da biblioteca), sem a tela retina.
  leve: { pixelRatioMaximo: 1, qualidadeGrafica: 0, esperaDaFaceDoCorte: 450 },
  normal: { pixelRatioMaximo: 2, qualidadeGrafica: 0.5, esperaDaFaceDoCorte: 120 },
};

export function perfilDaQualidade(qualidade: QualidadeViewer): PerfilQualidade {
  return PERFIS[qualidade];
}

export function ehQualidadeViewer(valor: unknown): valor is QualidadeViewer {
  return valor === "leve" || valor === "normal";
}

/** O que o navegador conta do aparelho (`navigator.deviceMemory` só existe no Chrome/Edge). */
export type Aparelho = { memoriaGb?: number | null; nucleos?: number | null };

/** Aparelho com até 4 GB de memória ou até 4 núcleos começa no Leve; sem a informação, Normal. */
export function qualidadeDoAparelho(aparelho: Aparelho): QualidadeViewer {
  const { memoriaGb, nucleos } = aparelho;
  if (memoriaGb != null && memoriaGb > 0 && memoriaGb <= 4) return "leve";
  if (nucleos != null && nucleos > 0 && nucleos <= 4) return "leve";
  return "normal";
}

/** A escolha guardada vence; sem ela (ou com valor estranho), o nível do aparelho. */
export function qualidadeInicial(salva: unknown, aparelho: Aparelho): QualidadeViewer {
  return ehQualidadeViewer(salva) ? salva : qualidadeDoAparelho(aparelho);
}

/** Chave no localStorage — a escolha é por navegador, não por pessoa. */
export const CHAVE_QUALIDADE_VIEWER = "senahub:viewer3d:qualidade";
