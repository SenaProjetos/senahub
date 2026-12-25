/**
 * Estado da tela da calculadora "Vento em galpão" (NBR 6123:2023) e a ponte para o motor. Puro e SEM Zod (roda no
 * navegador a cada tecla): a tela confere a entrada pelas mesmas regras do servidor (`problemasDoGalpao`), e o esquema
 * Zod (`entrada-schema.ts`) fica no servidor (salvar, memória, DXF, arquivo importado).
 *
 * Os campos guardam o texto digitado (vírgula ou ponto; "−" ou "-"). Os ids dos campos são os do vento do edifício
 * (`idCampo` de `vento-tela.ts`), para reaproveitar os campos do S1 e a lista de pendências.
 */

import { calcularGalpao, type ResultadoGalpao } from "./calc/vento/estruturas/galpao/calcular";
import type { CasoCarga } from "./calc/vento/estruturas/galpao/casos";
import type { Cobertura, EntradaGalpao, ModoInclinacao } from "./calc/vento/estruturas/galpao/entrada";
import { geometriaGalpao } from "./calc/vento/estruturas/galpao/geometria";
import { avisosSemLeituras, leiturasDoGalpao } from "./calc/vento/estruturas/galpao/leituras";
import {
  ehAprovacaoLeituras,
  novaAprovacaoLeituras,
  pendenciaDasLeituras,
  type AprovacaoLeituras,
  type Leitura,
} from "./calc/vento/estruturas/leituras";
import { problemasDoGalpao } from "./calc/vento/estruturas/galpao/regras";
import type { CondicaoCpi } from "./calc/vento/estruturas/tipos";
import type { ParametrosS1 } from "./calc/vento/s1";
import { DIRECOES, type Categoria, type Classe, type Direcao, type GrupoS3 } from "./calc/vento/tipos";
import { idCampo, num, s1DaEntrada, s1ParaEntrada, type Ct, type EstadoS1, type PendenciaTela } from "./vento-tela";

export type TipoCpi = CondicaoCpi["tipo"];

export type CpiTela = {
  tipo: TipoCpi;
  /** Só em "duas_faces". */
  faces: "empenas" | "laterais";
  /** Só em "barlavento". */
  proporcao: string;
  /** Só em "informado": valores separados por ponto e vírgula. */
  valores: string;
  justificativa: string;
};

export type EstadoGalpao = {
  v0: string;
  s1: Record<Direcao, EstadoS1>;
  /** Sem padrão: vazia é a pendência "Escolha a categoria de rugosidade." */
  categoria: Categoria | "";
  /** Sem padrão: vazia é a pendência "Escolha a classe da edificação." */
  classe: Classe | "";
  grupoS3: GrupoS3;
  reduzirS3Vedacao: boolean;
  cobertura: Cobertura;
  a: string;
  b: string;
  h: string;
  platibanda: string;
  modoInclinacao: ModoInclinacao;
  inclinacao: string;
  espacamentoPorticos: string;
  tercasCobertura: string;
  tercasFechamento: string;
  cpi: CpiTela;
  modoQ: "faixas" | "topo";
  /** Alturas de corte, separadas por ponto e vírgula; só valem no modo "faixas". */
  cortes: string;
  ct: Ct;
  altaTurbulencia: boolean;
  /** A aprovação do RT para as leituras de tabela (vai no JSON salvo); nula até aprovar. */
  aprovacaoLeituras: AprovacaoLeituras | null;
};

export const COBERTURAS: readonly Cobertura[] = ["duas_aguas", "uma_agua", "calha_central"];
export const ROTULO_COBERTURA: Record<Cobertura, string> = {
  duas_aguas: "Duas águas",
  uma_agua: "Uma água",
  calha_central: "Calha central",
};
export const MENSAGEM_SEM_CLASSE = "Escolha a classe da edificação.";
/** Destino do "Ir para o campo" da pendência das leituras: o cartão "Leituras de tabela". */
export const ID_CARTAO_LEITURAS = idCampo.geral("leituras_tabela");

const TIPOS_CPI: readonly TipoCpi[] = ["duas_faces", "quatro_faces", "estanque", "barlavento", "informado"];
const MODOS_INCLINACAO: readonly ModoInclinacao[] = ["graus", "porcento", "altura"];

export function estadoInicialGalpao(): EstadoGalpao {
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
    platibanda: "0",
    modoInclinacao: "graus",
    inclinacao: "",
    espacamentoPorticos: "",
    tercasCobertura: "",
    tercasFechamento: "",
    cpi: { tipo: "quatro_faces", faces: "empenas", proporcao: "", valores: "", justificativa: "" },
    modoQ: "topo",
    cortes: "",
    ct: "0.01",
    altaTurbulencia: false,
    aprovacaoLeituras: null,
  };
}

/** Número digitado: aceita o "−" tipográfico. Vazio ou inválido = NaN. */
const numero = (t: string) => num(t.replace(/−/g, "-"));
/** Lista digitada, separada por ponto e vírgula ou espaço (a vírgula é a decimal). */
const lista = (t: string) =>
  t
    .split(/[;\s]+/)
    .filter((x) => x !== "")
    .map(numero);
/** Número para o campo de texto, com vírgula. */
const texto = (n: unknown): string => (typeof n === "number" && Number.isFinite(n) ? String(n).replace(".", ",") : "");
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const umDe = <T extends string>(v: unknown, opcoes: readonly T[], padrao: T): T =>
  opcoes.includes(v as T) ? (v as T) : padrao;

/** O cpi da tela a partir do salvo (leitura tolerante); também o do arco fechado. */
export function cpiDaEntrada(v: unknown): CpiTela {
  const base = estadoInicialGalpao().cpi;
  if (!ehObjeto(v)) return base;
  const tipo = umDe(v.tipo, TIPOS_CPI, base.tipo);
  return {
    tipo,
    faces: umDe(v.facesPermeaveis, ["empenas", "laterais"] as const, base.faces),
    proporcao: texto(v.proporcao),
    valores: Array.isArray(v.valores) ? v.valores.map(texto).join("; ") : "",
    justificativa: typeof v.justificativa === "string" ? v.justificativa : "",
  };
}

/**
 * Estado da tela a partir das entradas salvas (cálculo aberto ou arquivo importado). Leitura tolerante. Com `quem` (o nome
 * do usuário da sessão), a aprovação das leituras só fica se foi ele quem aprovou (`aprovacaoDaEntrada`).
 */
export function estadoDeEntradasGalpao(e?: Record<string, unknown>, quem?: string): EstadoGalpao {
  const base = estadoInicialGalpao();
  if (!e) return base;
  const s1 = ehObjeto(e.s1) ? e.s1 : {};
  const inclinacao = ehObjeto(e.inclinacao) ? e.inclinacao : {};
  return {
    v0: texto(e.v0),
    s1: { 0: s1DaEntrada(s1[0]), 90: s1DaEntrada(s1[90]), 180: s1DaEntrada(s1[180]), 270: s1DaEntrada(s1[270]) },
    categoria: umDe<Categoria | "">(e.categoria, ["I", "II", "III", "IV", "V"], base.categoria),
    classe: umDe<Classe | "">(e.classe, ["A", "B", "C"], base.classe),
    grupoS3: umDe<GrupoS3>(e.grupoS3, ["1", "2", "3", "4", "5"], base.grupoS3),
    reduzirS3Vedacao: e.reduzirS3Vedacao === true,
    cobertura: umDe(e.cobertura, COBERTURAS, base.cobertura),
    a: texto(e.a),
    b: texto(e.b),
    h: texto(e.h),
    platibanda: typeof e.platibanda === "number" ? texto(e.platibanda) : base.platibanda,
    modoInclinacao: umDe(inclinacao.modo, MODOS_INCLINACAO, base.modoInclinacao),
    inclinacao: texto(inclinacao.valor),
    espacamentoPorticos: texto(e.espacamentoPorticos),
    tercasCobertura: texto(e.tercasCobertura),
    tercasFechamento: texto(e.tercasFechamento),
    cpi: cpiDaEntrada(e.cpi),
    modoQ: e.modoQ === "faixas" ? "faixas" : "topo",
    cortes: Array.isArray(e.cortes) ? e.cortes.map(texto).join("; ") : "",
    ct: umDe<Ct>(texto(e.ct).replace(",", "."), ["0.01", "0.02", "0.04"], base.ct),
    altaTurbulencia: e.altaTurbulencia === true,
    aprovacaoLeituras: aprovacaoDaEntrada(e.aprovacaoLeituras, quem),
  };
}

/**
 * A aprovação lida das entradas salvas (sem Zod: o guarda puro); forma errada = nenhuma. Com `quem`, a aprovação de outra
 * pessoa (arquivo importado, cálculo aberto de outro autor) também cai: a memória nunca diz "aprovado por X" num cálculo
 * que X não aprovou; quem abre aprova de novo.
 */
export function aprovacaoDaEntrada(v: unknown, quem?: string): AprovacaoLeituras | null {
  if (!ehAprovacaoLeituras(v)) return null;
  if (quem !== undefined && v.por !== quem) return null;
  const { assinatura, por, em, justificativa } = v;
  return { assinatura, por, em, ...(justificativa !== undefined ? { justificativa } : {}) };
}

/** O que se salva (cálculo e arquivo): a entrada do motor e, se houver, a aprovação das leituras. */
export function entradasSalvasGalpao(st: EstadoGalpao): Record<string, unknown> {
  const e = entradaGalpaoDaTela(st) as unknown as Record<string, unknown>;
  return st.aprovacaoLeituras ? { ...e, aprovacaoLeituras: st.aprovacaoLeituras } : e;
}

/** O cpi do motor a partir da tela; também o do arco fechado. */
export function cpiParaEntrada(c: CpiTela): CondicaoCpi {
  switch (c.tipo) {
    case "duas_faces":
      return { tipo: "duas_faces", facesPermeaveis: c.faces };
    case "barlavento":
      return { tipo: "barlavento", proporcao: numero(c.proporcao) };
    case "informado":
      return { tipo: "informado", valores: lista(c.valores), justificativa: c.justificativa };
    case "quatro_faces":
    case "estanque":
      return { tipo: c.tipo };
  }
}

/**
 * Entrada do motor a partir da tela (é também o que se salva). Campo em branco vira NaN e escolha vazia fica vazia: a
 * conferência (`calcularGalpaoDaTela`) diz o que falta antes de qualquer conta.
 */
export function entradaGalpaoDaTela(st: EstadoGalpao): EntradaGalpao {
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
    platibanda: numero(st.platibanda),
    inclinacao: { modo: st.modoInclinacao, valor: numero(st.inclinacao) },
    espacamentoPorticos: numero(st.espacamentoPorticos),
    tercasCobertura: numero(st.tercasCobertura),
    tercasFechamento: numero(st.tercasFechamento),
    cpi: cpiParaEntrada(st.cpi),
    modoQ: st.modoQ,
    cortes: st.modoQ === "faixas" ? lista(st.cortes) : [],
    ct: Number(st.ct) as EntradaGalpao["ct"],
    altaTurbulencia: st.altaTurbulencia,
  };
}

const CAMPOS_S1: Record<string, string> = {
  valor: "valor",
  dt: "dt",
  thetaGraus: "theta",
  distanciaAB: "distanciaAB",
  distanciaDeB: "distanciaDeB",
};

/** Campo da tela de um caminho das regras (`["cpi", "justificativa"]` → id do campo). */
export function campoDoCaminhoGalpao(caminho: readonly (string | number)[]): string | undefined {
  const [a, b, c] = caminho;
  if (a === undefined || a === "") return undefined;
  if (a === "s1") {
    const d = Number(b) as Direcao;
    return DIRECOES.includes(d) ? idCampo.s1(d, CAMPOS_S1[String(c)] ?? "tipo") : undefined;
  }
  if (a === "cpi") return b === undefined ? idCampo.geral("cpi") : idCampo.geral(`cpi-${b}`);
  return idCampo.geral(String(a));
}

export type CalculoGalpaoTela = {
  /** A entrada conferida; nula enquanto a tela tem algum problema (nada é calculado). */
  entrada: EntradaGalpao | null;
  resultado: ResultadoGalpao | null;
  pendencias: PendenciaTela[];
  /** As leituras de tabela da entrada conferida (vazia sem cálculo), para o cartão de aprovação do RT. */
  leituras: Leitura[];
  /** Os avisos do motor sem os que viraram leitura (esses aparecem no cartão das leituras). */
  avisos: string[];
};

/**
 * Confere e calcula. Problema de entrada (as regras do servidor, mais a classe sem escolha) não deixa calcular; com a
 * entrada certa, as pendências são as do motor (fora das tabelas da norma etc.). Mesma frase repetida sai uma vez.
 */
export function calcularGalpaoDaTela(st: EstadoGalpao): CalculoGalpaoTela {
  const entrada = entradaGalpaoDaTela(st);
  const problemas: PendenciaTela[] = problemasDoGalpao(entrada).map((p) => ({
    texto: p.mensagem,
    campo: campoDoCaminhoGalpao(p.caminho),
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
  const resultado = calcularGalpao(entrada);
  const leituras = leiturasDoGalpao(entrada);
  return {
    entrada,
    resultado,
    pendencias: [
      ...resultado.pendencias.map((p) => ({ texto: p.mensagem, campo: p.alvo ? campoDoCaminhoGalpao([p.alvo]) : undefined })),
      ...pendenciaDasLeiturasNaTela(leituras, st.aprovacaoLeituras),
    ],
    leituras,
    avisos: avisosSemLeituras(resultado.avisos, leituras),
  };
}

/** A pendência das leituras (a mesma regra da memória e do DXF), que leva ao cartão; nenhuma quando aprovadas. */
export function pendenciaDasLeiturasNaTela(leituras: Leitura[], ap: AprovacaoLeituras | null): PendenciaTela[] {
  const p = pendenciaDasLeituras(leituras, ap ?? undefined);
  return p ? [{ texto: p.mensagem, campo: ID_CARTAO_LEITURAS }] : [];
}

/**
 * O RT aprova as leituras da entrada ATUAL da tela (`por` = nome da sessão, `em` = ISO). Lança com a frase quando falta a
 * justificativa exigida; sem cálculo ou sem leituras, nada muda.
 */
export function aprovarLeiturasGalpao(st: EstadoGalpao, por: string, em: string, justificativa: string): EstadoGalpao {
  const { leituras } = calcularGalpaoDaTela(st);
  if (leituras.length === 0) return st;
  return { ...st, aprovacaoLeituras: novaAprovacaoLeituras(leituras, por, em, justificativa) };
}

/** θ (graus), i (%) e c (m) da inclinação, os três a partir do que foi digitado; NaN onde falta dado. */
export function inclinacaoLigada(st: EstadoGalpao): { theta: number; i: number; c: number } {
  const g = geometriaGalpao(entradaGalpaoDaTela(st));
  return { theta: g.theta, i: g.i, c: g.c };
}

/** "0° · cpi −0,30 (quatro faces permeáveis)". */
export function rotuloDoCaso(caso: CasoCarga): string {
  return `${caso.direcao}° · ${caso.rotuloCpi}`;
}

/**
 * q da estrutura no caso: o da zona da cobertura (primeira água; todas as águas do caso têm o mesmo q, o de H).
 * Regra única do painel, do snapshot e da tela. Sem zona de água, nulo.
 */
export function qEstruturaDoCaso(caso: CasoCarga): number | null {
  return caso.zonas.find((z) => z.superficie.startsWith("agua"))?.q ?? null;
}

/** Título sugerido ao salvar. */
export function tituloSugeridoGalpao(st: EstadoGalpao): string {
  return `Vento — galpão ${ROTULO_COBERTURA[st.cobertura].toLowerCase()} ${st.a.trim() || "?"} × ${st.b.trim() || "?"} m`;
}
