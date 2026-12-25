/**
 * Estado da tela da calculadora "Vento em cobertura isolada" (NBR 6123:2023, 7.2) e a ponte para o motor. Puro e SEM Zod
 * (roda no navegador a cada tecla): a tela confere a entrada pelas mesmas regras do servidor (`problemasDaCobertura`), e o
 * esquema Zod (`entrada-schema.ts`) fica no servidor (salvar, memória, DXF, arquivo importado).
 *
 * Os campos guardam o texto digitado (vírgula ou ponto; "−" ou "-"). Os ids dos campos são os do vento do edifício
 * (`idCampo` de `vento-tela.ts`), como no galpão, para reaproveitar os campos do S1 e a lista de pendências.
 */

import { calcularCoberturaIsolada, type ResultadoCobertura } from "./calc/vento/estruturas/cobertura-isolada/calcular";
import type { CoberturaIsolada, EntradaCobertura } from "./calc/vento/estruturas/cobertura-isolada/entrada";
import type { CasoTabela } from "./calc/vento/estruturas/cobertura-isolada/metodo-tabelas";
import { paraGalpao } from "./calc/vento/estruturas/cobertura-isolada/para-galpao";
import { leiturasDaCobertura } from "./calc/vento/estruturas/cobertura-isolada/leituras";
import { problemasDaCobertura } from "./calc/vento/estruturas/cobertura-isolada/regras";
import { avisosSemLeituras } from "./calc/vento/estruturas/galpao/leituras";
import { novaAprovacaoLeituras, type AprovacaoLeituras, type Leitura } from "./calc/vento/estruturas/leituras";
import type { ModoInclinacao } from "./calc/vento/estruturas/galpao/entrada";
import { geometriaGalpao } from "./calc/vento/estruturas/galpao/geometria";
import type { ParametrosS1 } from "./calc/vento/s1";
import { DIRECOES, type Categoria, type Classe, type Direcao, type GrupoS3 } from "./calc/vento/tipos";
import { aprovacaoDaEntrada, campoDoCaminhoGalpao, MENSAGEM_SEM_CLASSE, pendenciaDasLeiturasNaTela } from "./vento-galpao-tela";
import { idCampo, num, s1DaEntrada, s1ParaEntrada, type EstadoS1, type PendenciaTela } from "./vento-tela";

export type EstadoCobertura = {
  v0: string;
  s1: Record<Direcao, EstadoS1>;
  /** Sem padrão: vazia é a pendência "Escolha a categoria de rugosidade." */
  categoria: Categoria | "";
  /** Sem padrão: vazia é a pendência "Escolha a classe da edificação." */
  classe: Classe | "";
  grupoS3: GrupoS3;
  reduzirS3Vedacao: boolean;
  cobertura: CoberturaIsolada;
  a: string;
  b: string;
  h: string;
  modoInclinacao: ModoInclinacao;
  inclinacao: string;
  espacamentoPorticos: string;
  tercas: string;
  obstrucao: boolean;
  /** Altura da aba nas bordas ao longo de a (y = 0 e y = b); "0" = sem aba. */
  abaLongitudinal: string;
  /** Altura da aba nas bordas ao longo de b (x = 0 e x = a); "0" = sem aba. */
  abaTransversal: string;
  /** A aprovação do RT para as leituras de tabela (vai no JSON salvo); nula até aprovar. */
  aprovacaoLeituras: AprovacaoLeituras | null;
};

export const COBERTURAS_ISOLADAS: readonly CoberturaIsolada[] = ["duas_aguas", "uma_agua"];
export const ROTULO_COBERTURA_TELA: Record<CoberturaIsolada, string> = { duas_aguas: "Duas águas", uma_agua: "Uma água" };

const MODOS_INCLINACAO: readonly ModoInclinacao[] = ["graus", "porcento", "altura"];

export function estadoInicialCobertura(): EstadoCobertura {
  return {
    v0: "",
    s1: { 0: s1DaEntrada(undefined), 90: s1DaEntrada(undefined), 180: s1DaEntrada(undefined), 270: s1DaEntrada(undefined) },
    categoria: "",
    classe: "",
    grupoS3: "3",
    reduzirS3Vedacao: false,
    cobertura: "duas_aguas",
    a: "",
    b: "",
    h: "",
    modoInclinacao: "graus",
    inclinacao: "",
    espacamentoPorticos: "",
    tercas: "",
    obstrucao: false,
    abaLongitudinal: "0",
    abaTransversal: "0",
    aprovacaoLeituras: null,
  };
}

/** Número digitado: aceita o "−" tipográfico. Vazio ou inválido = NaN. */
const numero = (t: string) => num(t.replace(/−/g, "-"));
/** Número para o campo de texto, com vírgula. */
const texto = (n: unknown): string => (typeof n === "number" && Number.isFinite(n) ? String(n).replace(".", ",") : "");
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const umDe = <T extends string>(v: unknown, opcoes: readonly T[], padrao: T): T =>
  opcoes.includes(v as T) ? (v as T) : padrao;

/**
 * Estado da tela a partir das entradas salvas (cálculo aberto ou arquivo importado). Leitura tolerante. Com `quem` (o nome
 * do usuário da sessão), a aprovação das leituras só fica se foi ele quem aprovou (`aprovacaoDaEntrada`).
 */
export function estadoDeEntradasCobertura(e?: Record<string, unknown>, quem?: string): EstadoCobertura {
  const base = estadoInicialCobertura();
  if (!e) return base;
  const s1 = ehObjeto(e.s1) ? e.s1 : {};
  const inclinacao = ehObjeto(e.inclinacao) ? e.inclinacao : {};
  const abas = ehObjeto(e.abas) ? e.abas : {};
  const aba = (v: unknown, padrao: string) => (typeof v === "number" ? texto(v) : padrao);
  return {
    v0: texto(e.v0),
    s1: { 0: s1DaEntrada(s1[0]), 90: s1DaEntrada(s1[90]), 180: s1DaEntrada(s1[180]), 270: s1DaEntrada(s1[270]) },
    categoria: umDe<Categoria | "">(e.categoria, ["I", "II", "III", "IV", "V"], base.categoria),
    classe: umDe<Classe | "">(e.classe, ["A", "B", "C"], base.classe),
    grupoS3: umDe<GrupoS3>(e.grupoS3, ["1", "2", "3", "4", "5"], base.grupoS3),
    reduzirS3Vedacao: e.reduzirS3Vedacao === true,
    cobertura: umDe(e.cobertura, COBERTURAS_ISOLADAS, base.cobertura),
    a: texto(e.a),
    b: texto(e.b),
    h: texto(e.h),
    modoInclinacao: umDe(inclinacao.modo, MODOS_INCLINACAO, base.modoInclinacao),
    inclinacao: texto(inclinacao.valor),
    espacamentoPorticos: texto(e.espacamentoPorticos),
    tercas: texto(e.tercas),
    obstrucao: e.obstrucao === true,
    abaLongitudinal: aba(abas.longitudinal, base.abaLongitudinal),
    abaTransversal: aba(abas.transversal, base.abaTransversal),
    aprovacaoLeituras: aprovacaoDaEntrada(e.aprovacaoLeituras, quem),
  };
}

/** O que se salva (cálculo e arquivo): a entrada do motor e, se houver, a aprovação das leituras. */
export function entradasSalvasCobertura(st: EstadoCobertura): Record<string, unknown> {
  const e = entradaCoberturaDaTela(st) as unknown as Record<string, unknown>;
  return st.aprovacaoLeituras ? { ...e, aprovacaoLeituras: st.aprovacaoLeituras } : e;
}

/**
 * Entrada do motor a partir da tela (é também o que se salva). Campo em branco vira NaN e escolha vazia fica vazia: a
 * conferência (`calcularCoberturaDaTela`) diz o que falta antes de qualquer conta.
 */
export function entradaCoberturaDaTela(st: EstadoCobertura): EntradaCobertura {
  const s1 = {} as Record<Direcao, ParametrosS1>;
  for (const d of DIRECOES) s1[d] = s1ParaEntrada(st.s1[d]) as ParametrosS1;
  return {
    v0: numero(st.v0),
    s1,
    categoria: st.categoria as Categoria,
    classe: st.classe as Classe,
    grupoS3: st.grupoS3,
    reduzirS3Vedacao: st.reduzirS3Vedacao,
    cobertura: st.cobertura,
    a: numero(st.a),
    b: numero(st.b),
    h: numero(st.h),
    inclinacao: { modo: st.modoInclinacao, valor: numero(st.inclinacao) },
    espacamentoPorticos: numero(st.espacamentoPorticos),
    tercas: numero(st.tercas),
    obstrucao: st.obstrucao,
    abas: { longitudinal: numero(st.abaLongitudinal), transversal: numero(st.abaTransversal) },
  };
}

/**
 * Campo da tela de um caminho das regras (`["abas", "longitudinal"]` → id do campo). As pendências do galpão no método 2
 * falam das terças pelos nomes do galpão: vão ao campo único das terças.
 */
export function campoDoCaminhoCobertura(caminho: readonly (string | number)[]): string | undefined {
  const [a, b] = caminho;
  if (a === "abas") return idCampo.geral(`abas-${b ?? "longitudinal"}`);
  if (a === "tercasCobertura" || a === "tercasFechamento") return idCampo.geral("tercas");
  return campoDoCaminhoGalpao(caminho);
}

export type CalculoCoberturaTela = {
  /** A entrada conferida; nula enquanto a tela tem algum problema (nada é calculado). */
  entrada: EntradaCobertura | null;
  resultado: ResultadoCobertura | null;
  pendencias: PendenciaTela[];
  /** As leituras de tabela da entrada conferida (vazia sem cálculo e no método 1), para o cartão de aprovação do RT. */
  leituras: Leitura[];
  /** Os avisos do motor sem os que viraram leitura (esses aparecem no cartão das leituras). */
  avisos: string[];
};

/**
 * Confere e calcula. Problema de entrada (as regras do servidor, mais a classe sem escolha) não deixa calcular; com a
 * entrada certa, as pendências são as do motor (no método 2, as do galpão). Mesma frase repetida sai uma vez.
 */
export function calcularCoberturaDaTela(st: EstadoCobertura): CalculoCoberturaTela {
  const entrada = entradaCoberturaDaTela(st);
  const problemas: PendenciaTela[] = problemasDaCobertura(entrada).map((p) => ({
    texto: p.mensagem,
    campo: campoDoCaminhoCobertura(p.caminho),
  }));
  if (st.classe === "") {
    // Junto das escolhas: depois de V0, S1 e categoria, antes das medidas.
    const antes = new Set([idCampo.geral("v0"), idCampo.geral("categoria")]);
    const i = problemas.findIndex((p) => !(p.campo && (antes.has(p.campo) || p.campo.includes("-s1-"))));
    problemas.splice(i < 0 ? problemas.length : i, 0, { texto: MENSAGEM_SEM_CLASSE, campo: idCampo.geral("classe") });
  }
  if (problemas.length > 0) {
    const vistas = new Set<string>();
    const unicas = problemas.filter((p) => !vistas.has(p.texto) && vistas.add(p.texto));
    return { entrada: null, resultado: null, pendencias: unicas, leituras: [], avisos: [] };
  }
  const resultado = calcularCoberturaIsolada(entrada);
  const leituras = leiturasDaCobertura(entrada);
  return {
    entrada,
    resultado,
    pendencias: [
      ...resultado.pendencias.map((p) => ({
        texto: p.mensagem,
        campo: p.alvo ? campoDoCaminhoCobertura([p.alvo]) : undefined,
      })),
      ...pendenciaDasLeiturasNaTela(leituras, st.aprovacaoLeituras),
    ],
    leituras,
    avisos: avisosSemLeituras(resultado.avisos, leituras),
  };
}

/**
 * O RT aprova as leituras da entrada ATUAL da tela (`por` = nome da sessão, `em` = ISO). Lança com a frase quando falta a
 * justificativa exigida; sem cálculo ou sem leituras (método 1), nada muda.
 */
export function aprovarLeiturasCobertura(st: EstadoCobertura, por: string, em: string, justificativa: string): EstadoCobertura {
  const { leituras } = calcularCoberturaDaTela(st);
  if (leituras.length === 0) return st;
  return { ...st, aprovacaoLeituras: novaAprovacaoLeituras(leituras, por, em, justificativa) };
}

/** θ (graus), i (%) e c (m) da inclinação, os três a partir do que foi digitado; NaN onde falta dado. */
export function inclinacaoLigadaCobertura(st: EstadoCobertura): { theta: number; i: number; c: number } {
  const g = geometriaGalpao(paraGalpao(entradaCoberturaDaTela(st)));
  return { theta: g.theta, i: g.i, c: g.c };
}

/** "90° · carregamento 1", para o seletor de caso do método 1. */
export function rotuloDoCasoTabela(caso: Pick<CasoTabela, "direcao" | "carregamento">): string {
  return `${caso.direcao}° · carregamento ${caso.carregamento}`;
}

/** Título sugerido ao salvar. */
export function tituloSugeridoCobertura(st: EstadoCobertura): string {
  return `Vento — cobertura isolada ${ROTULO_COBERTURA_TELA[st.cobertura].toLowerCase()} ${st.a.trim() || "?"} × ${st.b.trim() || "?"} m`;
}
