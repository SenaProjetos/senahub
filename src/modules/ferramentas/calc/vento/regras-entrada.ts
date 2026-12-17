/**
 * Regras da entrada do vento (NBR 6123:2023), num lugar só: o Zod do motor (`entrada.ts`, servidor e calculadora) e o
 * estudo do projeto (`estudos/vento/entrada-do-estudo.ts`, no navegador) chamam estas funções, então a tela recusa
 * exatamente o que o servidor recusa. Puro e sem Zod. Cada problema traz a frase para o engenheiro e o caminho do campo.
 */

import type { EntradaEdificio } from "./edificio";
import { periodoFundamental } from "./fatores";
import type { ParametrosS1, ParametrosS1Feicao } from "./s1";
import { DIRECOES } from "./tipos";

export type ProblemaDaEntrada = { mensagem: string; caminho: (string | number)[] };

const positivo = (n: number) => Number.isFinite(n) && n > 0;

/** Problemas de um S1; `caminho` relativo ao próprio S1. */
export function problemasDoS1(p: ParametrosS1): ProblemaDaEntrada[] {
  const saida: ProblemaDaEntrada[] = [];
  const feicao = (f: ParametrosS1Feicao, base: (string | number)[]) => {
    const erro = (campo: string, mensagem: string) => saida.push({ mensagem, caminho: [...base, campo] });
    if (!positivo(f.dt)) erro("dt", "A altura do talude ou morro (dt) deve ser maior que zero.");
    if (!(Number.isFinite(f.thetaGraus) && f.thetaGraus >= 0)) erro("thetaGraus", "A inclinação média da encosta não pode ser negativa.");
    if (!positivo(f.distanciaAB)) erro("distanciaAB", "A distância de A a B deve ser maior que zero.");
    if (!Number.isFinite(f.distanciaDeB)) erro("distanciaDeB", "A posição em relação a B: informe um número.");
  };
  switch (p.tipo) {
    case "direto":
      if (!positivo(p.valor)) saida.push({ mensagem: "O S1 informado deve ser maior que zero.", caminho: ["valor"] });
      break;
    case "talude":
    case "morro":
      feicao(p, []);
      break;
    case "envoltoria":
      if (p.feicoes.length === 0) {
        saida.push({ mensagem: "A envoltória do S1 precisa de ao menos uma elevação do terreno.", caminho: ["feicoes"] });
      }
      p.feicoes.forEach((f, i) => feicao(f, ["feicoes", i]));
      break;
  }
  return saida;
}

/** Ca manual: valor positivo e justificativa escrita; `caminho` relativo ao próprio Ca. */
export function problemasDoCaManual(c: { valor: number; justificativa: string }): ProblemaDaEntrada[] {
  const saida: ProblemaDaEntrada[] = [];
  if (!positivo(c.valor)) saida.push({ mensagem: "O Ca manual deve ser maior que zero.", caminho: ["valor"] });
  if (c.justificativa.trim() === "") {
    saida.push({
      mensagem: "Justifique o Ca manual: a norma exige o motivo de usar um valor fora do ábaco.",
      caminho: ["justificativa"],
    });
  }
  return saida;
}

/** Fatores que não dependem da geometria: V0, FV e o S1 das quatro direções. */
export function problemasDosFatores(e: Pick<EntradaEdificio, "v0" | "fv" | "s1">): ProblemaDaEntrada[] {
  const saida: ProblemaDaEntrada[] = [];
  if (!positivo(e.v0)) saida.push({ mensagem: "A velocidade básica V0 deve ser maior que zero.", caminho: ["v0"] });
  if (!positivo(e.fv)) saida.push({ mensagem: "O fator FV deve ser maior que zero.", caminho: ["fv"] });
  for (const d of DIRECOES) {
    for (const p of problemasDoS1(e.s1[d])) saida.push({ ...p, caminho: ["s1", d, ...p.caminho] });
  }
  return saida;
}

type EntradaGeometria = Pick<EntradaEdificio, "cotaTerreno" | "topo" | "pavimentos" | "faixas" | "sistema">;

/** Pavimentos, topo, terreno, faixas e a altura que o sistema estrutural aceita. */
export function problemasDaGeometria(e: EntradaGeometria): ProblemaDaEntrada[] {
  const saida: ProblemaDaEntrada[] = [];
  const erro = (mensagem: string, caminho: (string | number)[]) => saida.push({ mensagem, caminho });

  if (!(e.topo > e.cotaTerreno)) erro("A cota do topo deve ficar acima da cota do terreno.", ["topo"]);

  const n = e.pavimentos.length;
  e.pavimentos.forEach((p, i) => {
    if (p.nome.trim() === "") erro("Dê um nome ao pavimento.", ["pavimentos", i, "nome"]);
    const anterior = e.pavimentos[i - 1];
    if (!anterior || p.cota > anterior.cota) return;
    erro(
      p.cota === anterior.cota
        ? `As cotas dos pavimentos devem crescer: "${anterior.nome}" e "${p.nome}" têm a mesma cota.`
        : `As cotas dos pavimentos devem crescer: "${p.nome}" fica abaixo de "${anterior.nome}", que vem antes dele.`,
      ["pavimentos", i, "cota"],
    );
  });
  if (n > 0 && e.pavimentos[n - 1].cota > e.topo) {
    erro(`O último pavimento ("${e.pavimentos[n - 1].nome}") não pode ficar acima da cota do topo.`, ["pavimentos", n - 1, "cota"]);
  }
  const primeiroAcima = e.pavimentos.findIndex((p) => p.cota >= e.cotaTerreno);
  if (primeiroAcima < 0) erro("Informe ao menos um pavimento na cota do terreno ou acima dela.", ["pavimentos"]);

  // As faixas, em ordem, cobrem sem lacuna nem sobreposição os pavimentos acima do terreno.
  if (e.faixas.length === 0) erro("Informe ao menos uma faixa (embasamento e/ou torre).", ["faixas"]);
  const rotulo = (k: number) => e.faixas[k].nome.trim() || `Faixa ${k + 1}`;
  e.faixas.forEach((f, k) => {
    if (f.nome.trim() === "") erro(`Dê um nome à faixa ${k + 1}.`, ["faixas", k, "nome"]);
    if (!positivo(f.larguraU)) erro(`Faixa "${rotulo(k)}": a largura U deve ser maior que zero.`, ["faixas", k, "larguraU"]);
    if (!positivo(f.larguraV)) erro(`Faixa "${rotulo(k)}": a largura V deve ser maior que zero.`, ["faixas", k, "larguraV"]);
  });
  const existe = (f: { primeiro: number; ultimo: number }) =>
    Number.isInteger(f.primeiro) && Number.isInteger(f.ultimo) && f.primeiro >= 0 && f.ultimo >= f.primeiro && f.ultimo < n;
  if (e.faixas.length > 0 && primeiroAcima >= 0) {
    let esperado = primeiroAcima;
    e.faixas.forEach((f, k) => {
      if (!existe(f)) {
        erro(`A faixa "${rotulo(k)}" aponta para pavimentos que não existem.`, ["faixas", k]);
      } else if (f.primeiro !== esperado) {
        const pavimento = e.pavimentos[esperado];
        erro(
          `A faixa "${rotulo(k)}" deve começar no pavimento ${esperado + 1} da lista${pavimento ? ` ("${pavimento.nome}")` : ""}: ` +
            "as faixas cobrem os pavimentos acima do terreno em sequência, sem lacuna nem sobreposição.",
          ["faixas", k, "primeiro"],
        );
      }
      esperado = f.ultimo + 1;
    });
    if (esperado !== n && e.faixas.every(existe)) {
      erro("As faixas não chegam ao último pavimento: estenda a faixa de cima.", ["faixas"]);
    }
  }

  const h = e.topo - e.cotaTerreno;
  if (h > 0 && periodoFundamental(e.sistema, h) <= 0) {
    erro(
      "Com esse sistema estrutural a altura é pequena demais para a fórmula do período fundamental " +
        "(T1 sai nulo ou negativo). Confira o topo e o terreno ou escolha outro sistema.",
      ["topo"],
    );
  }
  return saida;
}

/** Todos os problemas da entrada do edifício; lista vazia = o motor aceita. */
export function problemasDaEntrada(e: EntradaEdificio): ProblemaDaEntrada[] {
  const saida = [...problemasDosFatores(e), ...problemasDaGeometria(e)];
  for (const [chave, c] of Object.entries(e.caManual)) {
    const m = /^(\d+):(0|90)$/.exec(chave);
    if (!m || Number(m[1]) >= e.faixas.length) {
      saida.push({
        mensagem: `O Ca manual "${chave}" não corresponde a nenhuma faixa e direção (0 ou 90).`,
        caminho: ["caManual", chave],
      });
    }
    for (const p of problemasDoCaManual(c)) saida.push({ ...p, caminho: ["caManual", chave, ...p.caminho] });
  }
  return saida;
}
