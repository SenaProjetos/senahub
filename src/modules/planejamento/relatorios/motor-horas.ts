/**
 * Critério "horas trabalhadas no período" (spec §5.6): toda hora cujo dia cai no período, de tarefa concluída ou não.
 * Responde P1, P3, P4, P5, P6, P9, P10 e o custo. PURO.
 */
import {
  CHAVE_GEN,
  CHAVE_OUTRAS,
  CHAVE_SEM,
  CHAVE_SEM_TAREFA,
  ROTULO_GEN,
  ROTULO_MOTIVO,
  ROTULO_SEM_TAREFA,
  passaNosFiltros,
  valorDaDimensao,
  type Contexto,
} from "./dimensoes";
import type { ParametrosRelatorio } from "./parametros";
import { chaveDoPeriodo, periodosEntre } from "./periodo";
import { DIMENSOES_DO_ITEM, MOTIVOS_SEM_TAREFA, TIPOS_REVISAO, type BaseRelatorio, type FatoHora, type MotivoSemTarefa, type Nomes } from "./tipos";

export type LinhaHoras = {
  chave: string;
  rotulo: string;
  inativo: boolean;
  projetos: number;
  minutos: number;
  pct: number | null;
  /** null = quem pede não vê custo. */
  custoCent: number | null;
  estimado: boolean;
  minSemCusto: number;
  minRevCor: number;
  pctRevCor: number | null;
  porPeriodo: Record<string, number>;
};

export type ResultadoHoras = {
  linhas: LinhaHoras[];
  /** Só nas dimensões do item; null nas outras ou sem horas. */
  gen: LinhaHoras | null;
  /** Sempre: linha própria nas dimensões do item, informativa nas outras. */
  semTarefa: { minutos: number; pct: number | null; porMotivo: Record<MotivoSemTarefa, number> };
  totalMin: number;
  periodos: string[];
};

type Acumulador = Omit<LinhaHoras, "projetos" | "pct" | "pctRevCor"> & { projetosSet: Set<string> };

const pct = (parte: number, todo: number) => (todo > 0 ? (parte / todo) * 100 : null);

function novo(chave: string, rotulo: string, inativo: boolean, custo: boolean): Acumulador {
  return { chave, rotulo, inativo, projetosSet: new Set(), minutos: 0, custoCent: custo ? 0 : null, estimado: false, minSemCusto: 0, minRevCor: 0, porPeriodo: {} };
}

function somar(a: Acumulador, f: FatoHora, revCor: boolean, periodo: string) {
  a.projetosSet.add(f.projetoId);
  a.minutos += f.minutos;
  if (a.custoCent !== null && f.custoCent !== null) a.custoCent += f.custoCent;
  if (f.estimado) a.estimado = true;
  if (f.semCusto) a.minSemCusto += f.minutos;
  if (revCor) a.minRevCor += f.minutos;
  a.porPeriodo[periodo] = (a.porPeriodo[periodo] ?? 0) + f.minutos;
}

function fechar(a: Acumulador, total: number): LinhaHoras {
  const { projetosSet, ...resto } = a;
  return { ...resto, projetos: projetosSet.size, pct: pct(a.minutos, total), pctRevCor: pct(a.minRevCor, a.minutos) };
}

/** Os fatos de hora que entram: dia no período e todos os filtros. */
export function fatosDoFiltro(base: BaseRelatorio, p: ParametrosRelatorio, nomes: Nomes): { fato: FatoHora; ctx: Contexto }[] {
  const r: { fato: FatoHora; ctx: Contexto }[] = [];
  for (const fato of base.fatos) {
    if (fato.dia < p.de || fato.dia > p.ate) continue;
    const projeto = base.projetos.get(fato.projetoId);
    if (!projeto) continue;
    const ctx: Contexto = { projeto, fato, linha: fato.linhaId ? base.linhas.get(fato.linhaId) : undefined };
    if (passaNosFiltros(p.filtros, ctx, nomes)) r.push({ fato, ctx });
  }
  return r;
}

export function relatorioHoras(base: BaseRelatorio, p: ParametrosRelatorio, nomes: Nomes): ResultadoHoras {
  const custo = base.alcance.custo;
  const doItem = DIMENSOES_DO_ITEM.includes(p.agrupar);
  const entram = fatosDoFiltro(base, p, nomes);
  const total = entram.reduce((s, e) => s + e.fato.minutos, 0);

  const grupos = new Map<string, Acumulador>();
  const gen = novo(CHAVE_GEN, ROTULO_GEN, false, custo);
  const porMotivo = Object.fromEntries(MOTIVOS_SEM_TAREFA.map((m) => [m, 0])) as Record<MotivoSemTarefa, number>;
  let semTarefaMin = 0;

  for (const { fato, ctx } of entram) {
    const periodo = chaveDoPeriodo(fato.dia, p.unidade);
    const revCor = ctx.linha?.tipoSigla != null && TIPOS_REVISAO.includes(ctx.linha.tipoSigla);
    if (fato.semTarefa) {
      semTarefaMin += fato.minutos;
      porMotivo[fato.semTarefa] += fato.minutos;
      if (doItem) continue;
    } else if (doItem && ctx.linha?.ehGen) {
      somar(gen, fato, revCor, periodo);
      continue;
    }
    const v = valorDaDimensao(p.agrupar, ctx, nomes);
    const a = grupos.get(v.chave) ?? novo(v.chave, v.rotulo, v.inativo, custo);
    somar(a, fato, revCor, periodo);
    grupos.set(v.chave, a);
  }

  const noFim = (chave: string) => (chave === CHAVE_SEM ? 2 : chave === CHAVE_OUTRAS ? 1 : 0);
  const chaveOrdem = (l: LinhaHoras) => (p.ordem === "custo" && l.custoCent !== null ? l.custoCent : l.minutos);
  const linhas = [...grupos.values()]
    .map((a) => fechar(a, total))
    .sort((x, y) => {
      // "Outras pessoas" e "Sem …" ficam no fim, nessa ordem, quaisquer que sejam as horas.
      return noFim(x.chave) - noFim(y.chave) || chaveOrdem(y) - chaveOrdem(x) || x.rotulo.localeCompare(y.rotulo, "pt-BR");
    });

  return {
    linhas,
    gen: doItem && gen.minutos > 0 ? fechar(gen, total) : null,
    semTarefa: { minutos: semTarefaMin, pct: pct(semTarefaMin, total), porMotivo },
    totalMin: total,
    periodos: periodosEntre(p.de, p.ate, p.unidade),
  };
}

export type ItemDetalheHoras = { projetoId: string; linhaId: string | null; rotulo: string; minutos: number; custoCent: number | null };

/**
 * As linhas (e motivos) que compõem um número da tabela ou do gráfico. `chave` é a de uma linha do resultado, ou
 * `CHAVE_GEN` / `CHAVE_SEM_TAREFA`. Nunca leva a pessoa.
 */
export function detalheHoras(base: BaseRelatorio, p: ParametrosRelatorio, nomes: Nomes, chave: string): ItemDetalheHoras[] {
  const doItem = DIMENSOES_DO_ITEM.includes(p.agrupar);
  const itens = new Map<string, ItemDetalheHoras>();
  for (const { fato, ctx } of fatosDoFiltro(base, p, nomes)) {
    let pertence: boolean;
    if (chave === CHAVE_SEM_TAREFA) pertence = fato.semTarefa !== null;
    else if (chave === CHAVE_GEN) pertence = doItem && fato.semTarefa === null && !!ctx.linha?.ehGen;
    else if (doItem && (fato.semTarefa !== null || ctx.linha?.ehGen)) pertence = false;
    else pertence = valorDaDimensao(p.agrupar, ctx, nomes).chave === chave;
    if (!pertence) continue;

    const k = `${fato.projetoId}|${fato.linhaId ?? fato.semTarefa ?? ""}`;
    const motivo = fato.semTarefa ? ROTULO_MOTIVO[fato.semTarefa] : null;
    const rotulo = ctx.linha ? (motivo ? `${ctx.linha.nome} · ${motivo}` : ctx.linha.nome) : (motivo ?? ROTULO_SEM_TAREFA);
    const it = itens.get(k) ?? { projetoId: fato.projetoId, linhaId: fato.linhaId, rotulo, minutos: 0, custoCent: base.alcance.custo ? 0 : null };
    it.minutos += fato.minutos;
    if (it.custoCent !== null && fato.custoCent !== null) it.custoCent += fato.custoCent;
    itens.set(k, it);
  }
  return [...itens.values()].sort((a, b) => b.minutos - a.minutos || a.rotulo.localeCompare(b.rotulo, "pt-BR"));
}
