/**
 * Corte transversal da cobertura isolada (plano y–z) com as cargas de UM pórtico do método 1 (Tabelas 24/25): o perfil das
 * águas, os apoios em traço e, ao longo de cada água, setas perpendiculares com comprimento proporcional à carga. Na uma
 * água a carga é trapezoidal e os dois valores de borda vão escritos nas pontas; na duas águas, um valor por água. Puro:
 * devolve o `<svg>`; cores só da `PALETA_VENTO`.
 *
 * Sinal das tabelas (não é o de 4.2.4): positivo = ↓ comprime a cobertura (seta aponta para a água), negativo = ↑ levanta
 * (seta afasta-se dela). Eixos como em `metodo-tabelas.ts`: `inicio` no apoio da água (y = 0 para `agua_1`, y = b para
 * `agua_2`); na uma água o beiral alto fica em y = 0.
 */

import type { CoberturaIsolada } from "../../calc/vento/estruturas/cobertura-isolada/entrada";
import type { AguaTabela, CargaAguaTabela } from "../../calc/vento/estruturas/cobertura-isolada/metodo-tabelas";
import { sentido } from "../../calc/vento/estruturas/cobertura-isolada/tabelas";
import type { GeometriaGalpao } from "../../calc/vento/estruturas/galpao/entrada";
import { alturaDoTelhado } from "../../calc/vento/estruturas/galpao/zonas";
import { fmtSinal } from "../../calc/vento/estruturas/unidades";
import { abrirSvg, c, escSvg, PALETA_VENTO, svgSeta } from "./vento-comum";

const L = 820;
const H = 440;
const MARGEM = { esq: 70, dir: 70, topo: 90, base: 70 };
const LEVANTA = PALETA_VENTO.destaque;
const COMPRIME = PALETA_VENTO.series[1];
/** Seta da maior carga do corte (px); as outras na proporção, com um mínimo para continuarem visíveis. */
const SETA_MAX = 44;
const SETA_MIN = 8;
const PASSO_SETA = 30;

type Ponto = [number, number];

/** Ponto (y, z) da água à distância `t` (projeção em planta) do seu apoio. */
function pontoDaAgua(barra: AguaTabela, t: number, g: GeometriaGalpao, cobertura: CoberturaIsolada): Ponto {
  const y = barra === "agua_1" ? t : g.b - t;
  return [y, alturaDoTelhado(g, cobertura, y)];
}

export function svgCoberturaCorte(
  g: GeometriaGalpao,
  cobertura: CoberturaIsolada,
  cargas: CargaAguaTabela[],
  titulo: string,
): string {
  const quebras = cobertura === "uma_agua" ? [0, g.b] : [0, g.b / 2, g.b];
  const perfil: Ponto[] = quebras.map((y) => [y, alturaDoTelhado(g, cobertura, y)]);
  const zMax = Math.max(g.H, g.h);
  const esc = Math.min((L - MARGEM.esq - MARGEM.dir) / g.b, (H - MARGEM.topo - MARGEM.base) / zMax);
  const x0 = MARGEM.esq + (L - MARGEM.esq - MARGEM.dir - g.b * esc) / 2;
  const yChao = H - MARGEM.base;
  const tela = ([y, z]: Ponto): Ponto => [x0 + y * esc, yChao - z * esc];

  const partes: string[] = [];
  partes.push(`<text x="16" y="22" font-size="12.5" font-weight="700" fill="${PALETA_VENTO.texto}">${escSvg(titulo)}</text>`);

  // Chão, apoios (em traço: a norma não carrega os suportes, 7.2) e as águas.
  partes.push(
    `<line x1="${c(x0 - 30)}" y1="${c(yChao)}" x2="${c(x0 + g.b * esc + 30)}" y2="${c(yChao)}" stroke="${PALETA_VENTO.suave}" stroke-width="1" stroke-dasharray="5 4"/>`,
  );
  for (const y of [0, g.b]) {
    const [xa, ya] = tela([y, 0]);
    const [, yb] = tela([y, alturaDoTelhado(g, cobertura, y)]);
    partes.push(
      `<line x1="${c(xa)}" y1="${c(ya)}" x2="${c(xa)}" y2="${c(yb)}" stroke="${PALETA_VENTO.suave}" stroke-width="1.2" stroke-dasharray="4 3"/>`,
    );
  }
  partes.push(
    `<polyline points="${perfil.map((p) => tela(p)).map(([x, y]) => `${c(x)},${c(y)}`).join(" ")}" fill="none" stroke="${PALETA_VENTO.texto}" stroke-width="2.2"/>`,
  );

  const maior = Math.max(0, ...cargas.flatMap((cg) => [Math.abs(cg.inicio), Math.abs(cg.fim)]));
  const comprimentoDaSeta = (kNm: number) =>
    maior > 0 ? Math.max(SETA_MIN, (Math.abs(kNm) / maior) * SETA_MAX) : SETA_MIN;

  for (const carga of cargas) {
    const vao = cobertura === "uma_agua" ? g.b : g.b / 2;
    const a = tela(pontoDaAgua(carga.barra, 0, g, cobertura));
    const b = tela(pontoDaAgua(carga.barra, vao, g, cobertura));
    const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!(comprimento > 0)) continue;
    const dx = (b[0] - a[0]) / comprimento;
    const dy = (b[1] - a[1]) / comprimento;
    // Normal para cima (fora da cobertura, do lado do céu).
    let nx = dy;
    let ny = -dx;
    if (ny > 0) [nx, ny] = [-nx, -ny];

    const n = Math.max(2, Math.round(comprimento / PASSO_SETA));
    const setas: string[] = [];
    for (let k = 0; k <= n; k++) {
      const f = k / n;
      const kNm = carga.inicio + (carga.fim - carga.inicio) * f;
      if (kNm === 0) continue;
      const base: Ponto = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      const s = comprimentoDaSeta(kNm);
      const fora: Ponto = [base[0] + nx * s, base[1] + ny * s];
      setas.push(kNm > 0 ? svgSeta(fora, base, COMPRIME) : svgSeta(base, fora, LEVANTA));
    }

    // Valores: nas duas pontas quando o trapézio tem dois valores; senão um só, no meio da água.
    const rotulos: { f: number; kNm: number }[] =
      carga.inicio === carga.fim
        ? [{ f: 0.5, kNm: carga.inicio }]
        : [
            { f: 0, kNm: carga.inicio },
            { f: 1, kNm: carga.fim },
          ];
    const textos = rotulos.map(({ f, kNm }) => {
      const px = a[0] + (b[0] - a[0]) * f + nx * (comprimentoDaSeta(kNm) + 12);
      const py = a[1] + (b[1] - a[1]) * f + ny * (comprimentoDaSeta(kNm) + 12);
      const cor = kNm >= 0 ? COMPRIME : LEVANTA;
      return `<text x="${c(px)}" y="${c(py + 3.5)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${cor}">${escSvg(fmtSinal(kNm, 3))}</text>`;
    });
    partes.push(`<g data-barra="${carga.barra}">${setas.join("")}${textos.join("")}</g>`);
  }

  const [bx0] = tela([0, 0]);
  const [bx1] = tela([g.b, 0]);
  partes.push(
    `<line x1="${c(bx0)}" y1="${c(yChao + 20)}" x2="${c(bx1)}" y2="${c(yChao + 20)}" stroke="${PALETA_VENTO.suave}" stroke-width="1"/>`,
    `<text x="${c((bx0 + bx1) / 2)}" y="${c(yChao + 34)}" text-anchor="middle" font-size="10.5" fill="${PALETA_VENTO.suave}">b = ${escSvg(fmtSinal(g.b, 2))} m — carga em kN/m, por metro de água</text>`,
    `<text x="16" y="${H - 12}" font-size="10.5" fill="${PALETA_VENTO.suave}">${escSvg(
      `Positivo = ${sentido(1)} (seta para a água); negativo = ${sentido(-1)} (seta afasta-se dela).`,
    )}</text>`,
  );

  return abrirSvg(L, H, titulo) + partes.join("") + `</svg>`;
}
