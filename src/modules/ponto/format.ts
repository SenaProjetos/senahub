/** Helpers puros de ponto (usáveis no cliente — sem prisma/server-only). */

export function minutosSessao(inicio: Date, fim: Date | null): number {
  const f = fim ?? new Date();
  return Math.max(0, Math.round((f.getTime() - inicio.getTime()) / 60000));
}

export function fmtHoras(min: number): string {
  const sinal = min < 0 ? "-" : "";
  const a = Math.abs(min);
  return `${sinal}${Math.floor(a / 60)}h${String(a % 60).padStart(2, "0")}`;
}

/**
 * Resultado do dia no espelho: trabalhado − devidas, para o dia somar com o
 * "Saldo do mês". Nulo quando o dia ainda não chegou (o mês só cobra até hoje)
 * ou quando não havia nada devido nem trabalhado (folga, feriado, férias).
 */
export function saldoDoDia(dia: string, hoje: string, trabalhadoMin: number, devidasMin: number): number | null {
  if (dia > hoje) return null;
  if (trabalhadoMin === 0 && devidasMin === 0) return null;
  return trabalhadoMin - devidasMin;
}

/** Saldo com sinal explícito: "+0h20", "-1h15", "0h00". */
export function fmtSaldo(min: number): string {
  return min > 0 ? `+${fmtHoras(min)}` : fmtHoras(min);
}
