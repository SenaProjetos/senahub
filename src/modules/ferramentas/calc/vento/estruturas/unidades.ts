/** Unidades de pressão e força na tela e na memória: kN com tf entre parênteses (tf = kN × 0,101972). Puro. */

const TF_POR_KN = 0.101972;

export function kNParaTf(v: number): number {
  return v * TF_POR_KN;
}

/** Número com vírgula e sinal "−" (Unicode); zero arredondado não leva sinal. */
export function fmtSinal(n: number, casas: number): string {
  const texto = Math.abs(n).toFixed(casas);
  const zero = Number(texto) === 0;
  return `${n < 0 && !zero ? "−" : ""}${texto.replace(".", ",")}`;
}

/**
 * "−0,26 kN/m² (−0,026 tf/m²)": entrada em kN; o tf leva uma casa a mais que o kN.
 * A unidade do tf é a do kN (kN/m² → tf/m², kN/m → tf/m, kN → tf).
 */
export function fmtKnTf(kN: number, casas: number, unidade: "kN/m²" | "kN/m" | "kN"): string {
  const unidadeTf = unidade.replace("kN", "tf");
  return `${fmtSinal(kN, casas)} ${unidade} (${fmtSinal(kNParaTf(kN), casas + 1)} ${unidadeTf})`;
}
