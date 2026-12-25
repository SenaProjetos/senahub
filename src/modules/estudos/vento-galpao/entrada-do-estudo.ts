/**
 * Estudo de vento em galpão → entrada do motor (NBR 6123:2023) — **puro** e sem Zod: roda no editor (navegador), na rota
 * da memória e no salvar nos arquivos. O documento (`conteudo.ts`) guarda as entradas; aqui se monta a `EntradaGalpao`,
 * as pendências do que falta ou não fecha (as frases das regras do motor, `problemasDoGalpao`) e as de confirmação
 * (`calc/vento/confirmacoes.ts`, com os rótulos do galpão).
 *
 * Duas alturas, que não se confundem:
 * - `alturaParaOTerreno` (aqui) é a altura da edificação acima do terreno, H (ponto mais alto), que a leitura do terreno
 *   usa para sugerir o S1 e que a confirmação do S1 assina — o papel de `alturaDeReferencia` do estudo do edifício.
 * - `alturaDeReferencia(g, cobertura)` do motor (`estruturas/galpao/geometria.ts`) é a altura em que se avalia o q da
 *   cobertura e das paredes (na calha central, o beiral h). Não é usada aqui.
 */

import { pendentesDeConfirmacao, ROTULO_ITEM_CONFIRMAVEL_GALPAO, ITENS_CONFIRMAVEIS, type ItemConfirmavel } from "@/modules/ferramentas/calc/vento/confirmacoes";
import { calcularGalpao, type ResultadoGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/calcular";
import type { EntradaGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/entrada";
import { geometriaGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/geometria";
import { avisosSemLeituras, leiturasDoGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/leituras";
import { problemasDoGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/regras";
import { pendenciaDasLeituras, situacaoDasLeituras, type Leitura } from "@/modules/ferramentas/calc/vento/estruturas/leituras";
import type { CondicaoCpi } from "@/modules/ferramentas/calc/vento/estruturas/tipos";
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
import type { ConteudoGalpao } from "./conteudo";

export { PENDENCIA_V0 };
export const PENDENCIA_CLASSE = "Escolha a classe da edificação.";
export { MOTIVO_PENDENCIAS_NA_MEMORIA };

export type EtapaGalpao = "local" | "terreno" | "geometria" | "escolhas" | "resultado";

/** Campos de cada etapa: o primeiro pedaço do alvo de uma pendência diz para onde o "Ir para" leva. */
const CAMPOS_DA_GEOMETRIA = new Set([
  "geometria",
  "cobertura",
  "a",
  "b",
  "h",
  "platibanda",
  "inclinacao",
  "espacamentoPorticos",
  "tercasCobertura",
  "tercasFechamento",
]);
const CAMPOS_DAS_ESCOLHAS = new Set([
  "escolhas",
  "categoria",
  "classe",
  "grupoS3",
  "reduzirS3Vedacao",
  "cpi",
  "modoQ",
  "cortes",
  "ct",
  "altaTurbulencia",
]);

/** Etapa da tela onde se corrige a pendência, pelo `alvo` (o que não tem alvo ou é do motor: Resultado). */
export function etapaDoAlvo(alvo: string | undefined): EtapaGalpao {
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

/** A condição de cpi do documento para o motor (também a do arco fechado): proporção em branco vira NaN. */
export function cpiDoDocumento(c: ConteudoGalpao["cpi"]): CondicaoCpi {
  return c.tipo === "barlavento" ? { tipo: "barlavento", proporcao: n(c.proporcao) } : c;
}

/**
 * O documento como entrada do motor, sem conferir nada (quem confere é `entradaDoEstudo`). Sem categoria ou classe
 * escolhida vai vazio, só para as regras rodarem: `entradaDoEstudo` não devolve entrada assim. Os cortes só valem no
 * q por faixas, como na calculadora.
 */
export function montarEntrada(doc: ConteudoGalpao): EntradaGalpao {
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
    platibanda: g.platibanda,
    inclinacao: { modo: g.inclinacao.modo, valor: n(g.inclinacao.valor) },
    espacamentoPorticos: n(g.espacamentoPorticos),
    tercasCobertura: n(g.tercasCobertura),
    tercasFechamento: n(g.tercasFechamento),
    cpi: cpiDoDocumento(doc.cpi),
    modoQ: doc.modoQ,
    cortes: doc.modoQ === "faixas" ? [...doc.cortes] : [],
    ct: doc.ct,
    altaTurbulencia: doc.altaTurbulencia,
  };
}

/**
 * Altura do galpão acima do terreno (m) para a leitura do terreno: H, o ponto mais alto (com a platibanda, na calha).
 * Geometria incompleta → `undefined` (o padrão do perfil vale). Ver o cabeçalho: não é a altura do q do motor.
 */
export function alturaParaOTerreno(doc: ConteudoGalpao): number | undefined {
  const H = geometriaGalpao(montarEntrada(doc)).H;
  return Number.isFinite(H) && H > 0 ? H : undefined;
}

/** Contorno da planta no X/Y do galpão (o retângulo a × b na origem), para o mapa da obra; vazio sem a e b. */
export function contornoDoGalpao(doc: ConteudoGalpao): Ponto2[] {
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
 * Valor atual de cada item confirmável do galpão (o que a assinatura cobre):
 * - V0 e S1: os mesmos do edifício (`valoresDoLocal`), com a altura H do galpão.
 * - Escolhas: categoria, classe, S3 (e a redução na vedação), q das paredes (com os cortes, no modo por faixas), Ct e
 *   turbulência, com o ponto da obra (a rugosidade é do lugar); com alta turbulência, também a altura H (6.1.3.1 compara
 *   o galpão com os vizinhos). Só existe com a categoria e a classe escolhidas.
 * - cpi: a condição de permeabilidade inteira (tipo, faces, proporção ou valores e justificativa).
 * Não há pareamento, faixas, eixos nem cota do terreno: a geometria é digitada, não lida.
 */
export function valoresConfirmaveis(doc: ConteudoGalpao): Partial<Record<ItemConfirmavel, unknown>> {
  const H = alturaParaOTerreno(doc) ?? null;
  const v = valoresDoLocal(doc, H);
  const { latitude, longitude } = doc.local;
  if (doc.categoria && doc.classe) {
    const { categoria, classe, grupoS3, reduzirS3Vedacao, modoQ, ct, altaTurbulencia } = doc;
    const cortes = modoQ === "faixas" ? doc.cortes : [];
    // Como no edifício: com alta turbulência (6.1.3.1, que compara a altura com a dos vizinhos) a altura entra.
    v.escolhas = { categoria, classe, grupoS3, reduzirS3Vedacao, modoQ, cortes, ct, altaTurbulencia, latitude, longitude, altura: altaTurbulencia ? H : null };
  }
  v.cpi = { cpi: doc.cpi };
  return v;
}

/** Confirma o valor ATUAL do item. Item sem valor (ex.: pareamento, que o galpão não tem): nada muda. */
export function confirmarItem(doc: ConteudoGalpao, item: ItemConfirmavel, por: string, em: string): ConteudoGalpao {
  return confirmarComValor(doc, item, valoresConfirmaveis(doc)[item], por, em);
}

/**
 * Itens confirmáveis na ordem da memória, com quem confirmou (só os confirmados com o valor atual). As leituras de tabela
 * (`leituras_tabela`, regra própria: `situacaoDasLeituras`) entram no fim quando aprovadas para a lista atual.
 */
export function confirmacoesValidas(doc: ConteudoGalpao): { item: ItemConfirmavel; por: string; em: string }[] {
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
 * Leituras de tabela do estudo (interpolações, extrapolações e extensões das Tabelas 6 a 9 e do cpi): as do motor
 * (`leiturasDoGalpao`) para a entrada atual; nenhuma enquanto a entrada tem problema (o motor nem calcula).
 */
export function leiturasDoEstudo(doc: ConteudoGalpao): Leitura[] {
  return pendenciasDeEntrada(doc).length > 0 ? [] : leiturasDoGalpao(montarEntrada(doc));
}

/**
 * O RT aprova a lista ATUAL (`por` = nome, `em` = ISO) com a justificativa. Lança `Error` com a frase de
 * `motivoParaAprovarLeituras` quando ela é exigida e falta (extrapolação ou extensão). Sem leituras: nada muda.
 */
export function aprovarLeituras(doc: ConteudoGalpao, por: string, em: string, justificativa: string): ConteudoGalpao {
  return aprovarLeiturasNoDoc(doc, leiturasDoEstudo(doc), por, em, justificativa);
}

// ─── Pendências e entrada do motor ───────────────────────────────────────────────────────────────────────────────

/** Alvo do "Ir para" de um problema das regras: o S1 vai ao cartão da direção, o cpi ao subcampo, o resto ao campo. */
function alvoDoCaminho(caminho: readonly (string | number)[]): string {
  const [campo, sub] = caminho;
  if (campo === "s1") return `terreno:${sub}`;
  if (campo === "cpi" && sub !== undefined) return `cpi:${sub}`;
  return String(campo ?? "");
}

/**
 * Entrada do motor e as pendências do estudo: o que falta ou não fecha (`entrada_incompleta`, com as frases das regras
 * do motor) e os itens não confirmados (`nao_confirmado`, que não impedem a conta), por último as leituras de tabela sem
 * a aprovação do RT. A entrada é `null` enquanto houver
 * problema de entrada. As pendências do MOTOR (fora das tabelas da norma…) vêm de `calcularGalpao` — ver
 * `calculoDoEstudo`.
 */
export function entradaDoEstudo(doc: ConteudoGalpao): { entrada: EntradaGalpao | null; pendencias: Pendencia[] } {
  const entrada = montarEntrada(doc);
  const pendencias = pendenciasDeEntrada(doc);
  const bloqueia = pendencias.length > 0;

  for (const item of pendentesDeConfirmacao(valoresConfirmaveis(doc), doc.confirmacoes)) {
    pendencias.push({ codigo: "nao_confirmado", mensagem: `Confirme: ${ROTULO_ITEM_CONFIRMAVEL_GALPAO[item]}.`, alvo: item });
  }
  // Regra própria (não está em `valoresConfirmaveis`): a lista das leituras e a justificativa quando exigida.
  const leituras = bloqueia ? [] : leiturasDoGalpao(entrada);
  const dasLeituras = pendenciaDasLeituras(leituras, doc.confirmacoes.leituras_tabela);
  if (dasLeituras) pendencias.push(dasLeituras);
  return { entrada: bloqueia ? null : entrada, pendencias };
}

/** O que falta ou não fecha na entrada (`entrada_incompleta`), com as frases das regras do motor e o alvo do campo. */
function pendenciasDeEntrada(doc: ConteudoGalpao): Pendencia[] {
  const entrada = montarEntrada(doc);
  const pendencias: Pendencia[] = [];
  const vistas = new Set<string>();
  const falta = (mensagem: string, alvo: string) => {
    if (vistas.has(mensagem)) return;
    vistas.add(mensagem);
    pendencias.push({ codigo: "entrada_incompleta", mensagem, alvo });
  };
  for (const p of problemasDoGalpao(entrada)) {
    const alvo = alvoDoCaminho(p.caminho);
    falta(alvo === "v0" ? PENDENCIA_V0 : alvo.startsWith("terreno:") ? `S1, vento a ${alvo.slice(8)}°: ${p.mensagem}` : p.mensagem, alvo);
    // A classe não está nas regras do motor (a calculadora também a pede à parte): logo depois da categoria.
    if (alvo === "categoria" && !doc.classe) falta(PENDENCIA_CLASSE, "classe");
  }
  if (!doc.classe) falta(PENDENCIA_CLASSE, "classe");
  return pendencias;
}

export type CalculoDoEstudoGalpao = {
  entrada: EntradaGalpao | null;
  resultado: ResultadoGalpao | null;
  /** As do estudo e as do motor: zero = a memória pode sair. */
  pendencias: Pendencia[];
  /** Não bloqueiam: os do terreno e os do motor (sem os que viraram leitura de tabela). */
  avisos: string[];
  /** As leituras de tabela da entrada atual (`leiturasDoEstudo`), para o cartão de aprovação do RT. */
  leituras: Leitura[];
};

/** O estudo inteiro: entrada, resultado do motor, todas as pendências, os avisos e as leituras de tabela. */
export function calculoDoEstudo(doc: ConteudoGalpao): CalculoDoEstudoGalpao {
  const { entrada, pendencias } = entradaDoEstudo(doc);
  const resultado = entrada ? calcularGalpao(entrada) : null;
  const leituras = entrada ? leiturasDoGalpao(entrada) : [];
  return {
    entrada,
    resultado,
    pendencias: [...pendencias, ...(resultado?.pendencias ?? [])],
    // O aviso que virou leitura aparece no cartão das leituras: não se repete aqui.
    avisos: [...avisosDoLocal(doc), ...avisosSemLeituras(resultado?.avisos ?? [], leituras)],
    leituras,
  };
}

