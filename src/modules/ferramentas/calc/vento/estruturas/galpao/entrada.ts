/** Entrada do vento em galpão (NBR 6123:2023): tipos puros. As regras estão em `regras.ts`, a forma em `entrada-schema.ts`. */

import type { CondicaoCpi, EscolhasVento } from "../tipos";

export type Cobertura = "duas_aguas" | "uma_agua" | "calha_central";

/** Como a pessoa digita a inclinação: θ em graus, i em porcento ou a altura c da cumeeira sobre o beiral (m). */
export type ModoInclinacao = "graus" | "porcento" | "altura";

export type EntradaGalpao = EscolhasVento & {
  cobertura: Cobertura;
  /** Comprimento (m), a ≥ b, ao longo da cumeeira. */
  a: number;
  /** Largura (m), a menor dimensão em planta. */
  b: number;
  /**
   * Pé-direito (m): no beiral baixo (uma água) ou no beiral (duas águas; calha central: topo das paredes, a calha fica
   * em h − c).
   */
  h: number;
  /**
   * Altura h'p da platibanda acima do beiral (m, ≥ 0), só na calha central (Tabela 9); nas outras coberturas não é
   * lida.
   */
  platibanda: number;
  /** O que a pessoa digitou. Na calha o sinal digitado não importa: a conta usa sempre θ negativo. */
  inclinacao: { modo: ModoInclinacao; valor: number };
  /** Distância entre pórticos (m). */
  espacamentoPorticos: number;
  /** Distância entre terças de cobertura (m, ao longo da água). */
  tercasCobertura: number;
  /** Distância entre terças de fechamento (m). */
  tercasFechamento: number;
  cpi: CondicaoCpi;
  /** "faixas" = q por faixa de altura nas paredes; "topo" = uma faixa só, avaliada no topo. */
  modoQ: "faixas" | "topo";
  /** Alturas de corte das faixas das paredes (m); fora de 0 < z < h são ignoradas. */
  cortes: number[];
  /** Coeficiente de atrito Ct. */
  ct: 0.01 | 0.02 | 0.04;
  altaTurbulencia: boolean;
};

/**
 * Geometria derivada. Na calha, θ e i são negativos e `c` é a profundidade do V abaixo do beiral; nas outras coberturas
 * `c` é a subida (positiva).
 */
export type GeometriaGalpao = {
  a: number;
  b: number;
  h: number;
  /** Inclinação da cobertura em graus (negativa na calha). */
  theta: number;
  /** Inclinação em porcento, 100·tgθ (negativa na calha). */
  i: number;
  /**
   * Desnível da cobertura (m): subida (b/2)·tgθ nas duas águas e b·tgθ na uma água; na calha, a profundidade do V,
   * (b/2)·tg|θ| ABAIXO do beiral (a calha fica em h − c).
   */
  c: number;
  /** Ponto mais alto: h + c (duas águas, uma água); na calha, o topo da platibanda, h + h'p. */
  H: number;
  hb: number;
  ab: number;
  /** Comprimento x1 da Tabela 7: min(max(b/3, a/4), 2h). */
  x1: number;
  /** Largura y das faixas de oitão: min(h, 0,15·b). */
  y: number;
  /** Faixa de cpe médio das paredes: min(0,2·b, h). */
  faixaCpeParede: number;
  /** Comprimento inclinado de uma água: (b/2)/cosθ (duas águas e calha) ou b/cosθ (uma água). */
  comprimentoAgua: number;
  /** Altura h'p da platibanda acima do beiral (só na calha) = a platibanda digitada. */
  hp?: number;
};
