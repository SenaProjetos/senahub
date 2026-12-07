import { somarDias } from "@/lib/dias-iso";
import { entraNoSaldoDaConta } from "@/modules/financeiro/liquidez/saldo-base";

/**
 * Regras da tela "Lançamentos de caixa" (variante A, spec 2026-12-07): situação escrita, abas, faixa "Precisa de
 * atenção" e o que entra no saldo corrido. Puro — a tela filtra no cliente e os testes cobrem as bordas.
 */

export type ItemLivro = {
  id: string;
  tipo: "receita" | "despesa";
  status: string;
  conciliado: boolean;
  data: Date | string;
  vencimento: Date | string | null;
  dataConfirmacao: Date | string | null;
  contaId: string | null;
  transferenciaId: string | null;
  acessorioDeId: string | null;
  /** Quantos anexos (comprovantes) o lançamento tem. */
  anexos: number;
};

/** `YYYY-MM-DD` de uma data do banco (meia-noite UTC) ou de uma string já nesse formato. */
export function diaIso(d: Date | string | null | undefined): string | null {
  if (!d) return null;
  if (d instanceof Date) return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : diaIso(new Date(d));
}

/**
 * O dia em que o lançamento mexe no caixa: o pago pelo dia do pagamento (como o Extrato por conta), o em aberto pelo
 * vencimento (como o planejador). A data de lançamento só decide quando falta a outra.
 */
export function diaNoLivro(l: Pick<ItemLivro, "status" | "data" | "vencimento" | "dataConfirmacao">): string {
  const d = l.status === "confirmado" ? diaIso(l.dataConfirmacao) : l.status === "cancelado" ? null : diaIso(l.vencimento);
  return d ?? diaIso(l.data) ?? "";
}

export type SituacaoLivro ="vencido" | "hoje" | "a_vencer" | "realizado" | "conciliado" | "aguardando" | "cancelado";

/** Situação de um lançamento hoje. Em aberto, o que decide é o vencimento (sem ele, a data). */
export function situacaoNoLivro(l: Pick<ItemLivro, "status" | "conciliado" | "vencimento" | "data">, hoje: string): SituacaoLivro {
  if (l.status === "cancelado") return "cancelado";
  if (l.status === "aguardando_aprovacao") return "aguardando";
  if (l.status === "confirmado") return l.conciliado ? "conciliado" : "realizado";
  const v = diaIso(l.vencimento) ?? diaIso(l.data) ?? hoje;
  return v < hoje ? "vencido" : v === hoje ? "hoje" : "a_vencer";
}

/** Situação em palavras (a cor nunca fala sozinha). */
export function rotuloSituacao(s: SituacaoLivro, tipo: "receita" | "despesa"): string {
  switch (s) {
    case "vencido":
      return tipo === "receita" ? "Atrasado" : "Vencido";
    case "hoje":
      return "Vence hoje";
    case "a_vencer":
      return "A vencer";
    case "realizado":
      return tipo === "receita" ? "Recebido" : "Pago";
    case "conciliado":
      return "Conciliado";
    case "aguardando":
      return "Aguardando aprovação";
    case "cancelado":
      return "Cancelado";
  }
}

export type Aba = "todos" | "vencido" | "hoje" | "a_vencer" | "realizado" | "conciliado" | "aguardando" | "cancelado";

export const ABAS: readonly { id: Aba; rotulo: string; alerta?: boolean }[] = [
  { id: "todos", rotulo: "Tudo" },
  { id: "vencido", rotulo: "Vencidos", alerta: true },
  { id: "hoje", rotulo: "Vence hoje", alerta: true },
  { id: "a_vencer", rotulo: "A vencer" },
  { id: "realizado", rotulo: "Pagos e recebidos" },
  { id: "conciliado", rotulo: "Conciliados" },
  { id: "aguardando", rotulo: "Aguardando aprovação" },
  { id: "cancelado", rotulo: "Cancelados" },
];

/** "Tudo" esconde só o cancelado; "Pagos e recebidos" inclui os conciliados. */
export function naAba(s: SituacaoLivro, aba: Aba): boolean {
  if (aba === "todos") return s !== "cancelado";
  if (aba === "realizado") return s === "realizado" || s === "conciliado";
  return s === aba;
}

/**
 * O período de cada aba: "Vencidos" vê tudo o que venceu até o FIM do período (vencido de mês anterior não some ao
 * trocar de mês); as outras, só o período.
 */
export function noPeriodoDaAba(dia: string, aba: Aba, inicio: string | null, fim: string | null): boolean {
  if (fim && dia > fim) return false;
  if (aba === "vencido") return true;
  return !inicio || dia >= inicio;
}

// ---------------------------------------------------------------- período

export type ModoPeriodo = "mes" | "trimestre" | "ano" | "todos" | "custom";
export type Referencia = { ano: number; mes0: number };

const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const PASSO: Partial<Record<ModoPeriodo, number>> = { mes: 1, trimestre: 3, ano: 12 };

const doisDigitos = (n: number) => String(n).padStart(2, "0");
const ultimoDia = (ano: number, mes0: number) => new Date(Date.UTC(ano, mes0 + 1, 0)).getUTCDate();

/** Início e fim (inclusive, `YYYY-MM-DD`) do período; nulo = aberto. */
export function periodoDoModo(modo: ModoPeriodo, r: Referencia, de: string, ate: string): { inicio: string | null; fim: string | null } {
  if (modo === "todos") return { inicio: null, fim: null };
  if (modo === "custom") return { inicio: /^\d{4}-\d{2}-\d{2}$/.test(de) ? de : null, fim: /^\d{4}-\d{2}-\d{2}$/.test(ate) ? ate : null };
  const m0 = modo === "mes" ? r.mes0 : modo === "trimestre" ? r.mes0 - (r.mes0 % 3) : 0;
  const m1 = modo === "mes" ? r.mes0 : modo === "trimestre" ? m0 + 2 : 11;
  return { inicio: `${r.ano}-${doisDigitos(m0 + 1)}-01`, fim: `${r.ano}-${doisDigitos(m1 + 1)}-${doisDigitos(ultimoDia(r.ano, m1))}` };
}

export function rotuloDoPeriodo(modo: ModoPeriodo, r: Referencia): string {
  if (modo === "mes") return `${MESES_LONGOS[r.mes0]} de ${r.ano}`;
  if (modo === "trimestre") {
    const m0 = r.mes0 - (r.mes0 % 3);
    return `${MESES_CURTOS[m0]} a ${MESES_CURTOS[m0 + 2]} de ${r.ano}`;
  }
  if (modo === "ano") return String(r.ano);
  return "";
}

/** Anda um passo do modo (‹ ›). Modos sem passo devolvem a mesma referência. */
export function deslocarReferencia(modo: ModoPeriodo, r: Referencia, sinal: 1 | -1): Referencia {
  const passo = PASSO[modo];
  if (!passo) return r;
  const total = r.ano * 12 + r.mes0 + sinal * passo;
  return { ano: Math.floor(total / 12), mes0: ((total % 12) + 12) % 12 };
}

export const temPasso = (modo: ModoPeriodo) => PASSO[modo] != null;

// ---------------------------------------------------------------- precisa de atenção

/** Janela do aviso "sem comprovante": o que foi pago há mais tempo já é histórico (extrato importado, por exemplo). */
export const JANELA_COMPROVANTE_DIAS = 30;

/** Despesa paga nos últimos 30 dias sem nenhum arquivo. Perna de transferência e juros/multa não têm comprovante próprio. */
export function semComprovante(l: ItemLivro, hoje: string): boolean {
  if (l.tipo !== "despesa" || l.status !== "confirmado" || l.anexos > 0) return false;
  if (l.transferenciaId || l.acessorioDeId) return false;
  const pago = diaIso(l.dataConfirmacao) ?? diaIso(l.data);
  return !!pago && pago >= somarDias(hoje, -JANELA_COMPROVANTE_DIAS) && pago <= hoje;
}

export type GrupoAtencao = "pagar_vencidas" | "receber_atrasados" | "vence_hoje" | "aguardando" | "sem_conta" | "sem_comprovante";

export const ATENCAO: Readonly<Record<GrupoAtencao, { titulo: string; dica: string; grave: boolean }>> = {
  pagar_vencidas: { titulo: "Contas a pagar vencidas", dica: "Já passaram do vencimento.", grave: true },
  receber_atrasados: { titulo: "Recebimentos atrasados", dica: "O cliente ainda não pagou.", grave: true },
  vence_hoje: { titulo: "Vencem hoje", dica: "Pagar ou receber ainda hoje.", grave: false },
  aguardando: { titulo: "Aguardando aprovação", dica: "Despesas acima da alçada.", grave: false },
  sem_conta: { titulo: "Pagos sem conta", dica: "Não entram no saldo de nenhuma conta.", grave: false },
  sem_comprovante: { titulo: "Pagos sem comprovante", dica: `Pagos nos últimos ${JANELA_COMPROVANTE_DIAS} dias, sem arquivo.`, grave: false },
};

export const ORDEM_ATENCAO: readonly GrupoAtencao[] = ["pagar_vencidas", "receber_atrasados", "vence_hoje", "aguardando", "sem_conta", "sem_comprovante"];

/** Em que grupos da faixa o lançamento entra (pode ser mais de um). */
export function gruposDeAtencao(l: ItemLivro, hoje: string): GrupoAtencao[] {
  const s = situacaoNoLivro(l, hoje);
  const g: GrupoAtencao[] = [];
  if (s === "vencido") g.push(l.tipo === "despesa" ? "pagar_vencidas" : "receber_atrasados");
  if (s === "hoje") g.push("vence_hoje");
  if (s === "aguardando") g.push("aguardando");
  if ((s === "realizado" || s === "conciliado") && !l.contaId) g.push("sem_conta");
  if (semComprovante(l, hoje)) g.push("sem_comprovante");
  return g;
}

// ---------------------------------------------------------------- saldo corrido

export const SEM_CONTA = "__sem_conta";

/**
 * Entra no saldo das contas marcadas? Cancelado nunca. O já pago só com conta marcada — pago SEM conta não é de
 * conta nenhuma (antes entrava e deixava o saldo negativo sem motivo). O em aberto sem conta ainda vai ter uma:
 * entra quando "Sem conta" está marcado.
 */
export function entraNoSaldoCorrido(l: Pick<ItemLivro, "status" | "contaId">, contas: ReadonlySet<string>): boolean {
  if (l.status === "cancelado") return false;
  if (l.status === "confirmado") return !!l.contaId && contas.has(l.contaId);
  return contas.has(l.contaId ?? SEM_CONTA);
}

/** Agrupa em dias, na ordem da lista (que já vem ordenada). */
export function agruparPorDia<T>(lista: readonly T[], dia: (x: T) => string): { dia: string; itens: T[] }[] {
  const grupos: { dia: string; itens: T[] }[] = [];
  for (const x of lista) {
    const d = dia(x);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.dia === d) ultimo.itens.push(x);
    else grupos.push({ dia: d, itens: [x] });
  }
  return grupos;
}

// ---------------------------------------------------------------- saldo do período (centavos)

export type MovimentoNoSaldo = {
  status: string;
  contaId: string | null;
  /** `diaNoLivro` do lançamento. */
  dia: string;
  /** Receita positiva, despesa negativa, pelo valor pago quando há (`valorEfetivo ?? valor`), em centavos. */
  centavos: number;
  /** Dia do pagamento (`YYYY-MM-DD`), para a regra do saldo inicial da conta (M8). */
  pagoEm: string | null;
};
export type ContaNoSaldo = { id: string; saldoInicialCentavos: number; saldoInicialEm: string | null };

/** Quanto o lançamento move no saldo: o pago antes da data do saldo inicial da conta já está dentro dele (M8). */
export function valorNoSaldo(m: MovimentoNoSaldo, saldoInicialEm: string | null | undefined): number {
  if (m.status === "confirmado" && m.contaId && !entraNoSaldoDaConta(saldoInicialEm, m.pagoEm)) return 0;
  return m.centavos;
}

/**
 * Saldo das contas marcadas: no início do período (saldo inicial + tudo antes), entradas e saídas do período e o
 * previsto no fim; mais o movimento de cada dia, para o saldo no fim do dia. Sem início = desde sempre; sem fim =
 * tudo o que vem. Fecha por construção: `final = inicial + entradas − saidas`.
 */
export function saldoDoPeriodo(
  movimentos: readonly MovimentoNoSaldo[],
  contas: readonly ContaNoSaldo[],
  marcadas: ReadonlySet<string>,
  inicio: string | null,
  fim: string | null,
) {
  const desde = new Map(contas.map((c) => [c.id, c.saldoInicialEm]));
  let inicial = 0;
  for (const c of contas) if (marcadas.has(c.id)) inicial += c.saldoInicialCentavos;
  let entradas = 0;
  let saidas = 0;
  const porDia = new Map<string, number>();
  for (const m of movimentos) {
    if (!entraNoSaldoCorrido(m, marcadas)) continue;
    const v = valorNoSaldo(m, m.contaId ? desde.get(m.contaId) : null);
    if (inicio && m.dia < inicio) {
      inicial += v;
      continue;
    }
    if (fim && m.dia > fim) continue;
    if (v >= 0) entradas += v;
    else saidas -= v;
    porDia.set(m.dia, (porDia.get(m.dia) ?? 0) + v);
  }
  const dias = [...porDia.keys()].sort();
  /** Saldo no fim de `dia` (dias pedidos em ordem crescente). */
  function saldoNoFimDoDia(): (dia: string) => number {
    let i = 0;
    let acumulado = inicial;
    return (dia: string) => {
      while (i < dias.length && dias[i] <= dia) acumulado += porDia.get(dias[i++]) ?? 0;
      return acumulado;
    };
  }
  return { inicial, entradas, saidas, final: inicial + entradas - saidas, saldoNoFimDoDia };
}

/** Saldo realizado de cada conta hoje: saldo inicial + tudo o que já foi pago ou recebido nela. */
export function realizadoPorConta(movimentos: readonly MovimentoNoSaldo[], contas: readonly ContaNoSaldo[]): Map<string, number> {
  const r = new Map(contas.map((c) => [c.id, c.saldoInicialCentavos]));
  const desde = new Map(contas.map((c) => [c.id, c.saldoInicialEm]));
  for (const m of movimentos) {
    if (m.status !== "confirmado" || !m.contaId || !r.has(m.contaId)) continue;
    r.set(m.contaId, r.get(m.contaId)! + valorNoSaldo(m, desde.get(m.contaId)));
  }
  return r;
}
