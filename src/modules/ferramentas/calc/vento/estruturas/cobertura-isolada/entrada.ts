/** Entrada do vento em cobertura isolada (NBR 6123:2023, 7.2): tipos puros. As regras estão em `regras.ts`, a forma em `entrada-schema.ts`. */

import type { EscolhasVento } from "../tipos";
import type { ModoInclinacao } from "../galpao/entrada";

export type CoberturaIsolada = "uma_agua" | "duas_aguas";

export type EntradaCobertura = EscolhasVento & {
  cobertura: CoberturaIsolada;
  /** Comprimento (m), ao longo da geratriz (eixo X). */
  a: number;
  /** Largura (m), ℓ2 de 7.2.1 (eixo Y). */
  b: number;
  /** Altura livre (m) até a aresta horizontal mais baixa: o beiral (na uma água, o beiral baixo). */
  h: number;
  /** O que a pessoa digitou: θ em graus, i em porcento ou a altura c da cumeeira sobre o beiral. */
  inclinacao: { modo: ModoInclinacao; valor: number };
  /** Distância entre pórticos (m). */
  espacamentoPorticos: number;
  /** Distância entre terças (m, ao longo da água). */
  tercas: number;
  /** Pode haver obstrução sob ou junto à cobertura (7.2.1): força o método do galpão. */
  obstrucao: boolean;
  /** Altura da aba (m) nas bordas longitudinais (ao longo de a) e transversais (ao longo de b); 0 = sem aba. */
  abas: { longitudinal: number; transversal: number };
};
