/**
 * Aparência do visualizador 3D (Coordenação e portal): fundo da cena e as regras de material físico que o engine
 * aplica aos materiais do fragments. Puro — sem three; o engine e a tela aplicam.
 */

export type FundoViewer = "ceu" | "escuro" | "claro";

export const FUNDOS_VIEWER: readonly { id: FundoViewer; rotulo: string; descricao: string }[] = [
  { id: "ceu", rotulo: "Céu", descricao: "Degradê de céu claro, como uma foto externa." },
  { id: "escuro", rotulo: "Escuro", descricao: "O fundo azul do sistema." },
  { id: "claro", rotulo: "Claro", descricao: "Cinza bem claro, bom para imprimir." },
];

export function ehFundoViewer(valor: unknown): valor is FundoViewer {
  return valor === "ceu" || valor === "escuro" || valor === "claro";
}

/** A escolha guardada vence; sem ela (ou com valor estranho), o céu. */
export function fundoInicial(salvo: unknown): FundoViewer {
  return ehFundoViewer(salvo) ? salvo : "ceu";
}

/** Chave no localStorage — como a qualidade, a escolha é por navegador. */
export const CHAVE_FUNDO_VIEWER = "senahub:viewer3d:fundo";

/** `customId` do material do fantasma (destaque de modelo) — o engine marca, a regra do vidro respeita. */
export const MARCA_FANTASMA = "senahub:fantasma";

/**
 * `customId` dos materiais de realce (seleção, mouse, conflito, diff): o engine marca, e a cor única do modelo não os
 * pinta — senão a seleção sumiria na cor da disciplina.
 */
export const MARCA_REALCE = "senahub:realce";

/** Opacidade abaixo da qual o material conta como vidro (o IFC dá ao vidro uma cor translúcida). */
export const OPACIDADE_DE_VIDRO = 0.95;

export type MaterialFisico = {
  rugosidade: number;
  metalico: number;
  /** Opacidade final (o vidro do IFC às vezes vem quase opaco; vidro aqui é sempre translúcido). */
  opacidade: number;
  /** Mistura da cor original com o azul do vidro (0 = cor do IFC). */
  tintaDeVidro: number;
  /** Vidro não faz sombra: a sombra de uma janela cheia escureceria o cômodo todo. */
  fazSombra: boolean;
};

/**
 * Como um material do IFC (cor e opacidade) vira material físico: fosco e sem metal (reboco, concreto, madeira pintada),
 * ou vidro quando é translúcido. A cor nunca muda fora do vidro — "Cores do projeto" continua sendo a cor do projeto.
 */
export function materialFisicoDe(opacidade: number, marca?: string): MaterialFisico {
  // O fantasma (modelo fora do destaque) é translúcido de propósito: fica como o engine pediu, sem virar vidro.
  if (marca === MARCA_FANTASMA) {
    return { rugosidade: 0.85, metalico: 0, opacidade, tintaDeVidro: 0, fazSombra: false };
  }
  if (opacidade < OPACIDADE_DE_VIDRO) {
    return {
      rugosidade: 0.08,
      metalico: 0,
      opacidade: Math.min(Math.max(opacidade, 0.25), 0.45),
      tintaDeVidro: 0.35,
      fazSombra: false,
    };
  }
  return { rugosidade: 0.85, metalico: 0, opacidade: 1, tintaDeVidro: 0, fazSombra: true };
}

/** Recuo pela normal (m) da sombra: 1,5 texel do mapa que cobre a esfera de raio `raio`, nunca menos de 2 cm. */
export function normalBiasDaSombra(raio: number, ladoDoMapa: number): number {
  const texel = (2 * Math.max(raio, 1)) / Math.max(ladoDoMapa, 1);
  return Math.max(0.02, texel * 1.5);
}
