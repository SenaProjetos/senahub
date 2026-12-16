/**
 * Planta do prédio para o vento: o contorno no X/Y do modelo, o retângulo envolvente nos eixos U/V usados, as quatro
 * direções de vento (0° = sentido +U, Ruling 11), os eixos do modelo e o norte verdadeiro. Puro: devolve o `<svg>`.
 */

import { sentidoDoVento } from "../../calc/vento/direcoes";
import type { Ponto2 } from "../../calc/vento/geometria";
import { DIRECOES } from "../../calc/vento/tipos";
import { fmtNum } from "../index";
import { abrirSvg, c, escSvg, PALETA_VENTO } from "./vento-comum";

const L = 520;
const H = 420;
const CX = 250;
const CY = 205;
/** Meia-largura da área do prédio na tela (as setas de vento ficam fora dela). */
const RAIO = 95;

const rad = (graus: number) => (graus * Math.PI) / 180;

function seta(x1: number, y1: number, x2: number, y2: number, cor: string, largura = 2, ponta = 8): string {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const a = [x2 - ponta * Math.cos(ang - 0.4), y2 - ponta * Math.sin(ang - 0.4)];
  const b = [x2 - ponta * Math.cos(ang + 0.4), y2 - ponta * Math.sin(ang + 0.4)];
  return (
    `<line x1="${c(x1)}" y1="${c(y1)}" x2="${c(x2 - (ponta / 2) * Math.cos(ang))}" y2="${c(y2 - (ponta / 2) * Math.sin(ang))}" stroke="${cor}" stroke-width="${largura}"/>` +
    `<polygon points="${c(x2)},${c(y2)} ${c(a[0])},${c(a[1])} ${c(b[0])},${c(b[1])}" fill="${cor}"/>`
  );
}

export function svgPlanta(contorno: Ponto2[], anguloGraus: number, norteGraus: number): string {
  const titulo = "Planta — eixos U/V, direções do vento e norte";
  const pts = contorno.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  const cosA = Math.cos(rad(anguloGraus));
  const sinA = Math.sin(rad(anguloGraus));

  // Retângulo envolvente nos eixos U/V.
  let uMin = Infinity;
  let uMax = -Infinity;
  let vMin = Infinity;
  let vMax = -Infinity;
  for (const [x, y] of pts) {
    const u = x * cosA + y * sinA;
    const v = -x * sinA + y * cosA;
    uMin = Math.min(uMin, u);
    uMax = Math.max(uMax, u);
    vMin = Math.min(vMin, v);
    vMax = Math.max(vMax, v);
  }
  const temContorno = pts.length >= 3 && uMax > uMin && vMax > vMin;
  const uC = temContorno ? (uMin + uMax) / 2 : 0;
  const vC = temContorno ? (vMin + vMax) / 2 : 0;
  const centro: Ponto2 = [uC * cosA - vC * sinA, uC * sinA + vC * cosA];
  const meiaDiag = temContorno ? Math.hypot(uMax - uMin, vMax - vMin) / 2 : 1;
  const escala = RAIO / meiaDiag;
  // Modelo (Y para cima) → tela (y para baixo), centrado.
  const tela = ([x, y]: Ponto2): [number, number] => [CX + (x - centro[0]) * escala, CY - (y - centro[1]) * escala];
  const deUV = (u: number, v: number): Ponto2 => [u * cosA - v * sinA, u * sinA + v * cosA];

  const partes: string[] = [];
  partes.push(`<text x="16" y="20" font-size="12" font-weight="700" fill="${PALETA_VENTO.texto}">${escSvg(titulo)}</text>`);

  if (temContorno) {
    const ret = [deUV(uMin, vMin), deUV(uMax, vMin), deUV(uMax, vMax), deUV(uMin, vMax)].map(tela);
    partes.push(
      `<polygon points="${ret.map(([x, y]) => `${c(x)},${c(y)}`).join(" ")}" fill="none" stroke="${PALETA_VENTO.suave}" stroke-width="1" stroke-dasharray="5 4"/>`,
      `<polygon points="${pts.map((p) => tela(p)).map(([x, y]) => `${c(x)},${c(y)}`).join(" ")}" fill="${PALETA_VENTO.series[0]}" fill-opacity="0.14" stroke="${PALETA_VENTO.texto}" stroke-width="1.6"/>`,
    );
    // Cotas do retângulo ao longo das arestas de vMin (largura U) e de uMax (largura V), giradas com elas.
    const cota = (u: number, v: number, nu: number, nv: number, giro: number, texto: string) => {
      const [x, y] = tela(deUV(u, v));
      const [dx, dy] = deUV(nu, nv);
      const tx = x + dx * 9;
      const ty = y - dy * 9;
      // Leitura sempre da esquerda para a direita / de baixo para cima.
      let ang = -(anguloGraus + giro);
      ang = ((ang % 360) + 540) % 360 - 180;
      if (ang > 90) ang -= 180;
      if (ang <= -90) ang += 180;
      return (
        `<text x="${c(tx)}" y="${c(ty)}" text-anchor="middle" dominant-baseline="middle" font-size="10" ` +
        `fill="${PALETA_VENTO.suave}" stroke="${PALETA_VENTO.fundo}" stroke-width="3" paint-order="stroke" ` +
        `transform="rotate(${c(ang)} ${c(tx)} ${c(ty)})">${texto}</text>`
      );
    };
    partes.push(
      cota(uC, vMin, 0, -1, 0, `U: ${fmtNum(uMax - uMin, 2)} m`),
      cota(uMax, vC, 1, 0, 90, `V: ${fmtNum(vMax - vMin, 2)} m`),
    );
  } else {
    partes.push(
      `<text x="${CX}" y="${CY}" text-anchor="middle" font-size="11" fill="${PALETA_VENTO.suave}">Sem contorno da planta.</text>`,
    );
  }

  // Eixos U e V a partir do centro.
  const eixo = (u: number, v: number, rotulo: string) => {
    const [x, y] = deUV(u, v);
    const fim: [number, number] = [CX + x * RAIO * 0.62, CY - y * RAIO * 0.62];
    return (
      seta(CX, CY, fim[0], fim[1], PALETA_VENTO.texto, 1.6, 7) +
      `<text x="${c(CX + x * RAIO * 0.74)}" y="${c(CY - y * RAIO * 0.74 + 4)}" text-anchor="middle" font-size="12" font-weight="700" fill="${PALETA_VENTO.texto}">${rotulo}</text>`
    );
  };
  partes.push(eixo(1, 0, "U"), eixo(0, 1, "V"));

  // Direções do vento: seta fora do prédio, no lado de onde vem, apontando no sentido em que sopra.
  for (const d of DIRECOES) {
    const [sx, sy] = sentidoDoVento(d, anguloGraus);
    const t: [number, number] = [sx, -sy];
    const inicio: [number, number] = [CX - t[0] * (RAIO + 50), CY - t[1] * (RAIO + 50)];
    const fim: [number, number] = [CX - t[0] * (RAIO + 18), CY - t[1] * (RAIO + 18)];
    partes.push(
      `<g data-direcao="${d}">${seta(inicio[0], inicio[1], fim[0], fim[1], PALETA_VENTO.destaque, 2.4, 9)}` +
        `<text x="${c(CX - t[0] * (RAIO + 64))}" y="${c(CY - t[1] * (RAIO + 64) + 4)}" text-anchor="middle" font-size="12" font-weight="700" fill="${PALETA_VENTO.destaque}">${d}°</text></g>`,
    );
  }

  // Norte verdadeiro (canto superior direito): o +Y do modelo girado `norteGraus` no sentido horário.
  const nx = Math.sin(rad(norteGraus));
  const ny = -Math.cos(rad(norteGraus));
  const NX = L - 46;
  const NY = 66;
  partes.push(
    `<circle cx="${NX}" cy="${NY}" r="26" fill="none" stroke="${PALETA_VENTO.borda}" stroke-width="1"/>`,
    seta(NX - nx * 20, NY - ny * 20, NX + nx * 20, NY + ny * 20, PALETA_VENTO.texto, 1.8, 9),
    `<text x="${c(NX + nx * 36)}" y="${c(NY + ny * 36 + 4)}" text-anchor="middle" font-size="12" font-weight="700" fill="${PALETA_VENTO.texto}">N</text>`,
  );

  // Eixos do modelo (canto inferior esquerdo).
  const MX = 30;
  const MY = H - 46;
  partes.push(
    seta(MX, MY, MX + 34, MY, PALETA_VENTO.suave, 1.3, 6),
    seta(MX, MY, MX, MY - 34, PALETA_VENTO.suave, 1.3, 6),
    `<text x="${MX + 40}" y="${MY + 4}" font-size="10" fill="${PALETA_VENTO.suave}">X</text>`,
    `<text x="${MX - 3}" y="${MY - 40}" font-size="10" fill="${PALETA_VENTO.suave}">Y</text>`,
    `<text x="${MX - 8}" y="${MY + 18}" font-size="9" fill="${PALETA_VENTO.suave}">modelo</text>`,
  );

  partes.push(
    `<text x="16" y="${H - 8}" font-size="10.5" fill="${PALETA_VENTO.texto}">` +
      escSvg(
        `Eixo U a ${fmtNum(anguloGraus, 1)}° do +X do modelo; norte a ${fmtNum(norteGraus, 1)}° do +Y (horário). ` +
          "0° = vento no sentido +U.",
      ) +
      `</text>`,
  );
  return abrirSvg(L, H, titulo) + partes.join("") + `</svg>`;
}
