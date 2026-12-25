/**
 * Tabelas 15, 16 e 17 da NBR 6123:2023 (cobertura em arco, 6.2.3) e as leituras que a Tab. 15 gera (spec do arco §4.3,
 * decisão 3 do plano da fase 3). Puro: sem I/O.
 *
 * Tab. 15: interpolação dupla, primeiro em h/b dentro de cada linha de f/b (1/10 e 1/5), depois linear em f/b. Fora da
 * região sem extrapolação (f/b de 1/10 a 1/5 com h/b de 1/8 a 1; ou f/b = 1/5 com h/b de 0 a 5) vale a linha extrema mais
 * próxima, e a leitura é `extrapolacao`. Uma leitura por parte (`tab15.p1` … `tab15.p6`), do tipo mais grave das duas
 * direções. Como no galpão, uma entrada em linha tabelada não gera leitura, e numa interpolação só entra a parte cujos
 * valores vizinhos diferem (a parte com o mesmo valor nas duas linhas é o valor da tabela); uma extrapolação entra sempre.
 */

import { fmtFixo } from "../../../../memoria";
import { interpolarLinear } from "../interpolar";
import { tipoMaisGrave, type Leitura, type TipoLeitura } from "../leituras";
import { fmtSinal } from "../unidades";

export type Parte = 1 | 2 | 3 | 4 | 5 | 6;

export type Cpe6 = [number, number, number, number, number, number];

const EPS = 1e-9;

const PARTES: Parte[] = [1, 2, 3, 4, 5, 6];

type LinhaTab = { valor: number; rotulo: string };
type LinhaTab15 = LinhaTab & { cpe: Cpe6 };
type LinhaFb = LinhaTab & { linhas: LinhaTab15[] };

/** Tab. 15, f/ℓ2 = 1/10 (h/ℓ2 de 1/8 a 1). */
const TAB15_1_10: LinhaTab15[] = [
  { valor: 1 / 8, rotulo: "1/8", cpe: [-1.0, -0.4, -0.4, -0.4, -0.4, -0.3] },
  { valor: 1 / 4, rotulo: "1/4", cpe: [-1.2, -0.5, -0.4, -0.4, -0.4, -0.3] },
  { valor: 1 / 2, rotulo: "1/2", cpe: [-1.5, -1.0, -0.7, -0.5, -0.4, -0.3] },
  { valor: 1, rotulo: "1", cpe: [-1.6, -1.0, -0.8, -0.6, -0.4, -0.3] },
];

/** Tab. 15, f/ℓ2 = 1/5 (h/ℓ2 de 0 a 5). */
const TAB15_1_5: LinhaTab15[] = [
  { valor: 0, rotulo: "0", cpe: [0.3, -0.3, -0.6, -0.7, -0.6, -0.2] },
  { valor: 1 / 8, rotulo: "1/8", cpe: [-0.5, -0.5, -0.7, -0.7, -0.5, -0.2] },
  { valor: 1 / 4, rotulo: "1/4", cpe: [-0.9, -0.6, -0.8, -0.8, -0.4, -0.2] },
  { valor: 1 / 2, rotulo: "1/2", cpe: [-1.2, -0.7, -0.9, -0.8, -0.3, -0.2] },
  { valor: 1, rotulo: "1", cpe: [-1.4, -0.8, -0.9, -0.9, -0.4, -0.4] },
  { valor: 5, rotulo: "5", cpe: [-1.8, -1.0, -1.1, -1.2, -0.8, -0.7] },
];

const TAB15: LinhaFb[] = [
  { valor: 1 / 10, rotulo: "1/10", linhas: TAB15_1_10 },
  { valor: 1 / 5, rotulo: "1/5", linhas: TAB15_1_5 },
];

/** Onde x cai numa lista de linhas: em cima de uma, entre duas ou além da extrema (usa a extrema). */
type Posicao<T> =
  | { tipo: "exata"; linha: T }
  | { tipo: "extremo"; linha: T }
  | { tipo: "entre"; lo: T; hi: T; x: number };

function posicao<T extends LinhaTab>(x: number, linhas: readonly T[]): Posicao<T> {
  const primeira = linhas[0]!;
  const ultima = linhas[linhas.length - 1]!;
  if (x < primeira.valor - EPS) return { tipo: "extremo", linha: primeira };
  if (x > ultima.valor + EPS) return { tipo: "extremo", linha: ultima };
  for (const l of linhas) if (Math.abs(x - l.valor) <= EPS) return { tipo: "exata", linha: l };
  for (let i = 0; i + 1 < linhas.length; i++) {
    const lo = linhas[i]!;
    const hi = linhas[i + 1]!;
    if (x > lo.valor && x < hi.valor) return { tipo: "entre", lo, hi, x };
  }
  throw new RangeError(`Valor ${x} fora da tabela.`);
}

/** Valor de uma grandeza na posição (linear entre duas linhas). */
function ler<T extends LinhaTab>(p: Posicao<T>, valor: (l: T) => number): number {
  if (p.tipo !== "entre") return valor(p.linha);
  return interpolarLinear(p.x, [
    [p.lo.valor, valor(p.lo)],
    [p.hi.valor, valor(p.hi)],
  ]);
}

/** O que uma direção acrescenta à leitura de uma parte: extremo = extrapolação; entre com vizinhos diferentes = interpolação. */
function tipoDaDirecao<T extends LinhaTab>(p: Posicao<T>, valor: (l: T) => number): TipoLeitura | null {
  if (p.tipo === "extremo") return "extrapolacao";
  if (p.tipo === "entre" && Math.abs(valor(p.lo) - valor(p.hi)) > EPS) return "interpolacao";
  return null;
}

function maisGrave(a: TipoLeitura | null, b: TipoLeitura | null): TipoLeitura | null {
  if (!a) return b;
  if (!b) return a;
  return tipoMaisGrave(a, b);
}

function textoDaPosicao(nome: string, p: Posicao<LinhaTab>, extremo: string): string {
  if (p.tipo === "exata") return `${nome} = ${p.linha.rotulo}`;
  if (p.tipo === "extremo") return `${nome} = ${p.linha.rotulo} (${extremo})`;
  return `${nome} ${p.lo.rotulo} e ${p.hi.rotulo}`;
}

const TEXTO_EXTRAPOLACAO_TAB15 =
  "Fora da região tabelada da Tab. 15: vale a linha extrema mais próxima, e o valor é só estimativa até o responsável " +
  "técnico aprovar com justificativa.";

/**
 * cpe das seis partes (a partir do barlavento) pela Tab. 15, com as leituras de interpolação e extrapolação.
 * `fb` = f/ℓ2 e `hb` = h/ℓ2.
 */
export function tab15(fb: number, hb: number): { cpe: Cpe6; leituras: Leitura[] } {
  const pFb = posicao(fb, TAB15);
  const linhasFb = pFb.tipo === "entre" ? [pFb.lo, pFb.hi] : [pFb.linha];
  const nasLinhas = new Map(linhasFb.map((lf) => [lf, posicao(hb, lf.linhas)] as const));
  const naLinha = (lf: LinhaFb, i: number) => ler(nasLinhas.get(lf)!, (l) => l.cpe[i]!);

  const cpe = PARTES.map((_, i) => ler(pFb, (lf) => naLinha(lf, i))) as Cpe6;

  const textoH = (lf: LinhaFb) => textoDaPosicao("h/b", nasLinhas.get(lf)!, "extremo da linha");
  const textoFb = textoDaPosicao("f/b", pFb, "extremo da tabela");
  const base =
    pFb.tipo === "entre"
      ? `${linhasFb.map((lf) => `${textoH(lf)} na linha f/b = ${lf.rotulo}`).join("; ")}; ${textoFb}`
      : `${textoH(pFb.linha)}; ${textoFb}`;
  const entrada = `f/b = ${fmtFixo(fb, 3)}; h/b = ${fmtFixo(hb, 3)}`;

  const leituras: Leitura[] = [];
  PARTES.forEach((parte, i) => {
    let tipo: TipoLeitura | null = null;
    for (const lf of linhasFb) tipo = maisGrave(tipo, tipoDaDirecao(nasLinhas.get(lf)!, (l) => l.cpe[i]!));
    tipo = maisGrave(
      tipo,
      tipoDaDirecao(pFb, (lf) => naLinha(lf, i)),
    );
    if (!tipo) return;
    leituras.push({
      chave: `tab15.p${parte}`,
      tabela: "Tab. 15",
      tipo,
      grandeza: `cpe da parte ${parte} (vento perpendicular à geratriz)`,
      entrada,
      base,
      resultado: fmtSinal(cpe[i]!, 2),
      ...(tipo === "extrapolacao" ? { texto: TEXTO_EXTRAPOLACAO_TAB15 } : {}),
    });
  });
  return { cpe, leituras };
}

// ---------------------------------------------------------------------------------------------------------------
// Tabelas 16 e 17
// ---------------------------------------------------------------------------------------------------------------

export type FaixaTab16 = "A" | "B" | "C" | "D";

/** Tab. 16 (vento paralelo à geratriz): A1+A2, B, C e D1+D2, em quatro faixas iguais de a/4 a partir do barlavento. */
export const TAB16: Readonly<Record<FaixaTab16, number>> = { A: -0.8, B: -0.6, C: -0.3, D: -0.2 };

/** Tab. 17: ações locais A1 e D1, nas faixas das duas extremidades do comprimento a. */
export const TAB17_LOCAL = -1.8;

/**
 * Faixa da Tab. 16 em que cai a abscissa x (0 ≤ x ≤ a), contada a partir do barlavento (x = 0 ou x = a). Um x em cima da
 * divisa entre duas faixas é da faixa seguinte (a mais a sotavento).
 */
export function faixaTab16(x: number, a: number, barlaventoEmZero: boolean): FaixaTab16 {
  const d = barlaventoEmZero ? x : a - x;
  const quarto = a / 4;
  if (d < quarto - EPS) return "A";
  if (d < 2 * quarto - EPS) return "B";
  if (d < 3 * quarto - EPS) return "C";
  return "D";
}

// ---------------------------------------------------------------------------------------------------------------
// Campo dos ensaios (Fig. 7-a)
// ---------------------------------------------------------------------------------------------------------------

/** 0,5·b < a < 3·b (estrito): fora dele, uma leitura `extrapolacao` (`campo.623`). */
export function leituraCampoEnsaios(a: number, b: number): Leitura[] {
  if (a > 0.5 * b + EPS && a < 3 * b - EPS) return [];
  return [
    {
      chave: "campo.623",
      tabela: "6.2.3",
      tipo: "extrapolacao",
      grandeza: "Coeficientes da cobertura em arco (Tab. 15 a 17)",
      entrada: `a/b = ${fmtFixo(a / b, 2)}`,
      base: "0,5 < a/b < 3 (Fig. 7-a)",
      resultado: "Tab. 15 a 17 sem correção",
      texto:
        `Arco fora do campo dos ensaios de 6.2.3 (0,5·b < a < 3·b, aqui a/b = ${fmtFixo(a / b, 2)}): os coeficientes das ` +
        "Tab. 15 a 17 são só estimativa até o responsável técnico aprovar com justificativa.",
    },
  ];
}
