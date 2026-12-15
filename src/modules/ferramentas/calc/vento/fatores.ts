/**
 * Fatores de velocidade do vento (NBR 6123:2023): S2, S3, Vk, q e T1.
 * Puro. Velocidades em m/s, pressão dinâmica em N/m², alturas em m.
 */

import { FR, PARAMS_S2, S3_POR_GRUPO, ZG } from "./tabelas";
import type { Categoria, Classe, GrupoS3, SistemaEstrutural } from "./tipos";

/** A Tabela 3 começa em "< 5 m": abaixo disso vale o valor de 5 m. */
const Z_MINIMO = 5;
/** Na categoria V o S2 é constante até 10 m. */
const Z_MINIMO_CATEGORIA_V = 10;

/** S2 = bm·Fr·(z/10)^p, com z limitado ao mínimo da tabela e à altura gradiente zg. */
export function s2(z: number, categoria: Categoria, classe: Classe): number {
  const { bm, p } = PARAMS_S2[categoria][classe];
  const piso = categoria === "V" ? Z_MINIMO_CATEGORIA_V : Z_MINIMO;
  const zEfetivo = Math.min(Math.max(z, piso), ZG[categoria]);
  return bm * FR[classe] * Math.pow(zEfetivo / 10, p);
}

/** Classe pela maior dimensão da edificação: A ≤ 20 m, B ≤ 50 m, C > 50 m. */
export function classePelaDimensao(maiorDimensao: number): Classe {
  if (maiorDimensao <= 20) return "A";
  if (maiorDimensao <= 50) return "B";
  return "C";
}

export function s3(grupo: GrupoS3): number {
  return S3_POR_GRUPO[grupo];
}

/** Velocidade característica Vk = V0·S1·S2·S3. */
export function vk(v0: number, s1: number, s2Valor: number, s3Valor: number): number {
  return v0 * s1 * s2Valor * s3Valor;
}

/** Pressão dinâmica q = 0,613·Vk² (N/m²). */
export function pressaoDinamica(vkValor: number): number {
  return 0.613 * vkValor * vkValor;
}

/** Período fundamental T1 (s) da Tabela 31, pela altura total h (m). */
export function periodoFundamental(sistema: SistemaEstrutural, h: number): number {
  switch (sistema) {
    case "concreto_sem_cortinas":
      return 0.05 + 0.015 * h;
    case "concreto_com_cortinas":
      return 0.05 + 0.012 * h;
    case "aco_soldada":
      return 0.29 * Math.sqrt(h) - 0.4;
  }
}
