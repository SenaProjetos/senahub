/**
 * Conteúdo da planilha dos relatórios (spec §5.10, §5.11): os MESMOS números da tela, com a linha de filtros no topo.
 * PURO — a escrita em .xlsx (ExcelJS) fica em `excel.ts`, importado só pela rota.
 */
import { ROTULO_DIMENSAO, ROTULO_GEN, ROTULO_SEM_TAREFA } from "./dimensoes";
import type { RelatorioDaTela } from "./dto";
import { rotuloDaFaixa } from "./faixas-area";
import { CHAVES_FILTRO, compararEfetivo, criterioEfetivo, type ChaveFiltro, type ParametrosRelatorio } from "./parametros";
import { rotuloDoPeriodo } from "./periodo";
import { DIMENSOES_DO_ITEM, type Resumo } from "./tipos";

export type Celula = string | number | null;
export type Planilha = { titulo: string; cabecalho: string[]; linhas: Celula[][] };

const r2 = (v: number | null | undefined): number | null => (v === null || v === undefined ? null : Math.round(v * 100) / 100);
// Horas com 2 casas de propósito (a tela mostra 1): na planilha o número entra em soma e fórmula, e arredondar a 1 casa
// faria o total da coluna não bater com a soma das linhas.
const h = (min: number | null | undefined) => (min === null || min === undefined ? null : r2(min / 60));
const reais = (cent: number | null | undefined) => (cent === null || cent === undefined ? null : r2(cent / 100));
const dataBr = (d: string) => d.split("-").reverse().join("/");

const ROTULO_FILTRO: Record<ChaveFiltro, string> = { ...ROTULO_DIMENSAO, situacao: "Situação do projeto" };
const ROTULO_UNIDADE = { semana: "Semana", mes: "Mês", trimestre: "Trimestre", semestre: "Semestre", ano: "Ano" } as const;

function rotulosDoFiltro(k: ChaveFiltro, ids: string[], r: RelatorioDaTela): string[] {
  const n = r.nomes;
  const mapa: Partial<Record<ChaveFiltro, Map<string, string>>> = {
    projeto: new Map(n.projetos),
    tarefa: new Map(n.tarefas.map(([id, t]) => [id, t.nome])),
    disciplina: new Map(n.disciplinas),
    fase: new Map(n.fases),
    sistema: new Map(n.sistemas),
    tipoAtividade: new Map(n.tipos),
    cliente: new Map(n.clientes),
    tipoEmpreendimento: new Map(n.tiposEmpreendimento),
    pessoa: new Map(n.pessoas),
  };
  return ids.map((id) => (k === "faixaArea" ? rotuloDaFaixa(id) : (mapa[k]?.get(id) ?? id)));
}

function titulo(r: RelatorioDaTela, p: ParametrosRelatorio): string {
  const criterio = criterioEfetivo(p);
  const partes = [
    `Relatório de horas por tarefa — ${dataBr(p.de)} a ${dataBr(p.ate)}`,
    `Critério: ${criterio === "horas" ? "horas trabalhadas no período" : "tarefas concluídas no período"}`,
  ];
  if (criterio === "concluidas") {
    partes.push(`Comparar com: ${compararEfetivo(p) === "atual" ? "linha de base atual" : "linha de base original (BL-00)"}`);
    if (p.incluirAndamento) partes.push("Inclui tarefas em andamento (parciais)");
  }
  partes.push(`Agrupar por: ${ROTULO_DIMENSAO[p.agrupar]}`, `Unidade: ${ROTULO_UNIDADE[p.unidade]}`);
  for (const k of CHAVES_FILTRO) if (p.filtros[k].length) partes.push(`${ROTULO_FILTRO[k]}: ${rotulosDoFiltro(k, p.filtros[k], r).join(", ")}`);
  return partes.join(" · ");
}

const media = (x: Resumo) => r2(x.media);
const mediana = (x: Resumo) => r2(x.mediana);
const mediaH = (x: Resumo) => h(x.media);
const medianaH = (x: Resumo) => h(x.mediana);

function planilhaHoras(r: RelatorioDaTela, p: ParametrosRelatorio): Omit<Planilha, "titulo"> {
  const x = r.horas;
  const custo = r.alcance.custo;
  const revCor = p.agrupar === "disciplina";
  const cabecalho = [ROTULO_DIMENSAO[p.agrupar], "Projetos", "Realizado (h)", "% do total"];
  if (revCor) cabecalho.push("% Rev+Cor");
  if (custo) cabecalho.push("Custo (R$)", "Sem custo (h)");
  cabecalho.push(...x.periodos.map((k) => rotuloDoPeriodo(k, p.unidade)));
  if (x.totalMin === 0) return { cabecalho, linhas: [["Nenhuma hora no filtro"]] };

  type L = (typeof x.linhas)[number];
  const linha = (l: L, rotulo = l.rotulo, projetos: number | null = l.projetos): Celula[] => {
    const c: Celula[] = [rotulo, projetos, h(l.minutos), r2(l.pct)];
    if (revCor) c.push(r2(l.pctRevCor));
    if (custo) c.push(reais(l.custoCent), h(l.minSemCusto));
    c.push(...x.periodos.map((k) => (l.porPeriodo[k] ? h(l.porPeriodo[k]) : null)));
    return c;
  };
  const vazio = (rotulo: string, min: number, pct: number | null): Celula[] => {
    const c: Celula[] = [rotulo, null, h(min), r2(pct)];
    if (revCor) c.push(null);
    if (custo) c.push(null, null);
    c.push(...x.periodos.map(() => null));
    return c;
  };

  const linhas = x.linhas.map((l) => linha(l));
  if (DIMENSOES_DO_ITEM.includes(p.agrupar)) {
    if (x.gen) linhas.push(linha(x.gen, ROTULO_GEN));
    if (x.semTarefa.minutos > 0) linhas.push(vazio(ROTULO_SEM_TAREFA, x.semTarefa.minutos, x.semTarefa.pct));
    linhas.push(vazio("Total", x.totalMin, 100));
  } else {
    linhas.push(vazio("Total", x.totalMin, 100));
    if (x.semTarefa.minutos > 0) linhas.push(vazio(`${ROTULO_SEM_TAREFA} (já dentro dos grupos)`, x.semTarefa.minutos, x.semTarefa.pct));
  }
  return { cabecalho, linhas };
}

function planilhaConcluidas(r: RelatorioDaTela, p: ParametrosRelatorio): Omit<Planilha, "titulo"> {
  const { custo, datas } = r.alcance;
  const pessoa = p.agrupar === "pessoa";
  const disc = p.agrupar === "disciplina";
  const cabecalho = [ROTULO_DIMENSAO[p.agrupar], "Projetos"];
  if (!pessoa) cabecalho.push("Orçado (h)", "Planejado (h)");
  cabecalho.push("Realizado (h)");
  if (!pessoa) cabecalho.push("Desvio (h)", "Desvio (%)", "Sem linha de base");
  if (datas) cabecalho.push("Atraso médio (dias)", "Atraso mediano (dias)");
  cabecalho.push("Horas por projeto, média (h)", "Horas por projeto, mediana (h)", "h/m², média", "h/m², mediana", "Projetos sem área");
  if (disc) cabecalho.push("Horas da disciplina, média (h)", "Horas da disciplina, mediana (h)");
  if (disc && datas) cabecalho.push("Duração, média (dias úteis)", "Duração, mediana (dias úteis)");
  if (custo) cabecalho.push("Custo (R$)");
  cabecalho.push("Pares", "Parciais");
  if (r.concluidas.linhas.length === 0) return { cabecalho, linhas: [["Nenhuma tarefa concluída no filtro"]] };

  const linhas = r.concluidas.linhas.map((l) => {
    const c: Celula[] = [l.rotulo, l.projetos];
    if (!pessoa) c.push(h(l.orcadoMin), h(l.planejadoMin));
    c.push(h(l.realizadoMin));
    if (!pessoa) c.push(h(l.desvioMin), r2(l.desvioPct), l.semBase);
    if (datas) c.push(media(l.atraso), mediana(l.atraso));
    c.push(mediaH(l.horas), medianaH(l.horas), media(l.hm2), mediana(l.hm2), l.hm2.semArea);
    if (disc) c.push(l.disciplinaProjeto ? mediaH(l.disciplinaProjeto.horas) : null, l.disciplinaProjeto ? medianaH(l.disciplinaProjeto.horas) : null);
    if (disc && datas) c.push(l.disciplinaProjeto ? media(l.disciplinaProjeto.duracao) : null, l.disciplinaProjeto ? mediana(l.disciplinaProjeto.duracao) : null);
    if (custo) c.push(reais(l.custoCent));
    c.push(l.pares, l.parciais);
    return c;
  });
  return { cabecalho, linhas };
}

export function planilhaDosDados(r: RelatorioDaTela, p: ParametrosRelatorio): Planilha {
  const corpo = criterioEfetivo(p) === "horas" ? planilhaHoras(r, p) : planilhaConcluidas(r, p);
  return { titulo: titulo(r, p), ...corpo };
}
