/**
 * Gravidade de um conflito pela penetração (quanto um elemento entra no outro), com os limites dos ajustes. Mesma regra
 * na capa, nas fichas, no BCF (Priority) e no Excel. PURO.
 */
import type { AjustesRelatorio } from "@/modules/coordenacao/conflitos/relatorio/ajustes";

export const GRAVIDADES = ["grave", "media", "leve"] as const;
export type Gravidade = (typeof GRAVIDADES)[number];

export const ROTULO_GRAVIDADE: Record<Gravidade, string> = { grave: "Grave", media: "Média", leve: "Leve" };
export const ROTULO_GRAVIDADE_PLURAL: Record<Gravidade, string> = { grave: "Graves", media: "Médios", leve: "Leves" };

/** Décimos de milímetro: 0,02 m vira 200 exatos (em cm × 100 sobraria 2,0000000000000004). */
function decimosDeMm(metros: number): number {
  return Math.round(metros * 10000);
}

export function gravidadeDe(profundidadeM: number, a: Pick<AjustesRelatorio, "leveAteCm" | "mediaAteCm">): Gravidade {
  const d = decimosDeMm(profundidadeM);
  if (d <= Math.round(a.leveAteCm * 100)) return "leve";
  if (d <= Math.round(a.mediaAteCm * 100)) return "media";
  return "grave";
}

/** A pior gravidade de uma lista (a de uma ficha agrupada). */
export function piorGravidade(lista: readonly Gravidade[]): Gravidade {
  for (const g of GRAVIDADES) if (lista.includes(g)) return g;
  return "leve";
}

const umaCasa = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** "15", "0,5", "1,2" — centímetros com até uma casa (sem a unidade). */
export function numeroCm(metros: number): string {
  return umaCasa.format(Math.round(metros * 1000) / 10);
}

/** "15 cm"; abaixo de 0,1 cm vira "< 0,1 cm" (encostou). */
export function formatarCm(metros: number): string {
  if (metros > 0 && metros < 0.001) return "< 0,1 cm";
  return `${numeroCm(metros)} cm`;
}

/** "5–9 cm" (ou "9 cm" quando todos iguais) — a faixa de uma ficha agrupada. */
export function faixaCm(lista: readonly number[]): string {
  if (lista.length === 0) return "";
  const min = Math.min(...lista);
  const max = Math.max(...lista);
  return numeroCm(min) === numeroCm(max) ? formatarCm(max) : `${numeroCm(min)}–${numeroCm(max)} cm`;
}

/** Texto do limite para a legenda: "≤ 2 cm", "2 a 10 cm", "> 10 cm". */
export function faixaDaGravidade(g: Gravidade, a: Pick<AjustesRelatorio, "leveAteCm" | "mediaAteCm">): string {
  const leve = umaCasa.format(a.leveAteCm);
  const media = umaCasa.format(a.mediaAteCm);
  if (g === "leve") return `≤ ${leve} cm`;
  if (g === "media") return `${leve} a ${media} cm`;
  return `> ${media} cm`;
}
