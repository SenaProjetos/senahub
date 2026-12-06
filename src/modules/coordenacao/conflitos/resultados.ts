/**
 * A tabela de resultados de um teste (aba Resultados do Clash Detective): filtro por situação, responsável e texto,
 * grupos manuais como linhas que abrem, e a divisão do relatório (por situação e um arquivo por responsável). Puro.
 * Spec: docs/superpowers/specs/2026-12-05-conflitos-estilo-navisworks-design.md §6–§8.
 */
import { rotuloCategoria } from "@/modules/coordenacao/conflitos-lista";
import { emAberto, SITUACOES, type Situacao } from "@/modules/coordenacao/conflitos/situacao";

/** O mínimo de um conflito que a tabela lê. */
export type ConflitoDaTabela = {
  id: string;
  numero: number;
  situacao: Situacao;
  grupoId: string | null;
  disciplinaId: string | null;
  nomeA: string | null;
  nomeB: string | null;
  classeA: string | null;
  classeB: string | null;
  pavimento: string | null;
  profundidade: number;
};

export type GrupoDaTabela = { id: string; nome: string; comentario: string | null };

/** Sem responsável, no filtro e no relatório. */
export const SEM_RESPONSAVEL = "__sem__";

export type FiltroResultados = {
  /** Vazio = todas. */
  situacoes: ReadonlySet<Situacao>;
  /** Vazio = todos; `SEM_RESPONSAVEL` = os sem responsável. */
  responsaveis: ReadonlySet<string>;
  /** Tipo de elemento de qualquer lado ("Janela", "Porta"); vazio = todos. */
  tipos: ReadonlySet<string>;
  busca: string;
};

export const FILTRO_INICIAL: FiltroResultados = {
  situacoes: new Set(),
  responsaveis: new Set(),
  tipos: new Set(),
  busca: "",
};

export function filtroVazio(f: FiltroResultados): boolean {
  return f.situacoes.size === 0 && f.responsaveis.size === 0 && f.tipos.size === 0 && !normalizar(f.busca);
}

/** Os tipos de elemento presentes e em quantos conflitos cada um aparece (de qualquer lado), do mais frequente. */
export function tiposNaTabela(conflitos: readonly ConflitoDaTabela[]): { tipo: string; total: number }[] {
  const totais = new Map<string, number>();
  for (const c of conflitos) {
    for (const t of new Set([rotuloCategoria(c.classeA), rotuloCategoria(c.classeB)])) totais.set(t, (totais.get(t) ?? 0) + 1);
  }
  return [...totais]
    .map(([tipo, total]) => ({ tipo, total }))
    .sort((x, y) => y.total - x.total || x.tipo.localeCompare(y.tipo, "pt-BR"));
}

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function passaNoFiltro(c: ConflitoDaTabela, f: FiltroResultados): boolean {
  if (f.situacoes.size > 0 && !f.situacoes.has(c.situacao)) return false;
  if (f.responsaveis.size > 0 && !f.responsaveis.has(c.disciplinaId ?? SEM_RESPONSAVEL)) return false;
  if (f.tipos.size > 0 && !f.tipos.has(rotuloCategoria(c.classeA)) && !f.tipos.has(rotuloCategoria(c.classeB))) return false;
  const alvo = normalizar(f.busca);
  if (!alvo) return true;
  if (String(c.numero) === alvo.replace(/^#/, "")) return true;
  const texto = normalizar([c.nomeA, c.nomeB, c.classeA, c.classeB, c.pavimento].filter(Boolean).join(" "));
  return texto.includes(alvo);
}

/**
 * Situação que um grupo mostra: a mais "atrasada" das que ele tem (um Novo dentro do grupo faz o grupo ser Novo), como no
 * Navisworks. Grupo vazio = null.
 */
export function situacaoDoGrupo(conflitos: readonly { situacao: Situacao }[]): Situacao | null {
  let melhor: Situacao | null = null;
  for (const c of conflitos) {
    if (melhor === null || SITUACOES.indexOf(c.situacao) < SITUACOES.indexOf(melhor)) melhor = c.situacao;
  }
  return melhor;
}

export type LinhaResultado<C extends ConflitoDaTabela> =
  | { tipo: "grupo"; grupo: GrupoDaTabela; conflitos: C[]; situacao: Situacao | null; aberto: boolean }
  | { tipo: "conflito"; conflito: C; noGrupo: boolean };

/**
 * As linhas da tabela: primeiro os grupos (na ordem de criação), cada um seguido dos seus conflitos quando aberto; depois
 * os conflitos soltos pelo número. Filtro aplicado aos conflitos; grupo sem nenhum que passe no filtro some — menos sem
 * filtro nenhum, quando o grupo vazio aparece para dar para usar ou excluir.
 */
export function linhasDaTabela<C extends ConflitoDaTabela>(
  conflitos: readonly C[],
  grupos: readonly GrupoDaTabela[],
  filtro: FiltroResultados,
  abertos: ReadonlySet<string>,
): LinhaResultado<C>[] {
  const semFiltro = filtroVazio(filtro);
  const passam = conflitos.filter((c) => passaNoFiltro(c, filtro)).sort((a, b) => a.numero - b.numero);
  const idsGrupos = new Set(grupos.map((g) => g.id));
  const linhas: LinhaResultado<C>[] = [];
  for (const g of grupos) {
    const deles = passam.filter((c) => c.grupoId === g.id);
    if (deles.length === 0 && !semFiltro) continue;
    const aberto = abertos.has(g.id);
    linhas.push({ tipo: "grupo", grupo: g, conflitos: deles, situacao: situacaoDoGrupo(deles), aberto });
    if (aberto) for (const c of deles) linhas.push({ tipo: "conflito", conflito: c, noGrupo: true });
  }
  for (const c of passam) {
    if (c.grupoId && idsGrupos.has(c.grupoId)) continue;
    linhas.push({ tipo: "conflito", conflito: c, noGrupo: false });
  }
  return linhas;
}

/** Contagem por situação de uma lista (a barra de filtros mostra quantos tem em cada uma). */
export function contarPorSituacao(conflitos: readonly { situacao: Situacao }[]): Record<Situacao, number> {
  const r = { novo: 0, ativo: 0, revisado: 0, aprovado: 0, resolvido: 0 };
  for (const c of conflitos) r[c.situacao] += 1;
  return r;
}

/** As situações que o relatório leva por padrão: as em aberto (Novo, Ativo, Revisado). */
export const SITUACOES_DO_RELATORIO_PADRAO: readonly Situacao[] = SITUACOES.filter(emAberto);

export type SecaoRelatorio<C extends ConflitoDaTabela> = { grupo: GrupoDaTabela | null; conflitos: C[] };

export type ArquivoRelatorio<C extends ConflitoDaTabela> = {
  /** id da disciplina responsável; null = sem responsável (ou o arquivo único). */
  responsavelId: string | null;
  secoes: SecaoRelatorio<C>[];
  total: number;
};

/**
 * O que vai no relatório: os conflitos das situações escolhidas (e, se houver, só os marcados), em seções por grupo (grupos
 * primeiro, na ordem de criação; os soltos no fim) — num arquivo só, ou um por responsável (sem responsável por último).
 */
export function arquivosDoRelatorio<C extends ConflitoDaTabela>(
  conflitos: readonly C[],
  grupos: readonly GrupoDaTabela[],
  opcoes: { situacoes: ReadonlySet<Situacao>; marcados?: ReadonlySet<string>; porResponsavel: boolean },
): ArquivoRelatorio<C>[] {
  const entram = conflitos
    .filter((c) => opcoes.situacoes.has(c.situacao) && (!opcoes.marcados || opcoes.marcados.size === 0 || opcoes.marcados.has(c.id)))
    .sort((a, b) => a.numero - b.numero);
  const montar = (lista: C[], responsavelId: string | null): ArquivoRelatorio<C> => {
    const secoes: SecaoRelatorio<C>[] = [];
    const idsGrupos = new Set(grupos.map((g) => g.id));
    for (const g of grupos) {
      const deles = lista.filter((c) => c.grupoId === g.id);
      if (deles.length > 0) secoes.push({ grupo: g, conflitos: deles });
    }
    const soltos = lista.filter((c) => !c.grupoId || !idsGrupos.has(c.grupoId));
    if (soltos.length > 0) secoes.push({ grupo: null, conflitos: soltos });
    return { responsavelId, secoes, total: lista.length };
  };
  if (entram.length === 0) return [];
  if (!opcoes.porResponsavel) return [montar(entram, null)];
  const ordem: (string | null)[] = [];
  const porResp = new Map<string | null, C[]>();
  for (const c of entram) {
    const r = c.disciplinaId;
    if (!porResp.has(r)) {
      porResp.set(r, []);
      ordem.push(r);
    }
    porResp.get(r)!.push(c);
  }
  ordem.sort((a, b) => (a === null ? 1 : b === null ? -1 : 0));
  return ordem.map((r) => montar(porResp.get(r)!, r));
}
