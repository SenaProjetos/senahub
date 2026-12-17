/**
 * Bloco "Lançar no TQS" (pedido do dono, 2026-12-15): os valores na ordem da tela Dados do edifício › Cargas › Vento
 * do TQS. Puro: sem I/O.
 *
 * Convenção confirmada pelo dono em 2026-12-16 (Ruling 17): o embasamento leva o C.A. desde a cota 0; a torre leva
 * "Def Cot" = Sim e "Cot ini" = topo do embasamento, medido do terreno. 0° = vento no sentido +X do modelo.
 */

import type { Turbulencia } from "./abaco-ca";
import { alturasDasFaixas, eixoDaDirecao, type EntradaEdificio, type ResultadoEdificio } from "./edificio";
import { s1NoPonto } from "./s1";
import { fmtNum } from "../../memoria";
import { DIRECOES, type Categoria, type Classe } from "./tipos";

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
const ORDEM_CLASSE: Record<Classe, number> = { A: 0, B: 1, C: 2 };

/**
 * Bloco do TQS. S1 = o maior entre direções e pavimentos (o TQS aceita um só); classe = a maior das direções;
 * uma linha por faixa em cada ângulo: a de baixo a partir da cota 0, as de cima com "Def Cot" e "Cot ini" no topo
 * da faixa de baixo, medido do terreno (Ruling 9). Faixa sem altura (só a laje do terreno) não recebe força e fica de
 * fora. `anguloEixoUGraus` ≠ 0 avisa que o 0° do TQS é o +X do modelo.
 */
export function blocoTqs(e: EntradaEdificio, r: ResultadoEdificio, anguloEixoUGraus = 0): BlocoTqs {
  const zs = e.pavimentos.filter((p) => p.cota >= e.cotaTerreno).map((p) => p.cota - e.cotaTerreno);
  const s1PorDirecao = DIRECOES.map((d) => zs.map((z) => s1NoPonto(e.s1[d], z)));
  const todos = s1PorDirecao.flat();
  const s1 = todos.length > 0 ? Math.max(...todos) : 1;
  const s1VariaComAltura = s1PorDirecao.some((lista) => lista.length > 0 && Math.max(...lista) - Math.min(...lista) > EPS);
  const s1VariaComDirecao =
    !s1VariaComAltura && s1PorDirecao.some((lista) => lista.length > 0 && Math.abs(lista[0] - s1) > EPS);

  const classe = DIRECOES.map((d) => r.classe[d]).reduce((a, b) => (ORDEM_CLASSE[b] > ORDEM_CLASSE[a] ? b : a));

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
