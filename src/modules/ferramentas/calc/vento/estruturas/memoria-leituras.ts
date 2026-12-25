/**
 * Seção da memória com as leituras de tabela (interpolações, leituras entre linhas, extrapolações e extensões de norma) e
 * a aprovação do responsável técnico (spec da fase 3 §3.5). Serve ao galpão, à cobertura isolada e à calculadora; entra
 * antes dos resultados, só quando a lista não é vazia. Puro.
 */

import type { MemoriaSecao } from "../../../memoria";
import { dataHoraBR } from "../data-hora";
import { ROTULO_TIPO_LEITURA, type Leitura } from "./leituras";

export const TITULO_SECAO_LEITURAS = "Interpolações, extrapolações e extensões";

export type AprovacaoNaMemoria = { por: string; em: string; justificativa?: string };

export function secaoLeituras(lista: Leitura[], aprovacao: AprovacaoNaMemoria | null): MemoriaSecao {
  const paragrafos = [
    "Valores lidos fora das linhas tabeladas da norma: interpolação linear entre linhas ou colunas, leitura entre " +
      "linhas pelo pior dos vizinhos, extrapolação (linha extrema ou faixa vizinha) e extensão do método além do que a " +
      `norma prevê.${aprovacao ? " Cada um foi conferido pelo responsável técnico." : ""}`,
    ...lista.filter((l) => l.texto).map((l) => `${l.tabela} — ${l.grandeza}: ${l.texto}`),
  ];
  if (aprovacao) {
    paragrafos.push(`Ciente e aprovado pelo responsável técnico: ${aprovacao.por}, em ${dataHoraBR(aprovacao.em)}.`);
    const j = aprovacao.justificativa?.trim();
    if (j) paragrafos.push(`Justificativa: ${j}`);
  } else {
    paragrafos.push("Aprovação do responsável técnico: pendente.");
  }
  return {
    titulo: TITULO_SECAO_LEITURAS,
    paragrafos,
    tabelas: [
      {
        colunas: ["Tabela", "Tipo", "Grandeza", "Entrada", "Base", "Resultado"],
        linhas: lista.map((l) => [l.tabela, ROTULO_TIPO_LEITURA[l.tipo], l.grandeza, l.entrada, l.base, l.resultado]),
      },
    ],
  };
}

/** A seção como lista (vazia quando não há leitura), para entrar no meio das seções da memória. */
export function secoesDasLeituras(leituras: { lista: Leitura[]; aprovacao: AprovacaoNaMemoria | null } | undefined): MemoriaSecao[] {
  return leituras && leituras.lista.length > 0 ? [secaoLeituras(leituras.lista, leituras.aprovacao)] : [];
}
