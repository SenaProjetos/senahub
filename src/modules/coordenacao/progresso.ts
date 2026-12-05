/**
 * Progresso de tarefas longas do visualizador (detectar conflitos, gerar o relatório) — puro: a porcentagem e quanto
 * falta, pela média do que já foi feito.
 */

/** Porcentagem inteira (0–100) de `feitos` em `total`; total zero = 0. */
export function porcentagem(feitos: number, total: number): number {
  if (!(total > 0)) return 0;
  return Math.max(0, Math.min(100, Math.floor((feitos / total) * 100)));
}

/** Quanto falta (ms) pela média até aqui; null enquanto não há base (nada feito ou menos de 2 s de trabalho). */
export function restanteMs(feitos: number, total: number, decorridoMs: number): number | null {
  if (feitos <= 0 || decorridoMs < 2000 || total <= feitos) return feitos >= total && total > 0 ? 0 : null;
  return (decorridoMs / feitos) * (total - feitos);
}

/** "menos de 1 min", "cerca de 4 min", "cerca de 1 h 20 min". */
export function rotuloDoRestante(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 1) return "menos de 1 min";
  if (min < 60) return `cerca de ${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto === 0 ? `cerca de ${h} h` : `cerca de ${h} h ${resto} min`;
}
