/**
 * Geometria da cobertura em arco (NBR 6123:2023, 6.2.3 e Fig. 7; spec do arco §4.2). Puro: sem I/O.
 *
 * Eixos do galpão: X ao longo de a (geratriz), Y ao longo de b (vão), Z para cima. O arco é circular, com arranques em
 * (y = 0, z = h) e (y = b, z = h) e topo em (y = b/2, z = h + f). Seis partes iguais em ÂNGULO (6.2.3), numeradas a
 * partir de y = 0. φ de uma parte = ângulo da normal externa da corda com a vertical, positivo para +Y (a parte 1 tem
 * φ < 0); é também o ângulo do raio no meio da parte. s = comprimento ao longo do arco, a partir do arranque de y = 0.
 */

import type { Parte } from "./tabelas";

export type ParteGeo = {
  parte: Parte;
  /** Início e fim da parte ao longo do arco (m). */
  s0: number;
  s1: number;
  /** Corda da parte (m). */
  corda: number;
  /** Ângulo da normal externa da corda com a vertical (rad), positivo para +Y. */
  phi: number;
  /** Cotas das pontas da corda (m). */
  y0: number;
  z0: number;
  y1: number;
  z1: number;
};

export type GeometriaArco = {
  a: number;
  b: number;
  h: number;
  f: number;
  /** Raio (m). */
  R: number;
  /** Semiângulo do arco (rad). */
  alfa0: number;
  comprimentoArco: number;
  /** Altura do topo, h + f (m). */
  H: number;
  fb: number;
  hb: number;
  ab: number;
  partes: ParteGeo[];
};

const PARTES: Parte[] = [1, 2, 3, 4, 5, 6];

export function geometriaArco(a: number, b: number, h: number, f: number): GeometriaArco {
  const raio = ((b * b) / 4 + f * f) / (2 * f);
  // No semicírculo b/(2R) = 1 com ruído de ponto flutuante: limita para o arcsen não dar NaN.
  const alfa0 = Math.asin(Math.min(1, b / (2 * raio)));
  const H = h + f;
  const zCentro = H - raio;
  const delta = (2 * alfa0) / 6;
  const ponto = (theta: number) => ({ y: b / 2 + raio * Math.sin(theta), z: zCentro + raio * Math.cos(theta) });

  const partes = PARTES.map((parte, i): ParteGeo => {
    const t0 = -alfa0 + i * delta;
    const t1 = t0 + delta;
    const p0 = ponto(t0);
    const p1 = ponto(t1);
    return {
      parte,
      s0: raio * i * delta,
      s1: raio * (i + 1) * delta,
      corda: 2 * raio * Math.sin(delta / 2),
      phi: t0 + delta / 2,
      y0: p0.y,
      z0: p0.z,
      y1: p1.y,
      z1: p1.z,
    };
  });

  return {
    a,
    b,
    h,
    f,
    R: raio,
    alfa0,
    comprimentoArco: 2 * raio * alfa0,
    H,
    fb: f / b,
    hb: h / b,
    ab: a / b,
    partes,
  };
}
