/**
 * Qualidade do visualizador 3D (Coordenação e portal do cliente): o que cada nível liga e qual nível o aparelho
 * recebe na primeira vez. Puro — o engine aplica, a tela escolhe e guarda a escolha neste navegador.
 */

export type QualidadeViewer = "leve" | "normal" | "alta";

export const QUALIDADES_VIEWER: readonly { id: QualidadeViewer; rotulo: string; descricao: string }[] = [
  { id: "leve", rotulo: "Leve", descricao: "Para celular e computador mais simples: sem sombra, menos detalhe ao longe." },
  { id: "normal", rotulo: "Normal", descricao: "Resolução da tela, sombra do sol e mais detalhe nos elementos pequenos." },
  { id: "alta", rotulo: "Alta", descricao: "Contorno nas arestas e sombra nos cantos. Pede uma placa de vídeo boa." },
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
  /** Contorno nas arestas e sombra nos cantos (pós-processamento a cada quadro). */
  posProcessamento: boolean;
  /** Lado (px) do mapa de sombra do sol; 0 = sem sombra projetada. */
  sombra: number;
  /** Com a câmera parada, a resolução sobe por este fator (1 = não refina). */
  fatorAoParar: number;
};

const PERFIS: Record<QualidadeViewer, PerfilQualidade> = {
  // O mesmo detalhe de antes desta opção existir (graphicsQuality 0, o padrão da biblioteca), sem a tela retina.
  leve: { pixelRatioMaximo: 1, qualidadeGrafica: 0, esperaDaFaceDoCorte: 450, posProcessamento: false, sombra: 0, fatorAoParar: 1 },
  normal: { pixelRatioMaximo: 2, qualidadeGrafica: 0.5, esperaDaFaceDoCorte: 120, posProcessamento: false, sombra: 2048, fatorAoParar: 1.5 },
  // Mesmo teto de resolução do Normal: o pós-processamento já multiplica o custo de cada pixel.
  alta: { pixelRatioMaximo: 2, qualidadeGrafica: 1, esperaDaFaceDoCorte: 120, posProcessamento: true, sombra: 4096, fatorAoParar: 2 },
};

export function perfilDaQualidade(qualidade: QualidadeViewer): PerfilQualidade {
  return PERFIS[qualidade];
}

export function ehQualidadeViewer(valor: unknown): valor is QualidadeViewer {
  return valor === "leve" || valor === "normal" || valor === "alta";
}

/** O que o navegador conta do aparelho (`navigator.deviceMemory` só existe no Chrome/Edge). */
export type Aparelho = { memoriaGb?: number | null; nucleos?: number | null };

/** Aparelho com até 4 GB de memória ou até 4 núcleos começa no Leve; sem a informação, Normal. Alta só por escolha. */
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

/** Quanto tempo (ms) a câmera fica parada antes do quadro refinado. */
export const ESPERA_PARA_REFINAR_MS = 400;
/** Teto absoluto do pixel ratio refinado (4K num monitor comum já passa disso). */
const PIXEL_RATIO_REFINADO_MAXIMO = 3;

/**
 * Pixel ratio do quadro: o do nível; parado, multiplicado pelo fator do nível — sem passar do teto nem do maior lado
 * que a placa aceita num buffer.
 */
export function pixelRatioDoQuadro(args: {
  base: number;
  fator: number;
  parado: boolean;
  larguraCss: number;
  alturaCss: number;
  maiorLadoDaPlaca: number;
}): number {
  const { base, fator, parado, larguraCss, alturaCss, maiorLadoDaPlaca } = args;
  if (!parado || fator <= 1) return base;
  const lado = Math.max(larguraCss, alturaCss, 1);
  const pelaPlaca = maiorLadoDaPlaca > 0 ? maiorLadoDaPlaca / lado : Infinity;
  return Math.max(base, Math.min(base * fator, PIXEL_RATIO_REFINADO_MAXIMO, pelaPlaca));
}

// ── Qualidade automática ─────────────────────────────────────

/** Quadro mais lento que isto (ms), em mediana, com a câmera andando: o giro está travando (abaixo de ~22 fps). */
export const QUADRO_LENTO_MS = 45;
/** Quantos quadros em movimento entram na conta antes de decidir. */
export const AMOSTRAS_PARA_DECIDIR = 90;

/** O nível de baixo (Alta → Normal → Leve); o Leve não tem para onde ir. */
export function nivelAbaixo(qualidade: QualidadeViewer): QualidadeViewer | null {
  if (qualidade === "alta") return "normal";
  if (qualidade === "normal") return "leve";
  return null;
}

/** Com as últimas durações de quadro em movimento (ms), o giro está lento? Mediana, para um soluço não contar. */
export function giroLento(amostras: readonly number[], limiteMs = QUADRO_LENTO_MS): boolean {
  if (amostras.length < AMOSTRAS_PARA_DECIDIR) return false;
  const ordenadas = [...amostras].sort((a, b) => a - b);
  return ordenadas[Math.floor(ordenadas.length / 2)] > limiteMs;
}
