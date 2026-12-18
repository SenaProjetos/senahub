/**
 * Bloco "Lançar no TQS" (pedido do dono, 2026-12-15): os valores na ordem da tela Dados do edifício › Cargas › Vento
 * do TQS. Puro: sem I/O.
 *
 * Convenção confirmada pelo dono em 2026-12-16 (Ruling 17): o embasamento leva o C.A. desde a cota 0; a torre leva
 * "Def Cot" = Sim e "Cot ini" = topo do embasamento, medido do terreno. 0° = vento no sentido +X do modelo.
 */

import type { Turbulencia } from "./abaco-ca";
import { alturasDasFaixas, eixoDaDirecao, menorClasse, type EntradaEdificio, type ResultadoEdificio } from "./edificio";
import { s1NoPonto } from "./s1";
import { fmtFixo, fmtNum } from "../../memoria";
import { DIRECOES, type Categoria, type Classe, type Direcao } from "./tipos";

export type LinhaTqs = { angulo: 90 | 270 | 0 | 180; ca: number | null; defCot: boolean; cotIni: number };

export type BlocoTqs = {
  v0: number;
  s1: number;
  s1VariaComAltura: boolean;
  categoria: Categoria;
  classe: Classe;
  s3: number;
  fv: number;
  excentricidadePercent: 7.5 | 15;
  turbulencia: Turbulencia;
  linhas: LinhaTqs[];
  avisos: string[];
};

/** Ordem dos ângulos na tabela do TQS. */
export const ANGULOS_TQS = [90, 270, 0, 180] as const;

/** Nota da tabela do TQS (memória, planilha e tela usam esta mesma frase). */
export const NOTA_COT_INI_TQS = "Cot ini das faixas de cima = topo da faixa de baixo, medido do terreno.";

const EPS = 1e-9;

/**
 * Atrito (6.1.5) fora da tabela: a frase com cada F' > 0 (faixa, direção, cota), para o bloco do TQS, a memória e a
 * planilha. O atrito NÃO entra nas forças por pavimento nem no TQS: quem lança precisa aplicá-lo à parte. Nulo sem atrito.
 */
export function avisoDoAtrito(e: EntradaEdificio, r: ResultadoEdificio): string | null {
  const lista = r.atrito.filter((a) => a.forca > 0);
  if (lista.length === 0) return null;
  const itens = lista.map(
    (a) =>
      `F' = ${fmtFixo(a.forca, 2)} kN (faixa "${nomeDaFaixa(e, a.faixa)}", vento a ${a.direcao}°, ` +
      `na cota ${fmtFixo(a.cota, 2)} m)`,
  );
  return (
    "O atrito (6.1.5) NÃO está incluído nas forças da tabela nem no bloco do TQS: aplique à parte, na direção do " +
    `vento, ${itens.join("; ")}.`
  );
}

/** Linha embaixo da tabela de forças de uma direção: o F' dela, se houver (nulo sem atrito nessa direção). */
export function notaDoAtritoNaDirecao(e: EntradaEdificio, r: ResultadoEdificio, d: Direcao): string | null {
  const lista = r.atrito.filter((a) => a.direcao === d && a.forca > 0);
  if (lista.length === 0) return null;
  const itens = lista.map(
    (a) => `F' = ${fmtFixo(a.forca, 2)} kN na faixa "${nomeDaFaixa(e, a.faixa)}", cota ${fmtFixo(a.cota, 2)} m`,
  );
  return (
    `Atrito (6.1.5), não incluído nesta tabela nem na cortante da base: ${itens.join("; ")}. ` +
    "Aplique à parte, na direção do vento."
  );
}

const nomeDaFaixa = (e: EntradaEdificio, k: number) => e.faixas[k]?.nome || `Faixa ${k + 1}`;

/** "0° e 180° B, 90° e 270° C" por faixa ("Torre: …; Base: …"); sem o nome quando há uma faixa só. */
export function listaDeClasses(e: EntradaEdificio, r: ResultadoEdificio): string {
  const faixas = [...new Set(r.classes.map((c) => c.faixa))];
  const porFaixa = faixas.map((k) => {
    const eixos = r.classes.filter((c) => c.faixa === k);
    const iguais = eixos.every((c) => c.classe === eixos[0].classe);
    const texto = iguais
      ? `${eixos[0].classe} nas quatro direções`
      : eixos.map((c) => `${c.direcao}° e ${c.direcao + 180}° ${c.classe}`).join(", ");
    return faixas.length > 1 ? `${nomeDaFaixa(e, k)}: ${texto}` : texto;
  });
  return porFaixa.join("; ");
}

/**
 * Bloco do TQS. S1 = o maior entre direções e pavimentos (o TQS aceita um só); classe = a MENOR entre faixas e direções
 * (a de S2 maior, a favor da segurança; Rulings 41 e 44), com aviso quando elas diferem;
 * uma linha por faixa em cada ângulo: a de baixo a partir da cota 0, as de cima com "Def Cot" e "Cot ini" no topo
 * da faixa de baixo, medido do terreno (Ruling 9). Faixa no nível do terreno não recebe força própria e fica de fora.
 * `anguloEixoUGraus` ≠ 0 avisa que o 0° do TQS é o +X do modelo.
 */
export function blocoTqs(e: EntradaEdificio, r: ResultadoEdificio, anguloEixoUGraus = 0): BlocoTqs {
  const zs = e.pavimentos.filter((p) => p.cota >= e.cotaTerreno).map((p) => p.cota - e.cotaTerreno);
  const s1PorDirecao = DIRECOES.map((d) => zs.map((z) => s1NoPonto(e.s1[d], z)));
  const todos = s1PorDirecao.flat();
  const s1 = todos.length > 0 ? Math.max(...todos) : 1;
  const s1VariaComAltura = s1PorDirecao.some((lista) => lista.length > 0 && Math.max(...lista) - Math.min(...lista) > EPS);
  const s1VariaComDirecao =
    !s1VariaComAltura && s1PorDirecao.some((lista) => lista.length > 0 && Math.abs(lista[0] - s1) > EPS);

  const classe = r.classes.length > 0 ? menorClasse(r.classes.map((c) => c.classe)) : "C";
  const classeVaria = r.classes.some((c) => c.classe !== classe);

  const alturas = alturasDasFaixas(e);
  const comForca = alturas.map((_, k) => k).filter((k) => alturas[k].recebeForca);
  const linhas: LinhaTqs[] = [];
  for (const angulo of ANGULOS_TQS) {
    const eixo = eixoDaDirecao(angulo);
    comForca.forEach((k, posicao) => {
      linhas.push({
        angulo,
        ca: r.ca.find((c) => c.faixa === k && c.direcao === eixo)?.ca ?? null,
        defCot: posicao > 0,
        cotIni: posicao === 0 ? 0 : alturas[k - 1].altura,
      });
    });
  }

  const avisos: string[] = [];
  if (s1VariaComAltura) {
    avisos.push(
      `O S1 varia com a altura: o TQS recebe um só, e vai o maior (${fmtNum(s1, 3)}). ` +
        "O S1 de cada altura só entra lançando as forças da tabela por pavimento.",
    );
  } else if (s1VariaComDirecao) {
    avisos.push(
      `O S1 muda com a direção: o TQS recebe um só, e vai o maior (${fmtNum(s1, 3)}). ` +
        "Para o S1 de cada direção, lance as forças da tabela por pavimento.",
    );
  }
  if (classeVaria) {
    avisos.push(
      `A classe muda com a faixa ou a direção (${listaDeClasses(e, r)}): o TQS recebe uma só, e vai a menor ` +
        `(${classe}), a de mais vento. Com ela, o TQS dá forças maiores que as da tabela onde a classe é outra; para a ` +
        "classe de cada faixa e direção, lance as forças da tabela por pavimento.",
    );
  }
  const atrito = avisoDoAtrito(e, r);
  if (atrito) avisos.push(atrito);
  if (linhas.some((l) => l.ca === null)) {
    avisos.push("Há C.A. sem valor (fora do ábaco): informe o Ca manual antes de lançar.");
  }
  if (Math.abs(anguloEixoUGraus) > EPS) {
    avisos.push(
      `Os eixos usados (U/V) estão girados ${fmtNum(anguloEixoUGraus, 1)}° em relação ao X/Y do modelo: ` +
        "no TQS, o 0° é o +X do modelo.",
    );
  }

  return {
    v0: e.v0,
    s1,
    s1VariaComAltura,
    categoria: e.categoria,
    classe,
    s3: r.s3,
    fv: e.fv,
    excentricidadePercent: e.vizinhanca ? 15 : 7.5,
    turbulencia: e.turbulencia,
    linhas,
    avisos,
  };
}
