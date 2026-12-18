/**
 * Estado da tela da calculadora de vento (NBR 6123:2023) e a ponte para a entrada do motor. Puro e sem Zod (roda no
 * navegador): o que a tela guarda em texto, a entrada montada para `entrada.ts`/motor, o campo de cada mensagem da
 * validação, as pendências da tela, as verificações e o texto do "Copiar valores" do TQS.
 */

import type { CaDaFaixa, EntradaEdificio, ResultadoEdificio } from "./calc/vento/edificio";
import { ladosDaDirecao, LIMITE_VORTICES } from "./calc/vento/edificio";
import { LIMITE_ALTURA, LIMITE_T1, type Pendencia } from "./calc/vento/pendencias";
import type { ParametrosS1Feicao } from "./calc/vento/s1";
import { NOTA_COT_INI_TQS, type BlocoTqs } from "./calc/vento/tqs";
import { faixaDoPavimento, noNivelDoTerreno } from "./calc/vento/geometria";
import { DIRECOES, type Categoria, type Classe, type Direcao, type GrupoS3, type SistemaEstrutural } from "./calc/vento/tipos";
import type { Turbulencia } from "./calc/vento/abaco-ca";
import { fmtFixo, fmtNum } from "./memoria";
import { legendaDaFeicao } from "./memoria/diagramas/vento-perfil";

export type ModoVento = "edificio" | "pressao";
/** `envoltoria` só chega do estudo (terreno em degraus); a tela avulsa não a cria, só a mostra e deixa trocar. */
export type TipoS1 = "plano" | "talude" | "morro" | "vale" | "direto" | "envoltoria";
export type Ct = "0.01" | "0.02" | "0.04";

export type EstadoS1 = {
  tipo: TipoS1;
  valor: string;
  dt: string;
  theta: string;
  distanciaAB: string;
  distanciaDeB: string;
  /** Elevações da envoltória, como vieram (só leitura na tela). */
  feicoes?: ParametrosS1Feicao[];
};
export type PavimentoTela = { chave: number; nome: string; cota: string };
/** `ate` = chave do último pavimento da faixa; a de cima sempre vai até o último pavimento. */
export type FaixaTela = { chave: number; nome: string; ate: number | null; larguraU: string; larguraV: string };
export type CaManualTela = { valor: string; justificativa: string };

export type EstadoVento = {
  modo: ModoVento;
  v0: string;
  /** Sem padrão (como no estudo): vazia é a pendência "Escolha a categoria de rugosidade." */
  categoria: Categoria | "";
  grupoS3: GrupoS3;
  turbulencia: Turbulencia;
  // Edifício
  fv: string;
  vizinhanca: boolean;
  ct: Ct;
  sistema: SistemaEstrutural;
  cotaTerreno: string;
  topo: string;
  pavimentos: PavimentoTela[];
  faixas: FaixaTela[];
  s1: Record<Direcao, EstadoS1>;
  /** Chave `${faixa.chave}:${0 | 90}`. */
  caManual: Record<string, CaManualTela>;
  // Pressão numa altura
  z: string;
  /** Sem padrão: vazia é a pendência "Escolha a classe da edificação." */
  classe: Classe | "";
  s1Pressao: EstadoS1;
  comForca: boolean;
  l1: string;
  l2: string;
  h: string;
  caManualFace: CaManualTela;
};

/** Prefixo dos ids dos campos da tela (para "Ir para o campo"). */
export const ID_VENTO = "v01";
export const CHAVE_FACE = "face";

export const idCampo = {
  geral: (campo: string) => `${ID_VENTO}-${campo}`,
  pavimento: (chave: number, campo: "nome" | "cota") => `${ID_VENTO}-pav-${chave}-${campo}`,
  faixa: (chave: number, campo: "nome" | "ate" | "larguraU" | "larguraV") => `${ID_VENTO}-faixa-${chave}-${campo}`,
  s1: (alvo: Direcao | "pressao", campo: string) => `${ID_VENTO}-s1-${alvo}-${campo}`,
  caManual: (chave: string, campo: "valor" | "justificativa") => `${ID_VENTO}-ca-${chave.replace(":", "-")}-${campo}`,
};

/** Número digitado (vírgula ou ponto); vazio ou inválido = NaN (a validação diz o que falta). */
export function num(texto: string): number {
  const t = texto.trim().replace(",", ".");
  return t === "" ? NaN : Number(t);
}

/** Número para o campo de texto, com vírgula. */
const texto = (n: unknown): string => (typeof n === "number" && Number.isFinite(n) ? String(n).replace(".", ",") : "");

/**
 * Chave de linha (pavimento, faixa) criada pela pessoa na tela, depois da carga. As chaves do estado inicial são pela
 * posição (0, 1, 2…), iguais no servidor e no navegador: os ids dos campos saem delas, e um contador de módulo daria
 * números diferentes nos dois lados (o do servidor só sobe entre requisições) e quebraria a hidratação. Este contador
 * começa longe das posições para nunca repetir uma chave do estado inicial.
 */
let proximaChave = 1_000_000;
export const novaChave = () => proximaChave++;

const S1_PLANO: EstadoS1 = { tipo: "plano", valor: "", dt: "", theta: "", distanciaAB: "", distanciaDeB: "" };

export function estadoInicialVento(): EstadoVento {
  return {
    modo: "edificio",
    v0: "",
    categoria: "",
    grupoS3: "3",
    turbulencia: "baixa",
    fv: "1",
    vizinhanca: false,
    ct: "0.01",
    sistema: "concreto_sem_cortinas",
    cotaTerreno: "0",
    topo: "",
    pavimentos: [],
    faixas: [{ chave: 0, nome: "Torre", ate: null, larguraU: "", larguraV: "" }],
    s1: { 0: { ...S1_PLANO }, 90: { ...S1_PLANO }, 180: { ...S1_PLANO }, 270: { ...S1_PLANO } },
    caManual: {},
    z: "",
    classe: "",
    s1Pressao: { ...S1_PLANO },
    comForca: false,
    l1: "",
    l2: "",
    h: "",
    caManualFace: { valor: "", justificativa: "" },
  };
}

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const umDe = <T extends string>(v: unknown, opcoes: readonly T[], padrao: T): T =>
  opcoes.includes(v as T) ? (v as T) : padrao;

export function s1DaEntrada(v: unknown): EstadoS1 {
  if (!ehObjeto(v)) return { ...S1_PLANO };
  if (v.tipo === "envoltoria" && Array.isArray(v.feicoes)) {
    // A validação (entrada.ts) confere as elevações no cálculo; aqui só se guardam como vieram.
    return { ...S1_PLANO, tipo: "envoltoria", feicoes: v.feicoes.filter(ehObjeto) as ParametrosS1Feicao[] };
  }
  return {
    tipo: umDe(v.tipo, ["plano", "talude", "morro", "vale", "direto"] as const, "plano"),
    valor: texto(v.valor),
    dt: texto(v.dt),
    theta: texto(v.thetaGraus),
    distanciaAB: texto(v.distanciaAB),
    distanciaDeB: texto(v.distanciaDeB),
  };
}

const caManualDaEntrada = (v: unknown): CaManualTela =>
  ehObjeto(v) ? { valor: texto(v.valor), justificativa: typeof v.justificativa === "string" ? v.justificativa : "" } : { valor: "", justificativa: "" };

/** Estado da tela a partir das entradas salvas (cálculo aberto ou arquivo importado). Leitura tolerante. */
export function estadoDeEntradas(e?: Record<string, unknown>): EstadoVento {
  const base = estadoInicialVento();
  if (!e) return base;
  const st: EstadoVento = {
    ...base,
    modo: e.modo === "pressao" ? "pressao" : "edificio",
    v0: texto(e.v0),
    categoria: umDe<Categoria | "">(e.categoria, ["I", "II", "III", "IV", "V"], base.categoria),
    grupoS3: umDe(e.grupoS3, ["1", "2", "3", "4", "5"] as const, base.grupoS3),
  };
  if (st.modo === "pressao") {
    const forca = ehObjeto(e.forca) ? e.forca : null;
    return {
      ...st,
      classe: umDe<Classe | "">(e.classe, ["A", "B", "C"], base.classe),
      z: texto(e.z),
      s1Pressao: s1DaEntrada(e.s1),
      comForca: forca !== null,
      l1: texto(forca?.l1),
      l2: texto(forca?.l2),
      h: texto(forca?.h),
      turbulencia: umDe(forca?.turbulencia, ["baixa", "alta"] as const, base.turbulencia),
      caManualFace: caManualDaEntrada(forca?.caManual),
    };
  }
  const pavimentos: PavimentoTela[] = (Array.isArray(e.pavimentos) ? e.pavimentos : []).filter(ehObjeto).map((p, i) => ({
    chave: i,
    nome: typeof p.nome === "string" ? p.nome : "",
    cota: texto(p.cota),
  }));
  const faixasEntrada = (Array.isArray(e.faixas) ? e.faixas : []).filter(ehObjeto);
  const faixas: FaixaTela[] = faixasEntrada.map((f, k) => ({
    chave: k,
    nome: typeof f.nome === "string" ? f.nome : "",
    ate: typeof f.ultimo === "number" ? (pavimentos[f.ultimo]?.chave ?? null) : null,
    larguraU: texto(f.larguraU),
    larguraV: texto(f.larguraV),
  }));
  const s1 = ehObjeto(e.s1) ? e.s1 : {};
  const caManual: Record<string, CaManualTela> = {};
  if (ehObjeto(e.caManual)) {
    for (const [chave, valor] of Object.entries(e.caManual)) {
      const m = /^(\d+):(0|90)$/.exec(chave);
      const faixa = m ? faixas[Number(m[1])] : undefined;
      if (faixa) caManual[`${faixa.chave}:${m![2]}`] = caManualDaEntrada(valor);
    }
  }
  return {
    ...st,
    turbulencia: umDe(e.turbulencia, ["baixa", "alta"] as const, base.turbulencia),
    fv: texto(e.fv) || base.fv,
    vizinhanca: e.vizinhanca === true,
    ct: umDe(String(e.ct), ["0.01", "0.02", "0.04"] as const, base.ct),
    sistema: umDe(e.sistema, ["concreto_sem_cortinas", "concreto_com_cortinas", "aco_soldada"] as const, base.sistema),
    cotaTerreno: texto(e.cotaTerreno),
    topo: texto(e.topo),
    pavimentos,
    faixas: faixas.length > 0 ? faixas : base.faixas,
    s1: { 0: s1DaEntrada(s1[0]), 90: s1DaEntrada(s1[90]), 180: s1DaEntrada(s1[180]), 270: s1DaEntrada(s1[270]) },
    caManual,
  };
}

/** Pavimentos gerados: n lajes a partir da cota inicial, a cada pé-direito; o topo fica um pé-direito acima da última. */
export function gerarPavimentos(
  n: number,
  peDireito: number,
  cotaInicial: number,
): { pavimentos: PavimentoTela[]; topo: string } | null {
  if (!Number.isInteger(n) || n < 1 || n > 200 || !(peDireito > 0) || !Number.isFinite(cotaInicial)) return null;
  const cota = (i: number) => Math.round((cotaInicial + i * peDireito) * 1000) / 1000;
  const pavimentos = Array.from({ length: n }, (_, i) => ({
    chave: i,
    nome: i === 0 ? "Térreo" : `Pavimento ${i}`,
    cota: texto(cota(i)),
  }));
  return { pavimentos, topo: texto(cota(n)) };
}

/** Uma linha por elevação da envoltória, para a tela mostrar o que veio do estudo. */
export function textosDaEnvoltoria(s: EstadoS1): string[] {
  return s.tipo === "envoltoria" ? (s.feicoes ?? []).map(legendaDaFeicao) : [];
}

export function s1ParaEntrada(s: EstadoS1): Record<string, unknown> {
  switch (s.tipo) {
    case "envoltoria":
      return { tipo: "envoltoria", feicoes: s.feicoes ?? [] };
    case "plano":
    case "vale":
      return { tipo: s.tipo };
    case "direto":
      return { tipo: "direto", valor: num(s.valor) };
    case "talude":
    case "morro":
      return {
        tipo: s.tipo,
        dt: num(s.dt),
        thetaGraus: num(s.theta),
        distanciaAB: num(s.distanciaAB),
        distanciaDeB: num(s.distanciaDeB),
      };
  }
}

/** Ca manual que entra na conta: valor positivo E justificativa escrita. O resto vira pendência da tela. */
const caManualValido = (c: CaManualTela | undefined) =>
  c !== undefined && num(c.valor) > 0 && c.justificativa.trim() !== "";

/** Índice (no array de pavimentos) do primeiro pavimento na cota do terreno ou acima. */
function primeiroAcima(st: EstadoVento): number {
  const terreno = num(st.cotaTerreno);
  return st.pavimentos.findIndex((p) => num(p.cota) >= (Number.isFinite(terreno) ? terreno : -Infinity));
}

/** Faixas com `primeiro`/`ultimo`: em sequência a partir do primeiro pavimento acima do terreno; a de cima vai ao fim. */
export function faixasComIndices(st: EstadoVento): { faixa: FaixaTela; primeiro: number; ultimo: number }[] {
  const n = st.pavimentos.length;
  let inicio = Math.max(0, primeiroAcima(st));
  return st.faixas.map((f, k) => {
    const ultimoDaLista = k === st.faixas.length - 1;
    const ate = st.pavimentos.findIndex((p) => p.chave === f.ate);
    const ultimo = ultimoDaLista || ate < 0 ? n - 1 : ate;
    const saida = { faixa: f, primeiro: inicio, ultimo };
    inicio = ultimo + 1;
    return saida;
  });
}

/** Entrada do modo edifício (números como digitados; vazio = NaN, recusado pela validação com a frase). */
export function entradaEdificioDaTela(st: EstadoVento): Record<string, unknown> {
  const faixas = faixasComIndices(st);
  const caManual: Record<string, { valor: number; justificativa: string }> = {};
  faixas.forEach(({ faixa }, k) => {
    for (const eixo of [0, 90] as const) {
      const c = st.caManual[`${faixa.chave}:${eixo}`];
      if (caManualValido(c)) caManual[`${k}:${eixo}`] = { valor: num(c!.valor), justificativa: c!.justificativa.trim() };
    }
  });
  return {
    modo: "edificio",
    v0: num(st.v0),
    categoria: st.categoria,
    grupoS3: st.grupoS3,
    turbulencia: st.turbulencia,
    vizinhanca: st.vizinhanca,
    fv: num(st.fv),
    ct: Number(st.ct),
    sistema: st.sistema,
    cotaTerreno: num(st.cotaTerreno),
    topo: num(st.topo),
    pavimentos: st.pavimentos.map((p) => ({ nome: p.nome.trim(), cota: num(p.cota) })),
    faixas: faixas.map(({ faixa, primeiro, ultimo }) => ({
      nome: faixa.nome.trim(),
      primeiro,
      ultimo,
      larguraU: num(faixa.larguraU),
      larguraV: num(faixa.larguraV),
    })),
    s1: { 0: s1ParaEntrada(st.s1[0]), 90: s1ParaEntrada(st.s1[90]), 180: s1ParaEntrada(st.s1[180]), 270: s1ParaEntrada(st.s1[270]) },
    caManual,
  };
}

/** Entrada do modo pressão numa altura. */
export function entradaPressaoDaTela(st: EstadoVento): Record<string, unknown> {
  const entrada: Record<string, unknown> = {
    modo: "pressao",
    v0: num(st.v0),
    categoria: st.categoria,
    classe: st.classe,
    grupoS3: st.grupoS3,
    z: num(st.z),
    s1: s1ParaEntrada(st.s1Pressao),
  };
  if (st.comForca) {
    entrada.forca = {
      l1: num(st.l1),
      l2: num(st.l2),
      h: num(st.h),
      turbulencia: st.turbulencia,
      ...(caManualValido(st.caManualFace)
        ? { caManual: { valor: num(st.caManualFace.valor), justificativa: st.caManualFace.justificativa.trim() } }
        : {}),
    };
  }
  return entrada;
}

export const entradaDaTela = (st: EstadoVento) =>
  st.modo === "edificio" ? entradaEdificioDaTela(st) : entradaPressaoDaTela(st);

/** Item da lista de pendências da tela: a frase e, quando há, o campo para onde levar. */
export type PendenciaTela = { texto: string; campo?: string };

const CAMPOS_S1: Record<string, string> = { valor: "valor", dt: "dt", thetaGraus: "theta", distanciaAB: "distanciaAB", distanciaDeB: "distanciaDeB" };

/** Campo da tela de um caminho da validação (`["pavimentos", 2, "cota"]` → id do campo). */
export function campoDoCaminho(st: EstadoVento, caminho: readonly PropertyKey[]): string | undefined {
  const [a, b, c] = caminho;
  if (st.modo === "pressao") {
    if (a === "s1") return idCampo.s1("pressao", CAMPOS_S1[String(b)] ?? "tipo");
    if (a === "forca") return b === "caManual" ? idCampo.caManual(CHAVE_FACE, c === "valor" ? "valor" : "justificativa") : idCampo.geral(String(b));
    return typeof a === "string" ? idCampo.geral(a) : undefined;
  }
  if (a === "pavimentos") {
    const p = typeof b === "number" ? st.pavimentos[b] : undefined;
    return p ? idCampo.pavimento(p.chave, c === "nome" ? "nome" : "cota") : idCampo.geral("gerar-n");
  }
  if (a === "faixas") {
    const f = typeof b === "number" ? st.faixas[b] : undefined;
    if (!f) return idCampo.faixa(st.faixas[st.faixas.length - 1].chave, "ate");
    const campo = c === "nome" || c === "larguraU" || c === "larguraV" ? c : "ate";
    return idCampo.faixa(f.chave, campo);
  }
  if (a === "s1") {
    const d = Number(b) as Direcao;
    return DIRECOES.includes(d) ? idCampo.s1(d, CAMPOS_S1[String(c)] ?? "tipo") : undefined;
  }
  return typeof a === "string" ? idCampo.geral(a) : undefined;
}

/** Ca manual digitado que não entra na conta: falta a justificativa ou o valor não é um número positivo. */
export function pendenciasDoCaManual(st: EstadoVento): PendenciaTela[] {
  const saida: PendenciaTela[] = [];
  const conferir = (chave: string, rotulo: string, c: CaManualTela | undefined) => {
    if (!c || (c.valor.trim() === "" && c.justificativa.trim() === "")) return;
    if (!(num(c.valor) > 0)) {
      saida.push({ texto: `${rotulo}: o Ca manual deve ser um número maior que zero.`, campo: idCampo.caManual(chave, "valor") });
    } else if (c.justificativa.trim() === "") {
      saida.push({
        texto: `${rotulo}: escreva a justificativa do Ca manual. Ela sai na memória ao lado do valor do ábaco.`,
        campo: idCampo.caManual(chave, "justificativa"),
      });
    }
  };
  if (st.modo === "pressao") {
    if (st.comForca) conferir(CHAVE_FACE, "Face", st.caManualFace);
    return saida;
  }
  const terreno = num(st.cotaTerreno);
  for (const { faixa: f, ultimo } of faixasComIndices(st)) {
    // Faixa só com a laje do terreno não tem Ca na tela nem na conta: nada a cobrar dela.
    const ehTopo = f === st.faixas[st.faixas.length - 1];
    if (!ehTopo && noNivelDoTerreno(num(st.pavimentos[ultimo]?.cota ?? ""), terreno)) continue;
    for (const eixo of [0, 90] as const) {
      const chave = `${f.chave}:${eixo}`;
      conferir(chave, `Faixa "${f.nome || "sem nome"}", vento a ${eixo}° e ${eixo + 180}°`, st.caManual[chave]);
    }
  }
  return saida;
}

/** Pendências do motor com o campo do Ca manual da faixa (o `alvo` é `índice:eixo`). */
export function pendenciasDoMotor(st: EstadoVento, pendencias: Pendencia[]): PendenciaTela[] {
  return pendencias.map((p) => {
    if (st.modo === "pressao") {
      return { texto: p.mensagem, campo: p.codigo === "ca_fora_do_abaco" ? idCampo.caManual(CHAVE_FACE, "valor") : undefined };
    }
    const m = p.alvo ? /^(\d+):(0|90)$/.exec(p.alvo) : null;
    const faixa = m ? st.faixas[Number(m[1])] : undefined;
    if (!faixa) return { texto: p.mensagem, campo: p.codigo === "altura_acima_de_80m" || p.codigo === "t1_acima_de_1s" ? idCampo.geral("topo") : undefined };
    return {
      texto: p.mensagem,
      campo: p.codigo === "ca_fora_do_abaco" ? idCampo.caManual(`${faixa.chave}:${m![2]}`, "valor") : idCampo.geral("turbulencia"),
    };
  });
}

/** Nome da faixa da linha; no pavimento de transição (o vão de cima é de outra faixa), as duas. */
export function faixaDaLinha(e: EntradaEdificio, pavimento: number): string {
  const cotas = e.pavimentos.map((p) => p.cota);
  const faixaDe = (i: number) => faixaDoPavimento(i, e.faixas, cotas, e.cotaTerreno, e.topo);
  const propria = faixaDe(pavimento);
  const seguinte = pavimento + 1 < e.pavimentos.length ? faixaDe(pavimento + 1) : propria;
  const nome = (k: number) => e.faixas[k]?.nome ?? "—";
  return seguinte >= 0 && seguinte !== propria ? `${nome(propria)} + ${nome(seguinte)}` : nome(propria);
}

export type Verificacao = { texto: string; situacao: "ok" | "nao_atende" | "aviso" | "nao_se_aplica"; norma: string };

/** Verificações do edifício para a tela (mesmos limites da memória). */
export function verificacoesDoEdificio(e: EntradaEdificio, r: ResultadoEdificio): Verificacao[] {
  const v: Verificacao[] = [
    {
      texto: `T1 = ${fmtFixo(r.t1, 2)} s ${r.t1 > LIMITE_T1 ? ">" : "≤"} ${LIMITE_T1} s`,
      situacao: r.t1 > LIMITE_T1 ? "nao_atende" : "ok",
      norma: "Tabela 31",
    },
    {
      texto: `h = ${fmtFixo(r.h, 2)} m ${r.h > LIMITE_ALTURA ? ">" : "≤"} ${LIMITE_ALTURA} m`,
      situacao: r.h > LIMITE_ALTURA ? "nao_atende" : "ok",
      norma: "limite desta calculadora",
    },
  ];
  if (r.atrito.length === 0) {
    v.push({ texto: "Atrito: ℓ2/h e ℓ2/ℓ1 até 4 em todas as faixas", situacao: "nao_se_aplica", norma: "6.1.5" });
  } else {
    for (const a of r.atrito) {
      v.push({
        texto: `Atrito — ${e.faixas[a.faixa]?.nome ?? "faixa"}, vento a ${a.direcao}°: F' = ${fmtFixo(a.forca, 2)} kN na cota ${fmtFixo(a.cota, 2)} m`,
        situacao: "aviso",
        norma: "6.1.5",
      });
    }
  }
  const torre = e.faixas[e.faixas.length - 1];
  if (torre) {
    for (const eixo of [0, 90] as const) {
      const { l1 } = ladosDaDirecao(eixo, torre);
      if (!(l1 > 0)) continue;
      const razao = r.h / l1;
      v.push({
        texto: `Vórtices, vento a ${eixo}°/${eixo + 180}°: h/d0 = ${fmtFixo(razao, 2)} ${razao >= LIMITE_VORTICES ? "≥" : "<"} ${LIMITE_VORTICES}`,
        situacao: razao >= LIMITE_VORTICES ? "aviso" : "ok",
        norma: "10.2",
      });
    }
  }
  return v;
}

const TURBULENCIA_TQS: Record<Turbulencia, string> = { baixa: "Baixa", alta: "Alta" };

/** Texto do "Copiar valores" do cartão do TQS: os campos na ordem da tela do TQS e a tabela, uma linha por ângulo. */
export function textoTqs(b: BlocoTqs): string {
  const linhas = [
    "Lançar no TQS — Dados do edifício › Cargas › Vento",
    `V0: ${fmtNum(b.v0, 2)} m/s`,
    `S1: ${fmtFixo(b.s1, 3)}`,
    `Categoria: ${b.categoria}`,
    `Classe: ${b.classe}`,
    `S3: ${fmtFixo(b.s3, 2)}`,
    `FV: ${fmtFixo(b.fv, 2)}`,
    `Excentricidade: ${fmtNum(b.excentricidadePercent, 1)}%`,
    `Turbulência: ${TURBULENCIA_TQS[b.turbulencia]}`,
    "Cálculo automático de CA: desmarcado",
    "",
    "Ângulo\tC.A.\tDef Cot\tCot ini",
    ...b.linhas.map((l) => `${l.angulo}\t${l.ca === null ? "—" : fmtFixo(l.ca, 2)}\t${l.defCot ? "Sim" : "Não"}\t${fmtNum(l.cotIni, 2)}`),
    "",
    NOTA_COT_INI_TQS,
    ...b.avisos,
  ];
  return linhas.join("\n");
}

/** Linhas do painel de Ca do edifício: uma por faixa e eixo, com a chave do Ca manual da tela. */
export function linhasCaDoEdificio(st: EstadoVento, ca: CaDaFaixa[]): { chave: string; faixa: string; eixo: 0 | 90; ca: CaDaFaixa }[] {
  return ca.map((c) => {
    const f = st.faixas[c.faixa];
    return { chave: `${f?.chave ?? c.faixa}:${c.direcao}`, faixa: f?.nome || `Faixa ${c.faixa + 1}`, eixo: c.direcao, ca: c };
  });
}

/** Título sugerido ao salvar. */
export function tituloSugerido(st: EstadoVento): string {
  if (st.modo === "pressao") return `Vento — pressão a ${st.z.trim() || "?"} m`;
  const n = st.pavimentos.length;
  return `Vento — edifício com ${n} pavimento${n === 1 ? "" : "s"}`;
}
