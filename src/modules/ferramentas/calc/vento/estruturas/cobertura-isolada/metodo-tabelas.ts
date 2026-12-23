/**
 * Método 1 da cobertura isolada (NBR 6123:2023, 7.2.1, Tabelas 24 e 25): panos, pórticos e terças. Puro.
 *
 * Só 90° e 270° (perpendiculares à geratriz) usam as tabelas; 0° e 180° só têm atrito (7.2.2, fora daqui). Cada direção ×
 * carregamento é um caso independente, sem cpi (os coeficientes já englobam as duas faces). Sinal das tabelas: positivo =
 * ↓ comprime a cobertura, negativo = ↑ levanta (`sentido`).
 *
 * Eixos do galpão: Y ao longo de b. Na uma água o beiral alto fica em y = 0; em 90° (vento +Y) o vento entra por y = 0
 * (vindo do lado alto), em 270° por y = b (do lado baixo). Na duas águas, `agua_1` é y < b/2 e `agua_2` y > b/2; a de
 * barlavento é `agua_1` em 90° e `agua_2` em 270°. A uma água só tem `agua_1`, como no galpão.
 *
 * Medidas: `v0`/`v1` dos panos e `posicao` das terças são em PLANTA, ao longo de b (y global, 0 a b). A distância entre
 * terças (`e.tercas`) é ao longo da ÁGUA (comprimento inclinado); em planta cada passo vale tercas·cosθ.
 *
 * q (no topo, z = H): panos e pórticos com o q da estrutura (classe escolhida); terças com o da vedação (classe A, 0,92·S3
 * opcional).
 */

import type { GeometriaGalpao } from "../galpao/entrada";
import { posicoesDosPorticos } from "../galpao/porticos";
import { qEstrutura, qVedacao } from "../q";
import type { EntradaCobertura } from "./entrada";
import { AVISO_TAB24_CARREG2_NULO, tab24, tab25, type Carregamento } from "./tabelas";

export type AguaTabela = "agua_1" | "agua_2";

/** Pano uniforme entre `v0` e `v1` (m, em planta ao longo de b); `pressao` = cp·q em N/m², com sinal. */
export type PanoTabela = { agua: AguaTabela; v0: number; v1: number; cp: number; pressao: number };

/**
 * Um caso do método 1. `q` é o da estrutura (N/m²). `bordas` traz o cp de cada água nas suas bordas: na uma água, os dois
 * valores da Tab. 24 (barlavento = a borda por onde o vento entra); na duas águas, o cp uniforme da água nos dois campos.
 */
export type CasoTabela = {
  id: string;
  direcao: 90 | 270;
  carregamento: Carregamento;
  q: number;
  panos: PanoTabela[];
  bordas: { agua: AguaTabela; barlavento: number; sotavento: number }[];
};

/** kN/m nas pontas da barra (`inicio` no apoio da coluna: y = 0 para `agua_1`, y = b para `agua_2`); na duas águas, inicio = fim. */
export type CargaAguaTabela = { barra: AguaTabela; inicio: number; fim: number };

export type GrupoTabela = { porticos: number[]; largura: number; cargas: CargaAguaTabela[] };

export type TercaTabela = {
  /** Posição em planta (m, y global de 0 a b). */
  posicao: number;
  /** Maior carga ↓ (kN/m, ≥ 0) e maior ↑ (kN/m, ≤ 0) entre os casos. */
  baixo: number;
  cima: number;
  /** Id do caso que dá cada extremo; "" quando nenhum caso tem carga nesse sentido. */
  governa: { baixo: string; cima: string };
};

const EPS = 1e-9;
const RAD = Math.PI / 180;
const DIRECOES_TABELA = [90, 270] as const;
const CARREGAMENTOS: Carregamento[] = [1, 2];

/** Tira o −0 (a Tab. 24 dá −0 em tgθ = 0). */
const semMenosZero = (n: number) => n + 0;

/** cp com sinal no ponto y (planta) de um caso: linear entre as bordas na uma água, uniforme por água na duas águas. */
function cpEm(caso: CasoTabela, b: number, y: number): number[] {
  if (caso.bordas.length === 1) {
    const { barlavento, sotavento } = caso.bordas[0]!;
    const t = caso.direcao === 90 ? y / b : 1 - y / b;
    return [semMenosZero(barlavento + (sotavento - barlavento) * t)];
  }
  // Duas águas: na cumeeira (y = b/2) valem as duas.
  const saida: number[] = [];
  for (const borda of caso.bordas) {
    const naAgua = borda.agua === "agua_1" ? y <= b / 2 + EPS : y >= b / 2 - EPS;
    if (naAgua) saida.push(borda.barlavento);
  }
  return saida;
}

/** Cortes em planta de uma água de projeção `vao`, nas terças a cada `tercas` ao longo da água (a borda final sempre entra). */
function cortesNasTercas(vao: number, tercas: number, theta: number): number[] {
  const passo = tercas * Math.cos(theta * RAD);
  const cortes = [0];
  if (passo > 0 && Number.isFinite(passo)) {
    for (let k = 1; k * passo < vao - EPS; k++) cortes.push(k * passo);
  }
  cortes.push(vao);
  return cortes;
}

/**
 * Casos do método 1: 90° e 270° × carregamentos 1 e 2. Na uma água, os panos são as faixas entre terças, cada uma com o cp
 * do meio dela (sem terça dentro da água, um pano só, com o valor médio). Carregamento nulo da Tab. 24 (tgθ ≥ 0,3) não
 * vira caso e dá `AVISO_TAB24_CARREG2_NULO` uma vez. Fora do campo das tabelas o caso também não sai (o método é outro).
 */
export function casosTabela(e: EntradaCobertura, g: GeometriaGalpao): { casos: CasoTabela[]; avisos: string[] } {
  const tg = Math.tan(Math.abs(g.theta) * RAD);
  const casos: CasoTabela[] = [];
  const avisos: string[] = [];

  for (const direcao of DIRECOES_TABELA) {
    const q = qEstrutura(e, direcao, "topo", [], g.h, g.H).cobertura.q;
    for (const carregamento of CARREGAMENTOS) {
      const id = `${direcao}|C${carregamento}`;
      if (e.cobertura === "uma_agua") {
        const t = tab24(tg, carregamento, direcao === 90 ? "alto" : "baixo");
        if (!t) {
          if (carregamento === 2 && tg <= 0.7 + EPS && !avisos.includes(AVISO_TAB24_CARREG2_NULO)) {
            avisos.push(AVISO_TAB24_CARREG2_NULO);
          }
          continue;
        }
        const bordas = [{ agua: "agua_1" as const, barlavento: semMenosZero(t.barlavento), sotavento: semMenosZero(t.sotavento) }];
        const caso: CasoTabela = { id, direcao, carregamento, q, panos: [], bordas };
        const cortes = cortesNasTercas(g.b, e.tercas, g.theta);
        for (let i = 0; i + 1 < cortes.length; i++) {
          const v0 = cortes[i]!;
          const v1 = cortes[i + 1]!;
          const cp = cpEm(caso, g.b, (v0 + v1) / 2)[0]!;
          caso.panos.push({ agua: "agua_1", v0, v1, cp, pressao: semMenosZero(cp * q) });
        }
        casos.push(caso);
      } else {
        const t = tab25(tg, carregamento);
        if (!t) continue;
        const cpb = semMenosZero(t.cpb);
        const cps = semMenosZero(t.cps);
        const cp1 = direcao === 90 ? cpb : cps;
        const cp2 = direcao === 90 ? cps : cpb;
        casos.push({
          id,
          direcao,
          carregamento,
          q,
          panos: [
            { agua: "agua_1", v0: 0, v1: g.b / 2, cp: cp1, pressao: semMenosZero(cp1 * q) },
            { agua: "agua_2", v0: g.b / 2, v1: g.b, cp: cp2, pressao: semMenosZero(cp2 * q) },
          ],
          bordas: [
            { agua: "agua_1", barlavento: cp1, sotavento: cp1 },
            { agua: "agua_2", barlavento: cp2, sotavento: cp2 },
          ],
        });
      }
    }
  }
  return { casos, avisos };
}

/** Arredonda a 0,001 sem −0 (chave dos grupos). */
const r3 = (n: number) => (Math.round(n * 1000) / 1000 + 0).toFixed(3);

/**
 * Pórticos do método 1: cada pórtico recebe cp·q·largura de influência (`posicoesDosPorticos`) ÷ 1000, em kN/m. Na uma
 * água a barra `agua_1` tem carga trapezoidal: `inicio` = cp na borda alta (y = 0), `fim` = cp na baixa (y = b). Na duas
 * águas cada água é uniforme. Os grupos são os pórticos de mesma largura (a carga é proporcional a ela), na ordem do
 * primeiro pórtico de cada grupo; `porticos` são índices (base 0) em `posicoesDosPorticos`.
 */
export function porticosTabela(
  casos: CasoTabela[],
  e: EntradaCobertura,
): { caso: string; grupos: GrupoTabela[] }[] {
  const posicoes = posicoesDosPorticos(e.a, e.espacamentoPorticos);
  return casos.map((caso) => {
    const grupos = new Map<string, GrupoTabela>();
    posicoes.forEach((p, i) => {
      const chave = r3(p.largura);
      const existente = grupos.get(chave);
      if (existente) {
        existente.porticos.push(i);
        return;
      }
      const kNm = (cp: number) => semMenosZero((cp * caso.q * p.largura) / 1000);
      const cargas: CargaAguaTabela[] =
        caso.bordas.length === 1
          ? [{ barra: "agua_1", inicio: kNm(cpEm(caso, e.b, 0)[0]!), fim: kNm(cpEm(caso, e.b, e.b)[0]!) }]
          : caso.bordas.map((bd) => ({ barra: bd.agua, inicio: kNm(bd.barlavento), fim: kNm(bd.barlavento) }));
      grupos.set(chave, { porticos: [i], largura: p.largura, cargas });
    });
    return { caso: caso.id, grupos: [...grupos.values()] };
  });
}

/** Envoltória por barra: a maior carga ↓ (kN/m, ≥ 0) e a maior ↑ (≤ 0) entre todos os casos, grupos e pontas da barra. */
export function envoltoriaTabela(
  porticos: { caso: string; grupos: GrupoTabela[] }[],
): { barra: AguaTabela; baixo: number; cima: number }[] {
  const mapa = new Map<AguaTabela, { barra: AguaTabela; baixo: number; cima: number }>();
  for (const p of porticos) {
    for (const grupo of p.grupos) {
      for (const c of grupo.cargas) {
        const atual = mapa.get(c.barra) ?? { barra: c.barra, baixo: 0, cima: 0 };
        atual.baixo = Math.max(atual.baixo, c.inicio, c.fim);
        atual.cima = Math.min(atual.cima, c.inicio, c.fim);
        mapa.set(c.barra, atual);
      }
    }
  }
  return [...mapa.values()];
}

/**
 * Terças do método 1 (kN/m, q da vedação): em cada terça, cp com sentido na posição × q classe A × distância entre terças
 * ÷ 1000, e a envoltória dá o maior ↓ e o maior ↑. As terças ficam nos beirais e a cada `e.tercas` ao longo da água,
 * contadas do beiral; na duas águas também na cumeeira, que toma as duas águas. O ±2,0 de 7.2.6 não entra (é da telha).
 */
export function tercasTabela(casos: CasoTabela[], e: EntradaCobertura, g: GeometriaGalpao): TercaTabela[] {
  if (!(e.tercas > 0) || !Number.isFinite(e.tercas)) return [];
  const duasAguas = e.cobertura === "duas_aguas";
  const meio = cortesNasTercas(duasAguas ? g.b / 2 : g.b, e.tercas, g.theta);
  const posicoes = duasAguas ? [...meio, ...meio.slice(0, -1).map((y) => g.b - y)] : meio;
  const ys = [...new Set(posicoes.map((y) => Math.round(y * 1e9) / 1e9))].sort((m, n) => m - n);

  const qv = new Map(DIRECOES_TABELA.map((d) => [d, qVedacao(e, d, g.H).q]));
  return ys.map((posicao) => {
    const terca: TercaTabela = { posicao, baixo: 0, cima: 0, governa: { baixo: "", cima: "" } };
    for (const caso of casos) {
      for (const cp of cpEm(caso, g.b, posicao)) {
        const kNm = semMenosZero((cp * qv.get(caso.direcao)! * e.tercas) / 1000);
        if (kNm > terca.baixo) {
          terca.baixo = kNm;
          terca.governa.baixo = caso.id;
        }
        if (kNm < terca.cima) {
          terca.cima = kNm;
          terca.governa.cima = caso.id;
        }
      }
    }
    return terca;
  });
}
