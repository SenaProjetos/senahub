/**
 * Nomes das superfícies e das barras do galpão e o texto de um retângulo de zona: os mesmos na memória e na tela da
 * calculadora. Puro.
 */

import { fmtFixo } from "../../../../memoria";
import type { Cobertura } from "./entrada";
import type { Barra } from "./porticos";
import type { Ret, Superficie } from "./zonas";

const fx = (n: number, casas: number) => (Number.isFinite(n) ? fmtFixo(n, casas) : "—");

export const ROTULO_SUPERFICIE: Record<Superficie, string> = {
  parede_y0: "Parede y = 0",
  parede_yb: "Parede y = b",
  empena_x0: "Empena x = 0",
  empena_xa: "Empena x = a",
  agua_1: "Água 1 (y = 0 ao meio)",
  agua_2: "Água 2 (y = b ao meio)",
};

/**
 * Título de uma envoltória (barras, terças): na uma água ela cobre só as quatro direções principais, porque as de ±45° da
 * Tabela 8 saem só como Ce, fora dos casos — o título diz isso.
 */
export const tituloEnvoltoria = (titulo: string, cobertura: Cobertura) =>
  cobertura === "uma_agua" ? `${titulo} (0°/90°/180°/270°)` : titulo;

export const rotuloSuperficie = (s: Superficie, cobertura: Cobertura) =>
  cobertura === "uma_agua" && s === "agua_1" ? "Água (y = 0 a y = b)" : ROTULO_SUPERFICIE[s];

export const rotuloBarra = (b: Barra, cobertura: Cobertura): string => {
  switch (b) {
    case "coluna_y0":
      return "Coluna y = 0";
    case "coluna_yb":
      return "Coluna y = b";
    case "agua_1":
      return cobertura === "uma_agua" ? "Água (do beiral alto ao baixo)" : "Água 1 (a partir de y = 0)";
    case "agua_2":
      return "Água 2 (a partir de y = b)";
  }
};

/** Retângulo de uma zona nos eixos da superfície: "x 0,00–6,00 × z 0,00–6,00". */
export function textoDoRet(s: Superficie, r: Ret): string {
  const f = (a: number, b: number) => `${fx(a, 2)}–${fx(b, 2)}`;
  switch (s) {
    case "parede_y0":
    case "parede_yb":
      return `x ${f(r.u0, r.u1)} × z ${f(r.v0, r.v1)}`;
    case "empena_x0":
    case "empena_xa":
      return `y ${f(r.u0, r.u1)} × z ${f(r.v0, r.v1)}`;
    case "agua_1":
    case "agua_2":
      return `x ${f(r.u0, r.u1)} × y ${f(r.v0, r.v1)}`;
  }
}
