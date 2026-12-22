/**
 * Geometria do galpão (NBR 6123:2023). Puro. θ, i e c são a mesma inclinação em três unidades: `inclinacao` guarda o que
 * a pessoa digitou e o resto é derivado. Na calha central θ e i saem NEGATIVOS (a Tabela 9 é para θ de −10° a −15°) e o
 * sinal digitado não importa: a calha sempre usa o módulo digitado, com sinal negativo. Na calha h é o beiral (topo das
 * paredes), a cobertura desce até a calha em h − c, e h'p é a platibanda acima do beiral (figura da Tabela 9).
 */

import type { Cobertura, EntradaGalpao, GeometriaGalpao } from "./entrada";

const RAD = Math.PI / 180;

type Parte = Pick<EntradaGalpao, "cobertura" | "b" | "inclinacao">;

/** Vão horizontal que a subida `c` vence: b/2 nas duas águas e na calha, b na uma água. */
const vaoDaSubida = (e: Pick<EntradaGalpao, "cobertura" | "b">) => (e.cobertura === "uma_agua" ? e.b : e.b / 2);

/** θ em graus, derivado do que foi digitado (negativo na calha). Sem validação: `regras.ts` confere o resultado. */
export function thetaDaInclinacao(e: Parte): number {
  const { modo, valor } = e.inclinacao;
  const modulo = e.cobertura === "calha_central" ? Math.abs(valor) : valor;
  const sinal = e.cobertura === "calha_central" ? -1 : 1;
  switch (modo) {
    case "graus":
      return sinal * modulo;
    case "porcento":
      return sinal * Math.atan(modulo / 100) / RAD;
    case "altura":
      return sinal * Math.atan(modulo / vaoDaSubida(e)) / RAD;
  }
}

export function geometriaGalpao(e: EntradaGalpao): GeometriaGalpao {
  const { a, b, h } = e;
  const calha = e.cobertura === "calha_central";
  const { modo, valor } = e.inclinacao;
  const theta = thetaDaInclinacao(e);
  const tg = Math.tan(Math.abs(theta) * RAD);
  const vao = vaoDaSubida(e);

  // O que foi digitado vale como está; só o resto é derivado.
  const c = modo === "altura" ? Math.abs(valor) : vao * tg;
  const i = modo === "porcento" ? (calha ? -Math.abs(valor) : valor) : (calha ? -100 : 100) * tg;

  return {
    a,
    b,
    h,
    theta,
    i,
    c,
    H: calha ? h + e.platibanda : h + c,
    hb: h / b,
    ab: a / b,
    x1: Math.min(Math.max(b / 3, a / 4), 2 * h),
    y: Math.min(h, 0.15 * b),
    faixaCpeParede: Math.min(0.2 * b, h),
    comprimentoAgua: vao / Math.cos(theta * RAD),
    ...(calha ? { hp: e.platibanda } : {}),
  };
}

/**
 * Alturas de referência do q (uma regra só para casos, resultado e memória): a cobertura (e a vedação, a telha, a terça
 * e a fixação) leva o q em H, o ponto mais alto; na calha central o q é o do beiral h (a calha fica abaixo e a platibanda
 * é calculada à parte). As paredes vão até o beiral h; na uma água o lado alto vai até H.
 */
export function alturaDeReferencia(g: GeometriaGalpao, cobertura: Cobertura): { cobertura: number; paredes: number } {
  return {
    cobertura: cobertura === "calha_central" ? g.h : g.H,
    paredes: cobertura === "uma_agua" ? g.H : g.h,
  };
}
