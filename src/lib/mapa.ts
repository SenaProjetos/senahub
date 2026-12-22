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

/**
 * Centro novo para mudar o zoom sem tirar do lugar o ponto sob o cursor (x, y em px do quadro), como no Google Maps:
 * o lugar que estava sob o mouse continua sob o mouse.
 */
export function centroAoZoomNoPonto(v: Vista, x: number, y: number, zoom: number): { latitude: number; longitude: number } {
  const sob = latLonDaTela(x, y, v);
  const p = ladrilhoDe(sob.latitude, sob.longitude, zoom);
  return latLonDoLadrilho(p.x - (x - v.largura / 2) / LADO_LADRILHO, p.y - (y - v.altura / 2) / LADO_LADRILHO, zoom);
}

/** Quanto a roda precisa girar (soma de `deltaY` em px) para um nível de zoom: um clique da roda do mouse. */
const RODA_POR_NIVEL = 100;

/**
 * Roda do mouse → níveis de zoom. O touchpad manda deltas pequenos: eles se somam (`resto`) até fechar um nível. Um
 * giro forte dá no máximo um nível por evento (os ladrilhos só existem em zoom inteiro). Rolar para cima aproxima.
 */
export function passosDaRoda(acumulado: number, deltaY: number): { passos: number; resto: number } {
  // Trocar de sentido descarta o que sobrou do outro: senão um clique para afastar seria comido pela sobra de aproximar.
  const soma = (Math.sign(acumulado) === -Math.sign(deltaY) ? 0 : acumulado) + deltaY;
  if (Math.abs(soma) < RODA_POR_NIVEL) return { passos: 0, resto: soma };
  return { passos: soma < 0 ? 1 : -1, resto: 0 };
}
