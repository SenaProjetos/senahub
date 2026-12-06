/**
 * Excel dos conflitos de um teste: aba "Conflitos" (uma linha por conflito, sem fotos, com filtro e o link que abre o
 * conflito no SenaHub) e aba "Resumo" com os mesmos totais da capa do relatório, sem cortar em "Outros". PURO.
 */
import { lerElemento } from "@/modules/coordenacao/conflitos/relatorio/elemento";
import { GRAVIDADES, gravidadeDe, ROTULO_GRAVIDADE } from "@/modules/coordenacao/conflitos/relatorio/gravidade";
import { resumoDoRelatorio, tipoDoPar, type Barra } from "@/modules/coordenacao/conflitos/relatorio/resumo";
import type { ConflitoDoRelatorio, MetaRelatorio } from "@/modules/coordenacao/conflitos/relatorio/tipos";
import { arquivosXlsx, type Aba, type Celula } from "@/modules/coordenacao/conflitos/relatorio/xlsx-simples";
import { ROTULO_SITUACAO } from "@/modules/coordenacao/conflitos/situacao";

export const COLUNAS_CONFLITOS = [
  "Nº",
  "Situação",
  "Gravidade",
  "Penetração (cm)",
  "Pavimento",
  "Tipo de par",
  "Elemento A",
  "ID do Revit A",
  "Família A",
  "Arquivo A",
  "Elemento B",
  "ID do Revit B",
  "Família B",
  "Arquivo B",
  "Responsável",
  "Grupo",
  "Comentário",
  "Só pela caixa",
  "GUID A",
  "GUID B",
  "Encontrado em",
  "Abrir no SenaHub",
] as const;

const LARGURAS = [7, 11, 10, 9, 26, 22, 30, 13, 22, 34, 30, 13, 22, 34, 18, 18, 40, 8, 25, 25, 13, 16];

/** ID do Revit como número (filtra e ordena); fora disso, nada. */
function idComoNumero(id: string | null): number | null {
  return id && id.length <= 15 ? Number(id) : null;
}

export function linhaDoConflito(c: ConflitoDoRelatorio, meta: Pick<MetaRelatorio, "ajustes">): Celula[] {
  const a = lerElemento(c.nomeA, c.classeA);
  const b = lerElemento(c.nomeB, c.classeB);
  return [
    c.numero,
    ROTULO_SITUACAO[c.situacao],
    ROTULO_GRAVIDADE[gravidadeDe(c.profundidade, meta.ajustes)],
    { tipo: "decimal", valor: Math.round(c.profundidade * 1000) / 10 },
    c.pavimento,
    tipoDoPar(c),
    a.nome,
    idComoNumero(a.idRevit),
    a.familia,
    c.arquivoA,
    b.nome,
    idComoNumero(b.idRevit),
    b.familia,
    c.arquivoB,
    c.responsavel,
    c.secao,
    c.comentario,
    c.soPelaCaixa ? "Sim" : null,
    c.guidA,
    c.guidB,
    { tipo: "data", iso: c.encontradoEm },
    c.link ? { tipo: "link", url: c.link, texto: `Abrir #${c.numero}` } : null,
  ];
}

function blocoDoResumo(titulo: string, barras: readonly { rotulo: string; total: number }[]): Celula[][] {
  return [[{ tipo: "negrito", texto: titulo }, { tipo: "negrito", texto: "Conflitos" }], ...barras.map((b) => [b.rotulo, b.total] as Celula[]), []];
}

export function abasDaPlanilha(conflitos: readonly ConflitoDoRelatorio[], meta: MetaRelatorio): Aba[] {
  const r = resumoDoRelatorio(conflitos, meta.ajustes, Number.POSITIVE_INFINITY);
  const porSituacao: Barra[] = r.porSituacao.map((s) => ({ rotulo: ROTULO_SITUACAO[s.situacao], total: s.total, primeiro: null }));
  const resumo: Celula[][] = [
    [{ tipo: "negrito", texto: "Relatório de conflitos" }],
    ["Projeto", `${meta.projetoCodigo} · ${meta.projetoNome}`],
    ["Teste", meta.teste],
    ["Seleção A", meta.selecaoA],
    ["Seleção B", meta.selecaoB],
    ["Regra", meta.regra],
    ["Situações", [meta.situacoes, meta.soMarcados ? "só os marcados na lista" : null].filter(Boolean).join(" · ")],
    ...(meta.ultimaExecucao ? [["Última execução", meta.ultimaExecucao] as Celula[]] : []),
    ["Gerado em", `${meta.geradoEm}${meta.autor ? ` por ${meta.autor}` : ""}`],
    ["Conflitos", r.total],
    [],
    ...blocoDoResumo(
      "Gravidade",
      GRAVIDADES.map((g) => ({ rotulo: ROTULO_GRAVIDADE[g], total: r.porGravidade[g] })),
    ),
    ...blocoDoResumo("Situação", porSituacao),
    ...blocoDoResumo("Pavimento", r.porPavimento),
    ...blocoDoResumo("Tipo de par", r.porTipo),
    ...blocoDoResumo("Responsável", r.porResponsavel),
  ];
  return [
    { nome: "Conflitos", cabecalho: true, larguras: LARGURAS, linhas: [[...COLUNAS_CONFLITOS], ...conflitos.map((c) => linhaDoConflito(c, meta))] },
    { nome: "Resumo", larguras: [22, 60], linhas: resumo },
  ];
}

export function arquivosDaPlanilha(conflitos: readonly ConflitoDoRelatorio[], meta: MetaRelatorio): Record<string, Uint8Array> {
  return arquivosXlsx(abasDaPlanilha(conflitos, meta));
}
