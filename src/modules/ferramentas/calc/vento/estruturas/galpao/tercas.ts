/**
 * Terças de cobertura e de fechamento do galpão (NBR 6123:2023): a envoltória, por terça, entre todos os casos de
 * carga. Puro.
 *
 * Decisão "terças" da spec, com a leitura conservadora onde ela é omissa: a terça é da vedação, então a pressão usa o
 * q da VEDAÇÃO (classe A em z = H), o mesmo das ações locais. Em cada caso a terça toma, entre
 * - as zonas da norma que a tocam em qualquer ponto do comprimento (extremos fechados, uma terça exatamente no limite de
 *   duas zonas pega as duas), recalculadas como (Ce − cpi)·q_vedação, e
 * - as ações locais cuja faixa a toca, com (cpe médio − cpi)·q_vedação,
 * o maior e o menor valor. Zona e ação local entram juntas: a sucção é a mais severa das duas (em geral a local) e a
 * sobrepressão vem da zona, nunca de menos. Isso vale para qualquer terça dentro de uma faixa local, comum ou de borda;
 * `tipo` só rotula a posição.
 *
 * Força em kN/m = pressão (N/m²) × espaçamento ÷ 1000, com o espaçamento inteiro como largura de influência (as terças
 * do beiral, da cumeeira e do topo da parede têm influência menor; a terça fica no lado seguro). Pressões em N/m²,
 * com sinal (positivo = sobrepressão): `pressaoMax` é a maior e `succaoMax` a menor de todas (a sucção mais severa).
 */

import type { CasoCarga } from "./casos";
import type { GeometriaGalpao } from "./entrada";
import type { Superficie } from "./zonas";

export type TipoTercaCobertura = "comum" | "borda" | "cumeeira";
/** `topo` é a terça da parede em z = altura da parede (junto ao beiral). */
export type TipoTercaFechamento = "comum" | "topo";

type Esforco = { pressaoMax: number; succaoMax: number; kNmMax: number; kNmMin: number };

export type TercaDaCobertura = Esforco & {
  /** Posição na projeção horizontal em y (m): 0 = parede y = 0, b = parede y = b. */
  y: number;
  tipo: TipoTercaCobertura;
};

export type TercaDoFechamento = Esforco & {
  parede: "parede_y0" | "parede_yb";
  /** Altura da terça de fechamento (m), de z = e até o topo da parede (a base não tem terça). */
  z: number;
  tipo: TipoTercaFechamento;
};

const TOL = 1e-6;
const RAD = Math.PI / 180;

const dentro = (coord: number, v0: number, v1: number) => v0 - TOL <= coord && coord <= v1 + TOL;

/** Maior e menor pressão (N/m²) entre os casos para a terça em `coord` (eixo v das superfícies dadas); null sem dados. */
function extremosEm(casos: CasoCarga[], superficies: Superficie[], coord: number): { max: number; min: number } | null {
  let max = -Infinity;
  let min = Infinity;
  const ver = (p: number) => {
    max = Math.max(max, p);
    min = Math.min(min, p);
  };
  for (const caso of casos) {
    const qv = caso.locais[0]?.q;
    for (const z of caso.zonas) {
      if (!superficies.includes(z.superficie) || !dentro(coord, z.ret.v0, z.ret.v1)) continue;
      ver(qv === undefined ? z.pressao : (z.ce - caso.cpi) * qv);
    }
    for (const l of caso.locais) {
      if (!superficies.includes(l.superficie)) continue;
      if (l.rets.some((r) => r.u1 - r.u0 > TOL && dentro(coord, r.v0, r.v1))) ver(l.pressao);
    }
  }
  return Number.isFinite(max) ? { max, min } : null;
}

const esforco = (e: { max: number; min: number }, esp: number): Esforco => ({
  pressaoMax: e.max,
  succaoMax: e.min,
  kNmMax: (e.max * esp) / 1000,
  kNmMin: (e.min * esp) / 1000,
});

/**
 * Terças da cobertura, de y = 0 a y = b, uma por posição (as duas águas entram: o vento não é simétrico). O espaçamento
 * `esp` é ao longo da água; na projeção cada passo é esp·cosθ, contado desde o beiral, e o meio (cumeeira, ou calha na
 * calha central) sempre tem terça. A uma água termina com a terça do beiral baixo em y = b. Cumeeira só nas duas águas;
 * a calha central (θ negativo) não tem. Posição sem dados (fora da tabela) não sai.
 */
export function tercasDaCobertura(casos: CasoCarga[], g: GeometriaGalpao, esp: number): TercaDaCobertura[] {
  if (!(esp > 0) || !Number.isFinite(esp)) return [];
  const duasAguas = casos.some((c) => c.zonas.some((z) => z.superficie === "agua_2"));
  const calha = g.theta < 0;
  const passo = esp * Math.cos(g.theta * RAD);
  const fim = duasAguas ? g.b / 2 : g.b;
  const ate: number[] = [];
  for (let k = 0; k * passo < fim - TOL; k++) ate.push(k * passo);
  ate.push(fim);
  const posicoes = duasAguas ? [...ate, ...ate.slice(0, -1).map((y) => g.b - y)] : ate;
  const ys = [...new Set(posicoes.map((y) => Math.round(y * 1e9) / 1e9))].sort((m, n) => m - n);

  const saida: TercaDaCobertura[] = [];
  for (const y of ys) {
    const e = extremosEm(casos, ["agua_1", "agua_2"], y);
    if (!e) continue;
    const borda = y < TOL || y > g.b - TOL;
    const tipo: TipoTercaCobertura = borda ? "borda" : duasAguas && !calha && Math.abs(y - g.b / 2) < TOL ? "cumeeira" : "comum";
    saida.push({ y, tipo, ...esforco(e, esp) });
  }
  return saida;
}

/**
 * Terças de fechamento (longarinas) das paredes longas: uma por parede e por altura z = e, 2e… até o topo da parede
 * (na uma água o lado alto vai até H). A mesma regra de `tercasDaCobertura`, com o `y` no lugar de `z`. Parede sem
 * zona (fora da tabela) não sai. A geometria `_g` só mantém a assinatura igual à da cobertura: as alturas saem das zonas.
 */
export function tercasDoFechamento(casos: CasoCarga[], _g: GeometriaGalpao, esp: number): TercaDoFechamento[] {
  if (!(esp > 0) || !Number.isFinite(esp)) return [];
  const saida: TercaDoFechamento[] = [];
  for (const parede of ["parede_y0", "parede_yb"] as const) {
    const topo = Math.max(0, ...casos.flatMap((c) => c.zonas.filter((z) => z.superficie === parede).map((z) => z.ret.v1)));
    if (topo <= TOL) continue;
    const zs: number[] = [];
    for (let k = 1; k * esp < topo - TOL; k++) zs.push(k * esp);
    zs.push(topo);
    for (const z of zs) {
      const e = extremosEm(casos, [parede], z);
      if (!e) continue;
      saida.push({ parede, z, tipo: z === topo ? "topo" : "comum", ...esforco(e, esp) });
    }
  }
  return saida;
}
