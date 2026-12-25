/**
 * Nomes e frases do arco comuns à memória (`memoria.ts`) e à tela da calculadora: a condição, o título de um caso, o sentido
 * escrito em palavras, o caso para baixo da entrada, o cartão "Método" (spec do arco §6), as linhas dos panos e o grupo
 * desenhado no corte. Puro, sem Zod.
 *
 * Sentido (spec do arco, Global Constraints): com cpi, positivo = sobrepressão, empurra a superfície (4.2.4), negativo =
 * sucção; no caso para baixo, positivo = ↓ comprime a cobertura, negativo = ↑ levanta. A saída sempre escreve o sentido.
 */

import { fmtFixo } from "../../../../memoria";
import { textoDoRet } from "../galpao/rotulos";
import type { Ret, Superficie } from "../galpao/zonas";
import { fmtKnTf, fmtSinal } from "../unidades";
import { TEXTO_EXTENSAO_ABERTO, type CasoArco, type PanoArco } from "./casos";
import type { CasoParaBaixo, EntradaArco } from "./entrada";
import type { CargaArco } from "./porticos";
import type { Parte } from "./tabelas";

const EPS = 1e-9;

/** Em minúsculas, para o meio da frase ("cobertura em arco fechada"). */
export const ROTULO_CONDICAO: Record<EntradaArco["condicao"], string> = {
  fechado: "fechada (com paredes)",
  aberto: "aberta (sem fechamento lateral)",
};

/** "Vento a 90°, cpi −0,30 (quatro faces permeáveis)", "Vento a 90°, cpi +0,8 — obstrução…", "Vento a 90°, Para baixo — …". */
export function tituloDoCasoArco(c: Pick<CasoArco, "direcao" | "tipo" | "rotulo">): string {
  if (c.tipo === "para_baixo") return `Vento a ${c.direcao}°, ${c.rotulo}`;
  return `Vento a ${c.direcao}°, ${c.rotulo.startsWith("cpi") ? c.rotulo : `cpi ${c.rotulo}`}`;
}

/** O sentido de um coeficiente, pressão ou carga normal do caso, em palavras. */
export function sentidoNoArco(valor: number, tipo: CasoArco["tipo"]): string {
  if (Math.abs(valor) < EPS) return "sem carga";
  if (tipo === "para_baixo") return valor > 0 ? "↓ comprime a cobertura" : "↑ levanta a cobertura";
  return valor > 0 ? "sobrepressão, empurra a cobertura" : "sucção, puxa a cobertura";
}

/** Sentido de uma carga normal de terça (envoltória entre casos): positivo empurra a cobertura, negativo puxa. */
export function sentidoDaTerca(valor: number): string {
  if (Math.abs(valor) < EPS) return "sem carga";
  return valor > 0 ? "empurra a cobertura" : "puxa a cobertura";
}

/** Componente horizontal (positivo = +Y, o sentido do vento a 90°) em palavras. */
export const sentidoFh = (fh: number) => (Math.abs(fh) < EPS ? "" : fh > 0 ? "para +Y" : "para −Y");

/** Componente vertical (positivo = para baixo) em palavras. */
export const sentidoFv = (fv: number) => (Math.abs(fv) < EPS ? "" : fv > 0 ? "para baixo" : "para cima");

/** O nome curto de cada opção do caso para baixo: o seletor da tela e o título do caso no DXF. */
export const ROTULO_CASO_PARA_BAIXO: Record<CasoParaBaixo["tipo"], string> = {
  tab25: "Tab. 25 equivalente",
  informado: "Coeficientes informados",
  nenhum: "Sem caso para baixo",
};

/** O caso para baixo escolhido, para a tabela da entrada. */
export function descricaoCasoParaBaixo(c: CasoParaBaixo): string {
  switch (c.tipo) {
    case "tab25":
      return "Tabela 25 equivalente (duas águas com tgθeq = 2f/b)";
    case "informado":
      return `Coeficientes informados pelo RT: partes 1–3 = ${fmtSinal(c.partes1a3, 2)}; partes 4–6 = ${fmtSinal(c.partes4a6, 2)}`;
    case "nenhum":
      return "Sem caso para baixo, por decisão do RT";
  }
}

/**
 * As linhas do cartão "Método" (spec do arco §6): a condição, no aberto a extensão por extenso, e os casos. `comCasoParaBaixo`
 * = o resultado tem caso para baixo (a regra do motor): `nenhum` e `tab25` fora de tgθeq não citam o caso.
 */
export function linhasDoMetodoArco(condicao: EntradaArco["condicao"], comCasoParaBaixo: boolean): string[] {
  if (condicao === "fechado") {
    return [
      "Método: cobertura em arco fechada — abóbada de 6.2.3 (Tabelas 15 a 17), paredes pela Tabela 6 e cpi por 6.3.2.",
      "Casos: 90° e 270° (perpendiculares à geratriz, Tabela 15) e 0° e 180° (paralelos à geratriz, Tabela 16), cada um " +
        "com cada hipótese de cpi, todos independentes.",
    ];
  }
  return [
    "Método: cobertura em arco aberta (sem fechamento lateral).",
    TEXTO_EXTENSAO_ABERTO,
    "Casos: 90°/270° (Tabela 15) e 0°/180° (Tabela 16) × cpi +0,8 (obstrução na borda de sotavento) e −0,3 (obstrução na " +
      `borda de barlavento)${comCasoParaBaixo ? ", e o caso para baixo em 90°/270° pela opção do RT" : ""}, todos independentes.`,
  ];
}

const fx = (n: number, casas: number) => (Number.isFinite(n) ? fmtFixo(n, casas) : "—");
const kNm2 = (nPorM2: number) => fmtKnTf(nPorM2 / 1000, 2, "kN/m²");

const rotuloPartes = (partes: Parte[]) => (partes.length === 1 ? `${partes[0]}` : `${partes[0]}–${partes[partes.length - 1]}`);

/**
 * Linhas dos panos (memória e tela): uma por parte em 90°/270°; em 0°/180° as seis partes de uma faixa (mesmo c) numa linha
 * só. Colunas: partes, trecho x (m), c, sentido, q (kN/m²), pressão kN/m² (tf/m²).
 */
export function linhasDosPanos(caso: Pick<CasoArco, "direcao" | "tipo" | "q" | "panos">): string[][] {
  const paralelo = caso.direcao === 0 || caso.direcao === 180;
  const grupos: { partes: Parte[]; pano: PanoArco }[] = [];
  for (const p of caso.panos) {
    const ultimo = grupos[grupos.length - 1];
    if (paralelo && ultimo && ultimo.pano.x0 === p.x0 && ultimo.pano.x1 === p.x1 && Math.abs(ultimo.pano.c - p.c) < EPS) {
      ultimo.partes.push(p.parte);
    } else {
      grupos.push({ partes: [p.parte], pano: p });
    }
  }
  return grupos.map(({ partes, pano }) => [
    rotuloPartes(partes),
    `${fx(pano.x0, 2)}–${fx(pano.x1, 2)}`,
    fmtSinal(pano.c, 2),
    sentidoNoArco(pano.c, caso.tipo),
    fx(caso.q / 1000, 3),
    kNm2(pano.pressao),
  ]);
}

/** Grupo de pórticos mais carregado do caso (maior |w| numa corda): é o desenhado no corte (memória e tela). */
export function grupoMaisCarregado(grupos: { cargas: CargaArco[] }[]): number {
  let melhor = -1;
  let maior = -Infinity;
  grupos.forEach((g, i) => {
    const m = Math.max(0, ...g.cargas.map((c) => Math.abs(c.w)));
    if (m > maior) {
      maior = m;
      melhor = i;
    }
  });
  return melhor;
}

/** Retângulo de uma zona ou ação local de parede/empena; a empena sobe ao topo do arco e é recortada pelo perfil. */
export const retDoArco = (s: Superficie, ret: Ret) =>
  s.startsWith("empena") ? `${textoDoRet(s, ret)} (recortado pelo perfil do arco)` : textoDoRet(s, ret);

/** Sentido de uma pressão ou carga de parede (fechado), em palavras. */
export const sentidoDaParede = (p: number) =>
  Math.abs(p) < EPS ? "sem carga" : p > 0 ? "sobrepressão, empurra a superfície" : "sucção, puxa a superfície";
