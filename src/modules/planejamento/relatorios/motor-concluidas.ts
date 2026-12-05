/**
 * Critério "tarefas concluídas no período" (spec §5.6, §5.7): a unidade é o par projeto × tarefa (ou projeto × disciplina
 * em P12). Responde P2, P7, P8, P11, P12 e P13. PURO.
 */
import { diasUteisEntre, type Calendario } from "@/lib/calendario-trabalho";
import { diasDeVariacao } from "@/modules/planejamento/execucao-real";
import { CHAVE_OUTRAS, CHAVE_SEM, ROTULO_SEM, passaNosFiltros, valorDaDimensao, type Contexto } from "./dimensoes";
import { resumoEstatistico } from "./estatistica";
import type { ChaveFiltro, ParametrosRelatorio } from "./parametros";
import { chaveDoPeriodo, periodosEntre } from "./periodo";
import type { BaseRelatorio, Dimensao, FatoHora, LinhaFato, Nomes, Resumo } from "./tipos";

export type Par = {
  projetoId: string;
  /** `tarefaChave`; em `paresDeDisciplina`, o id da disciplina. */
  chave: string;
  linhas: LinhaFato[];
  parcial: boolean;
  /** Maior `fimReal` (concluído) ou hoje (parcial). */
  data: string;
  realizadoMin: number;
  orcadoMin: number | null;
  planejadoMin: number;
  atrasoDias: number | null;
  duracaoDias: number | null;
  /** Minutos por pessoa (null = outras pessoas, para quem só vê as próprias). */
  porPessoa: Map<string | null, number>;
  custoCent: number | null;
};

export type LinhaComparacao = {
  chave: string;
  rotulo: string;
  inativo: boolean;
  pares: number;
  projetos: number;
  parciais: number;
  orcadoMin: number | null;
  planejadoMin: number;
  realizadoMin: number;
  desvioMin: number | null;
  desvioPct: number | null;
  /** Pares sem orçado na linha de base escolhida (fora do desvio). */
  semBase: number;
  atraso: Resumo;
  /** Em minutos, por projeto. */
  horas: Resumo;
  /** Horas por m², por projeto; projetos sem área contados à parte. */
  hm2: Resumo & { semArea: number };
  custoCent: number | null;
  porPeriodo: Record<string, Resumo>;
  /** Só com agrupar "disciplina" (P12), dos pares de `paresDeDisciplina`. */
  disciplinaProjeto: { horas: Resumo; duracao: Resumo } | null;
};

export type ItemDetalheConcluida = {
  projetoId: string;
  projeto: string;
  rotulo: string;
  parcial: boolean;
  realizadoMin: number;
  orcadoMin: number | null;
  planejadoMin: number;
  custoCent: number | null;
  /** Os campos de data saem nulos sem `alcance.datas`. */
  data: string | null;
  fimReal: string | null;
  fimBase: string | null;
  atrasoDias: number | null;
  duracaoDias: number | null;
  porPessoa: { rotulo: string; minutos: number }[];
};

/** Filtros que dependem da hora/pessoa: no par, a pessoa restringe as horas, não o par. */
const FILTROS_DO_PAR = (f: Record<ChaveFiltro, string[]>) => ({ ...f, pessoa: [] });
/** P12: o par de disciplina só olha os filtros do projeto e a própria disciplina. */
const FILTROS_DA_DISCIPLINA: readonly ChaveFiltro[] = ["projeto", "cliente", "tipoEmpreendimento", "faixaArea", "situacao", "disciplina"];

function fatosPorLinha(base: BaseRelatorio, pessoas: string[]): Map<string, FatoHora[]> {
  const r = new Map<string, FatoHora[]>();
  for (const f of base.fatos) {
    if (!f.linhaId) continue;
    if (pessoas.length > 0 && (f.pessoaId === null || !pessoas.includes(f.pessoaId))) continue;
    const l = r.get(f.linhaId) ?? [];
    l.push(f);
    r.set(f.linhaId, l);
  }
  return r;
}

function maior(datas: (string | null)[]): string | null {
  return datas.reduce<string | null>((m, d) => (d !== null && (m === null || d > m) ? d : m), null);
}
function menor(datas: (string | null)[]): string | null {
  return datas.reduce<string | null>((m, d) => (d !== null && (m === null || d < m) ? d : m), null);
}

function duracao(linhas: LinhaFato[], cal: Calendario): number | null {
  const ini = menor(linhas.map((l) => l.inicioReal));
  const fim = maior(linhas.map((l) => l.fimReal));
  if (!ini || !fim) return null;
  try {
    return diasUteisEntre(ini, fim, cal);
  } catch {
    return null;
  }
}

/** Atraso acima de 10 anos (para mais ou para menos) é data digitada errado, não atraso: fica fora das contas. */
const ATRASO_MAXIMO_DIAS = 3653;
const atrasoPlausivel = (d: number | null) => (d !== null && Math.abs(d) <= ATRASO_MAXIMO_DIAS ? d : null);

/** Monta o par a partir das linhas e das horas delas; nulo se não entra no período. */
function montarPar(
  projetoId: string,
  chave: string,
  linhas: LinhaFato[],
  fatos: FatoHora[],
  base: BaseRelatorio,
  p: ParametrosRelatorio,
  hoje: string,
  cal: Calendario,
): Par | null {
  const concluido = linhas.every((l) => l.concluida);
  const fim = maior(linhas.map((l) => l.fimReal));
  let data: string;
  if (concluido && fim !== null) {
    if (fim < p.de || fim > p.ate) return null;
    data = fim;
  } else if (p.incluirAndamento) {
    data = hoje;
  } else return null;
  const parcial = !(concluido && fim !== null);

  const comBase = linhas.filter((l) => l.orcadoMin !== null);
  const datas = base.alcance.datas;
  const atrasos = linhas.map((l) => atrasoPlausivel(diasDeVariacao(l.fimBase, l.fimReal))).filter((d): d is number => d !== null);
  const porPessoa = new Map<string | null, number>();
  let realizado = 0;
  let custo: number | null = base.alcance.custo ? 0 : null;
  for (const f of fatos) {
    realizado += f.minutos;
    porPessoa.set(f.pessoaId, (porPessoa.get(f.pessoaId) ?? 0) + f.minutos);
    if (custo !== null && f.custoCent !== null) custo += f.custoCent;
  }
  return {
    projetoId,
    chave,
    linhas,
    parcial,
    data,
    realizadoMin: realizado,
    orcadoMin: comBase.length ? comBase.reduce((s, l) => s + (l.orcadoMin ?? 0), 0) : null,
    planejadoMin: linhas.reduce((s, l) => s + l.planejadoMin, 0),
    atrasoDias: datas && atrasos.length ? Math.max(...atrasos) : null,
    duracaoDias: datas && !parcial ? duracao(linhas, cal) : null,
    porPessoa,
    custoCent: custo,
  };
}

/** Ordem fixa das linhas de um par: código da EAP (numérico: 1.2 antes de 1.10), depois o id. */
function ordemDaLinha(a: LinhaFato, b: LinhaFato): number {
  return (a.codigoEap ?? "").localeCompare(b.codigoEap ?? "", "pt-BR", { numeric: true }) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** Pares projeto × tarefa (GEN e linha sem item nunca entram). */
export function paresConcluidos(base: BaseRelatorio, p: ParametrosRelatorio, nomes: Nomes, hoje: string, cal: Calendario): Par[] {
  const grupos = new Map<string, LinhaFato[]>();
  for (const l of base.linhas.values()) {
    if (l.tarefaChave === null) continue;
    const k = `${l.projetoId}|${l.tarefaChave}`;
    const g = grupos.get(k) ?? [];
    g.push(l);
    grupos.set(k, g);
  }
  const filtros = FILTROS_DO_PAR(p.filtros);
  const porLinha = fatosPorLinha(base, p.filtros.pessoa);
  const r: Par[] = [];
  for (const doGrupo of grupos.values()) {
    const projeto = base.projetos.get(doGrupo[0].projetoId);
    if (!projeto) continue;
    // O par entra se qualquer linha passa nos filtros (variante ou mãe, uma fase ou outra). A linha que representa o par
    // nos agrupamentos é a primeira que passa, numa ordem fixa (código da EAP, id) — nunca a ordem em que o banco devolve.
    const ordenadas = [...doGrupo].sort(ordemDaLinha);
    const passam = ordenadas.filter((linha) => passaNosFiltros(filtros, { projeto, linha }, nomes));
    if (passam.length === 0) continue;
    const linhas = [...passam, ...ordenadas.filter((l) => !passam.includes(l))];
    const fatos = linhas.flatMap((l) => porLinha.get(l.id) ?? []);
    if (p.filtros.pessoa.length > 0 && fatos.length === 0) continue;
    const par = montarPar(projeto.id, linhas[0].tarefaChave as string, linhas, fatos, base, p, hoje, cal);
    if (par) r.push(par);
  }
  return r;
}

/** P12: pares projeto × disciplina — entra quando todas as linhas da disciplina no projeto estão concluídas. */
export function paresDeDisciplina(base: BaseRelatorio, p: ParametrosRelatorio, nomes: Nomes, hoje: string, cal: Calendario): Par[] {
  const grupos = new Map<string, LinhaFato[]>();
  for (const l of base.linhas.values()) {
    if (l.disciplinaId === null) continue;
    const k = `${l.projetoId}|${l.disciplinaId}`;
    const g = grupos.get(k) ?? [];
    g.push(l);
    grupos.set(k, g);
  }
  const filtros = Object.fromEntries(Object.entries(p.filtros).map(([k, v]) => [k, FILTROS_DA_DISCIPLINA.includes(k as ChaveFiltro) ? v : []])) as Record<
    ChaveFiltro,
    string[]
  >;
  // As sessões indexadas uma vez por projeto × disciplina (antes, um filtro na lista inteira por par).
  const fatosDoPar = new Map<string, FatoHora[]>();
  for (const f of base.fatos) {
    if (f.disciplinaId === null) continue;
    const k = `${f.projetoId}|${f.disciplinaId}`;
    const g = fatosDoPar.get(k) ?? [];
    g.push(f);
    fatosDoPar.set(k, g);
  }
  const r: Par[] = [];
  for (const doGrupo of grupos.values()) {
    const linhas = [...doGrupo].sort(ordemDaLinha);
    const projeto = base.projetos.get(linhas[0].projetoId);
    const disciplinaId = linhas[0].disciplinaId as string;
    if (!projeto || !passaNosFiltros(filtros, { projeto, linha: linhas[0] }, nomes)) continue;
    const fatos = fatosDoPar.get(`${projeto.id}|${disciplinaId}`) ?? [];
    const par = montarPar(projeto.id, disciplinaId, linhas, fatos, base, p, hoje, cal);
    if (par) r.push(par);
  }
  return r;
}

/** Um pedaço do par no grupo: o par inteiro, ou a parte de uma pessoa (P13). */
type Parte = { par: Par; chave: string; rotulo: string; inativo: boolean; realizadoMin: number; orcadoMin: number | null; planejadoMin: number; custoCent: number | null };

function partesDoPar(par: Par, dim: Dimensao, base: BaseRelatorio, nomes: Nomes): Parte[] {
  const projeto = base.projetos.get(par.projetoId);
  if (!projeto) return [];
  if (dim === "pessoa") {
    // Por pessoa só as horas se dividem; orçado e planejado são do par inteiro e não vão para a pessoa.
    return [...par.porPessoa].map(([pessoaId, minutos]) => {
      const v = valorDaDimensao("pessoa", { projeto, pessoaId }, nomes);
      return { par, ...v, realizadoMin: minutos, orcadoMin: null, planejadoMin: 0, custoCent: null };
    });
  }
  const ctx: Contexto = { projeto, linha: par.linhas[0] };
  return [{ par, ...valorDaDimensao(dim, ctx, nomes), realizadoMin: par.realizadoMin, orcadoMin: par.orcadoMin, planejadoMin: par.planejadoMin, custoCent: par.custoCent }];
}

function resumoPorProjeto(partes: Parte[], valor: (ps: Parte[]) => number | null): Resumo {
  const porProjeto = new Map<string, Parte[]>();
  for (const pt of partes) porProjeto.set(pt.par.projetoId, [...(porProjeto.get(pt.par.projetoId) ?? []), pt]);
  const valores = [...porProjeto.values()].map(valor).filter((v): v is number => v !== null);
  return resumoEstatistico(valores);
}

const somaReal = (ps: Parte[]) => ps.reduce((s, pt) => s + pt.realizadoMin, 0);
const maiorAtraso = (ps: Parte[]) => {
  const a = ps.map((pt) => pt.par.atrasoDias).filter((d): d is number => d !== null);
  return a.length ? Math.max(...a) : null;
};

function linhaDoGrupo(partes: Parte[], base: BaseRelatorio, p: ParametrosRelatorio): LinhaComparacao {
  const comBase = partes.filter((pt) => pt.orcadoMin !== null);
  const orcado = comBase.length ? comBase.reduce((s, pt) => s + (pt.orcadoMin ?? 0), 0) : null;
  const realComBase = comBase.reduce((s, pt) => s + pt.realizadoMin, 0);
  const desvio = orcado !== null ? realComBase - orcado : null;

  const areas = new Map<string, number | null>();
  for (const pt of partes) areas.set(pt.par.projetoId, base.projetos.get(pt.par.projetoId)?.areaM2 ?? null);
  const semArea = [...areas.values()].filter((a) => !(a !== null && a > 0)).length;

  const porPeriodo: Record<string, Parte[]> = {};
  for (const pt of partes) (porPeriodo[chaveDoPeriodo(pt.par.data, p.unidade)] ??= []).push(pt);

  let custo: number | null = base.alcance.custo ? 0 : null;
  for (const pt of partes) if (custo !== null && pt.custoCent !== null) custo += pt.custoCent;

  return {
    chave: partes[0].chave,
    rotulo: partes[0].rotulo,
    inativo: partes[0].inativo,
    pares: partes.length,
    projetos: areas.size,
    parciais: partes.filter((pt) => pt.par.parcial).length,
    orcadoMin: orcado,
    planejadoMin: partes.reduce((s, pt) => s + pt.planejadoMin, 0),
    realizadoMin: somaReal(partes),
    desvioMin: desvio,
    desvioPct: desvio !== null && orcado ? (desvio / orcado) * 100 : null,
    semBase: partes.length - comBase.length,
    atraso: resumoPorProjeto(partes, maiorAtraso),
    horas: resumoPorProjeto(partes, somaReal),
    hm2: {
      ...resumoPorProjeto(partes, (ps) => {
        const area = areas.get(ps[0].par.projetoId);
        return area !== null && area !== undefined && area > 0 ? somaReal(ps) / 60 / area : null;
      }),
      semArea,
    },
    custoCent: custo,
    porPeriodo: Object.fromEntries(Object.entries(porPeriodo).map(([k, ps]) => [k, resumoPorProjeto(ps, somaReal)])),
    disciplinaProjeto: null,
  };
}

function agrupar(base: BaseRelatorio, p: ParametrosRelatorio, nomes: Nomes, hoje: string, cal: Calendario): Map<string, Parte[]> {
  const grupos = new Map<string, Parte[]>();
  for (const par of paresConcluidos(base, p, nomes, hoje, cal))
    for (const pt of partesDoPar(par, p.agrupar, base, nomes)) grupos.set(pt.chave, [...(grupos.get(pt.chave) ?? []), pt]);
  return grupos;
}

const nuloNoFim = (a: number | null, b: number | null) => (a === null ? (b === null ? 0 : 1) : b === null ? -1 : b - a);

export function relatorioConcluidas(
  base: BaseRelatorio,
  p: ParametrosRelatorio,
  nomes: Nomes,
  hoje: string,
  cal: Calendario,
): { linhas: LinhaComparacao[]; periodos: string[] } {
  const linhas = [...agrupar(base, p, nomes, hoje, cal).values()].map((ps) => linhaDoGrupo(ps, base, p));

  if (p.agrupar === "disciplina") {
    const porDisc = new Map<string, Par[]>();
    for (const par of paresDeDisciplina(base, p, nomes, hoje, cal)) porDisc.set(par.chave, [...(porDisc.get(par.chave) ?? []), par]);
    for (const l of linhas) {
      const pares = porDisc.get(l.chave) ?? [];
      l.disciplinaProjeto = {
        horas: resumoEstatistico(pares.map((x) => x.realizadoMin)),
        duracao: resumoEstatistico(pares.map((x) => x.duracaoDias).filter((d): d is number => d !== null)),
      };
    }
  }

  const ordem = (x: LinhaComparacao, y: LinhaComparacao) => {
    switch (p.ordem) {
      case "atraso":
        return nuloNoFim(x.atraso.media, y.atraso.media);
      case "desvio":
        return nuloNoFim(x.desvioPct, y.desvioPct);
      case "custo":
        return nuloNoFim(x.custoCent, y.custoCent);
      default:
        return y.realizadoMin - x.realizadoMin;
    }
  };
  linhas.sort((x, y) => {
    const fixo = (l: LinhaComparacao) => (l.chave === CHAVE_SEM || l.chave === CHAVE_OUTRAS ? 1 : 0);
    return fixo(x) - fixo(y) || ordem(x, y) || x.rotulo.localeCompare(y.rotulo, "pt-BR");
  });
  return { linhas, periodos: periodosEntre(p.de, p.ate, p.unidade) };
}

/** Os pares que compõem uma linha da comparação, como DTO plano (nunca o `Par` cru). */
export function detalheConcluidas(
  base: BaseRelatorio,
  p: ParametrosRelatorio,
  nomes: Nomes,
  hoje: string,
  cal: Calendario,
  chave: string,
): ItemDetalheConcluida[] {
  const datas = base.alcance.datas;
  const partes = agrupar(base, p, nomes, hoje, cal).get(chave) ?? [];
  return partes
    .map((pt): ItemDetalheConcluida => {
      const { par } = pt;
      const projeto = base.projetos.get(par.projetoId);
      const tarefa = nomes.tarefas.get(par.chave);
      return {
        projetoId: par.projetoId,
        projeto: projeto ? `${projeto.codigo} · ${projeto.nome}` : par.projetoId,
        rotulo: tarefa?.nome ?? par.linhas[0].nome,
        parcial: par.parcial,
        realizadoMin: pt.realizadoMin,
        orcadoMin: pt.orcadoMin,
        planejadoMin: pt.planejadoMin,
        custoCent: pt.custoCent,
        data: datas ? par.data : null,
        fimReal: datas ? maior(par.linhas.map((l) => l.fimReal)) : null,
        fimBase: datas ? maior(par.linhas.map((l) => l.fimBase)) : null,
        atrasoDias: par.atrasoDias,
        duracaoDias: par.duracaoDias,
        porPessoa: [...par.porPessoa]
          .map(([id, minutos]) => ({ rotulo: id === null ? ROTULO_SEM.pessoa : (nomes.pessoas.get(id) ?? id), minutos }))
          .sort((a, b) => b.minutos - a.minutos),
      };
    })
    .sort((a, b) => b.realizadoMin - a.realizadoMin || a.projeto.localeCompare(b.projeto, "pt-BR"));
}
