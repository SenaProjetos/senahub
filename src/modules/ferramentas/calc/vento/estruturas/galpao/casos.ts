/**
 * Casos de carga do galpão (NBR 6123:2023): direção do vento × hipótese de cpi, com a pressão de cada zona e de cada
 * ação local. Puro: junta zonas (`zonas.ts`), ações locais (`locais.ts`), q (`q.ts`) e cpi (`casos.ts` de baixo).
 *
 * p = (Ce − cpi)·q, positivo = sobrepressão (4.2.4). Cada cpi é um caso independente: nunca se misturam entre zonas.
 * q das zonas: estrutura principal (paredes por faixa de altura ou no topo; cobertura em H). q das ações locais: vedação
 * (classe A em z = H). Na calha central o "topo" da cobertura é o beiral (z = h): a calha fica abaixo e a platibanda é
 * calculada à parte.
 */

import type { Pendencia } from "../../pendencias";
import { DIRECOES, type Direcao } from "../../tipos";
import { casosDeCpi } from "../casos";
import { qEstrutura, qVedacao } from "../q";
import type { FaixaQ } from "../tipos";
import type { EntradaGalpao, GeometriaGalpao } from "./entrada";
import { alturaDeReferencia } from "./geometria";
import { acoesLocais, type AcaoLocal } from "./locais";
import { zonasDaDirecao, type Zona } from "./zonas";

export type ZonaComPressao = Zona & { q: number; pressao: number };
export type LocalComPressao = AcaoLocal & { q: number; pressao: number };

export type CasoCarga = {
  /** `${direção}|${cpi}`, por exemplo "0|-0.3". */
  id: string;
  direcao: Direcao;
  cpi: number;
  rotuloCpi: string;
  zonas: ZonaComPressao[];
  locais: LocalComPressao[];
  /** q da vedação (classe A em z = H, N/m²) da direção do caso: o das ações locais e o das terças. */
  qVedacao: number;
};

const EPS = 1e-9;

/** Zona de parede ou de empena (as demais são cobertura). */
const ehParede = (z: Zona) => z.superficie.startsWith("parede") || z.superficie.startsWith("empena");

/**
 * Pedaços de uma zona de parede, um por faixa de altura que ela atravessa: o `ret.v` recortado e o q da faixa. O que
 * passa do topo da última faixa (o oitão acima do beiral h) é um pedaço à parte com o q do topo da edificação (H), o
 * mesmo da cobertura (decisão 11): nunca fica com o q do beiral. Se esse q é igual ao da última faixa (modo topo), os
 * dois viram um pedaço só. Pedaço sem altura sai. A zona de empena mantém a marca `recorteTelhado`, para a área
 * continuar recortada pelo perfil do oitão.
 */
function pedacosDaParede(z: Zona, faixas: FaixaQ[], qTopo: number): { zona: Zona; q: number }[] {
  const saida: { zona: Zona; q: number }[] = [];
  const pedaco = (v0: number, v1: number, q: number) => {
    if (v1 - v0 > EPS) saida.push({ zona: { ...z, ret: { ...z.ret, v0, v1 } }, q });
  };
  for (const f of faixas) pedaco(Math.max(z.ret.v0, f.z0), Math.min(z.ret.v1, f.z1), f.q);
  const ultima = faixas[faixas.length - 1]!;
  if (z.ret.v1 - ultima.z1 > EPS) {
    if (Math.abs(ultima.q - qTopo) < EPS && saida.length > 0) saida[saida.length - 1]!.zona.ret.v1 = z.ret.v1;
    else pedaco(Math.max(z.ret.v0, ultima.z1), z.ret.v1, qTopo);
  }
  return saida;
}

/** cpi no identificador do caso: precisão fixa, sem resto de ponto flutuante (vira nome de camada no DXF). */
export const cpiNoId = (cpi: number) => String(Number(cpi.toFixed(3)));

export function casosDeCarga(
  e: EntradaGalpao,
  g: GeometriaGalpao,
  /** Sem paredes (cobertura isolada): só as zonas e as ações locais das águas; a Tabela 6 nem é lida. */
  semParedes = false,
  /**
   * Só paredes (arco fechado, que calcula a cobertura pelas Tabelas 15 a 17): só as zonas e as ações locais de parede e
   * empena; as Tabelas 7, 8 e 9 nem são lidas. O contrário de `semParedes`.
   */
  soParedes = false,
): { casos: CasoCarga[]; pendencias: Pendencia[]; avisos: string[] } {
  const casos: CasoCarga[] = [];
  const pendencias: Pendencia[] = [];
  const avisos: string[] = [];
  const juntar = (ps: Pendencia[], as: string[]) => {
    for (const p of ps) if (!pendencias.some((x) => x.mensagem === p.mensagem)) pendencias.push(p);
    for (const a of as) if (!avisos.includes(a)) avisos.push(a);
  };

  // Alturas de referência do q (a regra está em `alturaDeReferencia`).
  const { cobertura: hq, paredes: hParedes } = alturaDeReferencia(g, e.cobertura);

  for (const d of DIRECOES) {
    const z = zonasDaDirecao(g, e.cobertura, d, e.altaTurbulencia, semParedes, soParedes);
    const l = acoesLocais(g, e.cobertura, d, semParedes, soParedes);
    juntar(z.pendencias, z.avisos);
    juntar(l.pendencias, l.avisos);

    const q = qEstrutura(e, d, e.modoQ, e.cortes, hParedes, hq);
    const zonasQ: { zona: Zona; q: number }[] = z.zonas.flatMap((zona) =>
      ehParede(zona) ? pedacosDaParede(zona, q.paredes, q.cobertura.q) : [{ zona, q: q.cobertura.q }],
    );
    const qLocal = qVedacao(e, d, hq).q;

    for (const c of casosDeCpi(e.cpi, d)) {
      casos.push({
        id: `${d}|${cpiNoId(c.cpi)}`,
        direcao: d,
        cpi: c.cpi,
        rotuloCpi: c.rotulo,
        zonas: zonasQ.map(({ zona, q: qz }) => ({
          ...zona,
          ret: { ...zona.ret },
          q: qz,
          pressao: (zona.ce - c.cpi) * qz,
        })),
        qVedacao: qLocal,
        locais: l.acoes.map((a) => ({
          ...a,
          rets: a.rets.map((r) => ({ ...r })),
          q: qLocal,
          pressao: (a.cpe - c.cpi) * qLocal,
        })),
      });
    }
  }
  return { casos, pendencias, avisos };
}
