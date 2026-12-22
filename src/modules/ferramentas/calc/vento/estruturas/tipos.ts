/** Tipos comuns do vento em estruturas (NBR 6123:2023): galpões e coberturas. Puro: sem I/O. */

import type { ParametrosS1 } from "../s1";
import type { Categoria, Classe, Direcao, GrupoS3 } from "../tipos";

/**
 * Condição de permeabilidade que dá o cpi (6.3.2). "empenas" = as faces x = 0 e x = a; "laterais" = y = 0 e y = b.
 * `barlavento` = abertura dominante a barlavento (proporção das áreas); `informado` vale para todas as direções.
 */
export type CondicaoCpi =
  | { tipo: "duas_faces"; facesPermeaveis: "empenas" | "laterais" }
  | { tipo: "quatro_faces" }
  | { tipo: "estanque" }
  | { tipo: "barlavento"; proporcao: number }
  | { tipo: "informado"; valores: number[]; justificativa: string };

/** Uma hipótese de pressão interna: cada uma é um caso de carga independente. */
export type CasoCpi = { cpi: number; rotulo: string };

/** Pressão dinâmica de uma faixa de altura [z0, z1]; q em N/m². */
export type FaixaQ = { z0: number; z1: number; s2: number; vk: number; q: number };

/** Escolhas do vento que valem para o galpão inteiro. */
export type EscolhasVento = {
  v0: number;
  s1: Record<Direcao, ParametrosS1>;
  categoria: Categoria;
  classe: Classe;
  grupoS3: GrupoS3;
  /** Opção 0,92·S3 só para a vedação (nota da Tabela 4). */
  reduzirS3Vedacao: boolean;
};
