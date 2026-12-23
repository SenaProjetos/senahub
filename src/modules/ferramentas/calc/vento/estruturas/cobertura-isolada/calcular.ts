/**
 * Motor do vento em cobertura isolada (NBR 6123:2023, 7.2): escolhe o método (`metodoDaCobertura`), calcula pelas
 * Tabelas 24/25 (método 1) ou como edificação fechada sem paredes com o cpi de obstrução (método 2, `calcularGalpao` com
 * `semParedes`) e junta os itens dos dois métodos: atrito de 7.2.2, abas de 7.2.5 e vedações de 7.2.6. Puro.
 *
 * q sempre no topo (z = H), por direção: o da estrutura (classe escolhida) em panos, pórticos, atrito e abas; o da vedação
 * (classe A, 0,92·S3 opcional) nas terças e nas vedações.
 *
 * Entrada com problema (`problemasDaCobertura`) devolve só pendências, como o galpão: nada é calculado. No método 2 as
 * pendências e os avisos do galpão sobem; a pendência do galpão para a < b dá lugar à da cobertura (`PENDENCIA_A_MENOR_QUE_B`).
 * Toda pendência bloqueia a memória e o DXF.
 */

import type { Pendencia } from "../../pendencias";
import { DIRECOES, type Direcao } from "../../tipos";
import type { GeometriaGalpao } from "../galpao/entrada";
import { calcularGalpao, type ResultadoGalpao } from "../galpao/calcular";
import { geometriaGalpao } from "../galpao/geometria";
import { posicoesDosPorticos } from "../galpao/porticos";
import { qEstrutura, qVedacao } from "../q";
import type { FaixaQ } from "../tipos";
import { abas, atrito722, vedacoes, type AbaDaDirecao } from "./complementos";
import type { EntradaCobertura } from "./entrada";
import { metodoDaCobertura, type Metodo } from "./metodo";
import {
  casosTabela,
  envoltoriaTabela,
  porticosTabela,
  tercasTabela,
  type CasoTabela,
  type GrupoTabela,
  type TercaTabela,
  type AguaTabela,
} from "./metodo-tabelas";
import { paraGalpao } from "./para-galpao";
import { problemasDaCobertura } from "./regras";

export const AVISO_COLUNAS = "Colunas fora: a cobertura está sobre suportes de dimensões reduzidas (7.2)";
export const AVISO_PLACAS_RETICULADOS =
  "Placas acima ou abaixo da cobertura (7.2.3) e reticulados expostos (7.2.4) não entram neste cálculo";
export const AVISO_ABAS = "Abas: valem para até 30° com a vertical (7.2.5.1)";

/** Decisão 1: no método 2 com a < b, a cobertura avisa com esta frase no lugar da pendência a ≥ b do galpão. */
export const PENDENCIA_A_MENOR_QUE_B =
  "a < b: o cálculo como edificação fechada (Tab. 7/8) pede a cumeeira ao longo da maior dimensão — confira a geometria";

/** Método 2: o rótulo do caso diz o que o cpi de obstrução significa (spec §6), no lugar do "(informado)" do galpão. */
export const ROTULO_CPI_OBSTRUCAO_SOTAVENTO = "cpi +0,80 (obstrução na borda de sotavento)";
export const ROTULO_CPI_OBSTRUCAO_BARLAVENTO = "cpi −0,30 (obstrução na borda de barlavento)";

/** Atrito de 7.2.2 com o vento paralelo à geratriz (0° e 180°), cada um com o q da estrutura da sua direção. */
export type AtritoCobertura = { direcao: 0 | 180; q: number; nPorticos: number; ft: number; porPortico: number };

export type ResultadoCobertura = {
  metodo: Metodo;
  geometria: GeometriaGalpao;
  /** q no topo (z = H) por direção; `null` quando a entrada tem problema e nada foi calculado. */
  q: Record<Direcao, { estrutura: FaixaQ; vedacao: FaixaQ }> | null;
  /** Método 2: o galpão sem paredes. Null no método 1. */
  galpao: ResultadoGalpao | null;
  /** Método 1: casos, pórticos, envoltória e terças das Tabelas 24/25. Null no método 2. */
  tabelas: {
    casos: CasoTabela[];
    porticos: { caso: string; grupos: GrupoTabela[] }[];
    envoltoria: { barra: AguaTabela; baixo: number; cima: number }[];
    tercas: TercaTabela[];
  } | null;
  atrito: AtritoCobertura[];
  abas: AbaDaDirecao[];
  /**
   * ±2,0 × q da vedação (7.2.6), com o MAIOR q da vedação entre as quatro direções (a favor da segurança: a telha e a
   * fixação são as mesmas em qualquer direção). Null quando nada foi calculado.
   */
  vedacoes: { pressao: number; succao: number } | null;
  pendencias: Pendencia[];
  avisos: string[];
};

/** A pendência que o galpão dá para a < b (`problemasDoGalpao`): campo `a`, frase da regra a ≥ b. */
const ehPendenciaAMenorQueB = (p: Pendencia) => p.alvo === "a" && p.mensagem.includes("a ≥ b");

/** Motivo do método que também vira aviso: θ fora da tabela com h dentro do campo (spec §6, decisão do dono 3). */
const motivoViraAviso = (m: Metodo) => m.tipo === "galpao" && m.motivo.startsWith("θ fora da Tab.");

function juntar(destino: string[], novos: string[]) {
  for (const a of novos) if (!destino.includes(a)) destino.push(a);
}

export function calcularCoberturaIsolada(e: EntradaCobertura): ResultadoCobertura {
  const entradaGalpao = paraGalpao(e);
  const g = geometriaGalpao(entradaGalpao);
  const metodo = metodoDaCobertura(e);

  const problemas = problemasDaCobertura(e);
  if (problemas.length > 0) {
    return {
      metodo,
      geometria: g,
      q: null,
      galpao: null,
      tabelas: null,
      atrito: [],
      abas: [],
      vedacoes: null,
      pendencias: problemas.map((p) => ({
        codigo: "entrada_incompleta",
        mensagem: p.mensagem,
        alvo: String(p.caminho[0] ?? ""),
      })),
      avisos: [],
    };
  }

  const q = {} as Record<Direcao, { estrutura: FaixaQ; vedacao: FaixaQ }>;
  for (const d of DIRECOES) {
    q[d] = { estrutura: qEstrutura(e, d, "topo", [], g.h, g.H).cobertura, vedacao: qVedacao(e, d, g.H) };
  }

  const pendencias: Pendencia[] = [];
  const avisos: string[] = [];
  juntar(avisos, metodo.avisos);
  if (motivoViraAviso(metodo)) juntar(avisos, [metodo.motivo]);

  let galpao: ResultadoGalpao | null = null;
  let tabelas: ResultadoCobertura["tabelas"] = null;
  if (metodo.tipo === "galpao") {
    const bruto = calcularGalpao(entradaGalpao, { semParedes: true });
    // Só `casos` guarda o rótulo; pórticos, terças e envoltória apontam o caso pelo `id`.
    galpao = {
      ...bruto,
      casos: bruto.casos.map((c) => ({
        ...c,
        rotuloCpi: c.cpi > 0 ? ROTULO_CPI_OBSTRUCAO_SOTAVENTO : ROTULO_CPI_OBSTRUCAO_BARLAVENTO,
      })),
    };
    const aMenorQueB = galpao.pendencias.some(ehPendenciaAMenorQueB);
    pendencias.push(...galpao.pendencias.filter((p) => !ehPendenciaAMenorQueB(p)));
    if (aMenorQueB) pendencias.push({ codigo: "entrada_incompleta", mensagem: PENDENCIA_A_MENOR_QUE_B, alvo: "a" });
    juntar(avisos, galpao.avisos);
  } else {
    const { casos, avisos: avisosTabela } = casosTabela(e, g);
    const porticos = porticosTabela(casos, e);
    tabelas = { casos, porticos, envoltoria: envoltoriaTabela(porticos), tercas: tercasTabela(casos, e, g) };
    juntar(avisos, avisosTabela);
  }

  const nPorticos = posicoesDosPorticos(e.a, e.espacamentoPorticos).length;
  const atrito = ([0, 180] as const).map((direcao) => {
    const qd = q[direcao].estrutura.q;
    return { direcao, q: qd, nPorticos, ...atrito722(qd, e.a, e.b, nPorticos) };
  });

  const qPorDirecao = Object.fromEntries(DIRECOES.map((d) => [d, q[d].estrutura.q])) as Record<Direcao, number>;
  const listaAbas = abas(e, qPorDirecao);

  juntar(avisos, [AVISO_COLUNAS, AVISO_PLACAS_RETICULADOS]);
  if (listaAbas.length > 0) juntar(avisos, [AVISO_ABAS]);

  return {
    metodo,
    geometria: g,
    q,
    galpao,
    tabelas,
    atrito,
    abas: listaAbas,
    vedacoes: vedacoes(Math.max(...DIRECOES.map((d) => q[d].vedacao.q))),
    pendencias,
    avisos,
  };
}
