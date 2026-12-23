/**
 * Tabelas 24 (cobertura isolada de uma água, pág. 50) e 25 (duas águas, pág. 51) da NBR 6123:2023 — método 1, dentro do
 * campo de validade. Puro: sem I/O. Cada função devolve null fora do campo da norma e nunca extrapola.
 *
 * Convenção de sinal (decisão do dono, 2026-12-23, valendo nos dois carregamentos e nas duas tabelas): positivo = ↓
 * comprime a cobertura, negativo = ↑ levanta a cobertura. Não é a convenção de 4.2.4 (cpe − cpi): estes coeficientes já
 * englobam as duas faces, não há cpi. A Tab. 25 está transcrita da norma; a Tab. 24 é a leitura da figura (valores nas
 * bordas, variação linear ao longo de ℓ2) e fica para conferência na ficha de validação.
 */

/** Carregamento 1 (caso para baixo) ou 2 (caso de sucção), como na norma. */
export type Carregamento = 1 | 2;

/** cp com sinal nas duas bordas da água: `barlavento` é a borda por onde o vento entra. Positivo = ↓. */
export type Bordas = { barlavento: number; sotavento: number };

export const AVISO_TAB24_CARREG2_NULO = "Carregamento 2 nulo para tgθ ≥ 0,3 (Tab. 24)";

const EPS = 1e-9;

/** a ≤ b com tolerância de ponto flutuante. */
const ate = (a: number, b: number) => a <= b + EPS;

/** Texto do sentido de um cp (positivo comprime, negativo levanta, zero não carrega). */
export function sentido(cp: number): "↓ comprime a cobertura" | "↑ levanta a cobertura" | "sem carga" {
  if (Math.abs(cp) < EPS) return "sem carga";
  return cp > 0 ? "↓ comprime a cobertura" : "↑ levanta a cobertura";
}

/**
 * Tabela 25: cobertura isolada de duas águas, 0,07 ≤ tgθ ≤ 0,6. `cpb` = água de barlavento, `cps` = de sotavento.
 * As duas faixas (até 0,4 e de 0,4 a 0,6) coincidem em tgθ = 0,4 nos dois carregamentos.
 */
export function tab25(tg: number, c: Carregamento): { cpb: number; cps: number } | null {
  if (!ate(0.07, tg) || !ate(tg, 0.6)) return null;
  const baixa = ate(tg, 0.4);
  if (c === 1) {
    return baixa
      ? { cpb: 2.4 * tg + 0.6, cps: 3.0 * tg - 0.5 }
      : { cpb: Math.min(2.4 * tg + 0.6, 2.0), cps: 0.7 };
  }
  return baixa
    ? { cpb: 0.6 * tg - 0.74, cps: -1.0 }
    : { cpb: 6.5 * tg - 3.1, cps: 5.0 * tg - 3.0 };
}

/**
 * Tabela 24: cobertura isolada de uma água, 0 ≤ tgθ ≤ 0,7, pelo lado de onde o vento vem. O valor de barlavento é o da
 * borda por onde o vento entra (a alta quando vem do lado alto). Carregamento 2 vale até tgθ < 0,3: em 0,3 as duas bordas
 * zeram, então de 0,3 em diante só existe o carregamento 1 (null; o aviso é `AVISO_TAB24_CARREG2_NULO`).
 */
export function tab24(tg: number, c: Carregamento, ventoDo: "alto" | "baixo"): Bordas | null {
  if (!ate(0, tg) || !ate(tg, 0.7)) return null;
  let barlavento: number;
  let sotavento: number;
  if (c === 1) {
    // Vento do lado alto levanta (↑); do lado baixo comprime (↓).
    barlavento = 2.0;
    sotavento = tg;
    if (ventoDo === "alto") return { barlavento: -barlavento, sotavento: -sotavento };
    return { barlavento, sotavento };
  }
  if (ate(0.3, tg)) return null;
  if (ate(tg, 0.2)) {
    barlavento = 2.0;
    sotavento = tg;
  } else {
    barlavento = 6 - 20 * tg;
    sotavento = 0.6 - 2 * tg;
  }
  // Carregamento 2: vento do lado alto comprime (↓); do lado baixo levanta (↑).
  if (ventoDo === "alto") return { barlavento, sotavento };
  return { barlavento: -barlavento, sotavento: -sotavento };
}
