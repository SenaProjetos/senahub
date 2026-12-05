/**
 * Solo do visualizador 3D (puro, sem three): um plano de terreno numa cota do IFC (0,00 por padrão), para o modelo
 * "solto no vazio" ganhar chão — o que fica acima é exposto, o que fica abaixo é enterrado (visto girando por baixo).
 * A escolha é de quem olha (ligado e cota, por projeto, neste navegador).
 */
import type { Vec3 } from "@/modules/coordenacao/viewer/coords";

export type SoloDoViewer = { ligado: boolean; cota: number };

export const SOLO_PADRAO: SoloDoViewer = { ligado: false, cota: 0 };

/** Cotas aceitas (m): um terreno fora disto é engano de digitação. */
export const COTA_MINIMA = -500;
export const COTA_MAXIMA = 2000;

/** Folga do plano abaixo da cota (m): a laje que nasce na mesma cota fica por cima, sem as duas faces brigando. */
export const FOLGA_ABAIXO_M = 0.005;

/** Chave do solo de um projeto neste navegador. */
export function chaveDoSolo(projetoId: string): string {
  return `senahub:viewer-solo:${projetoId}`;
}

/** Lê o solo guardado (texto do localStorage); qualquer coisa inválida volta ao padrão. */
export function lerSoloGuardado(texto: string | null): SoloDoViewer {
  if (!texto) return SOLO_PADRAO;
  try {
    const v = JSON.parse(texto) as unknown;
    if (!v || typeof v !== "object") return SOLO_PADRAO;
    const { ligado, cota } = v as { ligado?: unknown; cota?: unknown };
    const c = typeof cota === "number" && Number.isFinite(cota) ? cota : 0;
    return { ligado: ligado === true, cota: Math.min(Math.max(c, COTA_MINIMA), COTA_MAXIMA) };
  } catch {
    return SOLO_PADRAO;
  }
}

/** A cota digitada (aceita vírgula) ou null se não é número dentro dos limites. */
export function cotaDigitada(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= COTA_MINIMA && n <= COTA_MAXIMA ? n : null;
}

/**
 * Onde o plano fica no three: centrado em planta na caixa dos modelos, com lado de três vezes o maior lado dela (no
 * mínimo 60 m) e na altura da cota. A cota é do IFC (Z); no three, Y = Z + base (o viewer põe todos os modelos no
 * referencial do primeiro: mundo = arquivo + `baseCoordinates`).
 */
export function planoDoSolo(
  cota: number,
  caixa: { min: Vec3; max: Vec3 } | null,
  base: readonly number[] | null,
): { centro: Vec3; lado: number } {
  const by = base && base.length >= 3 ? base[1] : 0;
  const y = cota + by - FOLGA_ABAIXO_M;
  if (!caixa) return { centro: [0, y, 0], lado: 200 };
  const dx = caixa.max[0] - caixa.min[0];
  const dz = caixa.max[2] - caixa.min[2];
  return {
    centro: [(caixa.min[0] + caixa.max[0]) / 2, y, (caixa.min[2] + caixa.max[2]) / 2],
    lado: Math.max(Math.max(dx, dz) * 3, 60),
  };
}
