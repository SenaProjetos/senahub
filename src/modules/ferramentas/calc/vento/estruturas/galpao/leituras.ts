/**
 * Leituras de tabela do galpão (NBR 6123:2023, spec da fase 3 §3.2): as interpolações, leituras entre linhas, extrapolações
 * e extensões que o motor faz nas Tabelas 6 a 9 e no cpi de abertura dominante, derivadas da MESMA entrada que o motor lê
 * (h/b, a/b, θ, h'p/h, proporção do cpi) e com as mesmas condições de `coeficientes.ts`, `zonas.ts` e `locais.ts`. Puro.
 *
 * O resultado do galpão não muda (nem o snapshot): esta lista é calculada à parte. Uma entrada que cai numa linha tabelada
 * não gera leitura, e numa interpolação só entram as colunas cujas duas linhas vizinhas diferem (as outras são o valor da
 * tabela). Faixas em que a norma dá um valor só (h/b da Tab. 6 e 7, a/b ≤ 3/2 ou ≥ 2, cpi de 6 em diante) não geram leitura.
 * Os avisos que viraram leitura saem da lista de quem mostra (`avisosSemLeituras`), pela frase.
 */

import { fmtFixo, fmtNum } from "../../../../memoria";
import type { CondicaoCpi } from "../tipos";
import {
  ceCalhaCentral,
  ceDuasAguas,
  ceParedes,
  ceUmaAgua,
  cpiAberturaBarlavento,
  faixaHb,
  LINHAS_TAB8,
  linhasTab7,
  PROPORCOES_CPI_BARLAVENTO,
  type CeDuasAguas,
  type CeParedes,
  type CeUmaAgua,
  type FaixaHb,
} from "../coeficientes";
import { juntarLeituras, type Leitura } from "../leituras";
import { fmtSinal } from "../unidades";
import type { Cobertura, EntradaGalpao, GeometriaGalpao } from "./entrada";
import { geometriaGalpao } from "./geometria";
import { avisoTab9LocaisAb, avisoTab9LocaisTheta, calhaTemAcoesLocais, thetaEntreFigurasDaCalha } from "./locais";
import { problemasDoGalpao } from "./regras";
import { AVISO_TAB6_AB_ACIMA_DE_4, AVISO_TAB8_ABAIXO_DE_5, avisoTab9Hb, FOLGA_HB_CALHA } from "./zonas";

const EPS = 1e-9;

const f2 = (n: number) => fmtFixo(n, 2);
const coef = (n: number) => fmtSinal(n, 2);

const ROTULO_FAIXA: Record<FaixaHb, string> = {
  ate_meio: "h/b ≤ 1/2",
  ate_1_5: "1/2 < h/b ≤ 3/2",
  ate_6: "3/2 < h/b ≤ 6",
};

/** As duas linhas tabeladas em volta de x; null quando x cai numa linha ou fora da tabela (as mesmas comparações do motor). */
function linhasVizinhas(x: number, linhas: readonly number[]): [number, number] | null {
  for (let i = 0; i + 1 < linhas.length; i++) {
    const lo = linhas[i]!;
    const hi = linhas[i + 1]!;
    if (x > lo && x < hi) return [lo, hi];
  }
  return null;
}

type Coluna<T> = [nome: string, ler: (ce: T) => number | null];

/** "EFI −1,08; FH −0,52": as colunas interpoladas cujas linhas vizinhas diferem. */
function interpoladas<T>(colunas: Coluna<T>[], valor: T, lo: T, hi: T): string {
  return colunas
    .filter(([, ler]) => ler(lo) !== ler(hi))
    .map(([nome, ler]) => `${nome} ${coef(ler(valor)!)}`)
    .join("; ");
}

/** Lidas entre linhas pelo pior dos vizinhos (decisão 1): sai a coluna com valor que não é o mesmo nas duas linhas. */
function entreLinhas<T>(colunas: Coluna<T>[], valor: T, lo: T, hi: T): string {
  return colunas
    .filter(([, ler]) => {
      const v = ler(valor);
      const a = ler(lo);
      const b = ler(hi);
      return v !== null && !(a !== null && b !== null && a === b);
    })
    .map(([nome, ler]) => `${nome} ${coef(ler(valor)!)}`)
    .join("; ");
}

/** Interpolação pela nota de a/b (A3B3, IJ): entre o valor em a/b = 1 e −0,2 em a/b ≥ 2. */
const naNotaDeAb = (ab: number) => ab > 1 && ab < 2;

// ---------------------------------------------------------------------------------------------------------------
// Tabela 6
// ---------------------------------------------------------------------------------------------------------------

const COLUNAS_TAB6: Coluna<CeParedes>[] = [
  ["A1B1", (c) => c.a0.A1B1],
  ["A2B2", (c) => c.a0.A2B2],
  ["C", (c) => c.a0.C],
  ["D", (c) => c.a0.D],
  ["A", (c) => c.a90.A],
  ["B", (c) => c.a90.B],
  ["C1D1", (c) => c.a90.C1D1],
  ["C2D2", (c) => c.a90.C2D2],
  ["cpe médio", (c) => c.cpeMedio],
];

/** Tabela 6 (paredes): a/b entre 3/2 e 2 (Nota 2), A3B3 pela Nota 3 e a/b > 4 (linha 2 ≤ a/b ≤ 4). */
export function leiturasTab6(hb: number, ab: number): Leitura[] {
  const ce = ceParedes(hb, ab);
  const faixa = faixaHb(hb);
  if (!ce || !faixa) return [];
  const saida: Leitura[] = [];
  const entrada = `a/b = ${f2(ab)}`;
  if (ab > 1.5 && ab < 2) {
    const resultado = interpoladas(COLUNAS_TAB6, ce, ceParedes(hb, 1.5)!, ceParedes(hb, 2)!);
    if (resultado) {
      saida.push({
        chave: "tab6.ab",
        tabela: "Tab. 6",
        tipo: "interpolacao",
        grandeza: `Ce e cpe médio das paredes (${ROTULO_FAIXA[faixa]}, Nota 2)`,
        entrada,
        base: "a/b 3/2 e 2",
        resultado,
      });
    }
  }
  if (naNotaDeAb(ab)) {
    saida.push({
      chave: "tab6.a3b3",
      tabela: "Tab. 6",
      tipo: "interpolacao",
      grandeza: `Ce das faixas A3 e B3 (${ROTULO_FAIXA[faixa]}, Nota 3)`,
      entrada,
      base: "a/b 1 e 2",
      resultado: coef(ce.a0.A3B3),
    });
  }
  if (ab > 4) {
    saida.push({
      chave: "tab6.ab4",
      tabela: "Tab. 6",
      tipo: "extrapolacao",
      grandeza: `Ce e cpe médio das paredes (${ROTULO_FAIXA[faixa]})`,
      entrada,
      base: "a/b de 1 a 4",
      resultado: "linha 2 ≤ a/b ≤ 4",
      texto: AVISO_TAB6_AB_ACIMA_DE_4,
    });
  }
  return saida;
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela 7 (duas águas; uma água com θ < 5° pela Nota 2 da Tabela 8)
// ---------------------------------------------------------------------------------------------------------------

const CE_TAB7: Coluna<CeDuasAguas>[] = [
  ["EFI", (c) => c.a90.EFI],
  ["GHJ", (c) => c.a90.GHJ],
  ["EG", (c) => c.a0.EG],
  ["FH", (c) => c.a0.FH],
];

const CPE_TAB7: Coluna<CeDuasAguas>[] = [
  ["Oitão", (c) => c.cpeMedio.oitao],
  ["Canto do beiral", (c) => c.cpeMedio.cantoBeiral],
  ["Beiral", (c) => c.cpeMedio.beiral],
  ["Cumeeira", (c) => c.cpeMedio.cumeeira],
];

function leiturasTab7(g: GeometriaGalpao): Leitura[] {
  const ce = ceDuasAguas(g.hb, g.theta, g.ab);
  const faixa = faixaHb(g.hb);
  const linhas = linhasTab7(g.hb);
  if (!ce || !faixa || !linhas) return [];
  // Ordem da lista: Ce, IJ, cpe médio.
  const saida: Leitura[] = [];
  let cpe: Leitura | null = null;
  const vizinhas = linhasVizinhas(g.theta, linhas);
  if (vizinhas) {
    const [lo, hi] = vizinhas;
    const ceLo = ceDuasAguas(g.hb, lo, g.ab)!;
    const ceHi = ceDuasAguas(g.hb, hi, g.ab)!;
    const comum = { tabela: "Tab. 7", entrada: `θ = ${fmtFixo(g.theta, 1)}°`, base: `θ ${fmtNum(lo)}° e ${fmtNum(hi)}°` };
    const ceLido = interpoladas(CE_TAB7, ce, ceLo, ceHi);
    if (ceLido) {
      saida.push({ chave: "tab7.ce", tipo: "interpolacao", grandeza: `Ce da cobertura (${ROTULO_FAIXA[faixa]})`, resultado: ceLido, ...comum });
    }
    const cpeLido = entreLinhas(CPE_TAB7, ce, ceLo, ceHi);
    if (cpeLido) {
      cpe = {
        chave: "tab7.cpe",
        tipo: "entre_linhas",
        grandeza: `cpe médio da cobertura (${ROTULO_FAIXA[faixa]}, o pior das duas linhas)`,
        resultado: cpeLido,
        ...comum,
      };
    }
  }
  if (naNotaDeAb(g.ab)) {
    saida.push({
      chave: "tab7.ij",
      tabela: "Tab. 7",
      tipo: "interpolacao",
      grandeza: "Ce das faixas I e J (Nota 3, entre FH e −0,2)",
      entrada: `a/b = ${f2(g.ab)}`,
      base: "a/b 1 e 2",
      resultado: coef(ce.a0.IJ),
    });
  }
  if (cpe) saida.push(cpe);
  return saida;
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela 8 (uma água)
// ---------------------------------------------------------------------------------------------------------------

const CE_TAB8: Coluna<CeUmaAgua>[] = [
  ["90° HI", (c) => c.a90.HI],
  ["90° LJ", (c) => c.a90.LJ],
  ["45° H", (c) => c.a45.H],
  ["45° L", (c) => c.a45.L],
  ["0° Hᵃ e Lᵃ", (c) => c.a0.HLa],
  ["0° Hᵇ e Lᵇ", (c) => c.a0.HLb],
  ["−45° H", (c) => c.am45.H],
  ["−45° L", (c) => c.am45.L],
  ["−90° HI", (c) => c.am90.HI],
  ["−90° LJ", (c) => c.am90.LJ],
];

const CPE_TAB8: Coluna<CeUmaAgua>[] = [
  ["H1", (c) => c.cpeMedio.H1],
  ["H2", (c) => c.cpeMedio.H2],
  ["L1", (c) => c.cpeMedio.L1],
  ["L2", (c) => c.cpeMedio.L2],
  ["He", (c) => c.cpeMedio.He],
  ["Le", (c) => c.cpeMedio.Le],
];

function leiturasUmaAgua(g: GeometriaGalpao): Leitura[] {
  if (g.theta < 5) {
    const nota2: Leitura = {
      chave: "tab8.nota2",
      tabela: "Tab. 8",
      tipo: "extensao",
      grandeza: "Telhado de uma água",
      entrada: `θ = ${fmtFixo(g.theta, 1)}°`,
      base: "Tab. 8: θ de 5° a 30°",
      resultado: "pela Tab. 7 (Nota 2)",
      texto: AVISO_TAB8_ABAIXO_DE_5,
    };
    return [nota2, ...leiturasTab7(g)];
  }
  const ce = g.hb < 2 ? ceUmaAgua(g.theta, g.ab) : null;
  if (!ce) return [];
  const saida: Leitura[] = [];
  const vizinhas = linhasVizinhas(g.theta, LINHAS_TAB8);
  let cpe: Leitura | null = null;
  if (vizinhas) {
    const [lo, hi] = vizinhas;
    const ceLo = ceUmaAgua(lo, g.ab)!;
    const ceHi = ceUmaAgua(hi, g.ab)!;
    const comum = { tabela: "Tab. 8", entrada: `θ = ${fmtFixo(g.theta, 1)}°`, base: `θ ${fmtNum(lo)}° e ${fmtNum(hi)}°` };
    const ceLido = interpoladas(CE_TAB8, ce, ceLo, ceHi);
    if (ceLido) saida.push({ chave: "tab8.ce", tipo: "interpolacao", grandeza: "Ce da cobertura", resultado: ceLido, ...comum });
    const cpeLido = entreLinhas(CPE_TAB8, ce, ceLo, ceHi);
    if (cpeLido) {
      cpe = { chave: "tab8.cpe", tipo: "entre_linhas", grandeza: "cpe médio da cobertura (o pior das duas linhas)", resultado: cpeLido, ...comum };
    }
  }
  if (naNotaDeAb(g.ab)) {
    saida.push({
      chave: "tab8.ij",
      tabela: "Tab. 8",
      tipo: "interpolacao",
      grandeza: "Ce das faixas I e J (Nota 1, entre Hᵃ/Lᵃ e −0,2)",
      entrada: `a/b = ${f2(g.ab)}`,
      base: "a/b 1 e 2",
      resultado: coef(ce.a0.IJ),
    });
  }
  if (cpe) saida.push(cpe);
  return saida;
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela 9 (calha central)
// ---------------------------------------------------------------------------------------------------------------

type CeCalha = NonNullable<ReturnType<typeof ceCalhaCentral>>;
const CE_TAB9: Coluna<CeCalha>[] = [
  ["EF", (c) => c.a90.EF],
  ["GH", (c) => c.a90.GH],
  ["EG", (c) => c.a0.EG],
  ["FH", (c) => c.a0.FH],
];

function leiturasCalha(g: GeometriaGalpao): Leitura[] {
  if (Math.abs(g.hb - 0.5) > FOLGA_HB_CALHA + EPS) return [];
  const hpSobreH = (g.hp ?? 0) / g.h;
  const ce = ceCalhaCentral(g.ab, hpSobreH);
  // Fora da Tab. 9 (a/b ou h'p/h) é pendência do motor: nada foi lido, nem a folga de h/b.
  if (!ce) return [];
  const saida: Leitura[] = [];
  if (Math.abs(g.hb - 0.5) > EPS) {
    saida.push({
      chave: "tab9.hb",
      tabela: "Tab. 9",
      tipo: "extrapolacao",
      grandeza: "Ce e cpe médio da calha central",
      entrada: `h/b = ${f2(g.hb)}`,
      base: "h/b = 0,5",
      resultado: "valores de h/b = 0,5",
      texto: avisoTab9Hb(g),
    });
  }
  if (hpSobreH > 0.05 && hpSobreH < 0.1) {
    // Entre as linhas "até 0,05" e "0,1 a 0,2" vale a de cima (`ceCalhaCentral`); saem as colunas que diferem.
    const resultado = entreLinhas(CE_TAB9, ce, ceCalhaCentral(g.ab, 0.05)!, ceCalhaCentral(g.ab, 0.1)!);
    if (resultado) {
      saida.push({
        chave: "tab9.hp",
        tabela: "Tab. 9",
        tipo: "entre_linhas",
        grandeza: "Ce da cobertura",
        entrada: `h'p/h = ${f2(hpSobreH)}`,
        base: "h'p/h até 0,05 e de 0,1 a 0,2",
        resultado,
        texto:
          `Tabela 9: h'p/h = ${f2(hpSobreH)} fica entre as linhas "até 0,05" e "0,1 a 0,2", e vale a linha ` +
          `"0,1 a 0,2" (a de cima).`,
      });
    }
  }
  if (naNotaDeAb(g.ab)) {
    const resultado = interpoladas(CE_TAB9, ce, ceCalhaCentral(1, hpSobreH)!, ceCalhaCentral(2, hpSobreH)!);
    if (resultado) {
      saida.push({
        chave: "tab9.ab",
        tabela: "Tab. 9",
        tipo: "interpolacao",
        grandeza: "Ce da cobertura",
        entrada: `a/b = ${f2(g.ab)}`,
        base: "a/b 1 e 2",
        resultado,
      });
    }
  }
  if (calhaTemAcoesLocais(g)) {
    if (naNotaDeAb(g.ab)) {
      saida.push({
        chave: "tab9.locais",
        tabela: "Tab. 9",
        tipo: "extrapolacao",
        grandeza: "cpe médio das ações locais (decisão 9)",
        entrada: `a/b = ${f2(g.ab)}`,
        base: "figuras de a/b = 1 e 2",
        resultado: "figura de a/b = 2",
        texto: avisoTab9LocaisAb(g),
      });
    }
    if (thetaEntreFigurasDaCalha(g)) {
      saida.push({
        chave: "tab9.locais.theta",
        tabela: "Tab. 9",
        tipo: "entre_linhas",
        grandeza: "cpe médio das ações locais",
        entrada: `θ = ${fmtFixo(g.theta, 1)}°`,
        base: "figuras de θ = −10° e −15°",
        resultado: `figura de θ = ${g.theta <= -12.5 ? "−15°" : "−10°"}`,
        texto: avisoTab9LocaisTheta(g),
      });
    }
  }
  return saida;
}

// ---------------------------------------------------------------------------------------------------------------
// cpi (6.3.2) e montagem
// ---------------------------------------------------------------------------------------------------------------

/** cpi de abertura dominante a barlavento com a proporção entre duas linhas (de 6 em diante vale 0,8, sem leitura). */
export function leiturasCpi(c: CondicaoCpi): Leitura[] {
  if (c.tipo !== "barlavento") return [];
  const vizinhas = linhasVizinhas(c.proporcao, PROPORCOES_CPI_BARLAVENTO);
  const cpi = cpiAberturaBarlavento(c.proporcao);
  if (!vizinhas || cpi === null) return [];
  return [
    {
      chave: "cpi.barlavento",
      tabela: "6.3.2",
      tipo: "interpolacao",
      grandeza: "cpi, abertura dominante a barlavento",
      entrada: `proporção = ${f2(c.proporcao)}`,
      base: `proporção ${fmtNum(vizinhas[0])} e ${fmtNum(vizinhas[1])}`,
      resultado: coef(cpi),
    },
  ];
}

function leiturasDoTelhado(g: GeometriaGalpao, cobertura: Cobertura): Leitura[] {
  switch (cobertura) {
    case "duas_aguas":
      return leiturasTab7(g);
    case "uma_agua":
      return leiturasUmaAgua(g);
    case "calha_central":
      return leiturasCalha(g);
  }
}

/**
 * Leituras do galpão: Tab. 6 (sem `semParedes`), a tabela da cobertura e o cpi. Entrada com problema (`problemasDoGalpao`)
 * não tem leitura: o motor nem calcula.
 */
export function leiturasDoGalpao(e: EntradaGalpao, opcoes: { semParedes?: boolean } = {}): Leitura[] {
  if (problemasDoGalpao(e).length > 0) return [];
  const g = geometriaGalpao(e);
  return juntarLeituras(
    opcoes.semParedes ? [] : leiturasTab6(g.hb, g.ab),
    leiturasDoTelhado(g, e.cobertura),
    leiturasCpi(e.cpi),
  );
}

/** Os avisos sem os que viraram leitura (a mesma frase no `texto`), para não aparecerem duas vezes. */
export function avisosSemLeituras(avisos: string[], leituras: Leitura[]): string[] {
  const textos = new Set(leituras.map((l) => l.texto).filter((t): t is string => t !== undefined));
  return avisos.filter((a) => !textos.has(a));
}
