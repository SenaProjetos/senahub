/**
 * Insolação do visualizador 3D: a posição do sol para um lugar, dia e hora (algoritmo simplificado da NOAA, erro de
 * fração de grau — sobra para ver sombra de fachada) e a direção dele no espaço do modelo, pelo norte do projeto.
 * Puro, sem three: o engine converte para o espaço da cena e move a luz.
 */
import type { Vec3 } from "@/modules/coordenacao/viewer/coords";

const RAD = Math.PI / 180;

export type PosicaoDoSol = {
  /** Graus a partir do norte verdadeiro, no sentido horário (90 = leste). */
  azimute: number;
  /** Graus acima do horizonte (negativo = noite). */
  elevacao: number;
};

function modulo(x: number, m: number): number {
  return ((x % m) + m) % m;
}

/** Onde está o sol para quem está em `latitude`/`longitude` (graus decimais) no instante `data`. */
export function posicaoDoSol(data: Date, latitude: number, longitude: number): PosicaoDoSol {
  const n = data.getTime() / 86_400_000 + 2440587.5 - 2451545.0;
  const L = modulo(280.46 + 0.9856474 * n, 360);
  const g = modulo(357.528 + 0.9856003 * n, 360) * RAD;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.0000004 * n) * RAD;
  const ascensaoReta = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const declinacao = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmstHoras = modulo(18.697374558 + 24.06570982441908 * n, 24);
  const anguloHorario = (gmstHoras * 15 + longitude) * RAD - ascensaoReta;
  const lat = latitude * RAD;
  const elevacao = Math.asin(
    Math.sin(lat) * Math.sin(declinacao) + Math.cos(lat) * Math.cos(declinacao) * Math.cos(anguloHorario),
  );
  const azimute = Math.atan2(
    -Math.sin(anguloHorario),
    Math.tan(declinacao) * Math.cos(lat) - Math.sin(lat) * Math.cos(anguloHorario),
  );
  return { azimute: modulo(azimute / RAD, 360), elevacao: elevacao / RAD };
}

/**
 * Direção de onde vem a luz (do chão para o sol), no espaço IFC (X, Y, Z para cima). `norteGraus` = ângulo do eixo Y do
 * modelo até o norte verdadeiro, no sentido horário (o "ângulo do norte verdadeiro" do Revit).
 */
export function direcaoDoSol(posicao: PosicaoDoSol, norteGraus: number): Vec3 {
  const phi = (norteGraus + posicao.azimute) * RAD;
  const e = posicao.elevacao * RAD;
  return [Math.sin(phi) * Math.cos(e), Math.cos(phi) * Math.cos(e), Math.sin(e)];
}

/** Força do sol (0 a 1): some ao se pôr, cheia acima de 10° (o crepúsculo não vira um holofote rasante). */
export function forcaDoSol(elevacao: number): number {
  const t = Math.min(Math.max(elevacao / 10, 0), 1);
  return t * t * (3 - 2 * t);
}

/** Fuso de Brasília (horas). A hora da tela é a de Brasília, em todo projeto. */
export const FUSO_BRASILIA = -3;

/** O instante de `dia` (AAAA-MM-DD) às `hora` (decimal, 13.5 = 13h30) no fuso dado. */
export function instanteDe(dia: string, hora: number, fusoHoras = FUSO_BRASILIA): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia);
  if (!m || !Number.isFinite(hora)) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + (hora - fusoHoras) * 3_600_000);
}

/** "13:30" a partir de 13.5. */
export function rotuloDaHora(hora: number): string {
  const minutos = Math.round(hora * 60);
  return `${String(Math.floor(minutos / 60) % 24).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

/** Solstícios do ano (hemisfério sul: dezembro = verão). */
export function diasDeReferencia(ano: number): { verao: string; inverno: string } {
  return { verao: `${ano}-12-21`, inverno: `${ano}-06-21` };
}

/**
 * Ângulo composto do IFC (IfcCompoundPlaneAngleMeasure: graus, minutos, segundos e milionésimos de segundo, todos com
 * o mesmo sinal) em graus decimais. Null se não for um.
 */
export function grausDoAnguloComposto(valor: unknown): number | null {
  if (!Array.isArray(valor) || valor.length < 3 || valor.length > 4) return null;
  const [g, m, s, ms = 0] = valor as unknown[];
  if (![g, m, s, ms].every((x) => typeof x === "number" && Number.isFinite(x))) return null;
  const graus = (g as number) + (m as number) / 60 + (s as number) / 3600 + (ms as number) / 3_600_000_000;
  return Math.abs(graus) <= 180 ? graus : null;
}

// ── Mapa (projeção Web Mercator, a dos mapas de ladrilhos) ─────

/** Lado do ladrilho do mapa (px). */
export const LADO_LADRILHO = 256;

/** Posição em ladrilhos (fracionária) de uma latitude/longitude no zoom `z`. */
export function ladrilhoDe(latitude: number, longitude: number, z: number): { x: number; y: number } {
  const n = 2 ** z;
  const lat = Math.max(Math.min(latitude, 85.0511), -85.0511) * RAD;
  return {
    x: ((longitude + 180) / 360) * n,
    y: ((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * n,
  };
}

/** Latitude/longitude de uma posição em ladrilhos (fracionária) no zoom `z` — o inverso de `ladrilhoDe`. */
export function latLonDoLadrilho(x: number, y: number, z: number): { latitude: number; longitude: number } {
  const n = 2 ** z;
  const longitude = (x / n) * 360 - 180;
  const latitude = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) / RAD;
  return { latitude, longitude };
}
