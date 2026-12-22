/**
 * Corte transversal do galpão (plano y–z) com as cargas de UM pórtico: o perfil das colunas e das águas, e em cada
 * trecho de carga setas perpendiculares à barra com o valor em kN/m. Sobrepressão aponta para a barra (cor de série),
 * sucção afasta-se dela (cor de destaque). Puro: devolve o `<svg>`; cores só da `PALETA_VENTO`.
 *
 * Eixos das barras como em `porticos.ts`: coluna = z; água = projeção em y desde o topo da coluna (`agua_2` parte de
 * y = b e anda para o meio; na uma água só há `agua_1`, do beiral alto, y = 0, ao baixo, y = b).
 */

import type { Cobertura, GeometriaGalpao } from "../../calc/vento/estruturas/galpao/entrada";
import type { Barra, CargaBarra } from "../../calc/vento/estruturas/galpao/porticos";
import { fmtSinal } from "../../calc/vento/estruturas/unidades";
import { abrirSvg, c, escSvg, PALETA_VENTO } from "./vento-comum";

const L = 820;
const H = 440;
const MARGEM = { esq: 70, dir: 70, topo: 54, base: 70 };
const SUCCAO = PALETA_VENTO.destaque;
const SOBREPRESSAO = PALETA_VENTO.series[1];
/** Afastamento das pontas das setas à barra (px) e passo entre setas. */
const COMPRIMENTO_SETA = 26;
const PASSO_SETA = 30;

type Ponto = [number, number];

/** Altura do perfil da cobertura em y (0..b): a mesma regra do oitão em `zonas.ts`. */
function alturaDoPerfil(g: GeometriaGalpao, cobertura: Cobertura, y: number): number {
  const meio = g.b / 2;
  switch (cobertura) {
    case "duas_aguas":
      return g.h + g.c * (1 - Math.abs(y - meio) / meio);
    case "uma_agua":
      return g.h + g.c * (1 - y / g.b);
    case "calha_central":
      return g.h - g.c * (1 - Math.abs(y - meio) / meio);
  }
}

/** Ponto (y, z) de uma barra à distância `t` do seu início (coluna: z; água: projeção em y desde a coluna). */
function pontoDaBarra(barra: Barra, t: number, g: GeometriaGalpao, cobertura: Cobertura): Ponto {
  switch (barra) {
    case "coluna_y0":
      return [0, t];
    case "coluna_yb":
      return [g.b, t];
    case "agua_1":
      return [t, alturaDoPerfil(g, cobertura, t)];
    case "agua_2":
      return [g.b - t, alturaDoPerfil(g, cobertura, g.b - t)];
  }
}

export function svgGalpaoCorte(g: GeometriaGalpao, cobertura: Cobertura, cargas: CargaBarra[], titulo: string): string {
  const zColunaY0 = cobertura === "uma_agua" ? g.H : g.h;
  const pontosPerfil: Ponto[] = [[0, 0], [0, zColunaY0]];
  const quebras = cobertura === "uma_agua" ? [g.b] : [g.b / 2, g.b];
  for (const y of quebras) pontosPerfil.push([y, alturaDoPerfil(g, cobertura, y)]);
  pontosPerfil.push([g.b, 0]);

  const zMax = Math.max(g.H, g.h, ...pontosPerfil.map((p) => p[1]));
  // A calha central tem a platibanda acima do beiral (g.H): ela entra na escala, mas não no perfil.
  const esc = Math.min((L - MARGEM.esq - MARGEM.dir) / g.b, (H - MARGEM.topo - MARGEM.base) / zMax);
  const x0 = MARGEM.esq + (L - MARGEM.esq - MARGEM.dir - g.b * esc) / 2;
  const yChao = H - MARGEM.base;
  const tela = ([y, z]: Ponto): Ponto => [x0 + y * esc, yChao - z * esc];

  const partes: string[] = [];
  partes.push(`<text x="16" y="22" font-size="12.5" font-weight="700" fill="${PALETA_VENTO.texto}">${escSvg(titulo)}</text>`);

  // Chão e perfil.
  partes.push(
    `<line x1="${c(x0 - 30)}" y1="${c(yChao)}" x2="${c(x0 + g.b * esc + 30)}" y2="${c(yChao)}" stroke="${PALETA_VENTO.suave}" stroke-width="1" stroke-dasharray="5 4"/>`,
    `<polyline points="${pontosPerfil.map((p) => tela(p)).map(([x, y]) => `${c(x)},${c(y)}`).join(" ")}" fill="none" stroke="${PALETA_VENTO.texto}" stroke-width="2.2"/>`,
  );

  // Cargas: setas perpendiculares à barra, para o lado de fora.
  for (const carga of cargas) {
    for (const t of carga.trechos) {
      const a = tela(pontoDaBarra(carga.barra, t.de, g, cobertura));
      const b = tela(pontoDaBarra(carga.barra, t.ate, g, cobertura));
      const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!(comprimento > 0)) continue;
      const dx = (b[0] - a[0]) / comprimento;
      const dy = (b[1] - a[1]) / comprimento;
      // Normal para fora do galpão: colunas para os lados, águas para cima.
      let nx = dy;
      let ny = -dx;
      if (carga.barra === "coluna_y0") [nx, ny] = [-1, 0];
      else if (carga.barra === "coluna_yb") [nx, ny] = [1, 0];
      else if (ny > 0) [nx, ny] = [-nx, -ny];
      const sobrepressao = t.kNm >= 0;
      const cor = sobrepressao ? SOBREPRESSAO : SUCCAO;
      const n = Math.max(1, Math.round(comprimento / PASSO_SETA));
      const setas: string[] = [];
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n;
        const bx = a[0] + (b[0] - a[0]) * f;
        const by = a[1] + (b[1] - a[1]) * f;
        const fora: Ponto = [bx + nx * COMPRIMENTO_SETA, by + ny * COMPRIMENTO_SETA];
        const de = sobrepressao ? fora : [bx, by];
        const para = sobrepressao ? [bx, by] : fora;
        const ang = Math.atan2(para[1] - de[1], para[0] - de[0]);
        const ponta = 7;
        setas.push(
          `<line x1="${c(de[0])}" y1="${c(de[1])}" x2="${c(para[0] - (ponta / 2) * Math.cos(ang))}" y2="${c(para[1] - (ponta / 2) * Math.sin(ang))}" stroke="${cor}" stroke-width="1.5"/>` +
            `<polygon points="${c(para[0])},${c(para[1])} ${c(para[0] - ponta * Math.cos(ang - 0.4))},${c(para[1] - ponta * Math.sin(ang - 0.4))} ${c(para[0] - ponta * Math.cos(ang + 0.4))},${c(para[1] - ponta * Math.sin(ang + 0.4))}" fill="${cor}"/>`,
        );
      }
      // Valor no meio do trecho, além das setas.
      const mx = (a[0] + b[0]) / 2 + nx * (COMPRIMENTO_SETA + 10);
      const my = (a[1] + b[1]) / 2 + ny * (COMPRIMENTO_SETA + 10);
      const ancora = carga.barra === "coluna_y0" ? "end" : carga.barra === "coluna_yb" ? "start" : "middle";
      partes.push(
        `<g data-barra="${carga.barra}">${setas.join("")}` +
          `<text x="${c(mx)}" y="${c(my + 3.5)}" text-anchor="${ancora}" font-size="10.5" font-weight="700" fill="${cor}">${escSvg(fmtSinal(t.kNm, 3))}</text></g>`,
      );
    }
  }

  // Cotas: largura b e pé-direito no lado y = 0.
  const [bx0] = tela([0, 0]);
  const [bx1] = tela([g.b, 0]);
  partes.push(
    `<line x1="${c(bx0)}" y1="${c(yChao + 20)}" x2="${c(bx1)}" y2="${c(yChao + 20)}" stroke="${PALETA_VENTO.suave}" stroke-width="1"/>`,
    `<text x="${c((bx0 + bx1) / 2)}" y="${c(yChao + 34)}" text-anchor="middle" font-size="10.5" fill="${PALETA_VENTO.suave}">b = ${escSvg(fmtSinal(g.b, 2))} m — carga em kN/m, por metro de barra</text>`,
    `<text x="16" y="${H - 12}" font-size="10.5" fill="${PALETA_VENTO.suave}">${escSvg(
      "Positivo = sobrepressão (aponta para a barra); negativo = sucção (afasta-se dela).",
    )}</text>`,
  );

  return abrirSvg(L, H, titulo) + partes.join("") + `</svg>`;
}
