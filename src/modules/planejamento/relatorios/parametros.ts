/**
 * Os parâmetros da página de relatórios — a "visão" (spec §5.9). Só este arquivo lê e escreve o endereço, e a visão
 * salva guarda este mesmo objeto. Valor inválido cai no padrão daquele campo, nunca em erro (link antigo, visão salva
 * de versão anterior). PURO.
 */
import { z } from "zod";
import { primeiroDiaDoMes, somarMeses } from "@/lib/dias-iso";
import type { Dimensao, Unidade } from "./tipos";

export const VISOES = ["painel", "tabela", "ranking"] as const;
export const UNIDADES = ["semana", "mes", "trimestre", "semestre", "ano"] as const satisfies readonly Unidade[];
export const DIMENSOES = [
  "tarefa",
  "disciplina",
  "fase",
  "projeto",
  "cliente",
  "tipoEmpreendimento",
  "sistema",
  "tipoAtividade",
  "pessoa",
  "faixaArea",
] as const satisfies readonly Dimensao[];
export const CRITERIOS = ["horas", "concluidas"] as const;
export const COMPARAR = ["atual", "original"] as const;
export const TOPS = [5, 10, 20] as const;
export const ORDENS = ["horas", "desvio", "atraso", "custo"] as const;
export const TIPOS_GRAFICO = ["barras", "rosca", "linha"] as const;
export const CHAVES_FILTRO = [
  "fase",
  "disciplina",
  "projeto",
  "tarefa",
  "pessoa",
  "cliente",
  "tipoEmpreendimento",
  "faixaArea",
  "sistema",
  "tipoAtividade",
  "situacao",
] as const;

/** Chaves dos cartões do Painel (em `graficos` e `agrupamentos`). Aqui, e não no painel, para a tela não puxar o motor. */
export const CARTOES = { rosca: "rosca", top: "top", comparacao: "comparacao", serie: "serie" } as const;

export type ChaveFiltro = (typeof CHAVES_FILTRO)[number];
export type TipoGrafico = (typeof TIPOS_GRAFICO)[number];

export type ParametrosRelatorio = {
  visao: (typeof VISOES)[number];
  de: string;
  ate: string;
  unidade: Unidade;
  agrupar: Dimensao;
  criterio: (typeof CRITERIOS)[number];
  comparar: (typeof COMPARAR)[number] | null;
  incluirAndamento: boolean;
  top: (typeof TOPS)[number];
  ordem: (typeof ORDENS)[number];
  filtros: Record<ChaveFiltro, string[]>;
  /** Tipo escolhido por cartão de gráfico (chave do cartão → tipo). */
  graficos: Record<string, TipoGrafico>;
  /** Agrupamento escolhido por cartão do Painel (chave do cartão → dimensão). */
  agrupamentos: Record<string, Dimensao>;
  /** Tarefa do gráfico "Horas médias de uma tarefa" (P11); null = a que mais consome. */
  serie: string | null;
};

const DIA = /^\d{4}-\d{2}-\d{2}$/;
/** Dia que existe no calendário (2026-13-01 e 2026-02-30 não). Nunca lança. */
const diaValido = (s: unknown): s is string => {
  if (typeof s !== "string" || !DIA.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
};

/**
 * Período máximo: 120 meses contando o do "ate" (como o padrão conta 12). Um "de" mais antigo sobe para o 1º dia do
 * primeiro desses meses.
 */
export const MESES_MAX_PERIODO = 120;
const inicioMinimo = (ate: string) => primeiroDiaDoMes(somarMeses(ate, -(MESES_MAX_PERIODO - 1)));

const ID = z.string().min(1).max(64);

/** Teto de chaves em `graficos`/`agrupamentos`: a tela tem menos gráficos que isso; o resto é lixo de endereço. */
export const CHAVES_POR_MAPA_MAX = 12;

/** Valida o objeto inteiro (visão salva): dias que existem, início até o fim e no máximo 10 anos. */
export const parametrosSchema = z
  .object({
  visao: z.enum(VISOES),
  de: z.string().regex(DIA),
  ate: z.string().regex(DIA),
  unidade: z.enum(UNIDADES),
  agrupar: z.enum(DIMENSOES),
  criterio: z.enum(CRITERIOS),
  comparar: z.enum(COMPARAR).nullable(),
  incluirAndamento: z.boolean(),
  top: z.union([z.literal(5), z.literal(10), z.literal(20)]),
  ordem: z.enum(ORDENS),
  filtros: z.object(Object.fromEntries(CHAVES_FILTRO.map((k) => [k, z.array(ID).max(200)])) as Record<ChaveFiltro, z.ZodArray<typeof ID>>),
  graficos: z
    .record(z.string().max(32), z.enum(TIPOS_GRAFICO))
    .refine((r) => Object.keys(r).length <= CHAVES_POR_MAPA_MAX, "Gráficos demais."),
  agrupamentos: z
    .record(z.string().max(32), z.enum(DIMENSOES))
    .refine((r) => Object.keys(r).length <= CHAVES_POR_MAPA_MAX, "Agrupamentos demais.")
    .default({}),
  serie: ID.nullable().default(null),
  })
  .superRefine((v, ctx) => {
    if (!diaValido(v.de)) ctx.addIssue({ code: "custom", path: ["de"], message: "Dia inválido." });
    if (!diaValido(v.ate)) ctx.addIssue({ code: "custom", path: ["ate"], message: "Dia inválido." });
    if (!diaValido(v.de) || !diaValido(v.ate)) return;
    if (v.de > v.ate) ctx.addIssue({ code: "custom", path: ["de"], message: "O início vem depois do fim." });
    else if (v.de < inicioMinimo(v.ate)) ctx.addIssue({ code: "custom", path: ["de"], message: "O período passa de 10 anos." });
  });

type Busca = Record<string, string | string[] | undefined>;

const um = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);
const lista = (v: string | string[] | undefined): string[] =>
  (v === undefined ? [] : Array.isArray(v) ? v : [v]).filter((s) => ID.safeParse(s).success).slice(0, 200);

function escolha<T extends string>(opcoes: readonly T[], v: string | undefined, padrao: T): T {
  return v !== undefined && (opcoes as readonly string[]).includes(v) ? (v as T) : padrao;
}

function padroes(hoje: string) {
  return { de: primeiroDiaDoMes(somarMeses(hoje, -11)), ate: hoje };
}

const PREFIXO_GRAFICO = "g_";
const PREFIXO_AGRUPAMENTO = "a_";

export function lerParametros(busca: Busca, hoje: string): ParametrosRelatorio {
  const pad = padroes(hoje);
  let de = diaValido(um(busca.de)) ? (um(busca.de) as string) : pad.de;
  let ate = diaValido(um(busca.ate)) ? (um(busca.ate) as string) : pad.ate;
  if (de > ate) [de, ate] = [ate, de];
  if (de < inicioMinimo(ate)) de = inicioMinimo(ate);

  const topNum = Number(um(busca.top));
  const graficos: Record<string, TipoGrafico> = {};
  for (const [k, v] of Object.entries(busca)) {
    if (Object.keys(graficos).length >= CHAVES_POR_MAPA_MAX) break;
    if (!k.startsWith(PREFIXO_GRAFICO) || k.length > PREFIXO_GRAFICO.length + 32) continue;
    const tipo = um(v);
    if (tipo && (TIPOS_GRAFICO as readonly string[]).includes(tipo)) graficos[k.slice(PREFIXO_GRAFICO.length)] = tipo as TipoGrafico;
  }
  const agrupamentos: Record<string, Dimensao> = {};
  for (const [k, v] of Object.entries(busca)) {
    if (Object.keys(agrupamentos).length >= CHAVES_POR_MAPA_MAX) break;
    if (!k.startsWith(PREFIXO_AGRUPAMENTO) || k.length > PREFIXO_AGRUPAMENTO.length + 32) continue;
    const dim = um(v);
    if (dim && (DIMENSOES as readonly string[]).includes(dim)) agrupamentos[k.slice(PREFIXO_AGRUPAMENTO.length)] = dim as Dimensao;
  }
  const serie = um(busca.serie);
  const comparar = um(busca.comparar);

  return {
    visao: escolha(VISOES, um(busca.visao), "painel"),
    de,
    ate,
    unidade: escolha(UNIDADES, um(busca.unidade), "mes"),
    agrupar: escolha(DIMENSOES, um(busca.agrupar), "tarefa"),
    criterio: escolha(CRITERIOS, um(busca.criterio), "horas"),
    comparar: comparar === "atual" || comparar === "original" ? comparar : null,
    incluirAndamento: um(busca.andamento) === "1",
    top: (TOPS as readonly number[]).includes(topNum) ? (topNum as ParametrosRelatorio["top"]) : 10,
    ordem: escolha(ORDENS, um(busca.ordem), "horas"),
    filtros: Object.fromEntries(CHAVES_FILTRO.map((k) => [k, lista(busca[k])])) as Record<ChaveFiltro, string[]>,
    graficos,
    agrupamentos,
    serie: serie !== undefined && ID.safeParse(serie).success ? serie : null,
  };
}

/** Query string (sem `?`) que `lerParametros` lê de volta igual; o que é padrão fica de fora. */
export function paraBusca(p: ParametrosRelatorio, hoje: string): string {
  const pad = padroes(hoje);
  const sp = new URLSearchParams();
  if (p.visao !== "painel") sp.set("visao", p.visao);
  if (p.de !== pad.de) sp.set("de", p.de);
  if (p.ate !== pad.ate) sp.set("ate", p.ate);
  if (p.unidade !== "mes") sp.set("unidade", p.unidade);
  if (p.agrupar !== "tarefa") sp.set("agrupar", p.agrupar);
  if (p.criterio !== "horas") sp.set("criterio", p.criterio);
  if (p.comparar) sp.set("comparar", p.comparar);
  if (p.incluirAndamento) sp.set("andamento", "1");
  if (p.top !== 10) sp.set("top", String(p.top));
  if (p.ordem !== "horas") sp.set("ordem", p.ordem);
  for (const k of CHAVES_FILTRO) for (const v of p.filtros[k]) sp.append(k, v);
  for (const [k, v] of Object.entries(p.graficos)) sp.set(`${PREFIXO_GRAFICO}${k}`, v);
  for (const [k, v] of Object.entries(p.agrupamentos)) sp.set(`${PREFIXO_AGRUPAMENTO}${k}`, v);
  if (p.serie) sp.set("serie", p.serie);
  return sp.toString();
}

/** Linha de base usada na comparação (R23): explícita vence; senão o Ranking usa a atual e o resto a BL-00. */
export function compararEfetivo(p: ParametrosRelatorio): "atual" | "original" {
  return p.comparar ?? (p.visao === "ranking" ? "atual" : "original");
}

/** O Ranking de estouros é sempre por tarefas concluídas; Painel e Tabela seguem o escolhido. */
/**
 * O que muda no endereço ao trocar de visão. O Ranking entra agrupado por tarefa e ordenado por atraso; ao sair dele no
 * critério de horas, atraso e desvio não existem e a ordem volta para horas.
 */
export function mudancaDeVisao(p: ParametrosRelatorio, visao: ParametrosRelatorio["visao"]): Partial<ParametrosRelatorio> {
  if (visao === "ranking") return { visao, agrupar: "tarefa", ordem: "atraso" };
  if (p.criterio === "horas" && (p.ordem === "atraso" || p.ordem === "desvio")) return { visao, ordem: "horas" };
  return { visao };
}

/** Uma mudança nos parâmetros como a tela pede (`filtros` parcial: só as chaves que mudam). */
export type MudancaParametros = Partial<Omit<ParametrosRelatorio, "filtros">> & { filtros?: Partial<Record<ChaveFiltro, string[]>> };

export type SaidaDoVazio = { id: "ampliar" | "limpar" | "andamento"; rotulo: string; mudanca: MudancaParametros };

/**
 * O que a tela sem resultado oferece: recuar o início 12 meses (sem passar dos 10 anos), limpar os filtros (quando há
 * algum) e, nas concluídas, incluir as em andamento.
 */
export function saidasDoVazio(p: ParametrosRelatorio, criterio: "horas" | "concluidas"): SaidaDoVazio[] {
  const r: SaidaDoVazio[] = [];
  const minimo = inicioMinimo(p.ate);
  if (p.de > minimo) {
    const recuado = primeiroDiaDoMes(somarMeses(p.de, -12));
    r.push({ id: "ampliar", rotulo: "Ampliar o período", mudanca: { de: recuado < minimo ? minimo : recuado } });
  }
  if (CHAVES_FILTRO.some((k) => p.filtros[k].length > 0))
    r.push({ id: "limpar", rotulo: "Limpar os filtros", mudanca: { filtros: Object.fromEntries(CHAVES_FILTRO.map((k) => [k, []])) } });
  if (criterio === "concluidas" && !p.incluirAndamento) r.push({ id: "andamento", rotulo: "Incluir em andamento", mudanca: { incluirAndamento: true } });
  return r;
}

export function criterioEfetivo(p: ParametrosRelatorio): "horas" | "concluidas" {
  return p.visao === "ranking" ? "concluidas" : p.criterio;
}
