/**
 * Itens da cobertura isolada que valem nos dois métodos (NBR 6123:2023): atrito de 7.2.2, abas de 7.2.5 e vedações de
 * 7.2.6. Puro. Pressões em N/m², forças em N, carga por metro de borda em kN/m.
 *
 * Eixos do galpão: X ao longo de a, Y ao longo de b; 0° = +X, 90° = +Y. As bordas longitudinais (ao longo de a) ficam em
 * y = 0 e y = b; as transversais (ao longo de b), em x = 0 e x = a. O vento a 90° entra por y = 0, a 270° por y = b, a 0°
 * por x = 0 e a 180° por x = a.
 */

import { DIRECOES, type Direcao } from "../../tipos";
import type { PosicaoPortico } from "../galpao/porticos";
import type { EntradaCobertura } from "./entrada";

/** A parte do atrito de um pórtico (N), pela largura de influência dele. */
export type AtritoDoPortico = { x: number; largura: number; ft: number };

/**
 * Atrito com o vento paralelo à geratriz (7.2.2): Ft = 0,5·q·a·b, em N, e a parte de cada pórtico, Ft × largura de
 * influência ÷ a (`posicoesDosPorticos`): o pórtico de extremidade leva meio vão, e a soma das partes é Ft (fase 3, D11; era
 * Ft ÷ nº de pórticos).
 *
 * O coeficiente 0,5 é o impresso na edição 2023 (p. 49), o que o memorial `vento1` usa (decisão do dono 1, 2026-12-23).
 * Ao que consta, a edição de 1988 trazia 0,05 — dez vezes menos; a ficha de validação registra a diferença.
 */
export function atrito722(
  q: number,
  a: number,
  b: number,
  posicoes: PosicaoPortico[],
): { ft: number; porPortico: AtritoDoPortico[] } {
  const ft = 0.5 * q * a * b;
  return {
    ft,
    porPortico: posicoes.map((p) => ({ x: p.x, largura: p.largura, ft: a > 0 ? (ft * p.largura) / a : 0 })),
  };
}

const EPS = 1e-9;

export type GrupoAtrito = {
  rotulo: "Pórticos de extremidade" | "Pórticos intermediários";
  largura: number;
  /** Índices (base 0) em `porPortico`, em ordem. */
  porticos: number[];
  /** A parte de cada pórtico do grupo (N). */
  ft: number;
};

/**
 * Os pórticos agrupados pela largura de influência (mesma largura = mesma parte do Ft), na ordem do primeiro pórtico de
 * cada grupo. "Pórticos de extremidade" quando o grupo só tem pórticos das pontas (x = 0 e x = a); senão, intermediários.
 */
export function gruposDoAtrito(porPortico: AtritoDoPortico[], a: number): GrupoAtrito[] {
  const grupos: (GrupoAtrito & { soPontas: boolean })[] = [];
  porPortico.forEach((p, i) => {
    const ponta = p.x <= EPS || p.x >= a - EPS;
    const grupo = grupos.find((g) => Math.abs(g.largura - p.largura) < EPS);
    if (grupo) {
      grupo.porticos.push(i);
      grupo.soPontas &&= ponta;
    } else {
      grupos.push({ rotulo: "Pórticos intermediários", largura: p.largura, porticos: [i], ft: p.ft, soPontas: ponta });
    }
  });
  return grupos.map(({ soPontas, ...g }) => ({
    ...g,
    rotulo: soPontas ? "Pórticos de extremidade" : "Pórticos intermediários",
  }));
}

export type BordaAba = "y0" | "yb" | "x0" | "xa";
export type TipoAba = "perpendicular_barlavento" | "perpendicular_sotavento" | "paralela";

export type AbaDaDirecao = {
  direcao: Direcao;
  borda: BordaAba;
  tipo: TipoAba;
  coef: 1.3 | 0.8 | 0.05;
  /** Altura da aba (m). */
  altura: number;
  /** coef·q (N/m²). */
  pressao: number;
  /** coef·q·altura da aba, por metro de borda (kN/m); na paralela, aplicada a meia altura. */
  porMetro: number;
};

const COEF: Record<TipoAba, 1.3 | 0.8 | 0.05> = {
  perpendicular_barlavento: 1.3,
  perpendicular_sotavento: 0.8,
  paralela: 0.05,
};

/** Borda por onde o vento entra (barlavento) e por onde sai, quando ela é perpendicular ao vento. */
const LADOS: Record<Direcao, { barlavento: BordaAba; sotavento: BordaAba }> = {
  0: { barlavento: "x0", sotavento: "xa" },
  90: { barlavento: "y0", sotavento: "yb" },
  180: { barlavento: "xa", sotavento: "x0" },
  270: { barlavento: "yb", sotavento: "y0" },
};

/**
 * Abas (7.2.5): perpendicular ao vento, 1,3·q a barlavento e 0,8·q a sotavento; paralela, 0,05·q. Só as bordas com aba de
 * altura > 0 aparecem, nas quatro direções, cada uma com o q da estrutura da sua direção (`qPorDirecao`, N/m²).
 */
export function abas(e: Pick<EntradaCobertura, "abas">, qPorDirecao: Record<Direcao, number>): AbaDaDirecao[] {
  const alturas: Record<BordaAba, number> = {
    y0: e.abas.longitudinal,
    yb: e.abas.longitudinal,
    x0: e.abas.transversal,
    xa: e.abas.transversal,
  };
  const saida: AbaDaDirecao[] = [];
  for (const direcao of DIRECOES) {
    const q = qPorDirecao[direcao];
    const lados = LADOS[direcao];
    for (const borda of ["y0", "yb", "x0", "xa"] as const) {
      const altura = alturas[borda];
      if (!(altura > 0)) continue;
      const tipo: TipoAba =
        borda === lados.barlavento
          ? "perpendicular_barlavento"
          : borda === lados.sotavento
            ? "perpendicular_sotavento"
            : "paralela";
      const coef = COEF[tipo];
      const pressao = coef * q;
      saida.push({ direcao, borda, tipo, coef, altura, pressao, porMetro: (pressao * altura) / 1000 });
    }
  }
  return saida;
}

/** Vedações (7.2.6): cp = ±2,0 com o q da vedação (classe A), em N/m²; dimensiona telha e fixação. */
export function vedacoes(qVedacao: number): { pressao: number; succao: number } {
  return { pressao: 2 * qVedacao, succao: -2 * qVedacao };
}
