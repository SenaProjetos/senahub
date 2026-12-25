/**
 * Ações locais do galpão (NBR 6123:2023): faixas onde o cpe médio das Tabelas 6 a 9 vale para a vedação, a telha, a terça
 * e a fixação. Puro: só geometria e coeficientes, sem pressão (quem aplica o q e o cpi é o consumidor).
 *
 * As faixas da cobertura não dependem da direção do vento (a norma dá um cpe médio só, o mais desfavorável); só as
 * paredes mudam: a faixa de largura `faixaCpeParede` fica na ponta de BARLAVENTO das paredes paralelas ao vento (Nota 4
 * da Tabela 6). Coordenadas como em `zonas.ts`: paredes e empenas u ao longo do comprimento da superfície e v = z;
 * cobertura u = x e v = y. Uma `Ret` de superfície `empena_*` é um retângulo envolvente (v de 0 ao ponto mais alto do
 * telhado no trecho): a área real é recortada pelo perfil do oitão, como em `areaDaZona`.
 *
 * Mapeamento das figuras (decidido sobre a página 33 da norma):
 * - Tabela 7: oitão `///` = largura y nas duas empenas, b inteiro; canto do beiral `\\\` = x1 × y nos quatro cantos, sem
 *   o oitão; beiral `≡` = largura y entre os cantos; cumeeira (pontilhado) = y de cada lado da cumeeira, entre os oitões.
 *   Cada faixa sai por água (a cobertura é descrita por `agua_1`: y de 0 a b/2, e `agua_2`: b/2 a b).
 * - Tabela 8: H = lado alto (y de 0 a b/2), L = lado baixo; H1/H2 em faixa de profundidade y junto ao beiral alto (v 0..y) e L1/L2 junto ao baixo (v b−y..b); H1/L1 do canto até a distância b ao longo do beiral (com
 *   a < 2b, até a/2, e não sobra miolo), H2/L2 o miolo, He/Le a faixa de oitão de largura y, que fica com o −2,0 e sai
 *   de H1/L1. Toda a uma água é `agua_1`.
 * - Tabela 9 (calha): trechos ao longo do beiral (largura y, de cada ponta) e a faixa de empena (largura y) de cada
 *   canto até b/2.
 */

import { fmtFixo } from "../../../../memoria";
import type { Pendencia } from "../../pendencias";
import type { Direcao } from "../../tipos";
import { ceCalhaCentral, ceDuasAguas, ceParedes, ceUmaAgua, locaisCalhaCentral, type CeDuasAguas } from "../coeficientes";
import type { Cobertura, GeometriaGalpao } from "./entrada";
import {
  alturasDasParedes,
  aPartirDe,
  AVISO_TAB6_AB_ACIMA_DE_4,
  AVISO_TAB8_ABAIXO_DE_5,
  avisoTab9Hb,
  FOLGA_HB_CALHA,
  textoForaTab6,
  textoForaTab7,
  textoForaTab8,
  textoForaTab9,
  textoForaTab9Hb,
  topoDoTrecho,
  type Ret,
  type Superficie,
} from "./zonas";

/** Uma faixa de ação local: o cpe médio vale em todos os `rets` da superfície. */
export type AcaoLocal = { faixa: string; superficie: Superficie; rets: Ret[]; cpe: number; origem: string };

/**
 * Ações locais de uma direção, com as pendências e os avisos. Fora do campo de uma tabela a superfície fica sem faixas
 * e sai uma pendência `fora_da_tabela` com a MESMA frase de `zonasDaDirecao` (quem junta as duas listas tira a
 * repetição pela frase). "A linha da tabela não tem ação local" (célula vazia) não é pendência: a faixa só não sai.
 */
export type AcoesLocais = { acoes: AcaoLocal[]; pendencias: Pendencia[]; avisos: string[] };

const EPS = 1e-9;
/** Folga para o θ derivado de porcento ou altura cair no limite exato (a mesma de `regras.ts`). */
const FOLGA_GRAUS = 1e-9;

const f2 = (n: number) => fmtFixo(n, 2);
const f1 = (n: number) => fmtFixo(n, 1);

function coletor() {
  const acoes: AcaoLocal[] = [];
  const pendencias: Pendencia[] = [];
  const avisos: string[] = [];
  return {
    saida: (): AcoesLocais => ({ acoes, pendencias, avisos }),
    pendencia(mensagem: string) {
      if (!pendencias.some((p) => p.mensagem === mensagem)) pendencias.push({ codigo: "fora_da_tabela", mensagem });
    },
    aviso(texto: string) {
      if (!avisos.includes(texto)) avisos.push(texto);
    },
    /**
     * Faixa com cpe: tira retângulo de largura ou altura zero, não sai sem retângulo e junta no que já existe da mesma
     * faixa e superfície (a uma água θ < 5° passa duas metades pela mesma superfície).
     */
    acao(faixa: string, superficie: Superficie, rets: Ret[], cpe: number | null, origem: string) {
      if (cpe === null) return;
      const uteis = rets.filter((r) => r.u1 - r.u0 > EPS && r.v1 - r.v0 > EPS);
      if (uteis.length === 0) return;
      const existente = acoes.find((a) => a.faixa === faixa && a.superficie === superficie);
      if (existente) existente.rets.push(...uteis);
      else acoes.push({ faixa, superficie, rets: uteis, cpe, origem });
    },
  };
}

type Coletor = ReturnType<typeof coletor>;

/** Os dois retângulos de uma faixa que se repete nas duas pontas do comprimento: [u0, u1] e o espelho em torno de a/2. */
const nasDuasPontas = (a: number, u0: number, u1: number, v0: number, v1: number): Ret[] => [
  { u0, u1, v0, v1 },
  { u0: a - u1, u1: a - u0, v0, v1 },
];

// ---------------------------------------------------------------------------------------------------------------
// Paredes — Nota 4 da Tabela 6
// ---------------------------------------------------------------------------------------------------------------

function paredes(c: Coletor, g: GeometriaGalpao, cobertura: Cobertura, d: Direcao) {
  const ce = ceParedes(g.hb, g.ab);
  if (!ce) {
    c.pendencia(textoForaTab6(g));
    return;
  }
  if (g.ab > 4) c.aviso(AVISO_TAB6_AB_ACIMA_DE_4);
  const origem = `Tab. 6 — cpe médio, h/b = ${f2(g.hb)}, a/b = ${f2(g.ab)}`;
  const faixa = "Faixa de barlavento da parede";
  const w = g.faixaCpeParede;
  if (d === 0 || d === 180) {
    const alt = alturasDasParedes(g, cobertura);
    const x = aPartirDe(d === 0, g.a)(0, w);
    c.acao(faixa, "parede_y0", [{ ...x, v0: 0, v1: alt.y0 }], ce.cpeMedio, origem);
    c.acao(faixa, "parede_yb", [{ ...x, v0: 0, v1: alt.yb }], ce.cpeMedio, origem);
    return;
  }
  const y = aPartirDe(d === 90, g.b)(0, w);
  const ret: Ret = { ...y, v0: 0, v1: topoDoTrecho(g, cobertura, y.u0, y.u1) };
  c.acao(faixa, "empena_x0", [ret], ce.cpeMedio, origem);
  c.acao(faixa, "empena_xa", [{ ...ret }], ce.cpeMedio, origem);
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela 7 — duas águas (e a uma água com θ < 5°, pela Nota 2 da Tabela 8)
// ---------------------------------------------------------------------------------------------------------------

function faixasTab7(c: Coletor, g: GeometriaGalpao, ce: CeDuasAguas, origem: string, sup1: Superficie, sup2: Superficie) {
  const { a, b, x1, y } = g;
  const meio = b / 2;
  const { oitao, cantoBeiral, beiral, cumeeira } = ce.cpeMedio;
  // Cada água: metade em y, banda do beiral (junto à parede) e banda da cumeeira (junto ao meio).
  const aguas: { sup: Superficie; metade: [number, number]; beiral: [number, number]; cumeeira: [number, number] }[] = [
    { sup: sup1, metade: [0, meio], beiral: [0, y], cumeeira: [meio - y, meio] },
    { sup: sup2, metade: [meio, b], beiral: [b - y, b], cumeeira: [meio, meio + y] },
  ];
  for (const m of aguas) {
    c.acao("Oitão", m.sup, nasDuasPontas(a, 0, y, ...m.metade), oitao, origem);
    c.acao("Canto do beiral", m.sup, nasDuasPontas(a, y, x1, ...m.beiral), cantoBeiral, origem);
    c.acao("Beiral", m.sup, [{ u0: x1, u1: a - x1, v0: m.beiral[0], v1: m.beiral[1] }], beiral, origem);
    c.acao("Cumeeira", m.sup, [{ u0: y, u1: a - y, v0: m.cumeeira[0], v1: m.cumeeira[1] }], cumeeira, origem);
  }
}

function origemTab7(g: GeometriaGalpao) {
  return `Tab. 7 — cpe médio, θ = ${f1(g.theta)}°, h/b = ${f2(g.hb)}`;
}

function duasAguas(c: Coletor, g: GeometriaGalpao) {
  const ce = ceDuasAguas(g.hb, g.theta, g.ab);
  if (!ce) return c.pendencia(textoForaTab7(g));
  faixasTab7(c, g, ce, origemTab7(g), "agua_1", "agua_2");
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela 8 — uma água
// ---------------------------------------------------------------------------------------------------------------

function umaAgua(c: Coletor, g: GeometriaGalpao) {
  if (g.theta < 5) {
    c.aviso(AVISO_TAB8_ABAIXO_DE_5);
    const ce = ceDuasAguas(g.hb, g.theta, g.ab);
    if (!ce) return c.pendencia(textoForaTab7(g));
    return faixasTab7(c, g, ce, origemTab7(g), "agua_1", "agua_1");
  }
  const ce = g.hb < 2 ? ceUmaAgua(g.theta, g.ab) : null;
  if (!ce) return c.pendencia(textoForaTab8(g));
  const origem = `Tab. 8 — cpe médio, θ = ${f1(g.theta)}°, a/b = ${f2(g.ab)}`;
  const { a, b, y } = g;
  const alto: [number, number] = [0, b / 2];
  const baixo: [number, number] = [b / 2, b];
  // H1/H2 e L1/L2 são faixas de profundidade y junto ao beiral (entre o beiral e a linha tracejada da figura); o resto da
  // água não tem ação local. He/Le ocupam a metade inteira. H1/L1 vão do canto até b ao longo do beiral (com a < 2b, até
  // a/2); a faixa de oitão (y) fica com He/Le.
  const faixaH: [number, number] = [0, y];
  const faixaL: [number, number] = [b - y, b];
  const ext = Math.min(b, a / 2);
  const { H1, H2, L1, L2, He, Le } = ce.cpeMedio;
  const lados: [string, [number, number], [number, number], number | null, number | null, number | null][] = [
    ["H", alto, faixaH, H1, H2, He],
    ["L", baixo, faixaL, L1, L2, Le],
  ];
  for (const [nome, metade, faixa, c1, c2, ce2] of lados) {
    c.acao(`${nome}1`, "agua_1", [{ u0: y, u1: ext, v0: faixa[0], v1: faixa[1] }, { u0: a - ext, u1: a - y, v0: faixa[0], v1: faixa[1] }], c1, origem);
    c.acao(`${nome}2`, "agua_1", [{ u0: ext, u1: a - ext, v0: faixa[0], v1: faixa[1] }], c2, origem);
    c.acao(`${nome}e`, "agua_1", nasDuasPontas(a, 0, y, metade[0], metade[1]), ce2, origem);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela 9 — calha central
// ---------------------------------------------------------------------------------------------------------------

/** Posição de cada limite de trecho da figura da Tabela 9, medida da empena. */
function posicaoDoLimite(ate: "y" | "a/4" | "a/2", g: GeometriaGalpao): number {
  return ate === "y" ? g.y : ate === "a/4" ? g.a / 4 : g.a / 2;
}

const THETA_CALHA_MIN = -15;
const THETA_CALHA_MAX = -10;

/** θ da figura das ações locais da calha: o digitado, preso entre −15° e −10° (a folga dos limites). */
const thetaDasFiguras = (g: GeometriaGalpao) => Math.min(THETA_CALHA_MAX, Math.max(THETA_CALHA_MIN, g.theta));

/** Aviso (e texto da leitura `tab9.locais`) de a/b entre as figuras de 1 e 2. */
export const avisoTab9LocaisAb = (g: GeometriaGalpao) =>
  `Tabela 9, ações locais: a/b = ${f2(g.ab)} fica entre as figuras de 1 e 2, e vale a de a/b = 2 (a mais severa).`;

/** Aviso (e texto da leitura `tab9.locais.theta`) de θ entre as figuras de −10° e −15°. */
export const avisoTab9LocaisTheta = (g: GeometriaGalpao) =>
  `Tabela 9, ações locais: θ = ${f1(g.theta)}° fica entre as figuras de −10° e −15°, e vale a do θ mais próximo ` +
  `(${thetaDasFiguras(g) <= -12.5 ? "−15°" : "−10°"}).`;

/** As figuras das ações locais da calha central valem para esta geometria (a figura existe e traz valor). */
export function calhaTemAcoesLocais(g: GeometriaGalpao): boolean {
  if (Math.abs(g.hb - 0.5) > FOLGA_HB_CALHA + EPS) return false;
  const hpSobreH = (g.hp ?? 0) / g.h;
  if (!ceCalhaCentral(g.ab, hpSobreH)) return false;
  if (g.theta < THETA_CALHA_MIN - FOLGA_GRAUS || g.theta > THETA_CALHA_MAX + FOLGA_GRAUS) return false;
  return locaisCalhaCentral(g.ab, thetaDasFiguras(g), hpSobreH) !== null;
}

/** θ da calha fica entre as duas figuras (nem −10° nem −15°). */
export const thetaEntreFigurasDaCalha = (g: GeometriaGalpao) => {
  const t = thetaDasFiguras(g);
  return Math.abs(t - THETA_CALHA_MIN) > EPS && Math.abs(t - THETA_CALHA_MAX) > EPS;
};

function calha(c: Coletor, g: GeometriaGalpao) {
  if (Math.abs(g.hb - 0.5) > FOLGA_HB_CALHA + EPS) return c.pendencia(textoForaTab9Hb(g));
  if (Math.abs(g.hb - 0.5) > EPS) c.aviso(avisoTab9Hb(g));
  const hpSobreH = (g.hp ?? 0) / g.h;
  if (!ceCalhaCentral(g.ab, hpSobreH)) return c.pendencia(textoForaTab9(g, hpSobreH));
  // `locaisCalhaCentral` devolve null tanto fora do campo quanto para "a figura não traz valor": o campo se confere aqui.
  if (g.theta < THETA_CALHA_MIN - FOLGA_GRAUS || g.theta > THETA_CALHA_MAX + FOLGA_GRAUS) {
    return c.pendencia(
      `Tabela 9: as ações locais valem para inclinação de −10° a −15°, e este galpão tem θ = ${f1(g.theta)}°. ` +
        "Confira a inclinação.",
    );
  }
  const theta = thetaDasFiguras(g);
  const locais = locaisCalhaCentral(g.ab, theta, hpSobreH);
  if (!locais) return; // a linha da tabela não traz ação local: só as paredes
  if (g.ab > 1 && g.ab < 2) c.aviso(avisoTab9LocaisAb(g));
  if (thetaEntreFigurasDaCalha(g)) c.aviso(avisoTab9LocaisTheta(g));
  const origem = `Tab. 9 — cpe médio, a/b = ${f2(g.ab)}, θ = ${f1(g.theta)}°, h'p/h = ${f2(hpSobreH)}`;
  const { a, b, y } = g;
  const meio = b / 2;
  let anterior: "y" | "a/4" | "a/2" | "0" = "0";
  let inicio = 0;
  for (const t of locais.beiral) {
    const fim = posicaoDoLimite(t.ate, g);
    const faixa = `Beiral de ${anterior} a ${t.ate}`;
    c.acao(faixa, "agua_1", nasDuasPontas(a, inicio, fim, 0, y), t.cpe, origem);
    c.acao(faixa, "agua_2", nasDuasPontas(a, inicio, fim, b - y, b), t.cpe, origem);
    anterior = t.ate;
    inicio = fim;
  }
  // O canto y × y já pertence ao primeiro trecho do beiral (em todas as figuras, tão severo quanto a empena ou mais).
  c.acao("Empena", "agua_1", nasDuasPontas(a, 0, y, y, meio), locais.empena, origem);
  c.acao("Empena", "agua_2", nasDuasPontas(a, 0, y, meio, b - y), locais.empena, origem);
}

/**
 * Ações locais (cpe médio) do galpão para uma direção do vento. Faixa com cpe nulo na tabela não sai. A lista da cobertura
 * é a mesma nas quatro direções; só as paredes mudam com a direção. `semParedes` (cobertura isolada): sem as faixas das
 * paredes, e a Tabela 6 nem é lida. `soParedes` (arco fechado) é o contrário: só as faixas das paredes e empenas, e as
 * Tabelas 7, 8 e 9 nem são lidas.
 */
export function acoesLocais(
  g: GeometriaGalpao,
  cobertura: Cobertura,
  d: Direcao,
  semParedes = false,
  soParedes = false,
): AcoesLocais {
  const c = coletor();
  if (!semParedes) paredes(c, g, cobertura, d);
  if (soParedes) return c.saida();
  switch (cobertura) {
    case "duas_aguas":
      duasAguas(c, g);
      break;
    case "uma_agua":
      umaAgua(c, g);
      break;
    case "calha_central":
      calha(c, g);
      break;
  }
  return c.saida();
}
