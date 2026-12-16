/**
 * Direções do vento no plano do modelo e no mapa (convenção do TQS, confirmada pelo dono em 2026-12-16): 0° = vento
 * no SENTIDO +U (≈ +X do modelo), 90° = +V,
 * 180° = −U, 270° = −V. O eixo U faz `anguloEixoUGraus` com o +X do modelo (anti-horário) e V é U girado 90° no
 * mesmo sentido. `norteGraus` = ângulo do +Y do modelo até o norte verdadeiro, horário (mesma convenção de
 * `coordenacao/viewer/sol.ts`). Puro.
 */

import type { Direcao } from "./tipos";

const rad = (graus: number) => (graus * Math.PI) / 180;
const normalizar = (graus: number) => ((graus % 360) + 360) % 360;

/** Vetor unitário (x, y do modelo) do sentido em que o vento da direção SOPRA. */
export function sentidoDoVento(direcao: Direcao, anguloEixoUGraus: number): [number, number] {
  const a = rad(anguloEixoUGraus + direcao);
  return [Math.cos(a), Math.sin(a)];
}

/**
 * Azimute (graus a partir do norte verdadeiro, horário, em [0, 360)) do lado de onde o vento da direção VEM — o rumo
 * do perfil do terreno a barlavento. Com U = +X e norte = +Y: 0° vem de oeste (270), 90° do sul (180), 180° de leste
 * (90), 270° do norte (0).
 */
export function azimuteDaDirecao(direcao: Direcao, anguloEixoUGraus: number, norteGraus: number): number {
  const [sx, sy] = sentidoDoVento(direcao, anguloEixoUGraus);
  // Ângulo horário a partir do +Y do modelo do vetor "de onde vem" (−sentido).
  const phi = (Math.atan2(-sx, -sy) * 180) / Math.PI;
  const az = normalizar(phi - norteGraus);
  return Math.abs(az - 360) < 1e-9 ? 0 : Math.round(az * 1e9) / 1e9;
}
