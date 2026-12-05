/**
 * Faixas de área do projeto (P8; ponto em aberto 5). Os limites ficam em `ConfigSistema`
 * (`planejamento.relatorios.faixasArea`) e são editados pelas contas principais. PURO.
 */

export const CHAVE_FAIXAS_AREA = "planejamento.relatorios.faixasArea";
export const FAIXAS_AREA_PADRAO: readonly number[] = [150, 500, 2000, 10000];

const m2 = (n: number) => n.toLocaleString("pt-BR");

/** Chave da faixa (`"0-150"`, `"150-500"`, …, `"10000+"`); a ponta de cima é inclusiva. Sem área = null. */
export function faixaDaArea(area: number | null, limites: readonly number[]): string | null {
  if (area === null || !(area > 0)) return null;
  let anterior = 0;
  for (const lim of limites) {
    if (area <= lim) return `${anterior}-${lim}`;
    anterior = lim;
  }
  return `${anterior}+`;
}

export function rotuloDaFaixa(chave: string): string {
  if (chave.endsWith("+")) return `acima de ${m2(Number(chave.slice(0, -1)))} m²`;
  const [de, ate] = chave.split("-").map(Number);
  return de === 0 ? `até ${m2(ate)} m²` : `${m2(de)}–${m2(ate)} m²`;
}

/** Todas as faixas dos limites, em ordem (para a tela oferecer o filtro). */
export function faixasDosLimites(limites: readonly number[]): string[] {
  const r: string[] = [];
  let anterior = 0;
  for (const lim of limites) {
    r.push(`${anterior}-${lim}`);
    anterior = lim;
  }
  r.push(`${anterior}+`);
  return r;
}

export function validarLimites(limites: readonly number[]): string | null {
  if (limites.length < 1 || limites.length > 10) return "Informe de 1 a 10 limites.";
  for (let i = 0; i < limites.length; i++) {
    const v = limites[i];
    if (!Number.isFinite(v) || v <= 0 || (i > 0 && v <= limites[i - 1])) return "Os limites devem ser números positivos e crescentes.";
  }
  return null;
}

/** Mesma frase na ação e no campo desabilitado da tela. */
export const MOTIVO_FAIXAS_SO_CONTA_PRINCIPAL = "Só as contas principais (superusuário e sócios) alteram as faixas de área.";
