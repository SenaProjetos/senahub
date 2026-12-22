/**
 * Local do estudo de vento × localização do projeto (Coordenação). O estudo nunca grava na Coordenação: ele importa a
 * localização quando ainda não tem coordenadas e avisa quando se afasta dela. Puro (roda no navegador).
 */

import { v0NoPonto } from "@/modules/ferramentas/calc/vento/isopletas";

import type { ConteudoVento } from "./conteudo";
import { diferencaDeAngulo, distanciaNoChao } from "./entrada-do-estudo";

export type LocalizacaoDoProjeto = { latitude: number; longitude: number; norteGraus: number } | null;

/** Quanto o estudo pode se afastar da Coordenação sem aviso: ajuste fino no lote não é diferença. */
export const TOLERANCIA_AVISO_PROJETO = { metros: 50, graus: 1 } as const;

/** V0 sugerido pelas isopletas no ponto (arredondado a 1 m/s); nulo sem coordenadas ou fora do Brasil. */
export function v0Sugerido(lat: number | null, lon: number | null): number | null {
  if (lat === null || lon === null) return null;
  const r = v0NoPonto(lat, lon);
  return r.foraDoBrasil || !Number.isFinite(r.arredondado) ? null : r.arredondado;
}

/** Troca o local e recalcula o V0 sugerido: o valor digitado fica, mas a confirmação dele cai (vale para o ponto). */
export function comLocal(d: ConteudoVento, local: ConteudoVento["local"]): ConteudoVento {
  return { ...d, local, v0: { ...d.v0, sugerido: v0Sugerido(local.latitude, local.longitude) } };
}

/**
 * Estudo sem coordenadas (latitude e longitude nulas) num projeto com localização: o ponto da Coordenação, com origem
 * "projeto". O norte só vem junto se o do estudo ainda é 0 (o padrão): um norte já digitado fica. `null` = não importa.
 */
export function importarDoProjeto(d: ConteudoVento, proj: LocalizacaoDoProjeto): ConteudoVento | null {
  if (!proj || d.local.latitude !== null || d.local.longitude !== null) return null;
  return comLocal(d, {
    latitude: proj.latitude,
    longitude: proj.longitude,
    norteGraus: d.local.norteGraus === 0 ? proj.norteGraus : d.local.norteGraus,
    deOndeVeio: "projeto",
  });
}

/**
 * O que difere da Coordenação além da tolerância (ponto a mais de 50 m, norte a mais de 1°); `null` sem projeto, sem
 * coordenadas no estudo ou dentro das duas tolerâncias.
 */
export function diferencaDoProjeto(
  local: ConteudoVento["local"],
  proj: LocalizacaoDoProjeto,
): { ponto: boolean; norte: boolean } | null {
  if (!proj || local.latitude === null || local.longitude === null) return null;
  const metros = distanciaNoChao({ latitude: local.latitude, longitude: local.longitude }, proj);
  const ponto = metros > TOLERANCIA_AVISO_PROJETO.metros;
  const norte = diferencaDeAngulo(local.norteGraus, proj.norteGraus) > TOLERANCIA_AVISO_PROJETO.graus;
  return ponto || norte ? { ponto, norte } : null;
}
