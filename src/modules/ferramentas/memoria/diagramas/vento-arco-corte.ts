/**
 * Corte transversal da cobertura em arco (plano y–z) com as cargas de UM pórtico: o arco circular, os apoios, as seis partes
 * iguais em ângulo (6.2.3) com o número e, em cada uma, setas normais à corda com comprimento proporcional à carga normal w
 * (kN/m por metro de corda) e o valor escrito. Puro: devolve o `<svg>`; cores só da `PALETA_VENTO`.
 *
 * Sinal: positivo empurra a cobertura (seta de fora para a corda) — sobrepressão nos casos com cpi, ↓ comprime no caso para
 * baixo —, negativo puxa (seta afasta-se dela). φ da parte = ângulo da normal externa com a vertical, positivo para +Y.
 */

import type { CasoArco } from "../../calc/vento/estruturas/arco/casos";
import type { GeometriaArco } from "../../calc/vento/estruturas/arco/geometria";
import type { CargaArco } from "../../calc/vento/estruturas/arco/porticos";
import { fmtSinal } from "../../calc/vento/estruturas/unidades";
import { abrirSvg, c, escSvg, PALETA_VENTO, svgSeta } from "./vento-comum";

const L = 820;
const H = 460;
const MARGEM = { esq: 80, dir: 80, topo: 100, base: 70 };
const PUXA = PALETA_VENTO.destaque;
const EMPURRA = PALETA_VENTO.series[1];
const SETA_MAX = 44;
const SETA_MIN = 8;
/** Frações da corda onde vão as setas. */
const POSICOES_SETA = [0.2, 0.5, 0.8];
const PONTOS_ARCO = 72;

type Ponto = [number, number];

const LEGENDA: Record<CasoArco["tipo"], string> = {
  cpi: "Positivo = sobrepressão, empurra a cobertura (seta para a corda); negativo = sucção, puxa (seta afasta-se dela).",
  para_baixo: "Positivo = ↓ comprime a cobertura (seta para a corda); negativo = ↑ levanta a cobertura (seta afasta-se dela).",
};

export function svgArcoCorte(g: GeometriaArco, cargas: CargaArco[], titulo: string, tipo: CasoArco["tipo"]): string {
  const zCentro = g.H - g.R;
  const pontoDoArco = (theta: number): Ponto => [g.b / 2 + g.R * Math.sin(theta), zCentro + g.R * Math.cos(theta)];
  const esc = Math.min((L - MARGEM.esq - MARGEM.dir) / g.b, (H - MARGEM.topo - MARGEM.base) / Math.max(g.H, 1e-9));
  const x0 = MARGEM.esq + (L - MARGEM.esq - MARGEM.dir - g.b * esc) / 2;
  const yChao = H - MARGEM.base;
  const tela = ([y, z]: Ponto): Ponto => [x0 + y * esc, yChao - z * esc];

  const partes: string[] = [];
  partes.push(`<text x="16" y="22" font-size="12.5" font-weight="700" fill="${PALETA_VENTO.texto}">${escSvg(titulo)}</text>`);

  // Chão e apoios (paredes no fechado, pilares no aberto) do chão ao arranque.
  partes.push(
    `<line x1="${c(x0 - 30)}" y1="${c(yChao)}" x2="${c(x0 + g.b * esc + 30)}" y2="${c(yChao)}" stroke="${PALETA_VENTO.suave}" stroke-width="1" stroke-dasharray="5 4"/>`,
  );
  if (g.h > 0) {
    for (const y of [0, g.b]) {
      const [xa, ya] = tela([y, 0]);
      const [, yb] = tela([y, g.h]);
      partes.push(
        `<line x1="${c(xa)}" y1="${c(ya)}" x2="${c(xa)}" y2="${c(yb)}" stroke="${PALETA_VENTO.texto}" stroke-width="1.6"/>`,
      );
    }
  }

  // O arco e as divisas das seis partes.
  const perfil: Ponto[] = [];
  for (let k = 0; k <= PONTOS_ARCO; k++) perfil.push(tela(pontoDoArco(-g.alfa0 + (2 * g.alfa0 * k) / PONTOS_ARCO)));
  partes.push(
    `<polyline points="${perfil.map(([x, y]) => `${c(x)},${c(y)}`).join(" ")}" fill="none" stroke="${PALETA_VENTO.texto}" stroke-width="2.2"/>`,
  );
  const delta = (2 * g.alfa0) / 6;
  for (let i = 0; i <= 6; i++) {
    const theta = -g.alfa0 + i * delta;
    const [xd, yd] = tela(pontoDoArco(theta));
    const nx = Math.sin(theta);
    const ny = -Math.cos(theta);
    partes.push(
      `<line x1="${c(xd - nx * 6)}" y1="${c(yd - ny * 6)}" x2="${c(xd + nx * 6)}" y2="${c(yd + ny * 6)}" stroke="${PALETA_VENTO.texto}" stroke-width="1.2"/>`,
    );
  }
  for (const p of g.partes) {
    // Número da parte por dentro do arco.
    const meio = tela(pontoDoArco(p.phi));
    partes.push(
      `<text x="${c(meio[0] - Math.sin(p.phi) * 16)}" y="${c(meio[1] + Math.cos(p.phi) * 16 + 4)}" text-anchor="middle" font-size="10.5" fill="${PALETA_VENTO.suave}">${p.parte}</text>`,
    );
  }

  const maior = Math.max(0, ...cargas.map((cg) => Math.abs(cg.w)));
  const comprimentoDaSeta = (w: number) => (maior > 0 ? Math.max(SETA_MIN, (Math.abs(w) / maior) * SETA_MAX) : SETA_MIN);

  for (const carga of cargas) {
    const p = g.partes.find((x) => x.parte === carga.parte);
    if (!p) continue;
    const a = tela([p.y0, p.z0]);
    const b = tela([p.y1, p.z1]);
    // Normal externa na tela (y para baixo).
    const nx = Math.sin(p.phi);
    const ny = -Math.cos(p.phi);
    const s = comprimentoDaSeta(carga.w);
    const setas: string[] = [];
    if (carga.w !== 0) {
      for (const f of POSICOES_SETA) {
        const base: Ponto = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        const fora: Ponto = [base[0] + nx * s, base[1] + ny * s];
        setas.push(carga.w > 0 ? svgSeta(fora, base, EMPURRA) : svgSeta(base, fora, PUXA));
      }
    }
    const valor = fmtSinal(carga.w, 3);
    const px = (a[0] + b[0]) / 2 + nx * (s + 14);
    const py = (a[1] + b[1]) / 2 + ny * (s + 14);
    const cor = carga.w >= 0 ? EMPURRA : PUXA;
    partes.push(
      `<g data-parte="${carga.parte}">${setas.join("")}<text data-valor="${escSvg(valor)}" x="${c(px)}" y="${c(py + 3.5)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${cor}">${escSvg(valor)}</text></g>`,
    );
  }

  const [bx0] = tela([0, 0]);
  const [bx1] = tela([g.b, 0]);
  partes.push(
    `<line x1="${c(bx0)}" y1="${c(yChao + 20)}" x2="${c(bx1)}" y2="${c(yChao + 20)}" stroke="${PALETA_VENTO.suave}" stroke-width="1"/>`,
    `<text x="${c((bx0 + bx1) / 2)}" y="${c(yChao + 34)}" text-anchor="middle" font-size="10.5" fill="${PALETA_VENTO.suave}">${escSvg(
      `b = ${fmtSinal(g.b, 2)} m, f = ${fmtSinal(g.f, 2)} m — carga normal em kN/m, por metro de corda; partes contadas de y = 0`,
    )}</text>`,
    `<text x="16" y="${H - 12}" font-size="10.5" fill="${PALETA_VENTO.suave}">${escSvg(LEGENDA[tipo])}</text>`,
  );

  return abrirSvg(L, H, titulo) + partes.join("") + `</svg>`;
}
