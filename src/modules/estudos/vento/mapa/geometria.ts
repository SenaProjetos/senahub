/**
 * Geometria do mapa da etapa Local do vento (OpenStreetMap, Web Mercator): ida e volta latitude/longitude ↔ px do
 * quadro, o contorno do prédio em escala real girado pelo norte do estudo, a alça de giro e as isopletas da Figura 1
 * sobre o mapa. Convenção do norte (`calc/vento/direcoes.ts`): `norteGraus` = ângulo do +Y do modelo até o norte
 * verdadeiro, horário; o azimute de um vetor do modelo é o ângulo horário dele a partir do +Y menos `norteGraus`.
 * Puro (roda no navegador, sem React).
 */

import { LADO_LADRILHO, ladrilhoDe, latLonDoLadrilho } from "@/modules/coordenacao/viewer/sol";
import type { Ponto2 } from "@/modules/ferramentas/calc/vento/geometria";
import { ISOPLETAS } from "@/modules/ferramentas/calc/vento/isopletas";

export type Vista = { centro: { latitude: number; longitude: number }; zoom: number; largura: number; altura: number };

/** A partir deste zoom o prédio aparece em escala, com a alça e as setas; abaixo, só o marcador da obra. */
export const ZOOM_CONTORNO = 15;

const RAD = Math.PI / 180;
const normalizar = (g: number) => ((g % 360) + 360) % 360;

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

/** Centroide de área do contorno; área ≈ 0 → média dos vértices; vazio → nulo. O último igual ao primeiro sai. */
export function centroDoContorno(contorno: Ponto2[]): Ponto2 | null {
  const pts = contorno.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  if (pts.length === 0) return null;
  // Relativo ao primeiro vértice: coordenadas de levantamento (centenas de km) não perdem precisão.
  const [x0, y0] = pts[0];
  let a2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [xa, ya] = [pts[i][0] - x0, pts[i][1] - y0];
    const [xb, yb] = [pts[(i + 1) % pts.length][0] - x0, pts[(i + 1) % pts.length][1] - y0];
    const k = xa * yb - xb * ya;
    a2 += k;
    cx += (xa + xb) * k;
    cy += (ya + yb) * k;
  }
  let mx = 0;
  let my = 0;
  for (const [x, y] of pts) {
    mx += x - x0;
    my += y - y0;
  }
  const escala = pts.reduce((m, [x, y]) => Math.max(m, Math.abs(x - x0), Math.abs(y - y0)), 0);
  if (Math.abs(a2) <= 1e-9 * Math.max(1, escala * escala)) return [x0 + mx / pts.length, y0 + my / pts.length];
  return [x0 + cx / (3 * a2), y0 + cy / (3 * a2)];
}

/** Azimute (graus do norte verdadeiro, horário, em [0, 360)) de um vetor do modelo. */
export function azimuteDoVetor([x, y]: Ponto2, norteGraus: number): number {
  return normalizar(Math.atan2(x, y) / RAD - norteGraus);
}

/** Vetor do modelo (m) → deslocamento em px na tela (x para leste, y para baixo). */
function deslocamentoNaTela(v: Ponto2, norteGraus: number, mpp: number): [number, number] {
  const az = azimuteDoVetor(v, norteGraus) * RAD;
  const m = Math.hypot(v[0], v[1]);
  return [(m * Math.sin(az)) / mpp, (-m * Math.cos(az)) / mpp];
}

/** Contorno na tela: o centro dele sobre a obra, girado pelo norte, em escala real. */
export function contornoNaTela(
  contorno: Ponto2[],
  obra: { latitude: number; longitude: number },
  norteGraus: number,
  v: Vista,
): [number, number][] {
  const centro = centroDoContorno(contorno);
  if (!centro) return [];
  const [ox, oy] = telaDe(obra.latitude, obra.longitude, v);
  const mpp = metrosPorPixel(obra.latitude, v.zoom);
  return contorno
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
    .map(([x, y]) => {
      const [dx, dy] = deslocamentoNaTela([x - centro[0], y - centro[1]], norteGraus, mpp);
      return [ox + dx, oy + dy];
    });
}

/** A alça fica no +Y do modelo, a `raioPx` da obra. */
export function posicaoDaAlca(obraTela: [number, number], norteGraus: number, raioPx: number): [number, number] {
  const az = azimuteDoVetor([0, 1], norteGraus) * RAD;
  return [obraTela[0] + raioPx * Math.sin(az), obraTela[1] - raioPx * Math.cos(az)];
}

/** Norte do estudo para a alça sob o ponteiro, em [0, 360) arredondado a 0,5°. */
export function norteDaAlca(obraTela: [number, number], ponteiro: [number, number]): number {
  const az = Math.atan2(ponteiro[0] - obraTela[0], obraTela[1] - ponteiro[1]) / RAD;
  return normalizar(Math.round(normalizar(-az) * 2) / 2);
}

/**
 * Isopletas no quadro: só os segmentos que tocam o quadro ampliado (um quadro de folga em volta), como subcaminhos de
 * um `<path>`; o rótulo no primeiro vértice dentro do quadro (12 px de margem), senão nulo. Curva fora: sai.
 */
export function isopletasNaTela(v: Vista): { valor: number; caminho: string; rotulo: [number, number] | null }[] {
  const [xMin, xMax, yMin, yMax] = [-v.largura, 2 * v.largura, -v.altura, 2 * v.altura];
  const tocaQuadro = (a: [number, number], b: [number, number]) =>
    Math.max(a[0], b[0]) >= xMin && Math.min(a[0], b[0]) <= xMax && Math.max(a[1], b[1]) >= yMin && Math.min(a[1], b[1]) <= yMax;
  const dentro = ([x, y]: [number, number]) => x >= 12 && x <= v.largura - 12 && y >= 12 && y <= v.altura - 12;
  const r = (n: number) => Math.round(n * 10) / 10;
  const saida: { valor: number; caminho: string; rotulo: [number, number] | null }[] = [];
  for (const curva of ISOPLETAS) {
    const pts = curva.pontos.map(([lat, lon]) => telaDe(lat, lon, v));
    let caminho = "";
    let aberto = false;
    let rotulo: [number, number] | null = null;
    for (let i = 0; i + 1 < pts.length; i++) {
      if (!tocaQuadro(pts[i], pts[i + 1])) {
        aberto = false;
        continue;
      }
      if (!aberto) caminho += `M${r(pts[i][0])} ${r(pts[i][1])}`;
      caminho += `L${r(pts[i + 1][0])} ${r(pts[i + 1][1])}`;
      aberto = true;
      if (!rotulo && dentro(pts[i])) rotulo = pts[i];
      if (!rotulo && dentro(pts[i + 1])) rotulo = pts[i + 1];
    }
    if (caminho) saida.push({ valor: curva.valor, caminho, rotulo });
  }
  return saida;
}

/** Maior zoom em [15, 18] em que a maior dimensão do contorno cabe em 1/3 do menor lado do quadro; sem contorno, 16. */
export function zoomDeAbertura(contorno: Ponto2[], lat: number, largura: number, altura: number): number {
  const pts = contorno.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (pts.length === 0) return 16;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const maior = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const cabe = Math.min(largura, altura) / 3;
  for (let z = 18; z > 15; z--) if (maior / metrosPorPixel(lat, z) <= cabe) return z;
  return 15;
}
