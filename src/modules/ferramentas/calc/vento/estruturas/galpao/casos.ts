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
};

const EPS = 1e-9;

/** Zona de parede ou de empena (as demais são cobertura). */
const ehParede = (z: Zona) => z.superficie.startsWith("parede") || z.superficie.startsWith("empena");

/**
 * Pedaços de uma zona de parede, um por faixa de altura que ela atravessa: o `ret.v` recortado e o q da faixa. A última
 * faixa vai até o topo da zona (a parede alta da uma água passa do h). Pedaço sem altura sai. A zona de empena mantém a
 * marca `recorteTelhado`, para a área continuar recortada pelo perfil do oitão.
 */
function pedacosDaParede(z: Zona, faixas: FaixaQ[]): { zona: Zona; q: number }[] {
  const saida: { zona: Zona; q: number }[] = [];
  faixas.forEach((f, i) => {
    const v0 = Math.max(z.ret.v0, f.z0);
    const v1 = i === faixas.length - 1 ? z.ret.v1 : Math.min(z.ret.v1, f.z1);
    if (v1 - v0 <= EPS) return;
    saida.push({ zona: { ...z, ret: { ...z.ret, v0, v1 } }, q: f.q });
  });
  return saida;
}

export function casosDeCarga(
  e: EntradaGalpao,
  g: GeometriaGalpao,
): { casos: CasoCarga[]; pendencias: Pendencia[]; avisos: string[] } {
  const casos: CasoCarga[] = [];
  const pendencias: Pendencia[] = [];
  const avisos: string[] = [];
  const juntar = (ps: Pendencia[], as: string[]) => {
    for (const p of ps) if (!pendencias.some((x) => x.mensagem === p.mensagem)) pendencias.push(p);
    for (const a of as) if (!avisos.includes(a)) avisos.push(a);
  };

  // Altura de referência do q: o ponto mais alto (H); na calha, o beiral h. Paredes da uma água: até H (o lado alto).
  const hq = e.cobertura === "calha_central" ? g.h : g.H;
  const hParedes = e.cobertura === "uma_agua" ? g.H : g.h;

  for (const d of DIRECOES) {
    const z = zonasDaDirecao(g, e.cobertura, d, e.altaTurbulencia);
    const l = acoesLocais(g, e.cobertura, d);
    juntar(z.pendencias, z.avisos);
    juntar(l.pendencias, l.avisos);

    const q = qEstrutura(e, d, e.modoQ, e.cortes, hParedes, hq);
    const zonasQ: { zona: Zona; q: number }[] = z.zonas.flatMap((zona) =>
      ehParede(zona) ? pedacosDaParede(zona, q.paredes) : [{ zona, q: q.cobertura.q }],
    );
    const qLocal = qVedacao(e, d, hq).q;

    for (const c of casosDeCpi(e.cpi, d)) {
      casos.push({
        id: `${d}|${c.cpi}`,
        direcao: d,
        cpi: c.cpi,
        rotuloCpi: c.rotulo,
        zonas: zonasQ.map(({ zona, q: qz }) => ({
          ...zona,
          ret: { ...zona.ret },
          q: qz,
          pressao: (zona.ce - c.cpi) * qz,
        })),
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
