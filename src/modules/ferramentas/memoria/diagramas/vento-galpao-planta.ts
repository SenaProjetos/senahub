/**
 * Planta das zonas de vento de UM caso de carga do galpão (direção × cpi): a cobertura em planta (x para a direita, y
 * para cima) e as paredes rebatidas em volta, cada uma a partir da sua aresta de base (a altura z cresce para fora do
 * retângulo). Cada zona leva o nome da norma e a pressão (Ce − cpi)·q em kN/m²; sucção na cor de destaque e
 * sobrepressão na cor de série. Puro: devolve o `<svg>`; cores só da `PALETA_VENTO`.
 *
 * Zonas de empena são retângulos envolventes (o oitão real é recortado pelo perfil do telhado): aqui aparecem inteiras.
 * Zona de parede cortada em faixas de altura aparece em um retângulo por faixa, cada um com o seu q.
 */

import type { CasoCarga } from "../../calc/vento/estruturas/galpao/casos";
import type { GeometriaGalpao } from "../../calc/vento/estruturas/galpao/entrada";
import type { Ret, Superficie } from "../../calc/vento/estruturas/galpao/zonas";
import { fmtSinal } from "../../calc/vento/estruturas/unidades";
import { fmtFixo } from "../index";
import { abrirSvg, c, escSvg, PALETA_VENTO } from "./vento-comum";

const L = 820;
const H = 630;
/**
 * Margens da área do desenho: o espaço das setas do vento FORA das cotas (esquerda, embaixo), dos rótulos das paredes e
 * da legenda. A seta mede `COMPRIMENTO_SETA_VENTO` e fica `FOLGA_SETA_VENTO` além da cota ou do rótulo mais externo.
 */
const MARGEM = { esq: 125, dir: 80, topo: 90, base: 160 };
const COMPRIMENTO_SETA_VENTO = 40;
const FOLGA_SETA_VENTO = 26;
const SUCCAO = PALETA_VENTO.destaque;
const SOBREPRESSAO = PALETA_VENTO.series[1];
/** Menor retângulo (px) que comporta o nome e a pressão; abaixo disso só o nome, ou nada. */
const MIN_LARGURA_TEXTO = 30;
const MIN_ALTURA_DOIS = 26;
const MIN_ALTURA_UM = 13;

const ROTULO_SUPERFICIE: Record<Superficie, string> = {
  parede_y0: "Parede y = 0 (rebatida)",
  parede_yb: "Parede y = b (rebatida)",
  empena_x0: "Empena x = 0 (rebatida)",
  empena_xa: "Empena x = a (rebatida)",
  agua_1: "Cobertura",
  agua_2: "Cobertura",
};

/** Sentido em que o vento sopra, em coordenadas de tela (y para baixo): 0° = +X, 90° = +Y (para cima na tela). */
const SENTIDO: Record<number, [number, number]> = { 0: [1, 0], 90: [0, -1], 180: [-1, 0], 270: [0, 1] };

function seta(x1: number, y1: number, x2: number, y2: number, cor: string): string {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const ponta = 9;
  const a = [x2 - ponta * Math.cos(ang - 0.4), y2 - ponta * Math.sin(ang - 0.4)];
  const b = [x2 - ponta * Math.cos(ang + 0.4), y2 - ponta * Math.sin(ang + 0.4)];
  return (
    `<line x1="${c(x1)}" y1="${c(y1)}" x2="${c(x2 - (ponta / 2) * Math.cos(ang))}" y2="${c(y2 - (ponta / 2) * Math.sin(ang))}" stroke="${cor}" stroke-width="2.4"/>` +
    `<polygon points="${c(x2)},${c(y2)} ${c(a[0])},${c(a[1])} ${c(b[0])},${c(b[1])}" fill="${cor}"/>`
  );
}

/** Altura máxima (z) das zonas de cada superfície de parede do caso: até onde ela se estende rebatida. */
function alturaRebatida(caso: CasoCarga, superficie: Superficie): number {
  return Math.max(0, ...caso.zonas.filter((z) => z.superficie === superficie).map((z) => z.ret.v1));
}

/** Retângulo no plano do desenho, em metros: X ao longo de a e Y ao longo de b (para cima), origem no canto da cobertura. */
export type RetanguloDobrado = { x0: number; y0: number; x1: number; y1: number };

/**
 * Onde cada zona cai no desenho: a cobertura em planta e as paredes rebatidas em volta, cada uma a partir da sua aresta de
 * base (a altura z cresce para fora da cobertura). Pura e sem escala: o SVG da memória e o DXF usam a mesma dobra.
 */
export function retanguloDobrado(superficie: Superficie, ret: Ret, a: number, b: number): RetanguloDobrado {
  const { u0, u1, v0, v1 } = ret;
  switch (superficie) {
    case "parede_y0":
      return { x0: u0, y0: -v1, x1: u1, y1: -v0 };
    case "parede_yb":
      return { x0: u0, y0: b + v0, x1: u1, y1: b + v1 };
    case "empena_x0":
      return { x0: -v1, y0: u0, x1: -v0, y1: u1 };
    case "empena_xa":
      return { x0: a + v0, y0: u0, x1: a + v1, y1: u1 };
    case "agua_1":
    case "agua_2":
      return { x0: u0, y0: v0, x1: u1, y1: v1 };
  }
}

export function svgGalpaoPlanta(caso: CasoCarga, g: GeometriaGalpao): string {
  const titulo = `Planta das zonas — vento a ${caso.direcao}°, ${caso.rotuloCpi}`;
  const zy0 = alturaRebatida(caso, "parede_y0");
  const zyb = alturaRebatida(caso, "parede_yb");
  const zx0 = alturaRebatida(caso, "empena_x0");
  const zxa = alturaRebatida(caso, "empena_xa");

  // Uma escala só para tudo: o conjunto (cobertura + paredes rebatidas) cabe na área útil.
  const largMetros = g.a + zx0 + zxa;
  const altMetros = g.b + zy0 + zyb;
  const esc = Math.min((L - MARGEM.esq - MARGEM.dir) / largMetros, (H - MARGEM.topo - MARGEM.base) / altMetros);
  const origemX = MARGEM.esq + (L - MARGEM.esq - MARGEM.dir - largMetros * esc) / 2 + zx0 * esc;
  const topoY = MARGEM.topo + (H - MARGEM.topo - MARGEM.base - altMetros * esc) / 2 + zyb * esc;
  // Cantos da cobertura na tela: (xEsq, yCima) a (xDir, yBaixo).
  const xEsq = origemX;
  const xDir = origemX + g.a * esc;
  const yCima = topoY;
  const yBaixo = topoY + g.b * esc;

  /** Retângulo da zona na tela: [x, y, largura, altura]. */
  const retTela = (superficie: Superficie, u0: number, u1: number, v0: number, v1: number): [number, number, number, number] => {
    const r = retanguloDobrado(superficie, { u0, u1, v0, v1 }, g.a, g.b);
    return [xEsq + r.x0 * esc, yBaixo - r.y1 * esc, (r.x1 - r.x0) * esc, (r.y1 - r.y0) * esc];
  };

  const maxAbs = Math.max(1e-9, ...caso.zonas.map((z) => Math.abs(z.pressao)));
  const partes: string[] = [];
  partes.push(`<text x="16" y="22" font-size="12.5" font-weight="700" fill="${PALETA_VENTO.texto}">${escSvg(titulo)}</text>`);

  for (const z of caso.zonas) {
    const [x, y, w, h] = retTela(z.superficie, z.ret.u0, z.ret.u1, z.ret.v0, z.ret.v1);
    if (!(w > 0) || !(h > 0)) continue;
    const cor = z.pressao < 0 ? SUCCAO : SOBREPRESSAO;
    const opacidade = 0.1 + 0.32 * (Math.abs(z.pressao) / maxAbs);
    const kNm2 = z.pressao / 1000;
    let rotulos = "";
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (w >= MIN_LARGURA_TEXTO && h >= MIN_ALTURA_DOIS) {
      rotulos =
        `<text x="${c(cx)}" y="${c(cy - 2)}" text-anchor="middle" font-size="11" font-weight="700" fill="${PALETA_VENTO.texto}">${escSvg(z.nome)}</text>` +
        `<text x="${c(cx)}" y="${c(cy + 10)}" text-anchor="middle" font-size="10" fill="${PALETA_VENTO.texto}">${escSvg(fmtSinal(kNm2, 2))}</text>`;
    } else if (w >= MIN_LARGURA_TEXTO && h >= MIN_ALTURA_UM) {
      rotulos = `<text x="${c(cx)}" y="${c(cy + 3.5)}" text-anchor="middle" font-size="9.5" fill="${PALETA_VENTO.texto}">${escSvg(`${z.nome} ${fmtSinal(kNm2, 2)}`)}</text>`;
    }
    partes.push(
      `<g data-zona="${escSvg(z.nome)}" data-superficie="${z.superficie}">` +
        `<rect x="${c(x)}" y="${c(y)}" width="${c(w)}" height="${c(h)}" fill="${cor}" fill-opacity="${opacidade.toFixed(2)}" stroke="${PALETA_VENTO.texto}" stroke-width="0.8"/>` +
        rotulos +
        `</g>`,
    );
  }

  // Contorno da cobertura, por cima das zonas.
  partes.push(
    `<rect x="${c(xEsq)}" y="${c(yCima)}" width="${c(xDir - xEsq)}" height="${c(yBaixo - yCima)}" fill="none" stroke="${PALETA_VENTO.texto}" stroke-width="1.8"/>`,
  );

  // Cotas da cobertura: a ao longo do lado de baixo (abaixo das paredes rebatidas), b à esquerda (antes das empenas).
  const yCotaA = yBaixo + zy0 * esc + 18;
  const xCotaB = xEsq - zx0 * esc - 16;
  partes.push(
    `<line data-cota="a" x1="${c(xEsq)}" y1="${c(yCotaA)}" x2="${c(xDir)}" y2="${c(yCotaA)}" stroke="${PALETA_VENTO.suave}" stroke-width="1"/>`,
    `<text x="${c((xEsq + xDir) / 2)}" y="${c(yCotaA + 13)}" text-anchor="middle" font-size="10.5" fill="${PALETA_VENTO.suave}">a = ${fmtFixo(g.a, 2)} m</text>`,
    `<line data-cota="b" x1="${c(xCotaB)}" y1="${c(yCima)}" x2="${c(xCotaB)}" y2="${c(yBaixo)}" stroke="${PALETA_VENTO.suave}" stroke-width="1"/>`,
    `<text x="${c(xCotaB - 4)}" y="${c((yCima + yBaixo) / 2)}" text-anchor="middle" font-size="10.5" fill="${PALETA_VENTO.suave}" transform="rotate(-90 ${c(xCotaB - 4)} ${c((yCima + yBaixo) / 2)})">b = ${fmtFixo(g.b, 2)} m</text>`,
  );

  // Rótulos das paredes rebatidas, do lado de fora de cada uma.
  const rotuloParede = (superficie: Superficie, x: number, y: number, ancora: "start" | "end" | "middle") =>
    `<text x="${c(x)}" y="${c(y)}" text-anchor="${ancora}" font-size="9.5" fill="${PALETA_VENTO.suave}">${escSvg(ROTULO_SUPERFICIE[superficie])}</text>`;
  if (zy0 > 0) partes.push(rotuloParede("parede_y0", xEsq, yBaixo + zy0 * esc + 11, "start"));
  if (zyb > 0) partes.push(rotuloParede("parede_yb", xEsq, yCima - zyb * esc - 5, "start"));
  if (zx0 > 0) partes.push(rotuloParede("empena_x0", xEsq - zx0 * esc, yCima - 5, "start"));
  if (zxa > 0) partes.push(rotuloParede("empena_xa", xDir + zxa * esc, yCima - 5, "end"));

  // Seta do vento, no lado de onde ele vem e FORA das cotas e dos rótulos das paredes: a ponta fica
  // `FOLGA_SETA_VENTO` além da cota de b (0°), da cota de a (90°) ou do rótulo da parede (180° e 270°).
  const [sx, sy] = SENTIDO[caso.direcao] ?? [1, 0];
  const cxm = xEsq + 0.8 * (xDir - xEsq);
  const cym = yCima + 0.2 * (yBaixo - yCima);
  let ini: [number, number];
  let ponta: [number, number];
  if (sx > 0) {
    ponta = [xCotaB - FOLGA_SETA_VENTO, cym];
    ini = [ponta[0] - COMPRIMENTO_SETA_VENTO, cym];
  } else if (sx < 0) {
    ponta = [xDir + zxa * esc + FOLGA_SETA_VENTO, cym];
    ini = [ponta[0] + COMPRIMENTO_SETA_VENTO, cym];
  } else if (sy < 0) {
    ponta = [cxm, yCotaA + FOLGA_SETA_VENTO];
    ini = [cxm, ponta[1] + COMPRIMENTO_SETA_VENTO];
  } else {
    ponta = [cxm, yCima - zyb * esc - FOLGA_SETA_VENTO + 10];
    ini = [cxm, ponta[1] - COMPRIMENTO_SETA_VENTO];
  }
  const rotuloX = sx !== 0 ? ini[0] : cxm + 12;
  const rotuloY = sx !== 0 ? cym - 9 : (ini[1] + ponta[1]) / 2 + 4;
  partes.push(
    `<g data-direcao="${caso.direcao}">${seta(ini[0], ini[1], ponta[0], ponta[1], PALETA_VENTO.destaque)}` +
      `<text data-rotulo-vento x="${c(rotuloX)}" y="${c(rotuloY)}" text-anchor="${sx !== 0 ? "middle" : "start"}" font-size="12" font-weight="700" fill="${PALETA_VENTO.destaque}">${caso.direcao}°</text></g>`,
  );

  // Legenda e convenção de sinais.
  partes.push(
    `<rect x="16" y="${H - 44}" width="12" height="12" fill="${SUCCAO}" fill-opacity="0.32" stroke="${PALETA_VENTO.texto}" stroke-width="0.8"/>`,
    `<text x="34" y="${H - 34}" font-size="10.5" fill="${PALETA_VENTO.texto}">sucção (negativo)</text>`,
    `<rect x="150" y="${H - 44}" width="12" height="12" fill="${SOBREPRESSAO}" fill-opacity="0.32" stroke="${PALETA_VENTO.texto}" stroke-width="0.8"/>`,
    `<text x="168" y="${H - 34}" font-size="10.5" fill="${PALETA_VENTO.texto}">sobrepressão (positivo)</text>`,
    `<text data-nota x="16" y="${H - 14}" font-size="10.5" fill="${PALETA_VENTO.suave}">${escSvg(
      // Sem zona de parede (galpão calculado sem paredes, cobertura isolada) não há o que rebater.
      zy0 + zyb + zx0 + zxa > 0
        ? "Pressão p = (Ce − cpi)·q em kN/m². Paredes rebatidas a partir da base; a altura z cresce para fora da cobertura."
        : "Pressão p = (Ce − cpi)·q em kN/m².",
    )}</text>`,
  );

  return abrirSvg(L, H, titulo) + partes.join("") + `</svg>`;
}
