/**
 * Zonas de vento do galpão por direção (NBR 6123:2023, Tabelas 6 a 9): onde fica cada zona da norma em cada superfície
 * e o Ce dela. Puro: só geometria e coeficientes, sem pressão (a pressão é de quem consome as zonas).
 *
 * Eixos (contexto global): X ao longo de a, Y ao longo de b, z do chão. 0° = vento +X (bate na empena x = 0), 90° = +Y
 * (bate na parede y = 0); 180° e 270° espelham 0° em x e 90° em y. Coordenadas de cada zona (`Ret`):
 * - paredes `parede_y0`/`parede_yb`: u = x (0..a); empenas `empena_x0`/`empena_xa`: u = y (0..b); v = z;
 * - cobertura: u = x, v = y (projeção horizontal).
 * As zonas de empena são retângulos envolventes (v de 0 ao ponto mais alto do telhado no trecho) marcados com
 * `recorteTelhado`; `areaDaZona` recorta pelo perfil do oitão.
 *
 * Calha central: h é o beiral (topo das paredes) e a cobertura desce em V até a calha, c abaixo do beiral. As paredes
 * longas vão de 0 a h e a Tabela 6 usa h/b com esse h; a platibanda h'p acima do beiral não é zona de parede (aviso:
 * calcular como platibanda, 7.1). A Tabela 9 usa h'p/h = platibanda / h.
 */

import { fmtFixo } from "../../../../memoria";
import type { Pendencia } from "../../pendencias";
import type { Direcao } from "../../tipos";
import { ceCalhaCentral, ceDuasAguas, ceParedes, ceUmaAgua, type CeDuasAguas } from "../coeficientes";
import type { Cobertura, GeometriaGalpao } from "./entrada";

export type Superficie = "parede_y0" | "parede_yb" | "empena_x0" | "empena_xa" | "agua_1" | "agua_2";

export type Ret = { u0: number; u1: number; v0: number; v1: number };

export type Zona = {
  /** Nome da norma (A1, C, EFI…). */
  nome: string;
  superficie: Superficie;
  ret: Ret;
  ce: number;
  /** De onde vem o Ce, como "Tab. 7 — θ = 8,0°, h/b = 0,20". */
  origem: string;
  /** Zona de empena: o retângulo é envolvente e a área real é recortada pelo perfil do telhado. */
  recorteTelhado?: true;
};

export type ZonasDaDirecao = { zonas: Zona[]; pendencias: Pendencia[]; avisos: string[] };

/** Fator da parede de sotavento com alta turbulência (6.1.3.2). */
const FATOR_ALTA_TURBULENCIA = 2 / 3;
/** Folga em h/b da Tabela 9 (vale para h/b = 0,5): até ±0,05 é aceito como 0,5, com aviso. */
export const FOLGA_HB_CALHA = 0.05;
const EPS = 1e-9;

const f2 = (n: number) => fmtFixo(n, 2);

// Frases de pendência e aviso, exportadas para as ações locais (`locais.ts`) dizerem exatamente o mesmo: quem junta
// as duas listas tira a repetição pela frase.
export const textoForaTab6 = (g: GeometriaGalpao) =>
  `Tabela 6: h/b = ${f2(g.hb)} passa de 6 e a norma não tem coeficiente para as paredes. ` +
  "Confira o pé-direito e a largura.";
export const AVISO_TAB6_AB_ACIMA_DE_4 = "Tabela 6 com a/b > 4: usada a linha 2 ≤ a/b ≤ 4";
export const textoForaTab7 = (g: GeometriaGalpao) =>
  `Tabela 7: θ = ${fmtFixo(g.theta, 1)}° com h/b = ${f2(g.hb)} fica fora da tabela (θ de 0° a 60°, h/b até 6). ` +
  "Confira a inclinação, o pé-direito e a largura.";
export const AVISO_TAB8_ABAIXO_DE_5 = "Nota 2 da Tabela 8: telhado de uma água com θ < 5° calculado pela Tabela 7";
export const textoForaTab8 = (g: GeometriaGalpao) =>
  `Tabela 8: θ = ${fmtFixo(g.theta, 1)}° com h/b = ${f2(g.hb)} fica fora da tabela (θ de 5° a 30°, h/b < 2). ` +
  "Confira a inclinação, o pé-direito e a largura.";
export const textoForaTab9Hb = (g: GeometriaGalpao) =>
  `Tabela 9: vale para h/b = 0,5, e este galpão tem h/b = ${f2(g.hb)}. Confira o pé-direito (beiral) e a largura.`;
export const textoForaTab9 = (g: GeometriaGalpao, hpSobreH: number) =>
  `Tabela 9: a/b = ${f2(g.ab)} com h'p/h = ${f2(hpSobreH)} fica fora da tabela (a/b de 1 a 2, h'p/h até 0,2). ` +
  "Confira o comprimento, a largura e a altura da platibanda.";
export const avisoTab9Hb = (g: GeometriaGalpao) => `Tabela 9 (h/b = 0,5) usada com h/b = ${f2(g.hb)}`;

// ---------------------------------------------------------------------------------------------------------------
// Perfil do telhado no oitão e área das zonas
// ---------------------------------------------------------------------------------------------------------------

/** Altura do telhado no oitão na posição y (0..b). */
export function alturaDoTelhado(g: GeometriaGalpao, cobertura: Cobertura, y: number): number {
  const meio = g.b / 2;
  switch (cobertura) {
    case "duas_aguas":
      return g.h + g.c * (1 - Math.abs(y - meio) / meio);
    case "uma_agua":
      return g.h + g.c * (1 - y / g.b);
    case "calha_central":
      return g.h - g.c * (1 - Math.abs(y - meio) / meio);
  }
}

/** Pontos onde o perfil do oitão muda de inclinação dentro de [u0, u1], com as pontas. */
function quebrasDoPerfil(g: GeometriaGalpao, u0: number, u1: number): number[] {
  const meio = g.b / 2;
  return meio > u0 && meio < u1 ? [u0, meio, u1] : [u0, u1];
}

/** Ponto mais alto do telhado entre u0 e u1 (o perfil é linear por trechos). */
export function topoDoTrecho(g: GeometriaGalpao, cobertura: Cobertura, u0: number, u1: number): number {
  return Math.max(...quebrasDoPerfil(g, u0, u1).map((y) => alturaDoTelhado(g, cobertura, y)));
}

/**
 * Área da zona. Zona com `recorteTelhado`: integral, ao longo de u, da parte de [v0, v1] que fica abaixo do perfil do
 * oitão (exata: o perfil é linear por trechos e cada trecho é cortado onde cruza v0 e v1). As demais: o retângulo.
 */
export function areaDaZona(z: Zona, g: GeometriaGalpao, cobertura: Cobertura): number {
  const { u0, u1, v0, v1 } = z.ret;
  if (!z.recorteTelhado) return (u1 - u0) * (v1 - v0);
  const util = (y: number) => Math.min(Math.max(alturaDoTelhado(g, cobertura, y), v0), v1) - v0;
  const quebras = quebrasDoPerfil(g, u0, u1);
  let area = 0;
  for (let i = 0; i + 1 < quebras.length; i++) {
    const p = quebras[i]!;
    const q = quebras[i + 1]!;
    const zp = alturaDoTelhado(g, cobertura, p);
    const zq = alturaDoTelhado(g, cobertura, q);
    const cortes = [p, q];
    for (const nivel of [v0, v1]) {
      if ((zp - nivel) * (zq - nivel) < 0) cortes.push(p + ((nivel - zp) / (zq - zp)) * (q - p));
    }
    cortes.sort((m, n) => m - n);
    for (let j = 0; j + 1 < cortes.length; j++) {
      const s = cortes[j]!;
      const t = cortes[j + 1]!;
      area += ((util(s) + util(t)) / 2) * (t - s);
    }
  }
  return area;
}

// ---------------------------------------------------------------------------------------------------------------
// Montagem
// ---------------------------------------------------------------------------------------------------------------

/** Acumula zonas, pendências e avisos de uma chamada, sem repetir pendência nem aviso. */
function coletor(g: GeometriaGalpao, cobertura: Cobertura) {
  const zonas: Zona[] = [];
  const pendencias: Pendencia[] = [];
  const avisos: string[] = [];
  return {
    saida: (): ZonasDaDirecao => ({ zonas, pendencias, avisos }),
    pendencia(mensagem: string) {
      if (!pendencias.some((p) => p.mensagem === mensagem)) pendencias.push({ codigo: "fora_da_tabela", mensagem });
    },
    aviso(texto: string) {
      if (!avisos.includes(texto)) avisos.push(texto);
    },
    /** Zona retangular; trecho de largura zero (a = b, por exemplo) não entra. */
    zona(nome: string, superficie: Superficie, ret: Ret, ce: number, origem: string) {
      if (ret.u1 - ret.u0 <= EPS || ret.v1 - ret.v0 <= EPS) return;
      zonas.push({ nome, superficie, ret, ce, origem });
    },
    /** Zona de empena entre u0 e u1 (u = y): do chão ao ponto mais alto do telhado no trecho. */
    empena(nome: string, superficie: "empena_x0" | "empena_xa", u0: number, u1: number, ce: number, origem: string) {
      if (u1 - u0 <= EPS) return;
      const ret = { u0, u1, v0: 0, v1: topoDoTrecho(g, cobertura, u0, u1) };
      zonas.push({ nome, superficie, ret, ce, origem, recorteTelhado: true });
    },
  };
}

type Coletor = ReturnType<typeof coletor>;

/** Trecho [u0, u1] medido a partir da ponta de barlavento de um lado de comprimento L. */
export const aPartirDe = (barlaventoNoZero: boolean, L: number) => (u0: number, u1: number) =>
  barlaventoNoZero ? { u0, u1 } : { u0: L - u1, u1: L - u0 };

/** Altura das paredes longas: uma água tem o beiral alto (H) em y = 0; nas outras, o beiral h nas duas. */
export function alturasDasParedes(g: GeometriaGalpao, cobertura: Cobertura): { y0: number; yb: number } {
  switch (cobertura) {
    case "duas_aguas":
    case "calha_central":
      return { y0: g.h, yb: g.h };
    case "uma_agua":
      return { y0: g.H, yb: g.h };
  }
}

function zonasDasParedes(c: Coletor, g: GeometriaGalpao, cobertura: Cobertura, d: Direcao, altaTurbulencia: boolean) {
  const ce = ceParedes(g.hb, g.ab);
  if (!ce) {
    c.pendencia(textoForaTab6(g));
    return;
  }
  if (g.ab > 4) c.aviso(AVISO_TAB6_AB_ACIMA_DE_4);
  const origem = `Tab. 6 — h/b = ${f2(g.hb)}, a/b = ${f2(g.ab)}`;
  const sotavento = (v: number) => (altaTurbulencia ? v * FATOR_ALTA_TURBULENCIA : v);
  const origemSotavento = altaTurbulencia ? `${origem}; × 2/3, alta turbulência (6.1.3.2)` : origem;
  const alt = alturasDasParedes(g, cobertura);

  if (d === 0 || d === 180) {
    const x = aPartirDe(d === 0, g.a);
    const faixas: [string, number, number, number][] = [
      ["1", 0, g.x1, ce.a0.A1B1],
      ["2", g.x1, g.a / 2, ce.a0.A2B2],
      ["3", g.a / 2, g.a, ce.a0.A3B3],
    ];
    for (const [n, u0, u1, v] of faixas) {
      const origemFaixa = n === "3" ? `${origem} (Nota 3)` : origem;
      c.zona(`A${n}`, "parede_y0", { ...x(u0, u1), v0: 0, v1: alt.y0 }, v, origemFaixa);
      c.zona(`B${n}`, "parede_yb", { ...x(u0, u1), v0: 0, v1: alt.yb }, v, origemFaixa);
    }
    const [barlavento, sota] = d === 0 ? (["empena_x0", "empena_xa"] as const) : (["empena_xa", "empena_x0"] as const);
    c.empena("C", barlavento, 0, g.b, ce.a0.C, origem);
    c.empena("D", sota, 0, g.b, sotavento(ce.a0.D), origemSotavento);
    return;
  }

  const [barlavento, sota] = d === 90 ? (["parede_y0", "parede_yb"] as const) : (["parede_yb", "parede_y0"] as const);
  const altura = (s: "parede_y0" | "parede_yb") => (s === "parede_y0" ? alt.y0 : alt.yb);
  c.zona("A", barlavento, { u0: 0, u1: g.a, v0: 0, v1: altura(barlavento) }, ce.a90.A, origem);
  c.zona("B", sota, { u0: 0, u1: g.a, v0: 0, v1: altura(sota) }, sotavento(ce.a90.B), origemSotavento);
  const y = aPartirDe(d === 90, g.b);
  const L = Math.min(2 * g.h, g.b / 2);
  for (const [letra, s] of [["C", "empena_x0"], ["D", "empena_xa"]] as const) {
    const t1 = y(0, L);
    const t2 = y(L, g.b);
    c.empena(`${letra}1`, s, t1.u0, t1.u1, ce.a90.C1D1, origem);
    c.empena(`${letra}2`, s, t2.u0, t2.u1, ce.a90.C2D2, origem);
  }
}

/**
 * Zoneamento da Tabela 7 sobre duas metades em y (as águas no duas águas; as metades da água única pela Nota 2 da
 * Tabela 8). `metade1` = y 0..b/2, `metade2` = b/2..b.
 */
function zoneamentoTab7(
  c: Coletor,
  g: GeometriaGalpao,
  d: Direcao,
  ce: CeDuasAguas,
  origem: string,
  metade1: Superficie,
  metade2: Superficie,
) {
  const meio = g.b / 2;
  const y1 = { v0: 0, v1: meio };
  const y2 = { v0: meio, v1: g.b };
  if (d === 0 || d === 180) {
    const x = aPartirDe(d === 0, g.a);
    const faixas: [string, string, number, number, number, string][] = [
      ["E", "G", 0, g.x1, ce.a0.EG, origem],
      ["F", "H", g.x1, g.a / 2, ce.a0.FH, origem],
      ["I", "J", g.a / 2, g.a, ce.a0.IJ, `${origem} (Nota 3)`],
    ];
    for (const [n1, n2, u0, u1, v, o] of faixas) {
      c.zona(n1, metade1, { ...x(u0, u1), ...y1 }, v, o);
      c.zona(n2, metade2, { ...x(u0, u1), ...y2 }, v, o);
    }
    return;
  }
  const [efi, ghj] = d === 90 ? [y1, y2] : [y2, y1];
  const [sEfi, sGhj] = d === 90 ? [metade1, metade2] : [metade2, metade1];
  c.zona("EFI", sEfi, { u0: 0, u1: g.a, ...efi }, ce.a90.EFI, origem);
  c.zona("GHJ", sGhj, { u0: 0, u1: g.a, ...ghj }, ce.a90.GHJ, origem);
}

const origemTab7 = (g: GeometriaGalpao) => `Tab. 7 — θ = ${fmtFixo(g.theta, 1)}°, h/b = ${f2(g.hb)}`;

function pendenciaTab7(c: Coletor, g: GeometriaGalpao) {
  c.pendencia(textoForaTab7(g));
}

function zonasDuasAguas(c: Coletor, g: GeometriaGalpao, d: Direcao) {
  const ce = ceDuasAguas(g.hb, g.theta, g.ab);
  if (!ce) return pendenciaTab7(c, g);
  zoneamentoTab7(c, g, d, ce, origemTab7(g), "agua_1", "agua_2");
}

function zonasUmaAgua(c: Coletor, g: GeometriaGalpao, d: Direcao) {
  if (g.theta < 5) {
    c.aviso(AVISO_TAB8_ABAIXO_DE_5);
    const ce = ceDuasAguas(g.hb, g.theta, g.ab);
    if (!ce) return pendenciaTab7(c, g);
    return zoneamentoTab7(c, g, d, ce, origemTab7(g), "agua_1", "agua_1");
  }
  const ce = g.hb < 2 ? ceUmaAgua(g.theta, g.ab) : null;
  if (!ce) {
    c.pendencia(textoForaTab8(g));
    return;
  }
  const origem = `Tab. 8 — θ = ${fmtFixo(g.theta, 1)}°, a/b = ${f2(g.ab)}`;
  // H/I = metade do lado alto (y 0..b/2), L/J = metade do lado baixo (decisão 7).
  const alto = { v0: 0, v1: g.b / 2 };
  const baixo = { v0: g.b / 2, v1: g.b };
  if (d === 0 || d === 180) {
    const x = aPartirDe(d === 0, g.a);
    const faixas: [string, string, number, number, number, string][] = [
      ["Hᵃ", "Lᵃ", 0, g.b / 2, ce.a0.HLa, origem],
      ["Hᵇ", "Lᵇ", g.b / 2, g.a / 2, ce.a0.HLb, origem],
      ["I", "J", g.a / 2, g.a, ce.a0.IJ, `${origem} (Nota 1)`],
    ];
    for (const [nAlto, nBaixo, u0, u1, v, o] of faixas) {
      c.zona(nAlto, "agua_1", { ...x(u0, u1), ...alto }, v, o);
      c.zona(nBaixo, "agua_1", { ...x(u0, u1), ...baixo }, v, o);
    }
    return;
  }
  // 90° = α 90° (vento do lado alto, y = 0, para +Y); 270° = α −90°.
  const linha = d === 90 ? ce.a90 : ce.am90;
  c.zona("HI", "agua_1", { u0: 0, u1: g.a, ...alto }, linha.HI, origem);
  c.zona("LJ", "agua_1", { u0: 0, u1: g.a, ...baixo }, linha.LJ, origem);
}

function zonasCalha(c: Coletor, g: GeometriaGalpao, d: Direcao) {
  if (Math.abs(g.hb - 0.5) > FOLGA_HB_CALHA + EPS) {
    c.pendencia(textoForaTab9Hb(g));
    return;
  }
  if (Math.abs(g.hb - 0.5) > EPS) c.aviso(avisoTab9Hb(g));
  const hp = g.hp ?? 0;
  if (hp > 0) c.aviso("Platibanda (h'p) fora desta análise: calcule-a como platibanda (7.1).");
  const hpSobreH = hp / g.h;
  const ce = ceCalhaCentral(g.ab, hpSobreH);
  if (!ce) {
    c.pendencia(textoForaTab9(g, hpSobreH));
    return;
  }
  const origem = `Tab. 9 — a/b = ${f2(g.ab)}, h'p/h = ${f2(hpSobreH)}`;
  const meio = g.b / 2;
  const y1 = { v0: 0, v1: meio };
  const y2 = { v0: meio, v1: g.b };
  if (d === 0 || d === 180) {
    const x = aPartirDe(d === 0, g.a);
    c.zona("E", "agua_1", { ...x(0, g.a / 2), ...y1 }, ce.a0.EG, origem);
    c.zona("G", "agua_2", { ...x(0, g.a / 2), ...y2 }, ce.a0.EG, origem);
    c.zona("F", "agua_1", { ...x(g.a / 2, g.a), ...y1 }, ce.a0.FH, origem);
    c.zona("H", "agua_2", { ...x(g.a / 2, g.a), ...y2 }, ce.a0.FH, origem);
    return;
  }
  const [ef, gh] = d === 90 ? (["agua_1", "agua_2"] as const) : (["agua_2", "agua_1"] as const);
  c.zona("EF", ef, { u0: 0, u1: g.a, ...(ef === "agua_1" ? y1 : y2) }, ce.a90.EF, origem);
  c.zona("GH", gh, { u0: 0, u1: g.a, ...(gh === "agua_1" ? y1 : y2) }, ce.a90.GH, origem);
}

/**
 * Zonas de paredes e cobertura numa direção, com o Ce de cada uma. Fora do campo de uma tabela a superfície fica sem
 * zonas e sai uma pendência (decisão 3); as exceções da norma saem como aviso. Pendências e avisos não se repetem.
 */
export function zonasDaDirecao(
  g: GeometriaGalpao,
  cobertura: Cobertura,
  d: Direcao,
  altaTurbulencia: boolean,
  /** Sem paredes (cobertura isolada): a Tabela 6 nem é lida, sem zona, pendência nem aviso de parede. */
  semParedes = false,
  /** Só paredes (arco fechado, que tem a cobertura própria): as Tabelas 7, 8 e 9 nem são lidas. */
  soParedes = false,
): ZonasDaDirecao {
  const c = coletor(g, cobertura);
  if (!semParedes) zonasDasParedes(c, g, cobertura, d, altaTurbulencia);
  if (soParedes) return c.saida();
  switch (cobertura) {
    case "duas_aguas":
      zonasDuasAguas(c, g, d);
      break;
    case "uma_agua":
      zonasUmaAgua(c, g, d);
      break;
    case "calha_central":
      zonasCalha(c, g, d);
      break;
  }
  return c.saida();
}

/**
 * Ce das direções diagonais da uma água (Tabela 8, α = 45° e −45°), em tabela à parte: H na metade alta, L na baixa.
 * Fora do campo da Tabela 8 (inclusive θ < 5°, que vai pela Tabela 7): lista vazia.
 */
export function zonasDiagonaisUmaAgua(g: GeometriaGalpao): { direcao: 45 | -45; H: number; L: number }[] {
  const ce = g.hb < 2 ? ceUmaAgua(g.theta, g.ab) : null;
  if (!ce) return [];
  return [
    { direcao: 45, H: ce.a45.H, L: ce.a45.L },
    { direcao: -45, H: ce.am45.H, L: ce.am45.L },
  ];
}
