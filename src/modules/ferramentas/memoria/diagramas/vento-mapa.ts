/**
 * Mapa do Brasil para a memória do vento: o contorno e as isopletas da Figura 1 da NBR 6123:2023 (mesma
 * georreferência), a área hachurada (V0 = 30), a graticula de 5° em 5°, o ponto da obra e, quando a planta tem o
 * norte, as quatro direções de vento do estudo como rumos de onde o vento vem. Puro: devolve o `<svg>`.
 */

import type { Ponto } from "../../calc/vento/curvas";
import { AREA_HACHURADA } from "../../calc/vento/isopletas-dados";
import { dentroDoPoligono, ISOPLETAS } from "../../calc/vento/isopletas";
import { DIRECOES, type Direcao } from "../../calc/vento/tipos";
import { CONTORNO_BRASIL } from "./brasil-contorno";
import { abrirSvg, c, escSvg, PALETA_VENTO } from "./vento-comum";

/** Retângulo do mapa (graus; sul e oeste negativos). */
const LAT_N = 7;
const LAT_S = -35;
const LON_O = -76;
const LON_L = -30;
/** Pixels por grau de latitude; a longitude encolhe pelo cosseno da latitude central. */
const PX_POR_GRAU = 12;
const COS_CENTRAL = Math.cos((-14 * Math.PI) / 180);
const MARGEM_X = 44;
const MARGEM_Y = 40;
const L = Math.round(MARGEM_X * 2 + (LON_L - LON_O) * PX_POR_GRAU * COS_CENTRAL);
const Y_MAPA_FIM = MARGEM_Y + (LAT_N - LAT_S) * PX_POR_GRAU;
const H = Math.round(Y_MAPA_FIM + 58);
/** Comprimento das linhas de direção do vento, em px. */
const COMPRIMENTO_DIRECAO = 64;

/** Latitude/longitude → posição no desenho (equiretangular, norte para cima). */
export function projetarMapa(lat: number, lon: number): [number, number] {
  return [MARGEM_X + (lon - LON_O) * PX_POR_GRAU * COS_CENTRAL, MARGEM_Y + (LAT_N - lat) * PX_POR_GRAU];
}

/**
 * Posição no desenho (unidades do `viewBox`) → latitude/longitude, inverso de `projetarMapa`. Nulo fora do quadro do
 * mapa (margens, título e legenda): a tela usa para marcar a obra com um clique.
 */
export function pontoDoMapa(x: number, y: number): { lat: number; lon: number } | null {
  const lon = LON_O + (x - MARGEM_X) / (PX_POR_GRAU * COS_CENTRAL);
  const lat = LAT_N - (y - MARGEM_Y) / PX_POR_GRAU;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat > LAT_N || lat < LAT_S || lon < LON_O || lon > LON_L) return null;
  return { lat, lon };
}

const caminho = (pontos: Ponto[], fechar: boolean): string =>
  pontos
    .map(([lat, lon], i) => {
      const [x, y] = projetarMapa(lat, lon);
      return `${i === 0 ? "M" : "L"}${c(x)} ${c(y)}`;
    })
    .join(" ") + (fechar ? " Z" : "");

const ehLaco = (pts: Ponto[]) => {
  const [a, b] = [pts[0], pts[pts.length - 1]];
  return a[0] === b[0] && a[1] === b[1];
};
const caixa = (pts: Ponto[]) => ({
  latMin: Math.min(...pts.map((p) => p[0])),
  latMax: Math.max(...pts.map((p) => p[0])),
  lonMin: Math.min(...pts.map((p) => p[1])),
  lonMax: Math.max(...pts.map((p) => p[1])),
});
const LACOS = ISOPLETAS.filter((curva) => ehLaco(curva.pontos)).map((curva) => caixa(curva.pontos));

/**
 * Onde escrever o valor da isopleta: numa curva aberta, no meio do trecho dela dentro do país (o resto é recortado pelo
 * contorno); num laço, no ponto mais ao norte — ou no mais ao sul quando o laço envolve outro (os rótulos dos dois
 * laços em volta da mesma estação não se sobrepõem).
 */
function pontoDoRotulo(pts: Ponto[]): Ponto {
  if (!ehLaco(pts)) {
    const noBrasil = pts.filter((p) => dentroDoPoligono(p, CONTORNO_BRASIL));
    const lista = noBrasil.length > 0 ? noBrasil : pts;
    return lista[Math.floor(lista.length / 2)];
  }
  const cx = caixa(pts);
  const envolve = LACOS.some(
    (o) =>
      (o.latMin > cx.latMin || o.latMax < cx.latMax || o.lonMin > cx.lonMin || o.lonMax < cx.lonMax) &&
      o.latMin >= cx.latMin && o.latMax <= cx.latMax && o.lonMin >= cx.lonMin && o.lonMax <= cx.lonMax,
  );
  return pts.reduce((melhor, p) => (envolve ? p[0] < melhor[0] : p[0] > melhor[0]) ? p : melhor);
}

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Posição com uma casa, do mesmo jeito que o teste a escreve. */
const f1 = (n: number) => n.toFixed(1);

/**
 * `ponto`: a obra; nulo desenha só o mapa (a tela ainda sem coordenadas, para marcar com um clique).
 * `azimutes`: azimute (graus a partir do norte verdadeiro, horário) de onde vem o vento de cada direção do estudo;
 * `null` quando a planta não tem o norte (o mapa sai sem as direções).
 */
export function svgMapa(ponto: { lat: number; lon: number } | null, azimutes: Record<Direcao, number> | null): string {
  const titulo = "Localização da obra nas isopletas de V0 (Figura 1 da NBR 6123:2023)";
  const partes: string[] = [abrirSvg(L, H, titulo)];
  const [x0, y0] = projetarMapa(LAT_N, LON_O);
  const [x1, y1] = projetarMapa(LAT_S, LON_L);

  partes.push(
    `<text x="${c(L / 2)}" y="22" text-anchor="middle" font-size="14" font-weight="600" fill="${PALETA_VENTO.texto}">${escSvg(titulo)}</text>`,
    `<defs><clipPath id="mapa-brasil"><path d="${caminho(CONTORNO_BRASIL, true)}"/></clipPath>` +
      `<clipPath id="mapa-hachura"><path d="${caminho(AREA_HACHURADA, true)}"/></clipPath>` +
      `<clipPath id="mapa-quadro"><rect x="${c(x0)}" y="${c(y0)}" width="${c(x1 - x0)}" height="${c(y1 - y0)}"/></clipPath></defs>`,
  );

  // Graticula de 5° em 5°, rótulos sem sinal (latitudes sul e norte do equador, longitudes oeste).
  const grade: string[] = [];
  for (let lon = -75; lon <= -35; lon += 5) {
    const [x] = projetarMapa(0, lon);
    grade.push(`<line x1="${c(x)}" y1="${c(y0)}" x2="${c(x)}" y2="${c(y1)}" stroke="${PALETA_VENTO.borda}" stroke-width="0.8"/>`);
    grade.push(`<text x="${c(x)}" y="${c(y1 + 14)}" text-anchor="middle" font-size="10" fill="${PALETA_VENTO.suave}">${Math.abs(lon)}°</text>`);
  }
  for (let lat = 5; lat >= -35; lat -= 5) {
    const [, y] = projetarMapa(lat, 0);
    grade.push(`<line x1="${c(x0)}" y1="${c(y)}" x2="${c(x1)}" y2="${c(y)}" stroke="${PALETA_VENTO.borda}" stroke-width="0.8"/>`);
    const hemisferio = lat > 0 ? " N" : lat < 0 ? " S" : "";
    grade.push(`<text x="${c(x0 - 4)}" y="${c(y + 3.5)}" text-anchor="end" font-size="10" fill="${PALETA_VENTO.suave}">${Math.abs(lat)}°${hemisferio}</text>`);
  }
  partes.push(...grade);

  // Hachura da área de V0 = 30: linhas a 45°, recortadas pelo país e pela área.
  const hachura: string[] = [];
  for (let d = -(y1 - y0); d < x1 - x0; d += 9) {
    hachura.push(`M${c(x0 + d)} ${c(y1)} L${c(x0 + d + (y1 - y0))} ${c(y0)}`);
  }
  partes.push(
    `<g clip-path="url(#mapa-brasil)"><g clip-path="url(#mapa-hachura)">` +
      `<path d="${hachura.join(" ")}" stroke="${PALETA_VENTO.borda}" stroke-width="1" fill="none"/></g></g>`,
  );

  partes.push(
    `<path data-contorno d="${caminho(CONTORNO_BRASIL, true)}" fill="none" stroke="${PALETA_VENTO.texto}" stroke-width="1.4" stroke-linejoin="round"/>`,
  );

  // Isopletas, com o valor no meio da curva.
  const isopletas: string[] = [];
  const rotulos: string[] = [];
  for (const curva of ISOPLETAS) {
    isopletas.push(
      `<path data-isopleta="${curva.valor}" d="${caminho(curva.pontos, false)}" fill="none" stroke="${PALETA_VENTO.series[1]}" stroke-width="1.6"/>`,
    );
    const [lat, lon] = pontoDoRotulo(curva.pontos);
    const [x, y] = projetarMapa(lat, lon);
    rotulos.push(
      `<text x="${c(x)}" y="${c(y + 4)}" text-anchor="middle" font-size="11" font-weight="600" fill="${PALETA_VENTO.series[1]}" stroke="${PALETA_VENTO.fundo}" stroke-width="3" paint-order="stroke">${curva.valor}</text>`,
    );
  }
  // As isopletas são recortadas pelo contorno do país; os rótulos, só pelo quadro.
  partes.push(`<g clip-path="url(#mapa-brasil)">${isopletas.join("")}</g>`, `<g clip-path="url(#mapa-quadro)">${rotulos.join("")}</g>`);

  // Norte.
  partes.push(
    `<line x1="${c(x1 - 16)}" y1="${c(y0 + 40)}" x2="${c(x1 - 16)}" y2="${c(y0 + 14)}" stroke="${PALETA_VENTO.texto}" stroke-width="1.6"/>` +
      `<polygon points="${c(x1 - 16)},${c(y0 + 8)} ${c(x1 - 21)},${c(y0 + 18)} ${c(x1 - 11)},${c(y0 + 18)}" fill="${PALETA_VENTO.texto}"/>` +
      `<text x="${c(x1 - 16)}" y="${c(y0 + 54)}" text-anchor="middle" font-size="11" font-weight="600" fill="${PALETA_VENTO.texto}">N</text>`,
  );

  // Ponto da obra e direções de vento (de onde o vento vem; a seta aponta para a obra).
  const [px, py] = ponto ? projetarMapa(ponto.lat, ponto.lon) : [Number.NaN, Number.NaN];
  if (Number.isFinite(px) && Number.isFinite(py)) {
    if (azimutes) {
      for (const d of DIRECOES) {
        const az = (azimutes[d] * Math.PI) / 180;
        const dx = Math.sin(az);
        const dy = -Math.cos(az);
        const xf = px + dx * COMPRIMENTO_DIRECAO;
        const yf = py + dy * COMPRIMENTO_DIRECAO;
        const pontaX = px + dx * 7;
        const pontaY = py + dy * 7;
        const base = (lado: number) =>
          `${c(pontaX + dx * 9 + lado * -dy * 4.5)},${c(pontaY + dy * 9 + lado * dx * 4.5)}`;
        partes.push(
          `<g data-direcao="${d}"><line x1="${f1(px)}" y1="${f1(py)}" x2="${f1(xf)}" y2="${f1(yf)}" stroke="${PALETA_VENTO.destaque}" stroke-width="1.8"/>` +
            `<polygon points="${c(pontaX)},${c(pontaY)} ${base(1)} ${base(-1)}" fill="${PALETA_VENTO.destaque}"/>` +
            `<text x="${c(limitar(px + dx * (COMPRIMENTO_DIRECAO + 14), x0 + 14, x1 - 14))}" y="${c(limitar(py + dy * (COMPRIMENTO_DIRECAO + 14) + 4, y0 + 12, y1 - 4))}" text-anchor="middle" font-size="11" font-weight="600" fill="${PALETA_VENTO.destaque}" stroke="${PALETA_VENTO.fundo}" stroke-width="3" paint-order="stroke">${d}°</text></g>`,
        );
      }
    }
    partes.push(
      `<circle data-obra cx="${f1(px)}" cy="${f1(py)}" r="5" fill="${PALETA_VENTO.destaque}" stroke="${PALETA_VENTO.fundo}" stroke-width="1.5"/>` +
        `<text x="${c(px + 9)}" y="${c(py - 8)}" font-size="12" font-weight="600" fill="${PALETA_VENTO.destaque}" stroke="${PALETA_VENTO.fundo}" stroke-width="3" paint-order="stroke">Obra</text>`,
    );
  }

  const legenda = azimutes
    ? "Isopletas de V0 em m/s; hachura: V0 = 30 m/s. Setas: de onde vem o vento de cada direção do estudo."
    : "Isopletas de V0 em m/s; hachura: V0 = 30 m/s. Sem o norte na planta, as direções do estudo não são desenhadas.";
  partes.push(
    `<text x="${c(L / 2)}" y="${c(Y_MAPA_FIM + 34)}" text-anchor="middle" font-size="11" fill="${PALETA_VENTO.suave}">${escSvg(legenda)}</text>`,
    `<text x="${c(L / 2)}" y="${c(Y_MAPA_FIM + 50)}" text-anchor="middle" font-size="10" fill="${PALETA_VENTO.suave}">Longitudes oeste. Contorno e isopletas lidos da própria figura.</text>`,
  );
  partes.push("</svg>");
  return partes.join("");
}
