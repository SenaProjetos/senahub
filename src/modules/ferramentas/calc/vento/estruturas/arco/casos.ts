/**
 * Casos de carga da cobertura em arco (NBR 6123:2023, 6.2.3 e 7.2; spec do arco §5.1 e §5.2): direção × cpi, e no aberto o
 * caso para baixo à parte. Puro: sem I/O.
 *
 * Sinais: com cpi, c = cpe − cpi e p = c·q, positivo = sobrepressão, empurra a superfície (4.2.4). No caso para baixo,
 * positivo = ↓ comprime a cobertura (a convenção da fase 2): numa abóbada os dois empurram a superfície para dentro.
 *
 * As partes dos panos são as da GEOMETRIA (`geometriaArco`): a parte 1 é a de y = 0 em qualquer direção. A Tab. 15 conta
 * a partir do barlavento, então em 90° a parte p leva o cpe da parte p da tabela e em 270° o da parte 7 − p (o mesmo vale
 * para as partes 1–3 e 4–6 do caso para baixo).
 *
 * Panos (decisão 2 do plano): retângulos parte × trecho de x. 90°/270°: um trecho de 0 a a (seis panos). 0°/180°: as
 * quatro faixas de a/4 da Tab. 16 a partir do barlavento (24 panos, o mesmo valor nas seis partes de uma faixa). A ação
 * local da Tab. 17 é só de telhas e terças, nunca de pano ou pórtico.
 *
 * q no topo, z = h + f: panos com o da estrutura (classe escolhida); `qVedacao` (classe A) é o das terças e telhas.
 */

import { fmtFixo } from "../../../../memoria";
import type { Pendencia } from "../../pendencias";
import { DIRECOES, type Direcao } from "../../tipos";
import { casosDeCpi } from "../casos";
import { tab25 } from "../cobertura-isolada/tabelas";
import { cpiNoId } from "../galpao/casos";
import { juntarLeituras, type Leitura } from "../leituras";
import { qEstrutura, qVedacao } from "../q";
import { fmtSinal } from "../unidades";
import type { EntradaArco } from "./entrada";
import type { GeometriaArco } from "./geometria";
import { faixaTab16, TAB16, tab15, type Cpe6, type Parte } from "./tabelas";

/** Pano uniforme: a parte (da geometria) entre x0 e x1 (m, ao longo de a); `pressao` = c·q em N/m², com sinal. */
export type PanoArco = { parte: Parte; x0: number; x1: number; c: number; pressao: number };

export type CasoArco = {
  /** `${direção}|${cpi}` (o formato do galpão) ou `${direção}|baixo`. */
  id: string;
  direcao: Direcao;
  tipo: "cpi" | "para_baixo";
  /** Null no caso para baixo (os coeficientes englobam as duas faces). */
  cpi: number | null;
  rotulo: string;
  /** q da estrutura (classe escolhida, z = h + f), N/m². */
  q: number;
  /** q da vedação (classe A, z = h + f), N/m²: o das terças e telhas. */
  qVedacao: number;
  panos: PanoArco[];
};

const EPS = 1e-9;
const PARTES: Parte[] = [1, 2, 3, 4, 5, 6];

/** cpi do aberto (7.2.1, D1/D2): dois casos independentes, cada um na cobertura inteira. */
const CPI_ABERTO: { cpi: number; rotulo: string }[] = [
  { cpi: 0.8, rotulo: "+0,8 — obstrução na borda de sotavento" },
  { cpi: -0.3, rotulo: "−0,3 — obstrução na borda de barlavento" },
];

const ROTULO_BAIXO = {
  tab25: "Para baixo — Tab. 25 equivalente",
  informado: "Para baixo — coeficientes informados",
} as const;

/** Spec do arco §5.1, verbatim. */
export const TEXTO_EXTENSAO_ABERTO =
  "Extensão interpretativa do item 7.2 da NBR 6123:2023: a norma não apresenta coeficientes para cobertura em arco sem " +
  "fechamento lateral. Adotou-se a abóbada de 6.2.3 (Tab. 15 a 17) como a 'edificação fechada de mesma cobertura' de " +
  "7.2.1, com cpi = +0,8 e cpi = −0,3 como casos independentes.";

/** Textos do caso para baixo (spec do arco §5.2, verbatim). */
const TEXTO_TAB25_DENTRO = "arco tratado como duas águas equivalente";
const TEXTO_TAB25_FORA = "fora do campo da Tab. 25 (h < 0,5·ℓ2): critério alternativo justificado pelo RT";
const TEXTO_NENHUM = "sem caso para baixo, por decisão do RT";
const textoInformado = (x: number, y: number) =>
  `coeficientes informados pelo RT: partes 1–3 = ${fmtFixo(x, 2)}, partes 4–6 = ${fmtFixo(y, 2)}`;
const textoTab25NaoSeAplica = (tg: number) =>
  `a Tab. 25 não se aplica com tgθeq = ${fmtFixo(tg, 3)}: escolha coeficientes informados ou sem caso para baixo`;

const semMenosZero = (n: number) => n + 0;

/** O número como digitado, com vírgula decimal (sem arredondar). */
const decimal = (n: number) => String(n).replace(".", ",");

/** Índice (0 a 5) na lista contada do barlavento da parte geométrica `p` na direção `d` (90° ou 270°). */
const indiceDoBarlavento = (p: Parte, d: Direcao) => (d === 270 ? 6 - p : p - 1);

/** Seis panos de 0 a a, um por parte; `cBarlavento` conta a partir do barlavento. */
function panosPerpendiculares(cBarlavento: Cpe6, d: Direcao, q: number, a: number): PanoArco[] {
  return PARTES.map((parte) => {
    const c = semMenosZero(cBarlavento[indiceDoBarlavento(parte, d)]!);
    return { parte, x0: 0, x1: a, c, pressao: semMenosZero(c * q) };
  });
}

/** 24 panos: as quatro faixas da Tab. 16 (a/4 cada) × seis partes, barlavento em x = 0 (0°) ou em x = a (180°). */
function panosParalelos(cpi: number, d: Direcao, q: number, a: number): PanoArco[] {
  const panos: PanoArco[] = [];
  for (let k = 0; k < 4; k++) {
    const x0 = (k * a) / 4;
    const x1 = ((k + 1) * a) / 4;
    const c = semMenosZero(TAB16[faixaTab16((x0 + x1) / 2, a, d === 0)] - cpi);
    for (const parte of PARTES) panos.push({ parte, x0, x1, c, pressao: semMenosZero(c * q) });
  }
  return panos;
}

const metade = (x: number, y: number): Cpe6 => [x, x, x, y, y, y];

/**
 * Avisos do carregamento 2 da Tab. 25, que não entra (D4): um por parte em que o caso cpi +0,8 (`cMais08`, contado do
 * barlavento) não envolve a sucção do carregamento 2 (cpb nas partes 1–3, cps nas 4–6). Carregamento 2 que comprime não é
 * sucção e não avisa. Fora do campo de tgθeq, nada (a pendência é outra).
 */
export function avisosDoCarregamento2(cMais08: Cpe6, tg: number): string[] {
  const t = tab25(tg, 2);
  if (!t) return [];
  const avisos: string[] = [];
  cMais08.forEach((c, i) => {
    const cp2 = i < 3 ? t.cpb : t.cps;
    if (cp2 < -EPS && c > cp2 + EPS) {
      avisos.push(
        `Tab. 25, carregamento 2 (não considerado, D4): na parte ${i + 1}, contada a partir do barlavento, o caso cpi +0,8 (c = ${fmtSinal(c, 2)}) não ` +
          `envolve a sucção do carregamento 2 (${fmtSinal(cp2, 2)}).`,
      );
    }
  });
  return avisos;
}

type CasoParaBaixoCalculado = {
  /** Coeficientes contados do barlavento; null = sem caso para baixo. */
  c: Cpe6 | null;
  rotulo: string;
  leitura: Leitura | null;
  pendencia: Pendencia | null;
  avisos: string[];
};

/** O caso para baixo do aberto pela opção do RT (spec §5.2). */
function casoParaBaixo(e: EntradaArco, g: GeometriaArco, cMais08: Cpe6): CasoParaBaixoCalculado {
  const leitura = (tabela: string, base: string, entrada: string, resultado: string, texto: string): Leitura => ({
    chave: "baixo",
    tabela,
    tipo: "extensao",
    grandeza: "Caso para baixo da cobertura em arco aberta (7.2)",
    entrada,
    base,
    resultado,
    texto,
  });
  const opcao = e.casoParaBaixo;

  if (opcao.tipo === "nenhum") {
    return {
      c: null,
      rotulo: "",
      leitura: leitura("7.2", "decisão do RT", "sem caso para baixo", "nenhum caso para baixo", TEXTO_NENHUM),
      pendencia: null,
      avisos: [],
    };
  }

  if (opcao.tipo === "informado") {
    const { partes1a3: x, partes4a6: y } = opcao;
    return {
      c: metade(x, y),
      rotulo: ROTULO_BAIXO.informado,
      leitura: leitura(
        "7.2",
        "coeficientes do RT (estudo, ensaio ou critério na justificativa)",
        // Precisão cheia (a assinatura muda na 3ª casa), com a vírgula decimal da tela e da memória.
        `coeficientes informados pelo RT: partes 1–3 = ${decimal(x)}; partes 4–6 = ${decimal(y)}`,
        `partes 1–3 = ${fmtSinal(x, 2)}; partes 4–6 = ${fmtSinal(y, 2)}`,
        textoInformado(x, y),
      ),
      pendencia: null,
      avisos: [],
    };
  }

  const tg = (2 * g.f) / g.b;
  const t = tab25(tg, 1);
  if (!t) {
    return {
      c: null,
      rotulo: "",
      leitura: null,
      pendencia: {
        codigo: "entrada_incompleta",
        alvo: "casoParaBaixo",
        mensagem: `Caso para baixo: ${textoTab25NaoSeAplica(tg)}.`,
      },
      avisos: [],
    };
  }
  const dentro = g.h >= 0.5 * g.b - EPS;
  return {
    c: metade(t.cpb, t.cps),
    rotulo: ROTULO_BAIXO.tab25,
    leitura: leitura(
      "Tab. 25",
      "Tab. 25, carregamento 1, numa cobertura de duas águas equivalente (tgθeq = 2f/b)",
      `Tab. 25 equivalente; tgθeq = 2f/b = ${fmtFixo(tg, 3)}; h/b = ${fmtFixo(g.hb, 3)}`,
      `partes 1–3 = ${fmtSinal(t.cpb, 2)}; partes 4–6 = ${fmtSinal(t.cps, 2)}`,
      dentro ? TEXTO_TAB25_DENTRO : TEXTO_TAB25_FORA,
    ),
    pendencia: null,
    avisos: avisosDoCarregamento2(cMais08, tg),
  };
}

/** Leitura `ext.72`: a extensão de 7.2 que o arco aberto sempre usa (spec §5.1). */
const LEITURA_EXTENSAO_ABERTO: Leitura = {
  chave: "ext.72",
  tabela: "7.2",
  tipo: "extensao",
  grandeza: "Cobertura em arco sem fechamento lateral",
  entrada: "condição aberto",
  base: "abóbada de 6.2.3 (Tab. 15 a 17) como a edificação fechada de mesma cobertura (7.2.1)",
  resultado: "Tab. 15 a 17 com cpi = +0,8 e cpi = −0,3",
  texto: TEXTO_EXTENSAO_ABERTO,
};

/**
 * Casos da cobertura: em cada direção, um caso por cpi (6.3.2 no fechado, +0,8 e −0,3 no aberto); no aberto, o caso para
 * baixo em 90° e 270° pela opção do RT. As leituras são as da Tab. 15 e, no aberto, `ext.72` e `baixo`. A entrada já passou
 * pelas regras (`problemasDoArco`).
 */
export function casosDaCobertura(
  e: EntradaArco,
  g: GeometriaArco,
): { casos: CasoArco[]; leituras: Leitura[]; pendencias: Pendencia[]; avisos: string[] } {
  const { cpe, leituras: leiturasTab15 } = tab15(g.fb, g.hb);
  const aberto = e.condicao === "aberto";
  const cMais08 = cpe.map((v) => v - 0.8) as Cpe6;
  const baixo = aberto ? casoParaBaixo(e, g, cMais08) : null;

  const casos: CasoArco[] = [];
  for (const d of DIRECOES) {
    const q = qEstrutura(e, d, "topo", [], g.h, g.H).cobertura.q;
    const qv = qVedacao(e, d, g.H).q;
    const perpendicular = d === 90 || d === 270;
    const hipoteses = aberto ? CPI_ABERTO : casosDeCpi(e.cpi, d);
    for (const { cpi, rotulo } of hipoteses) {
      casos.push({
        id: `${d}|${cpiNoId(cpi)}`,
        direcao: d,
        tipo: "cpi",
        cpi,
        rotulo,
        q,
        qVedacao: qv,
        panos: perpendicular
          ? panosPerpendiculares(cpe.map((v) => v - cpi) as Cpe6, d, q, g.a)
          : panosParalelos(cpi, d, q, g.a),
      });
    }
    if (perpendicular && baixo?.c) {
      casos.push({
        id: `${d}|baixo`,
        direcao: d,
        tipo: "para_baixo",
        cpi: null,
        rotulo: baixo.rotulo,
        q,
        qVedacao: qv,
        panos: panosPerpendiculares(baixo.c, d, q, g.a),
      });
    }
  }

  const extras = aberto ? [LEITURA_EXTENSAO_ABERTO, ...(baixo?.leitura ? [baixo.leitura] : [])] : [];
  return {
    casos,
    leituras: juntarLeituras(leiturasTab15, extras),
    pendencias: baixo?.pendencia ? [baixo.pendencia] : [],
    avisos: baixo?.avisos ?? [],
  };
}
