/**
 * Estado da tela da calculadora "Vento em cobertura em arco" (NBR 6123:2023, 6.2.3; spec do arco §6) e a ponte para o motor.
 * Puro e SEM Zod (roda no navegador a cada tecla): a tela confere a entrada pelas mesmas regras do servidor
 * (`problemasDoArco`), e o esquema Zod (`entrada-schema.ts`) fica no servidor (salvar, memória, DXF, arquivo importado).
 *
 * Os campos guardam o texto digitado (vírgula ou ponto; "−" ou "-"). O estado guarda os campos das duas condições, mas a
 * entrada só leva os da condição escolhida: no fechado, abas zeradas e o caso para baixo padrão; no aberto, cpi, Ct e terças
 * de fechamento padrão (o motor não os lê). Trocar de condição e voltar devolve o que foi digitado.
 */

import { calcularArco, type ResultadoArco } from "./calc/vento/estruturas/arco/calcular";
import type { CasoParaBaixo, EntradaArco } from "./calc/vento/estruturas/arco/entrada";
import { geometriaArco } from "./calc/vento/estruturas/arco/geometria";
import { problemasDoArco } from "./calc/vento/estruturas/arco/regras";
import { novaAprovacaoLeituras, type AprovacaoLeituras, type Leitura } from "./calc/vento/estruturas/leituras";
import type { ParametrosS1 } from "./calc/vento/s1";
import { DIRECOES, type Categoria, type Classe, type Direcao, type GrupoS3 } from "./calc/vento/tipos";
import {
  aprovacaoDaEntrada,
  campoDoCaminhoGalpao,
  cpiDaEntrada,
  cpiParaEntrada,
  estadoInicialGalpao,
  MENSAGEM_SEM_CLASSE,
  pendenciaDasLeiturasNaTela,
  type CpiTela,
} from "./vento-galpao-tela";
import { idCampo, num, s1DaEntrada, s1ParaEntrada, type Ct, type EstadoS1, type PendenciaTela } from "./vento-tela";

export type CondicaoArco = EntradaArco["condicao"];
export type TipoCasoParaBaixo = CasoParaBaixo["tipo"];

export type EstadoArco = {
  v0: string;
  s1: Record<Direcao, EstadoS1>;
  /** Sem padrão: vazia é a pendência "Escolha a categoria de rugosidade." */
  categoria: Categoria | "";
  /** Sem padrão: vazia é a pendência "Escolha a classe da edificação." */
  classe: Classe | "";
  grupoS3: GrupoS3;
  reduzirS3Vedacao: boolean;
  condicao: CondicaoArco;
  a: string;
  b: string;
  h: string;
  f: string;
  espacamentoPorticos: string;
  tercasCobertura: string;
  /** Só no fechado. */
  tercasFechamento: string;
  /** Só no fechado. */
  cpi: CpiTela;
  /** Só no fechado. */
  ct: Ct;
  /** Só no aberto; "0" = sem aba. */
  abaLongitudinal: string;
  /** Só no aberto; "0" = sem aba. */
  abaTransversal: string;
  /** Só no aberto. */
  casoParaBaixo: TipoCasoParaBaixo;
  /** Só no aberto com o caso para baixo informado. */
  baixoPartes1a3: string;
  baixoPartes4a6: string;
  /** A aprovação do RT para as leituras de tabela (vai no JSON salvo); nula até aprovar. */
  aprovacaoLeituras: AprovacaoLeituras | null;
};

export const CONDICOES_ARCO: readonly CondicaoArco[] = ["fechado", "aberto"];
export const ROTULO_CONDICAO_TELA: Record<CondicaoArco, string> = { fechado: "Fechado (com paredes)", aberto: "Aberto (sem paredes)" };
export const CASOS_PARA_BAIXO: readonly TipoCasoParaBaixo[] = ["tab25", "informado", "nenhum"];
export const ROTULO_CASO_PARA_BAIXO: Record<TipoCasoParaBaixo, string> = {
  tab25: "Tab. 25 equivalente",
  informado: "Coeficientes informados",
  nenhum: "Sem caso para baixo",
};

const CTS: readonly Ct[] = ["0.01", "0.02", "0.04"];

export function estadoInicialArco(): EstadoArco {
  return {
    v0: "",
    s1: { 0: s1DaEntrada(undefined), 90: s1DaEntrada(undefined), 180: s1DaEntrada(undefined), 270: s1DaEntrada(undefined) },
    categoria: "",
    classe: "",
    grupoS3: "3",
    reduzirS3Vedacao: false,
    condicao: "fechado",
    a: "",
    b: "",
    h: "",
    f: "",
    espacamentoPorticos: "",
    tercasCobertura: "",
    tercasFechamento: "",
    cpi: estadoInicialGalpao().cpi,
    ct: "0.01",
    abaLongitudinal: "0",
    abaTransversal: "0",
    casoParaBaixo: "tab25",
    baixoPartes1a3: "",
    baixoPartes4a6: "",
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
export function estadoDeEntradasArco(e?: Record<string, unknown>, quem?: string): EstadoArco {
  const base = estadoInicialArco();
  if (!e) return base;
  const s1 = ehObjeto(e.s1) ? e.s1 : {};
  const abas = ehObjeto(e.abas) ? e.abas : {};
  const baixo = ehObjeto(e.casoParaBaixo) ? e.casoParaBaixo : {};
  const aba = (v: unknown, padrao: string) => (typeof v === "number" ? texto(v) : padrao);
  const tipoBaixo = umDe(baixo.tipo, CASOS_PARA_BAIXO, base.casoParaBaixo);
  return {
    v0: texto(e.v0),
    s1: { 0: s1DaEntrada(s1[0]), 90: s1DaEntrada(s1[90]), 180: s1DaEntrada(s1[180]), 270: s1DaEntrada(s1[270]) },
    categoria: umDe<Categoria | "">(e.categoria, ["I", "II", "III", "IV", "V"], base.categoria),
    classe: umDe<Classe | "">(e.classe, ["A", "B", "C"], base.classe),
    grupoS3: umDe<GrupoS3>(e.grupoS3, ["1", "2", "3", "4", "5"], base.grupoS3),
    reduzirS3Vedacao: e.reduzirS3Vedacao === true,
    condicao: umDe(e.condicao, CONDICOES_ARCO, base.condicao),
    a: texto(e.a),
    b: texto(e.b),
    h: texto(e.h),
    f: texto(e.f),
    espacamentoPorticos: texto(e.espacamentoPorticos),
    tercasCobertura: texto(e.tercasCobertura),
    // O aberto salva 0 (o motor não lê): volta em branco.
    tercasFechamento: e.tercasFechamento === 0 ? "" : texto(e.tercasFechamento),
    cpi: cpiDaEntrada(e.cpi),
    ct: umDe<Ct>(texto(e.ct).replace(",", "."), CTS, base.ct),
    abaLongitudinal: aba(abas.longitudinal, base.abaLongitudinal),
    abaTransversal: aba(abas.transversal, base.abaTransversal),
    casoParaBaixo: tipoBaixo,
    baixoPartes1a3: tipoBaixo === "informado" ? texto(baixo.partes1a3) : "",
    baixoPartes4a6: tipoBaixo === "informado" ? texto(baixo.partes4a6) : "",
    aprovacaoLeituras: aprovacaoDaEntrada(e.aprovacaoLeituras, quem),
  };
}

/** O que se salva (cálculo e arquivo): a entrada do motor e, se houver, a aprovação das leituras. */
export function entradasSalvasArco(st: EstadoArco): Record<string, unknown> {
  const e = entradaArcoDaTela(st) as unknown as Record<string, unknown>;
  return st.aprovacaoLeituras ? { ...e, aprovacaoLeituras: st.aprovacaoLeituras } : e;
}

function casoParaBaixoDaTela(st: EstadoArco): CasoParaBaixo {
  if (st.casoParaBaixo === "informado") {
    return { tipo: "informado", partes1a3: numero(st.baixoPartes1a3), partes4a6: numero(st.baixoPartes4a6) };
  }
  return { tipo: st.casoParaBaixo };
}

/**
 * Entrada do motor a partir da tela (é também o que se salva). Campo em branco vira NaN e escolha vazia fica vazia: a
 * conferência (`calcularArcoDaTela`) diz o que falta antes de qualquer conta. Os campos da outra condição vão no padrão.
 */
export function entradaArcoDaTela(st: EstadoArco): EntradaArco {
  const s1 = {} as Record<Direcao, ParametrosS1>;
  for (const d of DIRECOES) s1[d] = s1ParaEntrada(st.s1[d]) as ParametrosS1;
  const fechado = st.condicao === "fechado";
  return {
    v0: numero(st.v0),
    s1,
    categoria: st.categoria as Categoria,
    classe: st.classe as Classe,
    grupoS3: st.grupoS3,
    reduzirS3Vedacao: st.reduzirS3Vedacao,
    condicao: st.condicao,
    a: numero(st.a),
    b: numero(st.b),
    h: numero(st.h),
    f: numero(st.f),
    espacamentoPorticos: numero(st.espacamentoPorticos),
    tercasCobertura: numero(st.tercasCobertura),
    tercasFechamento: fechado ? numero(st.tercasFechamento) : 0,
    cpi: fechado ? cpiParaEntrada(st.cpi) : { tipo: "quatro_faces" },
    ct: fechado ? (Number(st.ct) as EntradaArco["ct"]) : 0.01,
    abas: fechado
      ? { longitudinal: 0, transversal: 0 }
      : { longitudinal: numero(st.abaLongitudinal), transversal: numero(st.abaTransversal) },
    casoParaBaixo: fechado ? { tipo: "tab25" } : casoParaBaixoDaTela(st),
  };
}

/** Campo da tela de um caminho das regras (`["casoParaBaixo", "partes1a3"]`, `["abas", "longitudinal"]` → id do campo). */
export function campoDoCaminhoArco(caminho: readonly (string | number)[]): string | undefined {
  const [a, b] = caminho;
  if (a === "abas") return idCampo.geral(`abas-${b ?? "longitudinal"}`);
  if (a === "casoParaBaixo") return idCampo.geral(b === undefined ? "casoParaBaixo" : `casoParaBaixo-${b}`);
  return campoDoCaminhoGalpao(caminho);
}

export type CalculoArcoTela = {
  /** A entrada conferida; nula enquanto a tela tem algum problema (nada é calculado). */
  entrada: EntradaArco | null;
  resultado: ResultadoArco | null;
  pendencias: PendenciaTela[];
  /** As leituras de tabela do resultado (vazia sem cálculo), para o cartão de aprovação do RT. */
  leituras: Leitura[];
  /** Os avisos do motor (os que viraram leitura já saíram no motor). */
  avisos: string[];
};

/**
 * Confere e calcula. Problema de entrada (as regras do servidor, mais a classe sem escolha) não deixa calcular; com a
 * entrada certa, as pendências são as do motor e a das leituras sem aprovação. Mesma frase repetida sai uma vez.
 */
export function calcularArcoDaTela(st: EstadoArco): CalculoArcoTela {
  const entrada = entradaArcoDaTela(st);
  const problemas: PendenciaTela[] = problemasDoArco(entrada).map((p) => ({
    texto: p.mensagem,
    campo: campoDoCaminhoArco(p.caminho),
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
  const resultado = calcularArco(entrada);
  return {
    entrada,
    resultado,
    pendencias: [
      ...resultado.pendencias.map((p) => ({ texto: p.mensagem, campo: p.alvo ? campoDoCaminhoArco([p.alvo]) : undefined })),
      ...pendenciaDasLeiturasNaTela(resultado.leituras, st.aprovacaoLeituras),
    ],
    leituras: resultado.leituras,
    avisos: resultado.avisos,
  };
}

/**
 * O RT aprova as leituras da entrada ATUAL da tela (`por` = nome da sessão, `em` = ISO). Lança com a frase quando falta a
 * justificativa exigida; sem cálculo ou sem leituras, nada muda.
 */
export function aprovarLeiturasArco(st: EstadoArco, por: string, em: string, justificativa: string): EstadoArco {
  const { leituras } = calcularArcoDaTela(st);
  if (leituras.length === 0) return st;
  return { ...st, aprovacaoLeituras: novaAprovacaoLeituras(leituras, por, em, justificativa) };
}

/** Raio, comprimento do arco, f/b e h/b do que foi digitado; NaN enquanto b, f ou h não formam um arco (0 < f ≤ b/2). */
export function geometriaLigadaArco(st: EstadoArco): { R: number; comprimento: number; fb: number; hb: number } {
  const b = numero(st.b);
  const f = numero(st.f);
  const h = numero(st.h);
  if (!(b > 0 && f > 0 && f <= b / 2 && h >= 0)) return { R: NaN, comprimento: NaN, fb: NaN, hb: NaN };
  const g = geometriaArco(numero(st.a), b, h, f);
  return { R: g.R, comprimento: g.comprimentoArco, fb: g.fb, hb: g.hb };
}

/** Título sugerido ao salvar. */
export function tituloSugeridoArco(st: EstadoArco): string {
  const condicao = st.condicao === "fechado" ? "fechada" : "aberta";
  return `Vento — cobertura em arco ${condicao} ${st.a.trim() || "?"} × ${st.b.trim() || "?"} m`;
}
