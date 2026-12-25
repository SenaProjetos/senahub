/**
 * Estudo de vento em cobertura isolada → entrada do motor (NBR 6123:2023, 7.2) — **puro** e sem Zod: roda no editor
 * (navegador), na rota da memória e no salvar nos arquivos. O documento (`conteudo.ts`) guarda as entradas; aqui se monta
 * a `EntradaCobertura`, as pendências do que falta ou não fecha (as frases das regras do motor, `problemasDaCobertura`) e
 * as de confirmação (`calc/vento/confirmacoes.ts`, com os rótulos da cobertura).
 *
 * `alturaParaOTerreno` é H = h + c, o topo da cobertura: a altura que a leitura do terreno usa para sugerir o S1, que a
 * confirmação do S1 assina, e também a altura do q do motor (q sempre no topo).
 */

import {
  ITENS_CONFIRMAVEIS,
  pendentesDeConfirmacao,
  ROTULO_ITEM_CONFIRMAVEL_COBERTURA,
  type ItemConfirmavel,
} from "@/modules/ferramentas/calc/vento/confirmacoes";
import { calcularCoberturaIsolada, type ResultadoCobertura } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/calcular";
import type { EntradaCobertura } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/entrada";
import { paraGalpao } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/para-galpao";
import { leiturasDaCobertura } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/leituras";
import { problemasDaCobertura } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/regras";
import { avisosSemLeituras } from "@/modules/ferramentas/calc/vento/estruturas/galpao/leituras";
import { pendenciaDasLeituras, situacaoDasLeituras, type Leitura } from "@/modules/ferramentas/calc/vento/estruturas/leituras";
import { geometriaGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/geometria";
import type { Ponto2 } from "@/modules/ferramentas/calc/vento/geometria";
import type { Pendencia } from "@/modules/ferramentas/calc/vento/pendencias";
import type { Categoria, Classe } from "@/modules/ferramentas/calc/vento/tipos";

import {
  aprovarLeiturasNoDoc,
  avisosDoLocal,
  confirmarComValor,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
  PENDENCIA_V0,
  situacaoDaConfirmacao,
  valoresDoLocal,
} from "../vento/entrada-do-estudo";
import type { ConteudoCobertura } from "./conteudo";

export { PENDENCIA_V0 };
export const PENDENCIA_CLASSE = "Escolha a classe da edificação.";
export { MOTIVO_PENDENCIAS_NA_MEMORIA };

export type EtapaCobertura = "local" | "terreno" | "geometria" | "escolhas" | "resultado";

/** Campos de cada etapa: o primeiro pedaço do alvo de uma pendência diz para onde o "Ir para" leva. */
const CAMPOS_DA_GEOMETRIA = new Set(["geometria", "cobertura", "a", "b", "h", "inclinacao", "espacamentoPorticos", "tercas", "abas", "obstrucao"]);
const CAMPOS_DAS_ESCOLHAS = new Set(["escolhas", "categoria", "classe", "grupoS3", "reduzirS3Vedacao"]);

/** Etapa da tela onde se corrige a pendência, pelo `alvo` (o que não tem alvo ou é do motor: Resultado). */
export function etapaDoAlvo(alvo: string | undefined): EtapaCobertura {
  if (!alvo) return "resultado";
  if (alvo === "v0" || alvo === "local") return "local";
  if (alvo.startsWith("s1_") || alvo.startsWith("terreno")) return "terreno";
  const campo = alvo.split(":")[0];
  if (CAMPOS_DA_GEOMETRIA.has(campo)) return "geometria";
  if (CAMPOS_DAS_ESCOLHAS.has(campo)) return "escolhas";
  return "resultado";
}

/** Número do documento para o motor: em branco vira NaN e as regras dizem o que falta. */
const n = (v: number | null): number => (v === null ? Number.NaN : v);

/**
 * O documento como entrada do motor, sem conferir nada (quem confere é `entradaDoEstudo`). Sem categoria ou classe
 * escolhida vai vazio, só para as regras rodarem: `entradaDoEstudo` não devolve entrada assim.
 */
export function montarEntrada(doc: ConteudoCobertura): EntradaCobertura {
  const g = doc.geometria;
  return {
    v0: doc.v0.valor,
    s1: { 0: doc.s1[0], 90: doc.s1[90], 180: doc.s1[180], 270: doc.s1[270] },
    categoria: (doc.categoria ?? "") as Categoria,
    classe: (doc.classe ?? "") as Classe,
    grupoS3: doc.grupoS3,
    reduzirS3Vedacao: doc.reduzirS3Vedacao,
    cobertura: g.cobertura,
    a: n(g.a),
    b: n(g.b),
    h: n(g.h),
    inclinacao: { modo: g.inclinacao.modo, valor: n(g.inclinacao.valor) },
    espacamentoPorticos: n(g.espacamentoPorticos),
    tercas: n(g.tercas),
    obstrucao: doc.obstrucao,
    abas: { longitudinal: g.abas.longitudinal, transversal: g.abas.transversal },
  };
}

/** θ, i, c e H a partir do que foi digitado (NaN onde falta dado), pela mesma geometria do motor. */
export function geometriaLigada(doc: ConteudoCobertura) {
  return geometriaGalpao(paraGalpao(montarEntrada(doc)));
}

/** Altura do topo da cobertura acima do terreno (m), H = h + c, para a leitura do terreno. Incompleta → `undefined`. */
export function alturaParaOTerreno(doc: ConteudoCobertura): number | undefined {
  const H = geometriaLigada(doc).H;
  return Number.isFinite(H) && H > 0 ? H : undefined;
}

/** Contorno da planta no X/Y da cobertura (o retângulo a × b na origem), para o mapa da obra; vazio sem a e b. */
export function contornoDaCobertura(doc: ConteudoCobertura): Ponto2[] {
  const { a, b } = doc.geometria;
  if (a === null || b === null || !(a > 0) || !(b > 0)) return [];
  return [
    [0, 0],
    [a, 0],
    [a, b],
    [0, b],
  ];
}

// ─── Confirmações ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Valor atual de cada item confirmável da cobertura (o que a assinatura cobre):
 * - V0 e S1: os mesmos do edifício (`valoresDoLocal`), com a altura H da cobertura.
 * - Escolhas: categoria, classe, S3 e a redução na vedação, com o ponto da obra (a rugosidade é do lugar). Só existe com a
 *   categoria e a classe escolhidas.
 * - Obstrução: a caixa marcada ou não, que decide o método (7.2.1). Sempre existe.
 * Sem cpi (no método 2 ele é o de obstrução, fixo pela norma), pareamento, faixas, eixos nem cota do terreno.
 */
export function valoresConfirmaveis(doc: ConteudoCobertura): Partial<Record<ItemConfirmavel, unknown>> {
  const H = alturaParaOTerreno(doc) ?? null;
  const v = valoresDoLocal(doc, H);
  const { latitude, longitude } = doc.local;
  if (doc.categoria && doc.classe) {
    const { categoria, classe, grupoS3, reduzirS3Vedacao } = doc;
    v.escolhas = { categoria, classe, grupoS3, reduzirS3Vedacao, latitude, longitude };
  }
  v.obstrucao = { obstrucao: doc.obstrucao };
  return v;
}

/** Confirma o valor ATUAL do item. Item sem valor (ex.: cpi, que a cobertura não confirma): nada muda. */
export function confirmarItem(doc: ConteudoCobertura, item: ItemConfirmavel, por: string, em: string): ConteudoCobertura {
  return confirmarComValor(doc, item, valoresConfirmaveis(doc)[item], por, em);
}

/**
 * Itens confirmáveis na ordem da memória, com quem confirmou (só os confirmados com o valor atual). As leituras de tabela
 * (`leituras_tabela`, regra própria: `situacaoDasLeituras`) entram no fim quando aprovadas para a lista atual.
 */
export function confirmacoesValidas(doc: ConteudoCobertura): { item: ItemConfirmavel; por: string; em: string }[] {
  const valores = valoresConfirmaveis(doc);
  const validas = ITENS_CONFIRMAVEIS.filter((i) => situacaoDaConfirmacao(doc, i, valores) === "confirmado").map((i) => ({
    item: i,
    por: doc.confirmacoes[i]!.por,
    em: doc.confirmacoes[i]!.em,
  }));
  const ap = doc.confirmacoes.leituras_tabela;
  if (ap && situacaoDasLeituras(leiturasDoEstudo(doc), ap) === "aprovado") validas.push({ item: "leituras_tabela", por: ap.por, em: ap.em });
  return validas;
}

// ─── Leituras de tabela (aprovação do RT) ────────────────────────────────────────────────────────────────────────

/**
 * Leituras de tabela do estudo: as do motor (`leiturasDaCobertura`; no método 1 nenhuma) para a entrada atual; nenhuma
 * enquanto a entrada tem problema (o motor nem calcula).
 */
export function leiturasDoEstudo(doc: ConteudoCobertura): Leitura[] {
  return pendenciasDeEntrada(doc).length > 0 ? [] : leiturasDaCobertura(montarEntrada(doc));
}

/**
 * O RT aprova a lista ATUAL (`por` = nome, `em` = ISO) com a justificativa. Lança `Error` com a frase de
 * `motivoParaAprovarLeituras` quando ela é exigida e falta (extrapolação ou extensão). Sem leituras: nada muda.
 */
export function aprovarLeituras(doc: ConteudoCobertura, por: string, em: string, justificativa: string): ConteudoCobertura {
  return aprovarLeiturasNoDoc(doc, leiturasDoEstudo(doc), por, em, justificativa);
}

// ─── Pendências e entrada do motor ───────────────────────────────────────────────────────────────────────────────

/**
 * Alvo do "Ir para" de um problema das regras: o S1 vai ao cartão da direção, a aba ao seu campo, o resto ao campo. As
 * terças do galpão (método 2) vão ao campo único das terças.
 */
function alvoDoCaminho(caminho: readonly (string | number)[]): string {
  const [campo, sub] = caminho;
  if (campo === "s1") return `terreno:${sub}`;
  if (campo === "abas" && sub !== undefined) return `abas:${sub}`;
  if (campo === "tercasCobertura" || campo === "tercasFechamento") return "tercas";
  return String(campo ?? "");
}

/**
 * Entrada do motor e as pendências do estudo: o que falta ou não fecha (`entrada_incompleta`, com as frases das regras
 * do motor) e os itens não confirmados (`nao_confirmado`, que não impedem a conta), por último as leituras de tabela sem
 * a aprovação do RT. A entrada é `null` enquanto houver problema de entrada. As pendências do MOTOR vêm de
 * `calcularCoberturaIsolada` — ver `calculoDoEstudo`.
 */
export function entradaDoEstudo(doc: ConteudoCobertura): { entrada: EntradaCobertura | null; pendencias: Pendencia[] } {
  const entrada = montarEntrada(doc);
  const pendencias = pendenciasDeEntrada(doc);
  const bloqueia = pendencias.length > 0;

  for (const item of pendentesDeConfirmacao(valoresConfirmaveis(doc), doc.confirmacoes)) {
    pendencias.push({ codigo: "nao_confirmado", mensagem: `Confirme: ${ROTULO_ITEM_CONFIRMAVEL_COBERTURA[item]}.`, alvo: item });
  }
  // Regra própria (não está em `valoresConfirmaveis`): a lista das leituras e a justificativa quando exigida.
  const leituras = bloqueia ? [] : leiturasDaCobertura(entrada);
  const dasLeituras = pendenciaDasLeituras(leituras, doc.confirmacoes.leituras_tabela);
  if (dasLeituras) pendencias.push(dasLeituras);
  return { entrada: bloqueia ? null : entrada, pendencias };
}

/** O que falta ou não fecha na entrada (`entrada_incompleta`), com as frases das regras do motor e o alvo do campo. */
function pendenciasDeEntrada(doc: ConteudoCobertura): Pendencia[] {
  const entrada = montarEntrada(doc);
  const pendencias: Pendencia[] = [];
  const vistas = new Set<string>();
  const falta = (mensagem: string, alvo: string) => {
    if (vistas.has(mensagem)) return;
    vistas.add(mensagem);
    pendencias.push({ codigo: "entrada_incompleta", mensagem, alvo });
  };
  for (const p of problemasDaCobertura(entrada)) {
    const alvo = alvoDoCaminho(p.caminho);
    falta(alvo === "v0" ? PENDENCIA_V0 : alvo.startsWith("terreno:") ? `S1, vento a ${alvo.slice(8)}°: ${p.mensagem}` : p.mensagem, alvo);
    // A classe não está nas regras do motor (a calculadora também a pede à parte): logo depois da categoria.
    if (alvo === "categoria" && !doc.classe) falta(PENDENCIA_CLASSE, "classe");
  }
  if (!doc.classe) falta(PENDENCIA_CLASSE, "classe");
  return pendencias;
}

export type CalculoDoEstudoCobertura = {
  entrada: EntradaCobertura | null;
  resultado: ResultadoCobertura | null;
  /** As do estudo e as do motor: zero = a memória pode sair. */
  pendencias: Pendencia[];
  /** Não bloqueiam: os do terreno e os do motor (sem os que viraram leitura de tabela). */
  avisos: string[];
  /** As leituras de tabela da entrada atual (`leiturasDoEstudo`), para o cartão de aprovação do RT. */
  leituras: Leitura[];
};

/** O estudo inteiro: entrada, resultado do motor, todas as pendências, os avisos e as leituras de tabela. */
export function calculoDoEstudo(doc: ConteudoCobertura): CalculoDoEstudoCobertura {
  const { entrada, pendencias } = entradaDoEstudo(doc);
  const resultado = entrada ? calcularCoberturaIsolada(entrada) : null;
  const doMotor = (resultado?.pendencias ?? []).map((p) => (p.alvo ? { ...p, alvo: alvoDoCaminho([p.alvo]) } : p));
  const leituras = entrada ? leiturasDaCobertura(entrada) : [];
  return {
    entrada,
    resultado,
    pendencias: [...pendencias, ...doMotor],
    // O aviso que virou leitura aparece no cartão das leituras: não se repete aqui.
    avisos: [...avisosDoLocal(doc), ...avisosSemLeituras(resultado?.avisos ?? [], leituras)],
    leituras,
  };
}
