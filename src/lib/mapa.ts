/**
 * Projeção do mapa de ladrilhos (OpenStreetMap, Web Mercator) no quadro da tela: ida e volta latitude/longitude ↔ px
 * e a escala em metros por px. Puro (roda no navegador); a posição em ladrilhos vem de `coordenacao/viewer/sol.ts`.
 */

import { LADO_LADRILHO, ladrilhoDe, latLonDoLadrilho } from "@/modules/coordenacao/viewer/sol";

const RAD = Math.PI / 180;

export type Vista = { centro: { latitude: number; longitude: number }; zoom: number; largura: number; altura: number };

/** Canto superior esquerdo do quadro, em ladrilhos. */
function origem(v: Vista): { x: number; y: number } {
  const c = ladrilhoDe(v.centro.latitude, v.centro.longitude, v.zoom);
  return { x: c.x - v.largura / 2 / LADO_LADRILHO, y: c.y - v.altura / 2 / LADO_LADRILHO };
}

/** Posição em px no quadro (a partir do canto superior esquerdo). */
export function telaDe(lat: number, lon: number, v: Vista): [number, number] {
  const o = origem(v);
  const p = ladrilhoDe(lat, lon, v.zoom);
  return [(p.x - o.x) * LADO_LADRILHO, (p.y - o.y) * LADO_LADRILHO];
}

/** Inverso de `telaDe`. */
export function latLonDaTela(x: number, y: number, v: Vista): { latitude: number; longitude: number } {
  const o = origem(v);
  return latLonDoLadrilho(o.x + x / LADO_LADRILHO, o.y + y / LADO_LADRILHO, v.zoom);
}

/** Metros no chão por px de ladrilho na latitude e no zoom. */
export function metrosPorPixel(lat: number, zoom: number): number {
  return (156543.03392 * Math.cos(lat * RAD)) / 2 ** zoom;
}
