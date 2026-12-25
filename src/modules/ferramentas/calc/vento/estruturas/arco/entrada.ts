/** Entrada do vento em cobertura em arco (NBR 6123:2023, 6.2.3): tipos puros. As regras estão em `regras.ts`, a forma em `entrada-schema.ts`. */

import type { CondicaoCpi, EscolhasVento } from "../tipos";

/** Critério do caso para baixo no arco aberto: Tabela 25 equivalente, coeficientes do RT (partes 1–3 e 4–6) ou nenhum. */
export type CasoParaBaixo =
  | { tipo: "tab25" }
  | { tipo: "informado"; partes1a3: number; partes4a6: number }
  | { tipo: "nenhum" };

export type EntradaArco = EscolhasVento & {
  condicao: "fechado" | "aberto";
  /** Comprimento (m), ao longo da geratriz (eixo X). */
  a: number;
  /** Vão do arco (m), ℓ2 (eixo Y). */
  b: number;
  /** Altura (m) do apoio até o arranque: paredes no fechado, pilares no aberto; 0 é aceito. */
  h: number;
  /** Flecha (m), 0 < f ≤ b/2. */
  f: number;
  /** Distância entre pórticos (m). */
  espacamentoPorticos: number;
  /** Distância entre terças de cobertura (m, ao longo do arco a partir do arranque). */
  tercasCobertura: number;
  /** Distância entre terças de fechamento (m); só no fechado. */
  tercasFechamento: number;
  /** Pressão interna por 6.3.2; só no fechado (no aberto os cpi são fixos). */
  cpi: CondicaoCpi;
  /** Coeficiente de atrito Ct; só no fechado. */
  ct: 0.01 | 0.02 | 0.04;
  /** Altura da aba (m) nas bordas longitudinais e nos oitões (0 = sem aba); só no aberto. */
  abas: { longitudinal: number; transversal: number };
  /** Só no aberto. */
  casoParaBaixo: CasoParaBaixo;
};
