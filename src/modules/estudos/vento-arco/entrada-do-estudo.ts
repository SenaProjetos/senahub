/**
 * Estudo de vento em cobertura em arco → entrada do motor (NBR 6123:2023, 6.2.3; aberto pela extensão de 7.2) — **puro** e
 * sem Zod: roda no editor (navegador), na rota da memória e no salvar nos arquivos. O documento (`conteudo.ts`) guarda as
 * entradas; aqui se monta a `EntradaArco`, as pendências do que falta ou não fecha (as frases das regras do motor,
 * `problemasDoArco`) e as de confirmação (`calc/vento/confirmacoes.ts`, com os rótulos do galpão, que a memória do arco usa).
 *
 * `alturaParaOTerreno` é h + f, o topo do arco: a altura que a leitura do terreno usa para sugerir o S1, que a confirmação do
 * S1 assina, e também a altura do q do motor (q sempre no topo, D8).
 */

import {
  ITENS_CONFIRMAVEIS,
  pendentesDeConfirmacao,
  ROTULO_ITEM_CONFIRMAVEL_GALPAO,
  type ItemConfirmavel,
} from "@/modules/ferramentas/calc/vento/confirmacoes";
import { calcularArco, type ResultadoArco } from "@/modules/ferramentas/calc/vento/estruturas/arco/calcular";
import type { CasoParaBaixo, EntradaArco } from "@/modules/ferramentas/calc/vento/estruturas/arco/entrada";
import { geometriaArco } from "@/modules/ferramentas/calc/vento/estruturas/arco/geometria";
import { problemasDoArco } from "@/modules/ferramentas/calc/vento/estruturas/arco/regras";
import { pendenciaDasLeituras, situacaoDasLeituras, type Leitura } from "@/modules/ferramentas/calc/vento/estruturas/leituras";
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
import { cpiDoDocumento } from "../vento-galpao/entrada-do-estudo";
import type { ConteudoArco } from "./conteudo";

export { PENDENCIA_V0 };
export const PENDENCIA_CLASSE = "Escolha a classe da edificação.";
export { MOTIVO_PENDENCIAS_NA_MEMORIA };

export type EtapaArco = "local" | "terreno" | "geometria" | "escolhas" | "resultado";

/** Campos de cada etapa: o primeiro pedaço do alvo de uma pendência diz para onde o "Ir para" leva. */
const CAMPOS_DA_GEOMETRIA = new Set([
  "geometria",
  "condicao",
  "a",
  "b",
  "h",
  "f",
  "espacamentoPorticos",
  "tercasCobertura",
  "tercasFechamento",
  "abas",
]);
const CAMPOS_DAS_ESCOLHAS = new Set(["escolhas", "categoria", "classe", "grupoS3", "reduzirS3Vedacao", "cpi", "ct", "casoParaBaixo"]);

/** Etapa da tela onde se corrige a pendência, pelo `alvo` (o que não tem alvo ou é do motor: Resultado). */
export function etapaDoAlvo(alvo: string | undefined): EtapaArco {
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

function casoParaBaixoDoDocumento(c: ConteudoArco["casoParaBaixo"]): CasoParaBaixo {
  return c.tipo === "informado" ? { tipo: "informado", partes1a3: n(c.partes1a3), partes4a6: n(c.partes4a6) } : c;
}

/**
 * O documento como entrada do motor, sem conferir nada (quem confere é `entradaDoEstudo`). Sem categoria ou classe
 * escolhida vai vazio, só para as regras rodarem: `entradaDoEstudo` não devolve entrada assim. Como na calculadora
 * (`entradaArcoDaTela`), os campos da outra condição vão no padrão: no fechado, abas zeradas e a Tab. 25; no aberto, quatro
 * faces, Ct 0,01 e terças de fechamento 0 (o motor não os lê).
 */
export function montarEntrada(doc: ConteudoArco): EntradaArco {
  const g = doc.geometria;
  const fechado = doc.condicao === "fechado";
  return {
    v0: doc.v0.valor,
    s1: { 0: doc.s1[0], 90: doc.s1[90], 180: doc.s1[180], 270: doc.s1[270] },
    categoria: (doc.categoria ?? "") as Categoria,
    classe: (doc.classe ?? "") as Classe,
    grupoS3: doc.grupoS3,
    reduzirS3Vedacao: doc.reduzirS3Vedacao,
    condicao: doc.condicao,
    a: n(g.a),
    b: n(g.b),
    h: n(g.h),
    f: n(g.f),
    espacamentoPorticos: n(g.espacamentoPorticos),
    tercasCobertura: n(g.tercasCobertura),
    tercasFechamento: fechado ? n(g.tercasFechamento) : 0,
    cpi: fechado ? cpiDoDocumento(doc.cpi) : { tipo: "quatro_faces" },
    ct: fechado ? doc.ct : 0.01,
    abas: fechado ? { longitudinal: 0, transversal: 0 } : { longitudinal: g.abas.longitudinal, transversal: g.abas.transversal },
    casoParaBaixo: fechado ? { tipo: "tab25" } : casoParaBaixoDoDocumento(doc.casoParaBaixo),
  };
}

/** Raio, comprimento do arco, f/b e h/b do que foi digitado; NaN enquanto b, f e h não formam um arco (0 < f ≤ b/2, h ≥ 0). */
export function geometriaLigada(doc: ConteudoArco): { R: number; comprimento: number; fb: number; hb: number } {
  const { a, b, h, f } = doc.geometria;
  if (b === null || f === null || h === null || !(b > 0 && f > 0 && f <= b / 2 && h >= 0)) {
    return { R: NaN, comprimento: NaN, fb: NaN, hb: NaN };
  }
  const g = geometriaArco(n(a), b, h, f);
  return { R: g.R, comprimento: g.comprimentoArco, fb: g.fb, hb: g.hb };
}

/** Altura do topo do arco acima do terreno (m), h + f, para a leitura do terreno. Incompleta → `undefined`. */
export function alturaParaOTerreno(doc: ConteudoArco): number | undefined {
  const { h, f } = doc.geometria;
  if (h === null || f === null || !(Number.isFinite(h) && h >= 0 && Number.isFinite(f) && f > 0)) return undefined;
  return h + f;
}

/** Contorno da planta no X/Y do arco (o retângulo a × b na origem), para o mapa da obra; vazio sem a e b. */
export function contornoDoArco(doc: ConteudoArco): Ponto2[] {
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
 * Valor atual de cada item confirmável do arco (o que a assinatura cobre):
 * - V0 e S1: os mesmos do edifício (`valoresDoLocal`), com a altura h + f do arco.
 * - Escolhas: categoria, classe, S3, a redução na vedação e a condição, com o ponto da obra (a rugosidade é do lugar); no
 *   fechado também o Ct (como no galpão), no aberto o caso para baixo com os coeficientes informados. Só existe com a
 *   categoria e a classe escolhidas.
 * - cpi: só no fechado, a condição de permeabilidade inteira (o mesmo item do galpão). No aberto os cpi são fixos.
 * Sem pareamento, faixas, eixos, cota do terreno nem obstrução: a geometria é digitada, não lida.
 */
export function valoresConfirmaveis(doc: ConteudoArco): Partial<Record<ItemConfirmavel, unknown>> {
  const H = alturaParaOTerreno(doc) ?? null;
  const v = valoresDoLocal(doc, H);
  const { latitude, longitude } = doc.local;
  const fechado = doc.condicao === "fechado";
  if (doc.categoria && doc.classe) {
    const { categoria, classe, grupoS3, reduzirS3Vedacao, condicao } = doc;
    v.escolhas = fechado
      ? { categoria, classe, grupoS3, reduzirS3Vedacao, condicao, ct: doc.ct, latitude, longitude }
      : { categoria, classe, grupoS3, reduzirS3Vedacao, condicao, casoParaBaixo: doc.casoParaBaixo, latitude, longitude };
  }
  if (fechado) v.cpi = { cpi: doc.cpi };
  return v;
}

/** Confirma o valor ATUAL do item. Item sem valor (ex.: cpi no aberto): nada muda. */
export function confirmarItem(doc: ConteudoArco, item: ItemConfirmavel, por: string, em: string): ConteudoArco {
  return confirmarComValor(doc, item, valoresConfirmaveis(doc)[item], por, em);
}

/**
 * Itens confirmáveis na ordem da memória, com quem confirmou (só os confirmados com o valor atual). As leituras de tabela
 * (`leituras_tabela`, regra própria: `situacaoDasLeituras`) entram no fim quando aprovadas para a lista atual.
 */
export function confirmacoesValidas(doc: ConteudoArco): { item: ItemConfirmavel; por: string; em: string }[] {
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
 * Leituras de tabela do estudo: as do motor (Tab. 15, campo dos ensaios, Tab. 6 das paredes no fechado; no aberto a extensão
 * de 7.2 e o caso para baixo) para a entrada atual; nenhuma enquanto a entrada tem problema (o motor nem calcula).
 */
export function leiturasDoEstudo(doc: ConteudoArco): Leitura[] {
  return avaliar(doc).resultado?.leituras ?? [];
}

/**
 * O RT aprova a lista ATUAL (`por` = nome, `em` = ISO) com a justificativa. Lança `Error` com a frase de
 * `motivoParaAprovarLeituras` quando ela é exigida e falta (extrapolação ou extensão). Sem leituras: nada muda.
 */
export function aprovarLeituras(doc: ConteudoArco, por: string, em: string, justificativa: string): ConteudoArco {
  return aprovarLeiturasNoDoc(doc, leiturasDoEstudo(doc), por, em, justificativa);
}

// ─── Pendências e entrada do motor ───────────────────────────────────────────────────────────────────────────────

/**
 * Alvo do "Ir para" de um problema das regras: o S1 vai ao cartão da direção, a aba, o cpi e o coeficiente para baixo ao
 * subcampo, o resto ao campo.
 */
function alvoDoCaminho(caminho: readonly (string | number)[]): string {
  const [campo, sub] = caminho;
  if (campo === "s1") return `terreno:${sub}`;
  if ((campo === "abas" || campo === "cpi" || campo === "casoParaBaixo") && sub !== undefined) return `${campo}:${sub}`;
  return String(campo ?? "");
}

/** O que falta ou não fecha na entrada (`entrada_incompleta`), com as frases das regras do motor e o alvo do campo. */
function pendenciasDeEntrada(doc: ConteudoArco, entrada: EntradaArco): Pendencia[] {
  const pendencias: Pendencia[] = [];
  const vistas = new Set<string>();
  const falta = (mensagem: string, alvo: string) => {
    if (vistas.has(mensagem)) return;
    vistas.add(mensagem);
    pendencias.push({ codigo: "entrada_incompleta", mensagem, alvo });
  };
  for (const p of problemasDoArco(entrada)) {
    const alvo = alvoDoCaminho(p.caminho);
    falta(alvo === "v0" ? PENDENCIA_V0 : alvo.startsWith("terreno:") ? `S1, vento a ${alvo.slice(8)}°: ${p.mensagem}` : p.mensagem, alvo);
    // A classe não está nas regras do motor (a calculadora também a pede à parte): logo depois da categoria.
    if (alvo === "categoria" && !doc.classe) falta(PENDENCIA_CLASSE, "classe");
  }
  if (!doc.classe) falta(PENDENCIA_CLASSE, "classe");
  return pendencias;
}

/** Uma conta só por documento: as pendências de entrada e, sem elas, o resultado do motor. */
function avaliar(doc: ConteudoArco): { entrada: EntradaArco; deEntrada: Pendencia[]; resultado: ResultadoArco | null } {
  const entrada = montarEntrada(doc);
  const deEntrada = pendenciasDeEntrada(doc, entrada);
  return { entrada, deEntrada, resultado: deEntrada.length > 0 ? null : calcularArco(entrada) };
}

/** As pendências do estudo a partir da avaliação: as de entrada, as de confirmação e, por último, a das leituras. */
function pendenciasDoEstudo(doc: ConteudoArco, a: ReturnType<typeof avaliar>): Pendencia[] {
  const pendencias = [...a.deEntrada];
  for (const item of pendentesDeConfirmacao(valoresConfirmaveis(doc), doc.confirmacoes)) {
    pendencias.push({ codigo: "nao_confirmado", mensagem: `Confirme: ${ROTULO_ITEM_CONFIRMAVEL_GALPAO[item]}.`, alvo: item });
  }
  // Regra própria (não está em `valoresConfirmaveis`): a lista das leituras e a justificativa quando exigida.
  const dasLeituras = pendenciaDasLeituras(a.resultado?.leituras ?? [], doc.confirmacoes.leituras_tabela);
  if (dasLeituras) pendencias.push(dasLeituras);
  return pendencias;
}

/**
 * Entrada do motor e as pendências do estudo: o que falta ou não fecha (`entrada_incompleta`, com as frases das regras
 * do motor) e os itens não confirmados (`nao_confirmado`, que não impedem a conta), por último as leituras de tabela sem
 * a aprovação do RT. A entrada é `null` enquanto houver problema de entrada. As pendências do MOTOR vêm de `calcularArco`
 * — ver `calculoDoEstudo`.
 */
export function entradaDoEstudo(doc: ConteudoArco): { entrada: EntradaArco | null; pendencias: Pendencia[] } {
  const a = avaliar(doc);
  return { entrada: a.resultado ? a.entrada : null, pendencias: pendenciasDoEstudo(doc, a) };
}

export type CalculoDoEstudoArco = {
  entrada: EntradaArco | null;
  resultado: ResultadoArco | null;
  /** As do estudo e as do motor: zero = a memória pode sair. */
  pendencias: Pendencia[];
  /** Não bloqueiam: os do terreno e os do motor (o motor já tira os que viraram leitura de tabela). */
  avisos: string[];
  /** As leituras de tabela da entrada atual (`leiturasDoEstudo`), para o cartão de aprovação do RT. */
  leituras: Leitura[];
};

/** O estudo inteiro: entrada, resultado do motor, todas as pendências, os avisos e as leituras de tabela. */
export function calculoDoEstudo(doc: ConteudoArco): CalculoDoEstudoArco {
  const a = avaliar(doc);
  const { resultado } = a;
  const doMotor = (resultado?.pendencias ?? []).map((p) => (p.alvo ? { ...p, alvo: alvoDoCaminho([p.alvo]) } : p));
  return {
    entrada: resultado ? a.entrada : null,
    resultado,
    pendencias: [...pendenciasDoEstudo(doc, a), ...doMotor],
    avisos: [...avisosDoLocal(doc), ...(resultado?.avisos ?? [])],
    leituras: resultado?.leituras ?? [],
  };
}
