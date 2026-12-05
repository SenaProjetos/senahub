/**
 * Dados do Painel (spec §5.10): cartões e os quatro gráficos, cada número no seu critério. Roda os motores sobre a
 * MESMA base, trocando só o agrupamento de cada cartão. PURO.
 */
import type { Calendario } from "@/lib/calendario-trabalho";
import { CHAVE_GEN, CHAVE_SEM_TAREFA, ROTULO_GEN, ROTULO_SEM_TAREFA } from "./dimensoes";
import { relatorioConcluidas } from "./motor-concluidas";
import { fatosDoFiltro, relatorioHoras } from "./motor-horas";
import type { ParametrosRelatorio } from "./parametros";
import { rotuloDoPeriodo } from "./periodo";
import { DIMENSOES_DO_ITEM, type BaseRelatorio, type Dimensao, type Nomes } from "./tipos";

export type ItemPainel = { chave: string; rotulo: string; valor: number; valor2?: number; marca?: "parcial" | "estimado" };

export type PainelDados = {
  kpis: {
    realizadoMin: number;
    semTarefaPct: number | null;
    /** null = quem vê não pode ver custo. */
    custoCent: number | null;
    estimado: boolean;
    orcadoMin: number | null;
    desvioMin: number | null;
    desvioPct: number | null;
  };
  /** Rosca: horas por dimensão (critério horas). */
  distribuicao: { dimensao: Dimensao; itens: ItemPainel[] };
  /** Barras: quem mais consome horas (critério horas). */
  top: { dimensao: Dimensao; itens: ItemPainel[] };
  /** Barras agrupadas: orçado (valor) × realizado (valor2), critério concluídas. */
  comparacao: { dimensao: Dimensao; itens: ItemPainel[] };
  /** Linha (P11): horas médias de uma tarefa por período de conclusão. */
  serie: {
    tarefa: { id: string; rotulo: string } | null;
    opcoes: { id: string; rotulo: string }[];
    pontos: { periodo: string; rotulo: string; media: number; mediana: number; n: number }[];
  };
};

export const CARTOES = { rosca: "rosca", top: "top", comparacao: "comparacao", serie: "serie" } as const;

function horasPor(base: BaseRelatorio, p: ParametrosRelatorio, nomes: Nomes, dim: Dimensao): ItemPainel[] {
  const r = relatorioHoras(base, { ...p, agrupar: dim, ordem: "horas" }, nomes);
  const itens: ItemPainel[] = r.linhas.map((l) => ({ chave: l.chave, rotulo: l.rotulo, valor: l.minutos, marca: l.estimado ? "estimado" : undefined }));
  // Nas dimensões do item, GEN e as horas sem tarefa entram como fatias próprias, para a rosca fechar com o ponto.
  if (DIMENSOES_DO_ITEM.includes(dim)) {
    if (r.gen) itens.push({ chave: CHAVE_GEN, rotulo: ROTULO_GEN, valor: r.gen.minutos });
    if (r.semTarefa.minutos > 0) itens.push({ chave: CHAVE_SEM_TAREFA, rotulo: ROTULO_SEM_TAREFA, valor: r.semTarefa.minutos });
  }
  return itens;
}

export function montarPainel(base: BaseRelatorio, p: ParametrosRelatorio, nomes: Nomes, hoje: string, cal: Calendario): PainelDados {
  const horas = relatorioHoras(base, { ...p, agrupar: "tarefa" }, nomes);
  const concluidas = relatorioConcluidas(base, { ...p, agrupar: "tarefa" }, nomes, hoje, cal);

  let custoCent: number | null = base.alcance.custo ? 0 : null;
  let estimado = false;
  for (const { fato } of fatosDoFiltro(base, p, nomes)) {
    if (custoCent !== null && fato.custoCent !== null) custoCent += fato.custoCent;
    if (fato.estimado) estimado = true;
  }

  const comBase = concluidas.linhas.filter((l) => l.orcadoMin !== null);
  const orcadoMin = comBase.length ? comBase.reduce((s, l) => s + (l.orcadoMin ?? 0), 0) : null;
  const desvioMin = comBase.length ? comBase.reduce((s, l) => s + (l.desvioMin ?? 0), 0) : null;

  const dimRosca = p.agrupamentos[CARTOES.rosca] ?? "disciplina";
  const dimTop = p.agrupamentos[CARTOES.top] ?? "tarefa";
  const dimComparacao = p.agrupamentos[CARTOES.comparacao] ?? "disciplina";

  const comparacao = relatorioConcluidas(base, { ...p, agrupar: dimComparacao, ordem: "horas" }, nomes, hoje, cal).linhas.map((l) => ({
    chave: l.chave,
    rotulo: l.rotulo,
    valor: l.orcadoMin ?? 0,
    valor2: l.realizadoMin,
    ...(l.parciais > 0 ? { marca: "parcial" as const } : {}),
  }));

  const opcoes = horas.linhas.map((l) => ({ id: l.chave, rotulo: l.rotulo }));
  const serieId = p.serie ?? opcoes[0]?.id ?? null;
  const rotuloSerie = serieId ? (nomes.tarefas.get(serieId)?.nome ?? opcoes.find((o) => o.id === serieId)?.rotulo ?? serieId) : null;
  const linhaSerie = serieId
    ? relatorioConcluidas(base, { ...p, agrupar: "tarefa", filtros: { ...p.filtros, tarefa: [serieId] } }, nomes, hoje, cal).linhas.find((l) => l.chave === serieId)
    : undefined;
  const pontos = Object.entries(linhaSerie?.porPeriodo ?? {})
    .filter(([, r]) => r.n > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([periodo, r]) => ({ periodo, rotulo: rotuloDoPeriodo(periodo, p.unidade), media: r.media as number, mediana: r.mediana as number, n: r.n }));

  return {
    kpis: {
      realizadoMin: horas.totalMin,
      semTarefaPct: horas.semTarefa.pct,
      custoCent,
      estimado,
      orcadoMin,
      desvioMin,
      desvioPct: orcadoMin && desvioMin !== null ? (desvioMin / orcadoMin) * 100 : null,
    },
    distribuicao: { dimensao: dimRosca, itens: horasPor(base, p, nomes, dimRosca) },
    top: { dimensao: dimTop, itens: horasPor(base, p, nomes, dimTop).filter((i) => i.chave !== CHAVE_GEN && i.chave !== CHAVE_SEM_TAREFA) },
    comparacao: { dimensao: dimComparacao, itens: comparacao },
    serie: { tarefa: serieId && rotuloSerie ? { id: serieId, rotulo: rotuloSerie } : null, opcoes, pontos },
  };
}
