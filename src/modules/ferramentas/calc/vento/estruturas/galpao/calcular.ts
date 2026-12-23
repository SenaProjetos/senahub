/**
 * Motor do vento em galpão (NBR 6123:2023): junta geometria, q, zonas, casos de carga (direção × cpi), pórticos por
 * grupo, nós, terças, ações locais e atrito num resultado só. Puro: não lê o banco nem a tela, e não muda a entrada.
 *
 * Opção `semParedes` (cobertura isolada fora das Tabelas 24/25, calculada como edificação sem paredes, 7.2.1): os casos
 * ficam só com as zonas e as ações locais das águas, então pórticos, envoltória e nós ficam sem colunas; as terças de
 * fechamento e o atrito de 6.1.5 saem (a cobertura isolada tem o seu, 7.2.2). Sem a opção, nada muda.
 *
 * Entrada com problema (`problemasDoGalpao`) devolve só pendências: nada é calculado. Pendências e avisos de todas as
 * etapas voltam juntos, sem repetir a mesma frase. Toda pendência bloqueia a memória e o DXF (quem exporta confere).
 */

import type { Pendencia } from "../../pendencias";
import { DIRECOES, type Direcao } from "../../tipos";
import { qEstrutura, qVedacao } from "../q";
import type { FaixaQ } from "../tipos";
import { atrito, type AtritoDaDirecao } from "./atrito";
import { casosDeCarga, type CasoCarga } from "./casos";
import type { EntradaGalpao, GeometriaGalpao } from "./entrada";
import { alturaDeReferencia, geometriaGalpao } from "./geometria";
import {
  envoltoriaDasBarras,
  gruposDePorticos,
  nosDoPortico,
  posicoesDosPorticos,
  type NoDoPortico,
} from "./porticos";
import { problemasDoGalpao } from "./regras";
import { tercasDaCobertura, tercasDoFechamento } from "./tercas";
import { zonasDiagonaisUmaAgua } from "./zonas";

export type ResultadoGalpao = {
  geometria: GeometriaGalpao;
  /** Calculado sem paredes (opção de `calcularGalpao`): só as águas, sem colunas, terças de fechamento e atrito. */
  semParedes: boolean;
  /** q da vedação (classe A em z = H) por direção; `null` quando a entrada tem problema e nada foi calculado. */
  qVedacao: Record<Direcao, FaixaQ> | null;
  casos: CasoCarga[];
  /** Um item por caso, com os grupos de pórticos de mesma carga. */
  porticos: { caso: string; grupos: ReturnType<typeof gruposDePorticos> }[];
  /** Maior e menor kN/m por barra entre todos os casos e pórticos. */
  envoltoria: ReturnType<typeof envoltoriaDasBarras>;
  /** Forças nos nós do primeiro pórtico de cada grupo; `grupo` é o índice (base 0) em `porticos[caso].grupos`. */
  nos: { caso: string; grupo: number; nos: NoDoPortico[] }[];
  tercasCobertura: ReturnType<typeof tercasDaCobertura>;
  tercasFechamento: ReturnType<typeof tercasDoFechamento>;
  /** Ce das direções de 45° da uma água; null nas outras coberturas. */
  diagonais: ReturnType<typeof zonasDiagonaisUmaAgua> | null;
  /** Atrito das quatro direções, cada uma com o q da estrutura (classe escolhida, z = H) da sua direção. */
  atrito: AtritoDaDirecao[];
  pendencias: Pendencia[];
  avisos: string[];
};

const vazio = (geometria: GeometriaGalpao, semParedes: boolean, pendencias: Pendencia[]): ResultadoGalpao => ({
  geometria,
  semParedes,
  qVedacao: null,
  casos: [],
  porticos: [],
  envoltoria: [],
  nos: [],
  tercasCobertura: [],
  tercasFechamento: [],
  diagonais: null,
  atrito: [],
  pendencias,
  avisos: [],
});

/** Uma água: as direções de ±45° da Tabela 8 saem só como Ce (spec 5.2), fora dos casos e das envoltórias. */
export const AVISO_DIAGONAIS_UMA_AGUA =
  "Direções de ±45° (Tab. 8): Ce na tabela, fora dos casos, pórticos e terças — confira";

const MENSAGEM_SEM_CASOS =
  "Nenhum caso de carga pôde ser calculado com a pressão interna escolhida. Confira a condição de permeabilidade.";

export type OpcoesGalpao = { semParedes?: boolean };

/** Superfície das águas (a cobertura): o que fica com `semParedes`. */
const ehAgua = (s: string) => s === "agua_1" || s === "agua_2";

export function calcularGalpao(entrada: EntradaGalpao, opcoes: OpcoesGalpao = {}): ResultadoGalpao {
  const semParedes = opcoes.semParedes === true;
  // Só o schema Zod preenche a platibanda; numa chamada direta ela pode faltar, e isso não é erro da pessoa.
  const e: EntradaGalpao = { ...entrada, platibanda: entrada.platibanda ?? 0 };
  const g = geometriaGalpao(e);

  const problemas = problemasDoGalpao(e);
  if (problemas.length > 0) {
    return vazio(
      g,
      semParedes,
      problemas.map((p) => ({ codigo: "entrada_incompleta", mensagem: p.mensagem, alvo: String(p.caminho[0] ?? "") })),
    );
  }

  const calculados = casosDeCarga(e, g);
  const { pendencias, avisos } = calculados;
  // Sem paredes: o corte é um só, aqui. Pórticos, envoltória, nós e terças leem as zonas dos casos.
  const casos = semParedes
    ? calculados.casos.map((c) => ({
        ...c,
        zonas: c.zonas.filter((z) => ehAgua(z.superficie)),
        locais: c.locais.filter((l) => ehAgua(l.superficie)),
      }))
    : calculados.casos;
  // Só quando nada mais explica o vazio: com outra pendência, a dica sobre a permeabilidade pode enganar.
  if (casos.length === 0 && pendencias.length === 0) {
    pendencias.push({ codigo: "entrada_incompleta", mensagem: MENSAGEM_SEM_CASOS, alvo: "cpi" });
  }

  const posicoes = posicoesDosPorticos(e.a, e.espacamentoPorticos);
  const porticos = casos.map((c) => ({ caso: c.id, grupos: gruposDePorticos(c, posicoes, g, e.cobertura) }));
  const nos = porticos.flatMap((p) =>
    p.grupos.map((grupo, i) => ({
      caso: p.caso,
      grupo: i,
      nos: nosDoPortico(grupo.cargas, g, e.tercasCobertura, e.tercasFechamento),
    })),
  );

  // Altura de referência do q da cobertura (a mesma regra dos casos: `alturaDeReferencia`).
  const hq = alturaDeReferencia(g, e.cobertura).cobertura;
  const qDaVedacao = {} as Record<Direcao, FaixaQ>;
  const atritos: AtritoDaDirecao[] = [];
  for (const d of DIRECOES) {
    qDaVedacao[d] = qVedacao(e, d, hq);
    // Atrito: q da estrutura principal na cobertura (classe escolhida, z = hq), é o q do memorial (6,86 kN a 0°).
    const qAtrito = qEstrutura(e, d, "topo", [], g.h, hq).cobertura.q;
    if (!semParedes) atritos.push(...atrito(g, qAtrito, e.ct, e.cobertura, [d]));
  }

  const diagonais = e.cobertura === "uma_agua" ? zonasDiagonaisUmaAgua(g) : null;
  if (diagonais && diagonais.length > 0 && !avisos.includes(AVISO_DIAGONAIS_UMA_AGUA)) avisos.push(AVISO_DIAGONAIS_UMA_AGUA);

  return {
    geometria: g,
    semParedes,
    qVedacao: qDaVedacao,
    casos,
    porticos,
    envoltoria: envoltoriaDasBarras(casos, posicoes, g, e.cobertura),
    nos,
    tercasCobertura: tercasDaCobertura(casos, g, e.tercasCobertura),
    tercasFechamento: semParedes ? [] : tercasDoFechamento(casos, g, e.tercasFechamento),
    diagonais,
    atrito: atritos,
    pendencias,
    avisos,
  };
}
