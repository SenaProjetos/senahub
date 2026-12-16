/**
 * Ábaco do coeficiente de arrasto Ca (NBR 6123:2023, Figura 4 ou 5) redesenhado das curvas digitalizadas, com o ponto
 * h/ℓ1 × ℓ1/ℓ2 de cada faixa e direção marcado. Mesma orientação da norma: ℓ1/ℓ2 decresce para a direita, h/ℓ1 na
 * escala da direita, os dois eixos em log. Puro: devolve o `<svg>` (tela e memória usam o mesmo).
 */

import { CURVAS_CA, type Turbulencia } from "../../calc/vento/abaco-ca";
import { fmtFixo, fmtNum } from "../index";
import { abrirSvg, c, escSvg, PALETA_VENTO } from "./vento-comum";

/** `ca` (opcional) vai na legenda do ponto: o valor lido ou o manual. */
export type PontoAbaco = { hSobreL1: number; l1SobreL2: number; rotulo: string; ca?: number | null };

/** Extensão desenhada de cada figura (a da norma; as curvas 2,1 e 2,2 da Figura 4 passam de 40). */
const FAIXA: Record<Turbulencia, { figura: number; xMin: number; xMax: number; yMin: number; yMax: number; ticksY: number[] }> = {
  baixa: {
    figura: 4,
    xMin: 0.2,
    xMax: 4,
    yMin: 0.5,
    yMax: 50,
    ticksY: [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 15, 20, 30, 40],
  },
  alta: {
    figura: 5,
    xMin: 0.2,
    xMax: 4,
    yMin: 0.5,
    yMax: 6.5,
    ticksY: [0.5, 0.6, 0.7, 0.8, 1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6],
  },
};
const TICKS_X = [4, 3, 2.5, 2, 1.5, 1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.25, 0.2];
const ROTULOS_X = [4, 3, 2, 1.5, 1, 0.8, 0.6, 0.4, 0.3, 0.2];

const L = 470;
const ESQ = 24;
const TOPO = 34;
const LARG = 330;
const ALT = 400;
const LEGENDA_Y = TOPO + ALT + 44;

/** Pontos ao longo da poligonal, a cada `passo` px no máximo (os vértices entram). */
function amostrar(pts: (readonly [number, number])[], passo: number): [number, number][] {
  const saida: [number, number][] = pts.length > 0 ? [[pts[0][0], pts[0][1]]] : [];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1];
    const [x2, y2] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / passo));
    for (let k = 1; k <= n; k++) saida.push([x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n]);
  }
  return saida;
}

export function svgAbaco(turbulencia: Turbulencia, pontos: PontoAbaco[]): string {
  const f = FAIXA[turbulencia];
  const lx = (v: number) => Math.log10(v);
  // ℓ1/ℓ2 cresce para a ESQUERDA (como na norma).
  const px = (l1SobreL2: number) => ESQ + ((lx(f.xMax) - lx(l1SobreL2)) / (lx(f.xMax) - lx(f.xMin))) * LARG;
  const py = (hSobreL1: number) => TOPO + ((lx(f.yMax) - lx(hSobreL1)) / (lx(f.yMax) - lx(f.yMin))) * ALT;
  const dentroX = (v: number) => Math.min(f.xMax, Math.max(f.xMin, v));
  const dentroY = (v: number) => Math.min(f.yMax, Math.max(f.yMin, v));

  const grade = [
    ...TICKS_X.map((v) => `<line x1="${c(px(v))}" y1="${TOPO}" x2="${c(px(v))}" y2="${TOPO + ALT}"/>`),
    ...f.ticksY.map((v) => `<line x1="${ESQ}" y1="${c(py(v))}" x2="${ESQ + LARG}" y2="${c(py(v))}"/>`),
  ].join("");
  const rotulosX = ROTULOS_X.map(
    (v) => `<text x="${c(px(v))}" y="${TOPO + ALT + 14}" text-anchor="middle">${fmtFixo(v, 1)}</text>`,
  ).join("");
  const rotulosY = f.ticksY
    .map((v) => `<text x="${ESQ + LARG + 6}" y="${c(py(v) + 4)}">${v >= 10 ? fmtFixo(v, 0) : fmtFixo(v, 1)}</text>`)
    .join("");

  // Rótulo de cada curva onde ela cruza uma diagonal do canto de cima à esquerda ao de baixo à direita (como na
  // norma); a curva que não cruza leva o rótulo no meio.
  const diagonal: [[number, number], [number, number]] = [
    [px(Math.min(f.xMax, 2.6)), py(f.yMax * 0.92)],
    [px(0.3), py(f.yMin * 1.25)],
  ];
  const cruzaDiagonal = (pts: (readonly [number, number])[]): [number, number] | null => {
    const [[ax, ay], [bx, by]] = diagonal;
    for (let i = 1; i < pts.length; i++) {
      const [cx1, cy1] = pts[i - 1];
      const [cx2, cy2] = pts[i];
      const den = (bx - ax) * (cy2 - cy1) - (by - ay) * (cx2 - cx1);
      if (Math.abs(den) < 1e-12) continue;
      const t = ((cx1 - ax) * (cy2 - cy1) - (cy1 - ay) * (cx2 - cx1)) / den;
      const u = ((cx1 - ax) * (by - ay) - (cy1 - ay) * (bx - ax)) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [ax + t * (bx - ax), ay + t * (by - ay)];
    }
    return null;
  };

  // Curvas: uma `<path>` por curva (recortada pela área); o valor escrito sobre ela, com fundo branco. O rótulo fica
  // dentro da área, no ponto da curva (amostrada a cada ~4 px) mais perto do alvo que não encosta noutro rótulo. A curva
  // colada na borda esquerda (1,5 e 1,6 da Figura 5) leva o rótulo do lado de fora, rente à borda, na altura dela.
  const escritos: [number, number][] = [];
  const livre = ([x, y]: readonly [number, number]) => escritos.every(([ox, oy]) => Math.abs(ox - x) >= 22 || Math.abs(oy - y) >= 12);
  const caminhos: string[] = [];
  const rotulos: string[] = [];
  for (const curva of CURVAS_CA[turbulencia]) {
    const pts = curva.pontos.map(([lxl, lyh]) => [px(10 ** lxl), py(10 ** lyh)] as const);
    caminhos.push(
      `<path d="${pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${c(x)} ${c(y)}`).join(" ")}" fill="none" stroke="${PALETA_VENTO.texto}" stroke-width="1.3"/>`,
    );
    const naAltura = (y: number) => y >= TOPO + 10 && y <= TOPO + ALT - 8;
    const dentro = ([x, y]: readonly [number, number]) => x >= ESQ + 14 && x <= ESQ + LARG - 14 && naAltura(y);
    const alvo = cruzaDiagonal(pts) ?? pts[Math.floor(pts.length / 2)];
    const distAlvo = (p: readonly [number, number]) => Math.hypot(p[0] - alvo[0], p[1] - alvo[1]);
    const amostra = amostrar(pts, 4);
    const candidatos = [alvo, ...amostra].filter(dentro).sort((p1, p2) => distAlvo(p1) - distAlvo(p2));
    const lugar = candidatos.find(livre);
    const naBorda = lugar
      ? undefined
      : amostra
          .filter(([x, y]) => x >= ESQ - 0.5 && x < ESQ + 14 && naAltura(y))
          .map(([, y]) => [ESQ - 11, y] as const)
          .sort((p1, p2) => distAlvo(p1) - distAlvo(p2))
          .find(livre);
    const preso = [
      Math.min(ESQ + LARG - 14, Math.max(ESQ + 14, alvo[0])),
      Math.min(TOPO + ALT - 8, Math.max(TOPO + 10, alvo[1])),
    ] as const;
    const [mx, my] = lugar ?? naBorda ?? candidatos[0] ?? preso;
    escritos.push([mx, my]);
    rotulos.push(
      `<text x="${c(naBorda ? ESQ - 3 : mx)}" y="${c(my + 3.5)}" text-anchor="${naBorda ? "end" : "middle"}" font-size="9.5" ` +
        `font-weight="600" fill="${PALETA_VENTO.texto}" stroke="${PALETA_VENTO.fundo}" stroke-width="3" paint-order="stroke">` +
        `${fmtFixo(curva.valor, 1)}</text>`,
    );
  }

  // Pontos: um círculo por ponto; fora do ábaco, vazado na borda e com o aviso.
  const marcas = pontos
    .map((p, i) => {
      const ok =
        Number.isFinite(p.hSobreL1) &&
        Number.isFinite(p.l1SobreL2) &&
        p.hSobreL1 >= f.yMin &&
        p.hSobreL1 <= f.yMax &&
        p.l1SobreL2 >= f.xMin &&
        p.l1SobreL2 <= f.xMax;
      const x = px(dentroX(Number.isFinite(p.l1SobreL2) ? p.l1SobreL2 : f.xMax));
      const y = py(dentroY(Number.isFinite(p.hSobreL1) ? p.hSobreL1 : f.yMax));
      const n = i + 1;
      const circulo = ok
        ? `<circle cx="${c(x)}" cy="${c(y)}" r="4.5" fill="${PALETA_VENTO.destaque}" stroke="${PALETA_VENTO.fundo}" stroke-width="1.5"/>`
        : `<circle cx="${c(x)}" cy="${c(y)}" r="4.5" fill="${PALETA_VENTO.fundo}" stroke="${PALETA_VENTO.destaque}" stroke-width="2"/>`;
      const marcador =
        `<text x="${c(x + 7)}" y="${c(y - 6)}" font-size="10" font-weight="700" fill="${PALETA_VENTO.destaque}" ` +
        `stroke="${PALETA_VENTO.fundo}" stroke-width="3" paint-order="stroke">${n}</text>`;
      const valorCa = p.ca != null && Number.isFinite(p.ca) ? ` → Ca = ${fmtFixo(p.ca, 2)}` : "";
      const coord = ok
        ? `h/ℓ1 = ${fmtNum(p.hSobreL1, 2)}; ℓ1/ℓ2 = ${fmtNum(p.l1SobreL2, 2)}${valorCa}`
        : `h/ℓ1 = ${fmtNum(p.hSobreL1, 2)}; ℓ1/ℓ2 = ${fmtNum(p.l1SobreL2, 2)} — fora do ábaco${valorCa}`;
      const legenda =
        `<text x="${ESQ}" y="${LEGENDA_Y + i * 15}" font-size="10.5" fill="${PALETA_VENTO.texto}">` +
        `<tspan font-weight="700" fill="${PALETA_VENTO.destaque}">${n}</tspan> ${escSvg(p.rotulo)}: ${coord}</text>`;
      return circulo + marcador + legenda;
    })
    .join("");

  const altura = LEGENDA_Y + Math.max(0, pontos.length) * 15 + 8;
  const titulo = `Coeficiente de arrasto Ca — Figura ${f.figura} (${turbulencia} turbulência)`;
  return (
    abrirSvg(L, altura, titulo) +
    `<text x="${ESQ}" y="18" font-size="12" font-weight="700" fill="${PALETA_VENTO.texto}">${escSvg(titulo)}</text>` +
    `<g stroke="${PALETA_VENTO.borda}" stroke-width="0.7">${grade}</g>` +
    `<rect x="${ESQ}" y="${TOPO}" width="${LARG}" height="${ALT}" fill="none" stroke="${PALETA_VENTO.suave}" stroke-width="1"/>` +
    `<g font-size="9.5" fill="${PALETA_VENTO.suave}">${rotulosX}${rotulosY}</g>` +
    `<text x="${ESQ + LARG / 2}" y="${TOPO + ALT + 30}" text-anchor="middle" font-size="11" font-style="italic" fill="${PALETA_VENTO.texto}">ℓ1/ℓ2</text>` +
    `<text x="${ESQ + LARG + 34}" y="${TOPO + ALT / 2}" font-size="11" font-style="italic" fill="${PALETA_VENTO.texto}">h/ℓ1</text>` +
    `<clipPath id="abaco-area-${turbulencia}"><rect x="${ESQ}" y="${TOPO}" width="${LARG}" height="${ALT}"/></clipPath>` +
    `<g clip-path="url(#abaco-area-${turbulencia})">${caminhos.join("")}</g>` +
    rotulos.join("") +
    marcas +
    `</svg>`
  );
}
