/**
 * Custo da hora nos relatórios (R28, R29, spec §5.5). PURO, em centavos.
 * - mês fechado no rateio: Σ custo ÷ Σ minutos das linhas da pessoa no mês (média ponderada — cobre a pessoa que mudou
 *   de contratação no mês, cujo rateio já repartiu o custo);
 * - mês ainda aberto: o custo do último mês fechado da pessoa, marcado `estimado`;
 * - sem mês fechado, ou custo zero (PJ, autônomo, sem salário): sem custo — as horas vão para "+ X h sem custo".
 */

type Mes = { ano: number; mes: number };

export type TabelaCustoHora = {
  /** Meses fechados, `AAAA-MM`, em ordem. */
  fechados: string[];
  /** Por pessoa: mês fechado `AAAA-MM` → centavos por minuto (só onde há custo). */
  porPessoa: Map<string, Map<string, number>>;
};

const chave = (m: Mes) => `${m.ano}-${String(m.mes).padStart(2, "0")}`;

export function tabelaDeCustoHora(
  rateio: readonly { userId: string; ano: number; mes: number; minutos: number; custoCent: number }[],
  fechados: readonly Mes[],
): TabelaCustoHora {
  const fechadosSet = new Set(fechados.map(chave));
  const somas = new Map<string, Map<string, { min: number; cent: number }>>();
  for (const r of rateio) {
    const k = chave(r);
    if (!fechadosSet.has(k)) continue;
    const daPessoa = somas.get(r.userId) ?? new Map<string, { min: number; cent: number }>();
    const s = daPessoa.get(k) ?? { min: 0, cent: 0 };
    s.min += r.minutos;
    s.cent += r.custoCent;
    daPessoa.set(k, s);
    somas.set(r.userId, daPessoa);
  }
  const porPessoa = new Map<string, Map<string, number>>();
  for (const [userId, meses] of somas) {
    const taxas = new Map<string, number>();
    for (const [k, s] of meses) if (s.min > 0 && s.cent > 0) taxas.set(k, s.cent / s.min);
    porPessoa.set(userId, taxas);
  }
  return { fechados: [...fechadosSet].sort(), porPessoa };
}

export function custoDaSessao(
  t: TabelaCustoHora,
  userId: string,
  dia: string,
  minutos: number,
): { custoCent: number | null; estimado: boolean } {
  const mes = dia.slice(0, 7);
  const taxas = t.porPessoa.get(userId);
  if (t.fechados.includes(mes)) {
    const taxa = taxas?.get(mes);
    return taxa === undefined ? { custoCent: null, estimado: false } : { custoCent: Math.round(minutos * taxa), estimado: false };
  }
  // Mês aberto: o último mês fechado DA PESSOA (com custo) antes dele (R29).
  const anteriores = [...(taxas?.keys() ?? [])].filter((m) => m < mes).sort();
  const ultimo = anteriores[anteriores.length - 1];
  const taxa = ultimo === undefined ? undefined : taxas?.get(ultimo);
  return taxa === undefined ? { custoCent: null, estimado: false } : { custoCent: Math.round(minutos * taxa), estimado: true };
}
