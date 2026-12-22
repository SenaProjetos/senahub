/**
 * Pressão dinâmica por faixa de altura para estruturas (NBR 6123:2023, 5.3 e 6.1.1). Puro. q em N/m², alturas em m.
 *
 * Estrutura principal: classe escolhida; paredes por faixa de altura (cada faixa avaliada no topo, S1 e S2) ou numa
 * faixa só no topo; cobertura sempre em H. Vedação, telha, terça e fixação: classe A em z = H.
 */

import { pressaoDinamica, s2, s3, vk } from "../fatores";
import { s1NoPonto } from "../s1";
import type { Direcao } from "../tipos";
import type { EscolhasVento, FaixaQ } from "./tipos";

/** Fator de S3 da vedação quando a opção da nota da Tabela 4 está ligada. */
const REDUCAO_S3_VEDACAO = 0.92;

/** Normaliza os cortes: ordena, tira repetidos e o que está fora de 0 < z < h. */
export function faixasDeAltura(cortes: number[], h: number): number[] {
  const validos = cortes.filter((z) => Number.isFinite(z) && z > 0 && z < h);
  return [...new Set(validos)].sort((a, b) => a - b);
}

function faixaEm(
  e: EscolhasVento,
  d: Direcao,
  z0: number,
  z1: number,
  zAvaliacao: number,
  classe: EscolhasVento["classe"],
  fatorS3 = 1,
): FaixaQ {
  const s2Valor = s2(zAvaliacao, e.categoria, classe);
  const vkValor = vk(e.v0, s1NoPonto(e.s1[d], zAvaliacao), s2Valor, s3(e.grupoS3) * fatorS3);
  return { z0, z1, s2: s2Valor, vk: vkValor, q: pressaoDinamica(vkValor) };
}

/**
 * q da estrutura principal. Modo "faixas": uma faixa por trecho de parede ([0,c1], [c1,c2], …, [cn,h]), cada uma no
 * topo do trecho. Modo "topo": uma faixa [0,h] avaliada em H (topo da edificação). A cobertura é sempre em H.
 */
export function qEstrutura(
  e: EscolhasVento,
  d: Direcao,
  modo: "faixas" | "topo",
  cortes: number[],
  h: number,
  H: number,
): { paredes: FaixaQ[]; cobertura: FaixaQ } {
  const cobertura = faixaEm(e, d, 0, H, H, e.classe);
  if (modo === "topo") return { paredes: [faixaEm(e, d, 0, h, H, e.classe)], cobertura };
  const limites = [0, ...faixasDeAltura(cortes, h), h];
  const paredes: FaixaQ[] = [];
  for (let i = 0; i < limites.length - 1; i++) {
    paredes.push(faixaEm(e, d, limites[i], limites[i + 1], limites[i + 1], e.classe));
  }
  return { paredes, cobertura };
}

/** q da vedação (telha, terça, fixação): classe A em z = H; S3 × 0,92 se a opção está ligada. */
export function qVedacao(e: EscolhasVento, d: Direcao, H: number): FaixaQ {
  return faixaEm(e, d, 0, H, H, "A", e.reduzirS3Vedacao ? REDUCAO_S3_VEDACAO : 1);
}
