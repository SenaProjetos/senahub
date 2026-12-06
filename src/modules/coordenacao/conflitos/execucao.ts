/**
 * Rodar um teste salvo, do lado da tela: quais pares de modelos conferir, como juntar o que cada par achou e o envio
 * compacto para o servidor gravar. Também diz se o teste está desatualizado (revisão nova de um modelo depois da última
 * execução). Puro — roda no navegador. Spec: docs/superpowers/specs/2026-12-05-conflitos-estilo-navisworks-design.md §4–§5.
 */
import type { CriterioSelecao } from "@/modules/coordenacao/conflitos/arvore-selecao";
import { idDoCriterio, seriesDaSelecao } from "@/modules/coordenacao/conflitos/arvore-selecao";

export type ModeloVigente = { serie: string; uploadId: string };

export type EstadoDoTeste =
  | { tipo: "nunca" }
  | { tipo: "desatualizado"; series: string[] }
  | { tipo: "em_dia" };

/**
 * Nunca rodado; desatualizado quando algum modelo que entrou na última execução tem hoje outra revisão vigente (ou saiu
 * do projeto); em dia no resto.
 */
export function estadoDoTeste(
  teste: { ultimaExecucaoEm: string | null; modelosExecucao: readonly ModeloVigente[] | null },
  vigentes: ReadonlyMap<string, string>,
): EstadoDoTeste {
  if (!teste.ultimaExecucaoEm || !teste.modelosExecucao) return { tipo: "nunca" };
  const series = teste.modelosExecucao.filter((m) => vigentes.get(m.serie) !== m.uploadId).map((m) => m.serie);
  return series.length > 0 ? { tipo: "desatualizado", series } : { tipo: "em_dia" };
}

export type FaltaParaRodar =
  | { tipo: "sem_selecao" }
  | { tipo: "fora_do_projeto"; series: string[] }
  | { tipo: "descarregados"; uploadIds: string[] }
  | null;

/**
 * O que falta para rodar: as duas seleções com algo, todo arquivo delas ainda no projeto, e carregado na revisão vigente.
 * `null` = pode rodar.
 */
export function faltaParaRodar(
  selecaoA: readonly CriterioSelecao[],
  selecaoB: readonly CriterioSelecao[],
  vigentes: ReadonlyMap<string, string>,
  carregados: ReadonlySet<string>,
): FaltaParaRodar {
  if (selecaoA.length === 0 || selecaoB.length === 0) return { tipo: "sem_selecao" };
  const series = seriesDaSelecao(selecaoA, selecaoB);
  const fora = series.filter((s) => !vigentes.has(s));
  if (fora.length > 0) return { tipo: "fora_do_projeto", series: fora };
  const descarregados = series.map((s) => vigentes.get(s)!).filter((u) => !carregados.has(u));
  if (descarregados.length > 0) return { tipo: "descarregados", uploadIds: descarregados };
  return null;
}

export const MOTIVO_SEM_SELECAO = "Escolha algo na Seleção A e na Seleção B antes de rodar.";
export const MOTIVO_FORA_DO_PROJETO =
  "Um arquivo da regra saiu do projeto. Ajuste a Seleção A e a Seleção B e salve a regra.";

/** Uma conferência do motor: elementos do modelo A × elementos do modelo B. */
export type ParDeModelos = { uploadIdA: string; localIdsA: number[]; uploadIdB: string; localIdsB: number[] };

/**
 * Os pares a conferir, modelo a modelo. Quando os dois sentidos existem (A tem elétrica e hidráulica e B também), cada
 * par de arquivos entra uma vez só: os elementos de cada lado são os do arquivo em A e os do outro em B, nos dois sentidos
 * — `juntarAchados` desfaz o que se repetir. A ordem segue a das listas, para o mesmo teste dar sempre o mesmo sentido.
 */
/**
 * Um lado sem nenhum elemento nos modelos atuais (o pavimento ou o tipo mudou de nome na revisão nova): rodar assim daria
 * zero conflitos e tudo o que estava em aberto viraria Resolvido. A tela recusa antes de gravar.
 */
export function motivoLadoVazio(
  ladoA: ReadonlyMap<string, readonly number[]>,
  ladoB: ReadonlyMap<string, readonly number[]>,
): string | null {
  const vazio = (l: ReadonlyMap<string, readonly number[]>) => [...l.values()].every((ids) => ids.length === 0);
  const lado = vazio(ladoA) ? "A" : vazio(ladoB) ? "B" : null;
  if (!lado) return null;
  return `A Seleção ${lado} não achou nenhum elemento nos modelos de agora (o pavimento ou o tipo mudou de nome na revisão nova?). Ajuste a regra — nada foi gravado.`;
}

export function paresDeModelos(
  ladoA: ReadonlyMap<string, readonly number[]>,
  ladoB: ReadonlyMap<string, readonly number[]>,
): ParDeModelos[] {
  const pares: ParDeModelos[] = [];
  for (const [ua, idsA] of ladoA) {
    if (idsA.length === 0) continue;
    for (const [ub, idsB] of ladoB) {
      if (idsB.length === 0) continue;
      pares.push({ uploadIdA: ua, localIdsA: [...idsA], uploadIdB: ub, localIdsB: [...idsB] });
    }
  }
  return pares;
}

/** O que o motor achou, já com GUID, nome, classe e pavimento de cada lado. */
export type AchadoDaTela = {
  guidA: string;
  guidB: string;
  uploadIdA: string;
  uploadIdB: string;
  nomeA: string | null;
  nomeB: string | null;
  classeA: string | null;
  classeB: string | null;
  pavimento: string | null;
  /** Penetração em metros. */
  profundidade: number;
  soPelaCaixa: boolean;
};

/**
 * Junta os achados de todos os pares: o mesmo par de elementos lido nos dois sentidos (ou repetido) vira um só, no
 * sentido em que apareceu primeiro, com a maior penetração. O elemento com ele mesmo nunca é conflito.
 */
export function juntarAchados(listas: readonly (readonly AchadoDaTela[])[]): AchadoDaTela[] {
  const porPar = new Map<string, AchadoDaTela>();
  for (const lista of listas) {
    for (const a of lista) {
      const x = `${a.uploadIdA}:${a.guidA}`;
      const y = `${a.uploadIdB}:${a.guidB}`;
      if (x === y) continue;
      const chave = x < y ? `${x}|${y}` : `${y}|${x}`;
      const antes = porPar.get(chave);
      if (!antes) porPar.set(chave, a);
      else if (a.profundidade > antes.profundidade) porPar.set(chave, { ...antes, profundidade: a.profundidade, soPelaCaixa: a.soPelaCaixa });
    }
  }
  return [...porPar.values()];
}

/**
 * O envio de uma execução: os modelos e os textos repetidos (nomes, classes, pavimentos) vão uma vez só, em listas, e os
 * itens citam o índice — 5.000 conflitos precisam caber no limite de 1 MB de uma action.
 */
export type EnvioExecucao = {
  modelos: ModeloVigente[];
  nomes: string[];
  itens: {
    a: string;
    b: string;
    ua: number;
    ub: number;
    na: number;
    nb: number;
    ca: number;
    cb: number;
    pav: number;
    p: number;
    caixa: boolean;
  }[];
};

/** `modelos` = todos os arquivos da regra (série + revisão vigente); um achado de outro modelo é erro de quem chama. */
export function montarEnvio(achados: readonly AchadoDaTela[], modelos: readonly ModeloVigente[]): EnvioExecucao {
  const posicao = new Map(modelos.map((m, i) => [m.uploadId, i] as const));
  const modelo = (uploadId: string): number => {
    const i = posicao.get(uploadId);
    if (i === undefined) throw new Error(`Modelo fora da regra: ${uploadId}`);
    return i;
  };
  const nomes: string[] = [];
  const indice = new Map<string, number>();
  const ref = (texto: string | null): number => {
    if (!texto) return -1;
    const curto = texto.slice(0, 400);
    let i = indice.get(curto);
    if (i === undefined) {
      i = nomes.length;
      nomes.push(curto);
      indice.set(curto, i);
    }
    return i;
  };
  const itens = achados.map((a) => ({
    a: a.guidA,
    b: a.guidB,
    ua: modelo(a.uploadIdA),
    ub: modelo(a.uploadIdB),
    na: ref(a.nomeA),
    nb: ref(a.nomeB),
    ca: ref(a.classeA),
    cb: ref(a.classeB),
    pav: ref(a.pavimento),
    p: Math.round(a.profundidade * 1e6) / 1e6,
    caixa: a.soPelaCaixa,
  }));
  return { modelos: [...modelos], nomes, itens };
}

type RegraComparavel = {
  selecaoA: readonly CriterioSelecao[];
  selecaoB: readonly CriterioSelecao[];
  toleranciaMm: number;
  refinarPorMalha: boolean;
};

function mesmaSelecao(a: readonly CriterioSelecao[], b: readonly CriterioSelecao[]): boolean {
  const x = new Set(a.map(idDoCriterio));
  const y = new Set(b.map(idDoCriterio));
  return x.size === y.size && [...x].every((id) => y.has(id));
}

/** A regra mudou de verdade (o que entra no teste), não só o nome. A ordem dos critérios não conta. */
export function regraMudou(antes: RegraComparavel, depois: RegraComparavel): boolean {
  return (
    !mesmaSelecao(antes.selecaoA, depois.selecaoA) ||
    !mesmaSelecao(antes.selecaoB, depois.selecaoB) ||
    antes.toleranciaMm !== depois.toleranciaMm ||
    antes.refinarPorMalha !== depois.refinarPorMalha
  );
}
