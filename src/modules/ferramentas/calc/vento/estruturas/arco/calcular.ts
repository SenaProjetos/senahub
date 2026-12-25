/**
 * Motor do vento em cobertura em arco (NBR 6123:2023, 6.2.3 e, no aberto, a extensão de 7.2; spec do arco §4 a §6): junta
 * geometria, q, casos da cobertura (Tab. 15 a 17), paredes do galpão (fechado), pórticos, nós, terças, telhas, atrito e
 * abas num resultado só. Puro: não lê o banco nem a tela, e não muda a entrada.
 *
 * - Fechado: cobertura + paredes (`paredesDoArco`, Tab. 6 e cpi de 6.3.2) + atrito de 6.1.5 + terças de fechamento. O
 *   pórtico junta as seis cordas e as duas colunas do caso de mesmo `id`.
 * - Aberto: só a cobertura, com cpi +0,8 e −0,3 e o caso para baixo; atrito de 7.2.2 repartido pela largura de influência,
 *   abas de 7.2.5 e telhas pelo maior entre ±2,0 (7.2.6) e a ação local da Tab. 17 com o cpi.
 *
 * q no topo, z = h + f (D8): estrutura com a classe escolhida (panos, pórticos, atrito, abas); telhas e terças com a classe A
 * (`qVedacao`). Entrada com problema (`problemasDoArco`) devolve só pendências: nada é calculado. A pendência da aprovação
 * das leituras é de quem exporta (`pendenciaDasLeituras`), como no galpão.
 */

import type { Pendencia } from "../../pendencias";
import { DIRECOES, type Direcao } from "../../tipos";
import { AVISO_ABAS, AVISO_COLUNAS, type AtritoCobertura } from "../cobertura-isolada/calcular";
import { abas, type AbaDaDirecao } from "../cobertura-isolada/complementos";
import type { AtritoDaDirecao } from "../galpao/atrito";
import { avisosSemLeituras } from "../galpao/leituras";
import { envoltoriaDasBarras, posicoesDosPorticos, type CargaBarra, type PosicaoPortico } from "../galpao/porticos";
import { juntarLeituras, type Leitura } from "../leituras";
import { qEstrutura, qVedacao } from "../q";
import type { FaixaQ } from "../tipos";
import { fmtSinal } from "../unidades";
import { casosDaCobertura, type CasoArco } from "./casos";
import { atritoDoAberto, telhasDoArco, type TelhasArco } from "./complementos";
import type { EntradaArco } from "./entrada";
import { geometriaArco, type GeometriaArco } from "./geometria";
import { geometriaDasColunas, paredesDoArco } from "./paredes";
import { envoltoriaArco, gruposDePorticosArco, nosDoArco, type CargaArco, type NoArco } from "./porticos";
import { problemasDoArco } from "./regras";
import { leituraCampoEnsaios } from "./tabelas";
import { tercasDoArco, type TercaArco } from "./tercas";

/** Aviso fixo nas duas condições (spec §4.3). */
export const AVISO_ORIENTACAO_623 =
  "Os coeficientes de 6.2.3 são orientação de projeto: edificações grandes ou fora da forma simples pedem estudo especial (6.2.3)";
/** Aviso fixo (D13). */
export const AVISO_SECAO_CIRCULAR =
  "Só a seção circular está na norma: arco parabólico, ogival ou de outra forma fica fora deste cálculo";
/** Aviso fixo (D14). */
export const AVISO_TAB18_A_20 =
  "Tabelas 18 a 20 (escoamento turbulento) e as faixas da Fig. 8 não entram neste cálculo";
/** Aviso fixo do aberto (D1, D2), com caso para baixo. */
export const AVISO_CASOS_INDEPENDENTES =
  "Cada caso (cpi +0,8, cpi −0,3 e o caso para baixo) é independente: os casos não se somam, e a envoltória sai só nos esforços";
/** O mesmo aviso quando não há caso para baixo (opção `nenhum`, ou Tab. 25 fora do campo, com a pendência). */
export const AVISO_CASOS_INDEPENDENTES_SEM_BAIXO =
  "Cada caso (cpi +0,8 e cpi −0,3) é independente: os casos não se somam, e a envoltória sai só nos esforços";

/** Pendência de um caso da cobertura do fechado sem o caso de paredes de mesmo id (o pórtico ficaria sem colunas). */
export const pendenciaSemColunas = (id: string): Pendencia => ({
  codigo: "entrada_incompleta",
  alvo: "cpi",
  mensagem:
    `A cobertura no caso “${casoEmPalavras(id)}” não tem o caso das paredes com a mesma pressão interna: o pórtico ficaria ` +
    "sem as colunas. Confira a condição de permeabilidade; se a condição estiver certa, avise o suporte.",
});

/** O id `${direção}|${cpi}` do caso (ex.: "90|-0.3") em palavras, como no título do caso: "Vento a 90°, cpi −0,3". */
function casoEmPalavras(id: string): string {
  const [direcao, cpiTexto] = id.split("|");
  const cpi = Number(cpiTexto);
  if (!direcao || cpiTexto === undefined || !Number.isFinite(cpi)) return id;
  const casas = Number.isInteger(Math.round(cpi * 1000) / 100) ? 1 : 2;
  const valor = Math.abs(cpi) < 1e-9 ? "0" : `${cpi > 0 ? "+" : ""}${fmtSinal(cpi, casas)}`;
  return `Vento a ${direcao}°, cpi ${valor}`;
}

/** Fechado: uma pendência por caso da cobertura sem o caso de paredes de mesmo id. */
export function pendenciasDasColunas(idsCobertura: string[], idsParedes: string[]): Pendencia[] {
  return idsCobertura.filter((id) => !idsParedes.includes(id)).map(pendenciaSemColunas);
}

/** Um grupo de pórticos de mesma carga: as seis cordas e, no fechado, as duas colunas (do caso de mesmo id). */
export type GrupoPorticoArco = { porticos: number[]; largura: number; cargas: CargaArco[]; colunas: CargaBarra[] };

/** Atrito: 6.1.5 do galpão no fechado (decisão 6), 7.2.2 repartido por pórtico no aberto (D11). */
export type AtritoArco =
  | { metodo: "6.1.5"; direcoes: AtritoDaDirecao[] }
  | { metodo: "7.2.2"; direcoes: AtritoCobertura[] };

export type ResultadoArco = {
  condicao: EntradaArco["condicao"];
  geometria: GeometriaArco;
  /** q no topo (z = h + f) por direção; `null` quando a entrada tem problema e nada foi calculado. */
  q: Record<Direcao, { estrutura: FaixaQ; vedacao: FaixaQ }> | null;
  casos: CasoArco[];
  /** Só no fechado. */
  paredes: ReturnType<typeof paredesDoArco> | null;
  /** Um item por caso (na ordem de `casos`), com os grupos de pórticos de mesma carga. */
  porticos: { caso: string; grupos: GrupoPorticoArco[] }[];
  /** Maior e menor kN/m por corda e, no fechado, por coluna, entre todos os casos e pórticos. */
  envoltoria: { cordas: ReturnType<typeof envoltoriaArco>; colunas: ReturnType<typeof envoltoriaDasBarras> };
  /** Forças nos nós das terças do primeiro pórtico de cada grupo; `grupo` é o índice em `porticos[caso].grupos`. */
  nos: { caso: string; grupo: number; nos: NoArco[] }[];
  tercas: TercaArco[];
  /** Null quando nada foi calculado. */
  telhas: TelhasArco | null;
  atrito: AtritoArco | null;
  /** Só no aberto. */
  abas: AbaDaDirecao[];
  leituras: Leitura[];
  pendencias: Pendencia[];
  avisos: string[];
};

function juntar<T>(destino: T[], novos: T[], igual: (a: T, b: T) => boolean = (a, b) => a === b) {
  for (const n of novos) if (!destino.some((d) => igual(d, n))) destino.push(n);
}

/**
 * Grupos de pórticos de um caso: os pórticos com a mesma carga nas cordas (e a mesma largura) e nas colunas. É o cruzamento
 * dos grupos das cordas (`gruposDePorticosArco`) com os das colunas (`paredes.colunas`).
 */
function gruposDoCaso(
  caso: CasoArco,
  posicoes: PosicaoPortico[],
  g: GeometriaArco,
  colunas: { porticos: number[]; cargas: CargaBarra[] }[],
): GrupoPorticoArco[] {
  const cordas = gruposDePorticosArco(caso, posicoes, g);
  const indice = (gs: { porticos: number[] }[], i: number) => gs.findIndex((x) => x.porticos.includes(i));
  const grupos = new Map<string, GrupoPorticoArco>();
  posicoes.forEach((_, i) => {
    const ia = indice(cordas, i);
    const ic = indice(colunas, i);
    const chave = `${ia}|${ic}`;
    const existente = grupos.get(chave);
    if (existente) {
      existente.porticos.push(i);
      return;
    }
    const corda = cordas[ia]!;
    grupos.set(chave, { porticos: [i], largura: corda.largura, cargas: corda.cargas, colunas: colunas[ic]?.cargas ?? [] });
  });
  return [...grupos.values()];
}

function vazio(e: EntradaArco, g: GeometriaArco, pendencias: Pendencia[]): ResultadoArco {
  return {
    condicao: e.condicao,
    geometria: g,
    q: null,
    casos: [],
    paredes: null,
    porticos: [],
    envoltoria: { cordas: [], colunas: [] },
    nos: [],
    tercas: [],
    telhas: null,
    atrito: null,
    abas: [],
    leituras: [],
    pendencias,
    avisos: [],
  };
}

export function calcularArco(e: EntradaArco): ResultadoArco {
  const g = geometriaArco(e.a, e.b, e.h, e.f);
  const problemas = problemasDoArco(e);
  if (problemas.length > 0) {
    return vazio(
      e,
      g,
      problemas.map((p) => ({ codigo: "entrada_incompleta", mensagem: p.mensagem, alvo: String(p.caminho[0] ?? "") })),
    );
  }

  const aberto = e.condicao === "aberto";
  const q = {} as Record<Direcao, { estrutura: FaixaQ; vedacao: FaixaQ }>;
  for (const d of DIRECOES) {
    q[d] = { estrutura: qEstrutura(e, d, "topo", [], g.h, g.H).cobertura, vedacao: qVedacao(e, d, g.H) };
  }

  const cobertura = casosDaCobertura(e, g);
  const paredes = aberto ? null : paredesDoArco(e, g);
  const posicoes = posicoesDosPorticos(e.a, e.espacamentoPorticos);

  const porticos = cobertura.casos.map((c) => ({
    caso: c.id,
    grupos: gruposDoCaso(c, posicoes, g, paredes?.colunas.find((x) => x.caso === c.id)?.grupos ?? []),
  }));
  const nos = porticos.flatMap((p) =>
    p.grupos.map((grupo, i) => ({ caso: p.caso, grupo: i, nos: nosDoArco(grupo.cargas, g, e.tercasCobertura) })),
  );

  const atrito: AtritoArco = paredes
    ? { metodo: "6.1.5", direcoes: paredes.atrito }
    : {
        metodo: "7.2.2",
        direcoes: atritoDoAberto({ 0: q[0].estrutura.q, 180: q[180].estrutura.q }, e.a, e.b, posicoes),
      };

  const listaAbas = aberto
    ? abas(e, Object.fromEntries(DIRECOES.map((d) => [d, q[d].estrutura.q])) as Record<Direcao, number>)
    : [];

  const leituras = juntarLeituras(leituraCampoEnsaios(e.a, e.b), cobertura.leituras, paredes?.leituras ?? []);

  const pendencias: Pendencia[] = [];
  juntar(pendencias, [...cobertura.pendencias, ...(paredes?.pendencias ?? [])], (a, b) => a.mensagem === b.mensagem);
  if (paredes) {
    const idsParedes = paredes.colunas.map((c) => c.caso);
    juntar(pendencias, pendenciasDasColunas(cobertura.casos.map((c) => c.id), idsParedes), (a, b) => a.mensagem === b.mensagem);
  }

  const avisos: string[] = [];
  juntar(avisos, [AVISO_ORIENTACAO_623, AVISO_SECAO_CIRCULAR, AVISO_TAB18_A_20]);
  if (aberto) {
    const comBaixo = cobertura.casos.some((c) => c.tipo === "para_baixo");
    juntar(avisos, [AVISO_COLUNAS, comBaixo ? AVISO_CASOS_INDEPENDENTES : AVISO_CASOS_INDEPENDENTES_SEM_BAIXO]);
  }
  if (listaAbas.length > 0) juntar(avisos, [AVISO_ABAS]);
  juntar(avisos, cobertura.avisos);
  if (paredes) juntar(avisos, avisosSemLeituras(paredes.avisos, leituras));

  return {
    condicao: e.condicao,
    geometria: g,
    q,
    casos: cobertura.casos,
    paredes,
    porticos,
    envoltoria: {
      cordas: envoltoriaArco(cobertura.casos, posicoes, g),
      colunas: paredes ? envoltoriaDasBarras(paredes.casos, posicoes, geometriaDasColunas(e), "duas_aguas") : [],
    },
    nos,
    tercas: tercasDoArco(cobertura.casos, g, e),
    telhas: telhasDoArco(cobertura.casos, aberto, Math.max(...DIRECOES.map((d) => q[d].vedacao.q))),
    atrito,
    abas: listaAbas,
    leituras,
    pendencias,
    avisos,
  };
}
