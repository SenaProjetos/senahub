/**
 * Estudo de vento → entrada do motor (NBR 6123:2023) — **puro** e sem Zod: roda no editor (navegador), na rota da
 * memória e no smoke. O documento (`conteudo.ts`) guarda as entradas; aqui se montam a geometria (pareamento dos IFCs),
 * as sugestões (eixos, cota do terreno, faixas, S1 pelo perfil), as pendências do que falta ou não fecha e as de
 * confirmação (`calc/vento/confirmacoes.ts`: confirmado com outro valor = pendente de novo).
 */

import { fmtNum } from "@/modules/ferramentas/memoria";
import {
  assinaturaDoItem,
  ITENS_CONFIRMAVEIS,
  pendentesDeConfirmacao,
  ROTULO_ITEM_CONFIRMAVEL,
  type ItemConfirmavel,
} from "@/modules/ferramentas/calc/vento/confirmacoes";
import { calcularEdificio, type CaManual, type EntradaEdificio, type ResultadoEdificio } from "@/modules/ferramentas/calc/vento/edificio";
import {
  alturaDaFaixa,
  largurasDaFaixa,
  nomearFaixas,
  propostaDeFaixas,
  retanguloMinimo,
  type Faixa,
  type PavimentoGeo,
  type Ponto2,
} from "@/modules/ferramentas/calc/vento/geometria";
import { assinaturaDasLeituras, motivoParaAprovarLeituras, type Leitura } from "@/modules/ferramentas/calc/vento/estruturas/leituras";
import type { Pendencia } from "@/modules/ferramentas/calc/vento/pendencias";
import { problemasDaEntrada, problemasDosFatores, type ProblemaDaEntrada } from "@/modules/ferramentas/calc/vento/regras-entrada";
import { NOTA_TERRENO_GRADE, type ParametrosS1, type ParametrosS1Feicao } from "@/modules/ferramentas/calc/vento/s1";
import { DIRECOES, type Direcao } from "@/modules/ferramentas/calc/vento/tipos";

import type { ConteudoVento, DocLocal } from "./conteudo";
import {
  geometriaDoEstudo,
  MAX_FAIXAS,
  MOTIVO_ORIGENS_DIFERENTES,
  origensDiferentes,
  parearPorCota,
  type GeometriaIfc,
  type Pareamento,
  type PredioIfc,
} from "./geometria-ifc";
import { classificarPerfil, type AmostraPerfil } from "./terreno/perfil";

export const MOTIVO_PENDENCIAS_NA_MEMORIA = "Resolva as pendências do estudo antes de gerar a memória.";
export const PENDENCIA_LER_MODELOS = "Leia os modelos IFC do projeto.";
export const PENDENCIA_CATEGORIA = "Escolha a categoria de rugosidade.";
export const PENDENCIA_PREDIO = "Escolha o prédio do estudo no modelo estrutural.";
export const PENDENCIA_V0 = "Informe a velocidade básica V0.";
export const AVISO_SEM_TERRENO = "Sem o perfil do terreno: o S1 de cada direção é o informado à mão.";

/** O que confirma cada item, na tela: a etapa onde ele fica. */
export const ETAPA_DO_ITEM: Record<ItemConfirmavel, "local" | "modelos" | "terreno" | "escolhas"> = {
  v0: "local",
  s1_0: "terreno",
  s1_90: "terreno",
  s1_180: "terreno",
  s1_270: "terreno",
  pareamento: "modelos",
  faixas: "modelos",
  eixos: "modelos",
  cota_terreno: "modelos",
  escolhas: "escolhas",
  cpi: "escolhas",
  // Só para completar o Record: a edificação nunca tem este item, e a cobertura o confirma na etapa Geometria.
  obstrucao: "escolhas",
  // Também só para o Record: a edificação não tem leituras de tabela.
  leituras_tabela: "escolhas",
};

const positivo = (n: number) => Number.isFinite(n) && n > 0;

export const itemDoS1 = (d: Direcao): ItemConfirmavel => `s1_${d}` as ItemConfirmavel;

// ─── Geometria ───────────────────────────────────────────────────────────────────────────────────────────────────

export type GeometriaDoDocumento =
  | {
      ok: true;
      estrutural: PredioIfc;
      arquitetura: PredioIfc | null;
      /** Nulo sem modelo de arquitetura. Índices em `estrutural.pavimentos` e `arquitetura.pavimentos`. */
      pareamento: Pareamento | null;
      origensDiferentes: boolean;
      /**
       * Pavimentos do estudo (cota da estrutura, contorno da arquitetura pareada), na ordem do modelo estrutural; os
       * da mesma cota viram um, então os índices NÃO são os de `estrutural.pavimentos`.
       */
      pavimentos: PavimentoGeo[];
      topo: number;
      avisos: string[];
    }
  | { ok: false; motivo: string };

const geometriaDoUpload = (doc: ConteudoVento, id: string | null): GeometriaIfc | undefined =>
  id === null ? undefined : doc.modelos.geometria.find((g) => g.uploadId === id);

/**
 * Prédio da arquitetura que corresponde ao prédio escolhido na estrutura: o mesmo GlobalId, o único do arquivo ou o
 * que mais pareia pavimentos pela cota.
 */
export function predioDaArquitetura(est: PredioIfc, arq: GeometriaIfc): PredioIfc | null {
  if (arq.predios.length === 0) return null;
  const mesmo = arq.predios.find((p) => p.globalId === est.globalId);
  if (mesmo) return mesmo;
  if (arq.predios.length === 1) return arq.predios[0];
  const pares = (p: PredioIfc) => parearPorCota(est.pavimentos, p.pavimentos).filter((x) => x.arquitetura !== null).length;
  return arq.predios.reduce((melhor, p) => (pares(p) > pares(melhor) ? p : melhor));
}

/** Prédio escolhido no modelo estrutural (o único, se o arquivo tem um só). */
export function predioEscolhido(doc: ConteudoVento): PredioIfc | null {
  const est = geometriaDoUpload(doc, doc.modelos.estruturalUploadId);
  if (!est) return null;
  return est.predios.find((p) => p.globalId === doc.modelos.predioGlobalId) ?? (est.predios.length === 1 ? est.predios[0] : null);
}

export function geometriaDoDocumento(doc: ConteudoVento): GeometriaDoDocumento {
  const est = geometriaDoUpload(doc, doc.modelos.estruturalUploadId);
  if (!est) return { ok: false, motivo: PENDENCIA_LER_MODELOS };
  if (est.predios.length === 0) {
    return { ok: false, motivo: "O modelo estrutural não tem prédio (IfcBuilding) com pavimentos. Confira o arquivo e leia de novo." };
  }
  const predio = predioEscolhido(doc);
  if (!predio) return { ok: false, motivo: PENDENCIA_PREDIO };
  if (predio.pavimentos.length === 0) {
    return { ok: false, motivo: `O prédio "${predio.nome || "sem nome"}" não tem pavimentos no modelo estrutural.` };
  }
  let arquitetura: PredioIfc | null = null;
  if (doc.modelos.arquiteturaUploadId !== null) {
    const arq = geometriaDoUpload(doc, doc.modelos.arquiteturaUploadId);
    if (!arq) return { ok: false, motivo: PENDENCIA_LER_MODELOS };
    arquitetura = predioDaArquitetura(predio, arq);
  }
  const pareamento = arquitetura ? parearPorCota(predio.pavimentos, arquitetura.pavimentos) : null;
  const g = geometriaDoEstudo(predio, arquitetura, pareamento ?? []);
  return {
    ok: true,
    estrutural: predio,
    arquitetura,
    pareamento,
    origensDiferentes: pareamento !== null && origensDiferentes(pareamento),
    pavimentos: g.pavimentos,
    topo: g.topo,
    avisos: g.avisos,
  };
}

// ─── Sugestões a partir dos modelos ──────────────────────────────────────────────────────────────────────────────

/** Arredonda para cima ao centímetro (a largura sugerida nunca fica menor que a lida). */
const cmParaCima = (n: number) => Math.ceil(n * 100 - 1e-6) / 100;

/** Cota do terreno sugerida: a do pavimento térreo pelo nome; sem ele, a do pavimento mais perto do zero do modelo. */
export function sugerirCotaTerreno(pavimentos: readonly PavimentoGeo[]): number {
  const terreo = pavimentos.find((p) => /t[ée]rreo/i.test(p.nome));
  if (terreo) return terreo.cota;
  if (pavimentos.length === 0) return 0;
  return pavimentos.reduce((a, b) => (Math.abs(b.cota - 0) < Math.abs(a.cota - 0) ? b : a)).cota;
}

/** Pavimento que define os eixos U/V (5.4): um do meio dos que ficam acima do terreno, com planta lida. */
export function pavimentoDosEixos(pavimentos: readonly PavimentoGeo[], cotaTerreno: number): number {
  const acima = pavimentos.map((p, i) => ({ p, i })).filter(({ p }) => p.cota >= cotaTerreno && p.contorno.length >= 3);
  return acima.length === 0 ? -1 : acima[Math.floor(acima.length / 2)].i;
}

/** Giro do retângulo mínimo levado a (−45°, 45°]: U fica o mais perto do +X do modelo (convenção do TQS). */
function giroSugerido(contorno: Ponto2[]): number {
  let a = retanguloMinimo(contorno).anguloGraus;
  if (a > 45) a -= 90;
  return Math.round(a * 10) / 10;
}

/**
 * Junta faixas vizinhas, sempre o par de larguras mais parecidas, até caber no que o documento salva. Fica a maior
 * largura das duas (a favor da segurança).
 */
function juntarAteCaber(faixas: Faixa[]): Faixa[] {
  if (faixas.length <= MAX_FAIXAS) return faixas;
  const saida = [...faixas];
  const diferenca = (a: Faixa, b: Faixa) => {
    const r = (x: number, y: number) => Math.abs(x - y) / Math.max(x, y, 1e-9);
    return Math.max(r(a.larguraU, b.larguraU), r(a.larguraV, b.larguraV));
  };
  while (saida.length > MAX_FAIXAS) {
    let k = 0;
    for (let i = 1; i < saida.length - 1; i++) if (diferenca(saida[i], saida[i + 1]) < diferenca(saida[k], saida[k + 1])) k = i;
    const [a, b] = [saida[k], saida[k + 1]];
    saida.splice(k, 2, { ...a, ultimo: b.ultimo, larguraU: Math.max(a.larguraU, b.larguraU), larguraV: Math.max(a.larguraV, b.larguraV) });
  }
  return nomearFaixas(saida);
}

/**
 * Faixas propostas pelo IFC (mudança de largura entre pavimentos), com as larguras arredondadas para cima ao cm e no
 * máximo `MAX_FAIXAS`.
 */
export function faixasDoModelo(pavimentos: PavimentoGeo[], anguloGraus: number, cotaTerreno: number): Faixa[] {
  return juntarAteCaber(propostaDeFaixas(pavimentos, anguloGraus, cotaTerreno)).map((f) => ({
    ...f,
    larguraU: cmParaCima(f.larguraU),
    larguraV: cmParaCima(f.larguraV),
  }));
}

/** Eixos, cota do terreno e faixas sugeridos a partir da geometria lida. */
export function sugestaoDosModelos(pavimentos: PavimentoGeo[]): { anguloGraus: number; cotaTerreno: number; faixas: Faixa[] } {
  const cotaTerreno = sugerirCotaTerreno(pavimentos);
  const i = pavimentoDosEixos(pavimentos, cotaTerreno);
  const anguloGraus = i >= 0 ? giroSugerido(pavimentos[i].contorno) : 0;
  return { anguloGraus, cotaTerreno, faixas: faixasDoModelo(pavimentos, anguloGraus, cotaTerreno) };
}

/**
 * Refaz eixos, cota do terreno e faixas pela geometria do documento. O Ca manual segue a faixa dele
 * (`caNasFaixasNovas`); o que não bate mais com nenhuma vence sozinho (`caVencidos`), com o texto guardado.
 */
function comSugestoesDosModelos(doc: ConteudoVento): ConteudoVento {
  const geo = geometriaDoDocumento(doc);
  if (!geo.ok) return { ...doc, faixas: [], largurasMedidasEm: null, faixasParaCota: null };
  const s = sugestaoDosModelos(geo.pavimentos);
  return caNasFaixasNovas({
    ...doc,
    eixos: { anguloGraus: s.anguloGraus },
    cotaTerreno: s.cotaTerreno,
    faixas: s.faixas,
    largurasMedidasEm: s.anguloGraus,
    faixasParaCota: s.cotaTerreno,
  });
}

/**
 * Grava no documento o instantâneo lido dos IFCs e as sugestões que saem dele. O prédio escolhido fica, se ainda
 * existe no arquivo; senão, o único do arquivo. Com vários, nenhum é escolhido: `PENDENCIA_PREDIO` até o engenheiro
 * dizer qual. As confirmações não são apagadas: a que não bate mais com o valor caduca.
 */
export function aplicarLeituraDosModelos(
  doc: ConteudoVento,
  leitura: { geometrias: GeometriaIfc[]; estruturalUploadId: string; arquiteturaUploadId: string | null; lidoEm: string },
): ConteudoVento {
  const est = leitura.geometrias.find((g) => g.uploadId === leitura.estruturalUploadId);
  const predioGlobalId = est?.predios.some((p) => p.globalId === doc.modelos.predioGlobalId)
    ? doc.modelos.predioGlobalId
    : est?.predios.length === 1
      ? est.predios[0].globalId
      : null;
  const ids = new Set([leitura.estruturalUploadId, leitura.arquiteturaUploadId]);
  return comSugestoesDosModelos({
    ...doc,
    modelos: {
      estruturalUploadId: leitura.estruturalUploadId,
      arquiteturaUploadId: leitura.arquiteturaUploadId,
      predioGlobalId,
      lidoEm: leitura.lidoEm,
      geometria: leitura.geometrias.filter((g) => ids.has(g.uploadId)),
    },
  });
}

/** Troca o prédio do estudo (IFC com vários `IfcBuilding`) e refaz as sugestões. */
export function escolherPredio(doc: ConteudoVento, globalId: string): ConteudoVento {
  return comSugestoesDosModelos({ ...doc, modelos: { ...doc.modelos, predioGlobalId: globalId } });
}

/** Faixas propostas de novo pelos eixos e pela cota do terreno atuais (depois de girar os eixos ou mudar o terreno). */
export function reproporFaixas(doc: ConteudoVento): ConteudoVento {
  const geo = geometriaDoDocumento(doc);
  if (!geo.ok) return doc;
  const faixas = faixasDoModelo(geo.pavimentos, doc.eixos.anguloGraus, doc.cotaTerreno);
  return caNasFaixasNovas({ ...doc, faixas, largurasMedidasEm: doc.eixos.anguloGraus, faixasParaCota: doc.cotaTerreno });
}

/**
 * As faixas foram propostas (ou confirmadas) com o terreno em outra cota: `medidas` é a de lá, `agora` a atual. O
 * pavimento que estava no chão não dava largura; com o terreno mais baixo a planta dele é fachada e pode pedir faixa
 * própria (e o contrário). Nada é refeito sozinho: a tela oferece `reproporFaixas`; medir as larguras não basta.
 */
export function avisoDoTerrenoNasFaixas(doc: ConteudoVento): { medidas: number; agora: number } | null {
  const { faixasParaCota: medidas, cotaTerreno } = doc;
  return doc.faixas.length > 0 && medidas !== null && medidas !== cotaTerreno ? { medidas, agora: cotaTerreno } : null;
}

/**
 * As larguras das faixas foram medidas (ou confirmadas) com os eixos em outro giro: `medidas` é o de lá, `agora` o
 * atual. Nada é recalculado sozinho — a pessoa pode ter corrigido as larguras à mão; a tela oferece `remedirLarguras`.
 */
export function avisoDasLarguras(doc: ConteudoVento): { medidas: number; agora: number } | null {
  const { largurasMedidasEm: medidas, eixos } = doc;
  return doc.faixas.length > 0 && medidas !== null && medidas !== eixos.anguloGraus ? { medidas, agora: eixos.anguloGraus } : null;
}

/** Mede de novo só as larguras, nos eixos atuais: os nomes e os limites das faixas ficam. */
export function remedirLarguras(doc: ConteudoVento): ConteudoVento {
  const geo = geometriaDoDocumento(doc);
  if (!geo.ok) return doc;
  const faixas = doc.faixas.map((f) => {
    const l = largurasDaFaixa(geo.pavimentos, f, doc.eixos.anguloGraus, doc.cotaTerreno);
    return l ? { ...f, larguraU: cmParaCima(l.larguraU), larguraV: cmParaCima(l.larguraV) } : f;
  });
  return { ...doc, faixas, largurasMedidasEm: doc.eixos.anguloGraus };
}

/** Contorno que define os eixos, para o desenho da planta (vazio sem geometria). */
export function contornoDosEixos(doc: ConteudoVento): Ponto2[] {
  const geo = geometriaDoDocumento(doc);
  if (!geo.ok) return [];
  const i = pavimentoDosEixos(geo.pavimentos, doc.cotaTerreno);
  return i >= 0 ? geo.pavimentos[i].contorno : [];
}

/**
 * Faixas da tela encadeadas (de baixo para cima): a primeira começa em `primeiroAcima` (primeiro pavimento na cota do
 * terreno ou acima), cada uma logo depois da de baixo, e a última vai até o topo. O último de cada faixa fica entre o
 * primeiro dela e o que ainda sobra para as de cima (um pavimento cada). `primeiroAcima < 0`: nada muda (a pendência
 * da cota do terreno já diz o que fazer).
 */
export function encadearFaixas(faixas: readonly Faixa[], primeiroAcima: number, nPavimentos: number): Faixa[] {
  if (primeiroAcima < 0 || primeiroAcima >= nPavimentos) return [...faixas];
  const saida: Faixa[] = [];
  let primeiro = primeiroAcima;
  faixas.forEach((f, k) => {
    const restantes = faixas.length - 1 - k;
    const maximo = Math.max(primeiro, nPavimentos - 1 - restantes);
    const ultimo = restantes === 0 ? nPavimentos - 1 : Math.min(Math.max(f.ultimo, primeiro), maximo);
    saida.push({ ...f, primeiro, ultimo });
    primeiro = ultimo + 1;
  });
  return saida;
}

/** Faixas encadeadas sobre os pavimentos do documento (ver `encadearFaixas`). */
function comFaixas(doc: ConteudoVento, faixas: readonly Faixa[]): ConteudoVento {
  const geo = geometriaDoDocumento(doc);
  if (!geo.ok) return { ...doc, faixas: [...faixas] };
  const primeiroAcima = geo.pavimentos.findIndex((p) => p.cota >= doc.cotaTerreno);
  return { ...doc, faixas: encadearFaixas(faixas, primeiroAcima, geo.pavimentos.length) };
}

/** Faixa sem espaço nas pontas do nome, como o esquema grava: o que se assina é o que volta ao reabrir. */
const faixaComoGravada = (f: Faixa): Faixa => ({ ...f, nome: f.nome.trim() });

export const mudarFaixa = (doc: ConteudoVento, k: number, patch: Partial<Faixa>): ConteudoVento =>
  comFaixas(doc, doc.faixas.map((f, i) => (i === k ? faixaComoGravada({ ...f, ...patch }) : f)));

export const mudarCotaTerreno = (doc: ConteudoVento, cotaTerreno: number): ConteudoVento => comFaixas({ ...doc, cotaTerreno }, doc.faixas);

/** Faixa nova embaixo de todas, com as larguras da de baixo; cada Ca manual segue a faixa dele. */
export function inserirFaixaEmbaixo(doc: ConteudoVento): ConteudoVento {
  const base = doc.faixas[0];
  const nova: Faixa = { nome: "Embasamento", primeiro: 0, ultimo: 0, larguraU: base?.larguraU ?? 0, larguraV: base?.larguraV ?? 0 };
  return comFaixas({ ...doc, caManual: reindexarCa(doc.caManual, (k) => k + 1) }, [nova, ...doc.faixas]);
}

/** Tira a faixa; o Ca manual dela fica guardado na lista dos vencidos. */
export function removerFaixa(doc: ConteudoVento, k: number): ConteudoVento {
  const caManual = reindexarCa(doc.caManual, (i) => (i === k ? null : i > k ? i - 1 : i));
  return comFaixas({ ...doc, caManual }, doc.faixas.filter((_, i) => i !== k));
}

// ─── Ca manual ───────────────────────────────────────────────────────────────────────────────────────────────────

type CaDoDocumento = ConteudoVento["caManual"];

/** A partir deste índice a chave não é de faixa nenhuma: é onde fica guardado o Ca de uma faixa que saiu. */
const CA_GUARDADO = 100;

const partesDaChave = (chave: string): { faixa: number; eixo: 0 | 90 } | null => {
  const m = /^(\d+):(0|90)$/.exec(chave);
  return m ? { faixa: Number(m[1]), eixo: Number(m[2]) as 0 | 90 } : null;
};

/** Primeira chave livre da área dos guardados, no mesmo eixo. */
function chaveGuardada(ca: CaDoDocumento, eixo: 0 | 90): string {
  let i = CA_GUARDADO;
  while (ca[`${i}:${eixo}`]) i++;
  return `${i}:${eixo}`;
}

/** Muda o índice da faixa de cada Ca (`null` = a faixa saiu: vai para os guardados). */
function reindexarCa(ca: CaDoDocumento, novo: (faixa: number) => number | null): CaDoDocumento {
  const saida: CaDoDocumento = {};
  const sairam: [0 | 90, CaDoDocumento[string]][] = [];
  for (const [chave, c] of Object.entries(ca)) {
    const p = partesDaChave(chave);
    if (!p) continue;
    const destino = p.faixa >= CA_GUARDADO ? p.faixa : novo(p.faixa);
    if (destino === null) sairam.push([p.eixo, c]);
    else saida[`${destino}:${p.eixo}`] = c;
  }
  for (const [eixo, c] of sairam) saida[chaveGuardada(saida, eixo)] = c;
  return saida;
}

/** Pavimento de um limite da faixa: nome (nulo nas bases de antes) e cota. */
type LimiteDoCa = { nome: string | null; cota: number };

/** O que justifica o Ca manual de uma faixa: mudou qualquer um (o giro, além da folga), o Ca digitado vence. */
type BaseDoCa = {
  predio: string;
  larguraU: number;
  larguraV: number;
  altura: number;
  de: LimiteDoCa;
  ate: LimiteDoCa;
  cotaTerreno: number;
  turbulencia: string;
  /** Giro dos eixos, que diz qual é a face; nulo nas bases de antes de ele entrar. */
  giro: number | null;
};

/** Até quantos graus os eixos podem girar com o Ca manual ainda valendo (contados do giro em que foi justificado). */
const FOLGA_DE_GIRO = 1;

/** A faixa `k` como ela está agora; `null` sem geometria ou sem a faixa. */
function baseAtual(doc: ConteudoVento, geo: GeometriaDoDocumento, k: number): BaseDoCa | null {
  const f = doc.faixas[k];
  if (!f || !geo.ok) return null;
  const [de, ate] = [geo.pavimentos[f.primeiro], geo.pavimentos[f.ultimo]];
  if (!de || !ate) return null;
  return {
    predio: geo.estrutural.globalId,
    larguraU: f.larguraU,
    larguraV: f.larguraV,
    altura: alturaDaFaixa(k, doc.faixas, geo.pavimentos.map((p) => p.cota), doc.cotaTerreno, geo.topo),
    de: { nome: de.nome, cota: de.cota },
    ate: { nome: ate.nome, cota: ate.cota },
    cotaTerreno: doc.cotaTerreno,
    turbulencia: doc.turbulencia,
    giro: doc.eixos.anguloGraus,
  };
}

/** Base gravada no documento. A lista é o formato das primeiras versões: sem o nome dos pavimentos e, antes, sem o giro. */
function lerBase(texto: string | null): BaseDoCa | null {
  if (texto === null) return null;
  try {
    const b = JSON.parse(texto);
    if (!Array.isArray(b)) return b?.de && b.ate ? (b as BaseDoCa) : null;
    const [predio, larguraU, larguraV, altura, de, ate, cotaTerreno, turbulencia, giro] = b;
    return {
      predio, larguraU, larguraV, altura, cotaTerreno, turbulencia,
      de: { nome: null, cota: de },
      ate: { nome: null, cota: ate },
      giro: giro ?? null,
    };
  } catch {
    return null;
  }
}

const mesmoLimite = (a: LimiteDoCa, b: LimiteDoCa) => a.cota === b.cota && (a.nome === null || b.nome === null || a.nome === b.nome);

/** A mesma faixa do mesmo prédio: começa e termina nos mesmos pavimentos, qualquer que seja o índice dela. */
const mesmaFaixa = (a: BaseDoCa, b: BaseDoCa) => a.predio === b.predio && mesmoLimite(a.de, b.de) && mesmoLimite(a.ate, b.ate);

/** Diferença entre dois giros, no círculo (359,6° e 0,2° estão a 0,6°). */
function girosPerto(a: number, b: number): boolean {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d) <= FOLGA_DE_GIRO + 1e-9;
}

/**
 * Depois de refazer as faixas, cada Ca manual vai para o índice novo da faixa dele (prédio e limites; o nome pode ter
 * mudado). O de uma faixa que não existe mais fica onde estava ou, se outro tomou a chave, na primeira sem faixa: vence
 * e continua pendência. Os guardados não voltam.
 */
function caNasFaixasNovas(doc: ConteudoVento): ConteudoVento {
  const geo = geometriaDoDocumento(doc);
  const agora = doc.faixas.map((_, k) => baseAtual(doc, geo, k));
  const caManual: CaDoDocumento = {};
  const sobram: [string, CaDoDocumento[string]][] = [];
  for (const [chave, c] of Object.entries(doc.caManual)) {
    const p = partesDaChave(chave);
    const base = p && p.faixa < CA_GUARDADO ? lerBase(c.base) : null;
    const k = base ? agora.findIndex((a) => a !== null && mesmaFaixa(base, a)) : -1;
    const destino = `${k}:${p?.eixo}`;
    if (k >= 0 && !caManual[destino]) caManual[destino] = c;
    else sobram.push([chave, c]);
  }
  for (const [chave, c] of sobram) {
    let destino = chave;
    for (let i = doc.faixas.length; caManual[destino]; i++) destino = `${i}:${partesDaChave(chave)?.eixo}`;
    caManual[destino] = c;
  }
  return { ...doc, caManual };
}

const caPreenchido = (c: { valor: number; justificativa: string }) => c.valor > 0 || c.justificativa.trim() !== "";

/** O Ca digitado ainda é o da faixa de agora. */
function caVale(doc: ConteudoVento, geo: GeometriaDoDocumento, chave: string): boolean {
  const p = partesDaChave(chave);
  const agora = p ? baseAtual(doc, geo, p.faixa) : null;
  const base = lerBase(doc.caManual[chave]?.base ?? null);
  if (!agora || !base || agora.giro === null || base.giro === null) return false;
  const iguais = (["larguraU", "larguraV", "altura", "cotaTerreno", "turbulencia"] as const).every((campo) => agora[campo] === base[campo]);
  return iguais && mesmaFaixa(base, agora) && girosPerto(base.giro, agora.giro);
}

/** Só os que valem agora (a tela mostra estes nos campos; os outros, em `caVencidos`). */
export function caManualAtual(doc: ConteudoVento, geo: GeometriaDoDocumento = geometriaDoDocumento(doc)): CaDoDocumento {
  return Object.fromEntries(Object.entries(doc.caManual).filter(([chave]) => caVale(doc, geo, chave)));
}

/**
 * O vencido da chave contra a faixa de agora. `podeUsar` (volta com um clique): é a mesma faixa, com o mesmo nome e o giro
 * dentro da folga (base sem giro: as mesmas larguras). `antigo`: gravado antes desta versão do estudo, sem a base ou sem o
 * giro, e nada diz que a faixa mudou.
 */
function situacaoDoVencido(doc: ConteudoVento, geo: GeometriaDoDocumento, chave: string): { podeUsar: boolean; antigo: boolean } {
  const c = doc.caManual[chave];
  const base = lerBase(c?.base ?? null);
  if (!base) return { podeUsar: false, antigo: true };
  const p = partesDaChave(chave);
  const agora = p ? baseAtual(doc, geo, p.faixa) : null;
  const mesma = agora !== null && mesmaFaixa(base, agora) && c.rotulo === rotuloDoCa(doc, chave);
  if (base.giro === null) {
    // Sem giro gravado, só as larguras dizem que a face é a mesma (20 × 12 que virou 12 × 20 é um giro de 90°).
    const mesmasLarguras = agora !== null && base.larguraU === agora.larguraU && base.larguraV === agora.larguraV;
    return { podeUsar: mesma && mesmasLarguras, antigo: mesma && mesmasLarguras };
  }
  return { podeUsar: mesma && girosPerto(base.giro, agora.giro ?? 0), antigo: false };
}

export type CaVencido = {
  chave: string;
  rotulo: string;
  valor: number;
  justificativa: string;
  podeUsar: boolean;
  /** Digitado antes desta versão do estudo: não dá para dizer que a faixa mudou, só pedir a conferência. */
  antigo: boolean;
  /** Guardado por ação da pessoa (tirou a faixa ou digitou outro por cima): só consulta, sem pendência. */
  guardado: boolean;
};

/**
 * Ca manual digitado para outra geometria: fora da conta, com o texto à mão. `podeUsar`: a faixa ainda é a mesma, então
 * dá para valer de novo com um clique; senão o valor e a justificativa são só texto, e a pendência continua.
 */
export function caVencidos(doc: ConteudoVento, geo: GeometriaDoDocumento = geometriaDoDocumento(doc)): CaVencido[] {
  return Object.entries(doc.caManual)
    .filter(([chave, c]) => caPreenchido(c) && !caVale(doc, geo, chave))
    .map(([chave, c]) => {
      const p = partesDaChave(chave);
      return {
        chave,
        rotulo: c.rotulo || rotuloDoCa(doc, chave) || "Faixa removida",
        valor: c.valor,
        justificativa: c.justificativa,
        ...situacaoDoVencido(doc, geo, chave),
        guardado: p === null || p.faixa >= CA_GUARDADO,
      };
    });
}

/** Cabeçalho do cartão de Ca fora da conta: todos antigos, nenhum antigo, ou a mistura. */
export function fraseDosCaVencidos(vencidos: readonly Pick<CaVencido, "antigo">[]): string {
  const antigos = vencidos.filter((c) => c.antigo).length;
  if (antigos === vencidos.length) return "Estes valores foram digitados antes desta versão do estudo e precisam de conferência.";
  if (antigos === 0) return "A faixa, os eixos, a cota do terreno ou a turbulência mudaram depois que estes valores foram justificados.";
  return (
    "Parte destes valores foi digitada antes desta versão do estudo e precisa de conferência; nos outros, a faixa, os " +
    "eixos, a cota do terreno ou a turbulência mudaram depois que foram justificados."
  );
}

/** A base como vai para o documento. */
function baseGravada(doc: ConteudoVento, geo: GeometriaDoDocumento, k: number): string | null {
  const base = baseAtual(doc, geo, k);
  return base && JSON.stringify(base);
}

/** Grava o Ca digitado para a faixa como ela está agora (vazio apaga); um vencido da mesma chave vai para os guardados. */
export function definirCaManual(doc: ConteudoVento, chave: string, c: { valor: number; justificativa: string }): ConteudoVento {
  const p = partesDaChave(chave);
  if (!p) return doc;
  const geo = geometriaDoDocumento(doc);
  const caManual = { ...doc.caManual };
  const anterior = caManual[chave];
  if (anterior && caPreenchido(anterior) && !caVale(doc, geo, chave)) caManual[chaveGuardada(caManual, p.eixo)] = anterior;
  // Mudou só a justificativa de um Ca que ainda vale: a base é a de quando ele foi justificado (senão giros pequenos,
  // cada um com uma edição, somariam além da folga).
  const soJustificativa = anterior !== undefined && anterior.valor === c.valor && caVale(doc, geo, chave);
  if (caPreenchido(c)) {
    caManual[chave] = {
      ...c,
      base: soJustificativa ? anterior.base : baseGravada(doc, geo, p.faixa),
      rotulo: rotuloDoCa(doc, chave) ?? "",
    };
  } else delete caManual[chave];
  return { ...doc, caManual };
}

/** A pessoa reviu: o Ca vencido vale para a faixa como ela está agora. Se a faixa já é outra, nada muda. */
export function reusarCaManual(doc: ConteudoVento, chave: string): ConteudoVento {
  const p = partesDaChave(chave);
  const c = doc.caManual[chave];
  const geo = geometriaDoDocumento(doc);
  if (!p || !c || !situacaoDoVencido(doc, geo, chave).podeUsar) return doc;
  return { ...doc, caManual: { ...doc.caManual, [chave]: { ...c, base: baseGravada(doc, geo, p.faixa) } } };
}

export function descartarCaManual(doc: ConteudoVento, chave: string): ConteudoVento {
  const caManual = { ...doc.caManual };
  delete caManual[chave];
  return { ...doc, caManual };
}

/** Etapa da tela onde se corrige a pendência, pelo `alvo` (Ca manual, motor e o que não tem alvo: Resultado). */
export function etapaDoAlvo(alvo: string | undefined): "local" | "modelos" | "terreno" | "escolhas" | "resultado" {
  if (!alvo) return "resultado";
  if ((ITENS_CONFIRMAVEIS as readonly string[]).includes(alvo)) return ETAPA_DO_ITEM[alvo as ItemConfirmavel];
  if (alvo === "local") return "local";
  if (alvo === "modelos" || alvo === "faixas") return "modelos";
  if (alvo.startsWith("terreno:")) return "terreno";
  if (alvo === "escolhas") return "escolhas";
  return "resultado";
}

// ─── Terreno ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Altura do prédio acima do terreno (m), para a sugestão do S1; inválida → `undefined` (o padrão do perfil vale). */
export function alturaDeReferencia(doc: ConteudoVento): number | undefined {
  const geo = geometriaDoDocumento(doc);
  if (!geo.ok) return undefined;
  const h = geo.topo - doc.cotaTerreno;
  return Number.isFinite(h) && h > 0 ? h : undefined;
}

/** Medidas ao centímetro e ângulo ao centésimo de grau: o número que aparece no campo é o que entra na conta. */
function aoCentesimo(p: ParametrosS1): ParametrosS1 {
  const r = (n: number) => Math.round(n * 100) / 100;
  const feicao = (f: ParametrosS1Feicao): ParametrosS1Feicao => ({
    ...f,
    dt: r(f.dt),
    thetaGraus: r(f.thetaGraus),
    distanciaAB: r(f.distanciaAB),
    distanciaDeB: r(f.distanciaDeB),
  });
  if (p.tipo === "envoltoria") return { ...p, feicoes: p.feicoes.map(feicao) };
  return p.tipo === "talude" || p.tipo === "morro" ? feicao(p) : p;
}

export type LugarDaLeitura = NonNullable<ConteudoVento["terreno"]["lidoPara"]>;

/** O que define as quatro linhas do terreno: o ponto da obra, o norte e o giro dos eixos U/V. */
export function lugarDaLeitura(doc: DocLocal): LugarDaLeitura {
  const { latitude, longitude, norteGraus } = doc.local;
  return { latitude, longitude, norteGraus, anguloEixoUGraus: doc.eixos.anguloGraus };
}

/**
 * Quanto o ponto e o norte podem se afastar dos da leitura sem perder os perfis. Os perfis cobrem quilômetros numa grade
 * de 30 m: um ajuste fino no mapa (arrastar o prédio, girar alguns décimos de grau) não muda a sugestão do S1.
 */
export const TOLERANCIA_LEITURA_TERRENO = { metros: 100, graus: 2 } as const;

/** Raio médio da Terra (m), IUGG — o mesmo das linhas do terreno. */
const RAIO_TERRA = 6371008.8;

/** Distância no chão (m) entre dois pontos, pela fórmula de haversine. */
export function distanciaNoChao(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const r = (g: number) => (g * Math.PI) / 180;
  const dLat = r(b.latitude - a.latitude);
  const dLon = r(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.latitude)) * Math.cos(r(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * RAIO_TERRA * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Diferença entre dois ângulos (graus), em [0, 180]: −1 e 359 são o mesmo. */
export function diferencaDeAngulo(a: number, b: number): number {
  const d = (((a - b) % 360) + 360) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * Quanto o ponto (m) e o norte (graus) atuais se afastam dos da leitura do terreno, enquanto ela vale; `null` sem
 * leitura ou fora da tolerância. Sem coordenadas (em qualquer dos lados) só vale o mesmo ponto: distância 0.
 */
export function desvioDaLeitura(doc: DocLocal): { metros: number; graus: number } | null {
  const { perfis, lidoPara } = doc.terreno;
  if (!perfis || !lidoPara) return null;
  const agora = lugarDaLeitura(doc);
  if (agora.anguloEixoUGraus !== lidoPara.anguloEixoUGraus) return null;
  let metros: number;
  if (agora.latitude === null || agora.longitude === null || lidoPara.latitude === null || lidoPara.longitude === null) {
    if (agora.latitude !== lidoPara.latitude || agora.longitude !== lidoPara.longitude) return null;
    metros = 0;
  } else {
    metros = distanciaNoChao(
      { latitude: lidoPara.latitude, longitude: lidoPara.longitude },
      { latitude: agora.latitude, longitude: agora.longitude },
    );
  }
  const graus = diferencaDeAngulo(agora.norteGraus, lidoPara.norteGraus);
  if (metros > TOLERANCIA_LEITURA_TERRENO.metros || graus > TOLERANCIA_LEITURA_TERRENO.graus) return null;
  return { metros, graus };
}

/**
 * Frase de onde o terreno foi lido, quando a leitura mantida veio de outro ponto ou outro norte (dentro da tolerância);
 * `null` sem leitura válida ou no mesmo lugar. A tela do Terreno e a memória mostram a mesma.
 */
export function fraseDoDesvioDaLeitura(doc: DocLocal): string | null {
  const d = desvioDaLeitura(doc);
  if (!d || (d.metros < 0.5 && d.graus < 0.05)) return null;
  const partes: string[] = [];
  if (d.metros >= 0.5) partes.push(`a ${fmtNum(d.metros, 0)} m do ponto atual`);
  if (d.graus >= 0.05) partes.push(`com o norte ${fmtNum(d.graus, 1)}° diferente do atual`);
  const { metros, graus } = TOLERANCIA_LEITURA_TERRENO;
  return `Terreno lido ${partes.join(" e ")}; a leitura vale até ${metros} m e ${graus}°.`;
}

/**
 * Os perfis lidos, enquanto valem: os eixos U/V iguais aos da leitura e o ponto e o norte dentro da tolerância
 * (`TOLERANCIA_LEITURA_TERRENO`). Fora disso são de outras linhas do terreno e saem da tela, da sugestão e da memória
 * (`null`) até a leitura nova.
 */
export function perfisValidos(doc: DocLocal): Record<Direcao, AmostraPerfil[]> | null {
  return desvioDaLeitura(doc) ? doc.terreno.perfis : null;
}

/** Avisos da leitura do terreno por direção, enquanto os perfis valem. */
export const avisosDoTerreno = (doc: DocLocal): DocLocal["terreno"]["avisos"] => (perfisValidos(doc) ? doc.terreno.avisos : {});

/** Avisos do terreno para a lista do Resultado: sem perfil válido, o S1 é o digitado; e os da leitura por direção. */
export function avisosDoLocal(doc: DocLocal): string[] {
  const porDirecao = avisosDoTerreno(doc);
  return [
    ...(perfisValidos(doc) ? [] : [AVISO_SEM_TERRENO]),
    ...DIRECOES.flatMap((d) => (porDirecao[d] ? [`Terreno, vento a ${d}°: ${porDirecao[d]}.`] : [])),
  ];
}

/**
 * Sugestão do S1 pelo perfil lido da direção (com a descrição, que pode trazer avisos, e a nota fixa da grade de 30 m,
 * que a tela mostra ao lado de toda sugestão, também a de plano); `null` sem perfil. `altura` = altura da edificação
 * acima do terreno, a de cada estudo (`alturaDeReferencia` no edifício, `alturaParaOTerreno` no galpão); `undefined`
 * usa o padrão do perfil.
 */
export function sugestaoDoS1(
  doc: DocLocal,
  d: Direcao,
  altura: number | undefined,
): { params: ParametrosS1; descricao: string; nota: string } | null {
  const perfil = perfisValidos(doc)?.[d];
  if (!perfil || perfil.length === 0) return null;
  try {
    const s = classificarPerfil(perfil, altura);
    return { ...s, params: aoCentesimo(s.params), nota: NOTA_TERRENO_GRADE };
  } catch {
    return null; // perfil sem a amostra do prédio: sem sugestão
  }
}

/**
 * Grava os perfis e os avisos da leitura (para o lugar pedido) e põe no S1 de cada direção a sugestão do terreno para a
 * `altura` da edificação. Vale para qualquer documento da família vento: o resto dele não muda.
 */
export function aplicarTerreno<D extends DocLocal>(
  doc: D,
  leitura: { perfis: Record<Direcao, AmostraPerfil[]>; avisos: Partial<Record<Direcao, string>> },
  lidoEm: string,
  lidoPara: LugarDaLeitura,
  altura: number | undefined,
): D {
  const novo: D = { ...doc, terreno: { perfis: leitura.perfis, avisos: leitura.avisos, lidoEm, lidoPara } };
  const s1 = { ...doc.s1 };
  for (const d of DIRECOES) {
    const s = sugestaoDoS1(novo, d, altura);
    if (s) s1[d] = s.params;
  }
  return { ...novo, s1 };
}

// ─── Confirmações ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Valores confirmáveis das etapas Local e Terreno, comuns ao edifício e ao galpão. `altura` = altura da edificação acima
 * do terreno (nula sem geometria):
 * - V0: o número e o ponto da obra (as isopletas são do lugar).
 * - S1: o valor, o perfil lido, o lugar (ponto, norte, eixos) e a sugestão do terreno, que usa a altura. O S1 digitado
 *   como número leva a própria altura: ele foi julgado para ela.
 */
export function valoresDoLocal(doc: DocLocal, altura: number | null): Partial<Record<ItemConfirmavel, unknown>> {
  const v: Partial<Record<ItemConfirmavel, unknown>> = {};
  const { latitude, longitude } = doc.local;
  if (positivo(doc.v0.valor)) v.v0 = { valor: doc.v0.valor, latitude, longitude };
  const perfis = perfisValidos(doc);
  // Com os perfis valendo, o S1 é do lugar da LEITURA: um ajuste fino dentro da tolerância (arrastar o prédio, girar a
  // alça) não derruba a confirmação. No lugar exato da leitura é o mesmo valor de antes (as assinaturas gravadas valem).
  const lugar = perfis && doc.terreno.lidoPara ? doc.terreno.lidoPara : lugarDaLeitura(doc);
  for (const d of DIRECOES) {
    const sugestao = perfis ? (sugestaoDoS1(doc, d, altura !== null && altura > 0 ? altura : undefined)?.params ?? null) : null;
    v[itemDoS1(d)] = { s1: doc.s1[d], perfil: perfis?.[d] ?? null, lugar, sugestao, altura: doc.s1[d].tipo === "direto" ? altura : undefined };
  }
  return v;
}

/**
 * Valor atual de cada item confirmável (o que a assinatura cobre): o próprio valor e TUDO de que ele depende, para a
 * confirmação cair quando qualquer parte muda. É a mesma função na tela e no servidor.
 * - V0 e S1: `valoresDoLocal`, com a altura do prédio acima do terreno.
 * - Pareamento, faixas e cota do terreno: a geometria inteira do estudo — prédio escolhido, nome e cota de cada
 *   pavimento e o topo, com ou sem arquitetura.
 * - Faixas, além disso, tudo de que a proposta sai: o giro dos eixos, a cota do terreno (a laje no chão não dá largura)
 *   e as larguras lidas de cada pavimento.
 * - Eixos: o giro e a planta que o define (a cota do terreno entra por ela: escolhe o pavimento).
 * - Escolhas: categoria, S3, turbulência, vizinhança, fv, Ct e sistema, com o ponto da obra (a rugosidade e os vizinhos
 *   são do lugar); com alta turbulência, vizinhança ou fv ≠ 1, também a altura, porque essas três comparam o prédio com
 *   os vizinhos.
 * - O edifício não tem cpi: o item "cpi" é só do galpão e nunca aparece aqui.
 */
export function valoresConfirmaveis(doc: ConteudoVento, geo: GeometriaDoDocumento = geometriaDoDocumento(doc)): Partial<Record<ItemConfirmavel, unknown>> {
  const { latitude, longitude } = doc.local;
  const altura = geo.ok ? geo.topo - doc.cotaTerreno : null;
  const v = valoresDoLocal(doc, altura);
  if (doc.categoria && positivo(doc.fv)) {
    const { categoria, grupoS3, turbulencia, vizinhanca, fv, ct, sistema } = doc;
    const comparaComVizinhos = turbulencia === "alta" || vizinhanca || fv !== 1;
    v.escolhas = { categoria, grupoS3, turbulencia, vizinhanca, fv, ct, sistema, latitude, longitude, altura: comparaComVizinhos ? altura : null };
  }
  if (geo.ok) {
    const geometria = {
      predio: geo.estrutural.globalId,
      arquitetura: geo.arquitetura?.globalId ?? null,
      pavimentos: geo.pavimentos.map((p) => [p.nome, p.cota]),
      topo: geo.topo,
    };
    if (geo.pareamento && geo.arquitetura) {
      const arq = geo.arquitetura;
      const pares = geo.pareamento.map((p) => {
        const e = geo.estrutural.pavimentos[p.estrutural];
        const a = p.arquitetura === null ? null : arq.pavimentos[p.arquitetura];
        return [e.globalId, e.cota, a?.globalId ?? null, a?.cota ?? null];
      });
      v.pareamento = { pares, geometria };
    }
    const daPlanta = pavimentoDosEixos(geo.pavimentos, doc.cotaTerreno);
    const { anguloGraus } = doc.eixos;
    const larguras = geo.pavimentos.map((_, i) => largurasDaFaixa(geo.pavimentos, { primeiro: i, ultimo: i }, anguloGraus));
    v.faixas = { faixas: doc.faixas.map(faixaComoGravada), anguloGraus, cotaTerreno: doc.cotaTerreno, larguras, geometria };
    v.eixos = { anguloGraus: doc.eixos.anguloGraus, planta: daPlanta >= 0 ? geo.pavimentos[daPlanta].contorno : null };
    v.cota_terreno = { cota: doc.cotaTerreno, geometria };
  }
  return v;
}

/**
 * Grava a confirmação de `item` com o valor dado (de `valoresConfirmaveis` do estudo). Valor ausente: nada muda. Comum
 * aos estudos da família vento.
 */
export function confirmarComValor<D extends DocLocal>(doc: D, item: ItemConfirmavel, valor: unknown, por: string, em: string): D {
  if (valor === undefined) return doc;
  return { ...doc, confirmacoes: { ...doc.confirmacoes, [item]: { assinatura: assinaturaDoItem(item, valor), por, em } } };
}

/**
 * Aprova a lista de leituras de tabela ATUAL do galpão ou da cobertura (`por` = quem aprova, `em` = ISO): grava em
 * `leituras_tabela` a assinatura da lista, quem, quando e a justificativa (sem os espaços das pontas). Sem a justificativa
 * que a regra exige, lança a frase de `motivoParaAprovarLeituras` (a mesma da tela). Lista vazia: nada muda.
 */
export function aprovarLeiturasNoDoc<D extends DocLocal>(doc: D, leituras: Leitura[], por: string, em: string, justificativa: string): D {
  const motivo = motivoParaAprovarLeituras(leituras, justificativa);
  if (motivo) throw new Error(motivo);
  if (leituras.length === 0) return doc;
  const j = justificativa.trim();
  const aprovacao = { assinatura: assinaturaDasLeituras(leituras), por, em, ...(j ? { justificativa: j } : {}) };
  return { ...doc, confirmacoes: { ...doc.confirmacoes, leituras_tabela: aprovacao } };
}

/**
 * Confirma o valor ATUAL do item (`por` = nome de quem confirmou, `em` = ISO). Item sem valor: nada muda. Confirmar as
 * faixas diz que elas valem no giro e na cota do terreno atuais (propostas pelo sistema ou digitadas).
 */
export function confirmarItem(doc: ConteudoVento, item: ItemConfirmavel, por: string, em: string): ConteudoVento {
  const valor = valoresConfirmaveis(doc)[item];
  if (valor === undefined) return doc;
  const confirmado = confirmarComValor(doc, item, valor, por, em);
  return item === "faixas" ? { ...confirmado, largurasMedidasEm: doc.eixos.anguloGraus, faixasParaCota: doc.cotaTerreno } : confirmado;
}

export type SituacaoConfirmacao = "confirmado" | "pendente" | "mudou" | "sem_valor";

/** Para o botão de confirmar: confirmado, nunca confirmado, confirmado com outro valor (mudou) ou sem valor ainda. */
export function situacaoDaConfirmacao(
  doc: Pick<DocLocal, "confirmacoes">,
  item: ItemConfirmavel,
  valores: Partial<Record<ItemConfirmavel, unknown>>,
): SituacaoConfirmacao {
  if (valores[item] === undefined) return "sem_valor";
  const c = doc.confirmacoes[item];
  if (!c) return "pendente";
  return c.assinatura === assinaturaDoItem(item, valores[item]) ? "confirmado" : "mudou";
}

// ─── Pendências e entrada do motor ───────────────────────────────────────────────────────────────────────────────

/**
 * Problema da regra do motor (`calc/vento/regras-entrada.ts`, a mesma do servidor) dito no estudo: a frase, o que fazer
 * aqui (a geometria vem do IFC) e o alvo do "Ir para".
 */
function problemaNoEstudo(p: ProblemaDaEntrada, e: Pick<EntradaEdificio, "topo" | "cotaTerreno">): { mensagem: string; alvo: string } {
  const [campo, i] = p.caminho;
  switch (campo) {
    case "v0":
      return { mensagem: PENDENCIA_V0, alvo: "v0" };
    case "fv":
      return { mensagem: p.mensagem, alvo: "escolhas" };
    case "s1":
      return { mensagem: `S1, vento a ${i}°: ${p.mensagem}`, alvo: `terreno:${i}` };
    case "faixas":
      return { mensagem: p.mensagem, alvo: "faixas" };
    case "topo":
      if (e.topo > e.cotaTerreno) return { mensagem: p.mensagem, alvo: "escolhas" };
      return { mensagem: `${p.mensagem} Confira a cota do terreno.`, alvo: "cota_terreno" };
    case "pavimentos":
      if (i === undefined) return { mensagem: `${p.mensagem} Confira a cota do terreno.`, alvo: "cota_terreno" };
      return { mensagem: `${p.mensagem} Corrija o nível no programa de origem, exporte o IFC e leia de novo.`, alvo: "modelos" };
    default:
      return { mensagem: p.mensagem, alvo: "modelos" };
  }
}

/** Nome da faixa e eixo de uma chave de Ca manual (`1:90`). */
function rotuloDoCa(doc: ConteudoVento, chave: string): string | null {
  const m = /^(\d+):(0|90)$/.exec(chave);
  const faixa = m ? doc.faixas[Number(m[1])] : undefined;
  if (!m || !faixa) return null;
  const eixo = Number(m[2]);
  return `Faixa "${faixa.nome.trim() || Number(m[1]) + 1}", vento a ${eixo}° e ${eixo + 180}°`;
}

/** Ca manual que entra na conta: da faixa como ela está agora, com valor positivo e justificativa escrita. */
function caManualValido(doc: ConteudoVento, geo: GeometriaDoDocumento): Record<string, CaManual> {
  const saida: Record<string, CaManual> = {};
  for (const [chave, c] of Object.entries(caManualAtual(doc, geo))) {
    if (positivo(c.valor) && c.justificativa.trim() !== "") saida[chave] = { valor: c.valor, justificativa: c.justificativa.trim() };
  }
  return saida;
}

/**
 * O documento como entrada do motor, sem conferir nada (quem confere é `problemasDaEntrada`, aqui, e o Zod do motor, no
 * servidor). Sem categoria escolhida vai a IV, só para as regras rodarem: `entradaDoEstudo` não devolve entrada sem ela.
 */
export function montarEntrada(doc: ConteudoVento, geo: Extract<GeometriaDoDocumento, { ok: true }>): EntradaEdificio {
  return {
    v0: doc.v0.valor,
    categoria: doc.categoria ?? "IV",
    grupoS3: doc.grupoS3,
    turbulencia: doc.turbulencia,
    vizinhanca: doc.vizinhanca,
    fv: doc.fv,
    ct: doc.ct,
    sistema: doc.sistema,
    cotaTerreno: doc.cotaTerreno,
    topo: geo.topo,
    pavimentos: geo.pavimentos.map((p) => ({ nome: p.nome, cota: p.cota })),
    faixas: doc.faixas.map(faixaComoGravada),
    s1: { 0: doc.s1[0], 90: doc.s1[90], 180: doc.s1[180], 270: doc.s1[270] },
    caManual: caManualValido(doc, geo),
  };
}

function motivoDoVencido({ antigo, podeUsar }: CaVencido): string {
  if (antigo) {
    const oQueFazer = podeUsar ? "Confira-o e use-o de novo, ou descarte-o." : "Confira-o, digite-o de novo na faixa, se ainda servir, e descarte o antigo.";
    return `o Ca manual foi digitado antes desta versão do estudo e saiu da conta. ${oQueFazer}`;
  }
  return podeUsar
    ? "a faixa, o terreno ou a turbulência mudaram depois do Ca manual, que saiu da conta. Use-o de novo ou descarte-o."
    : "o Ca manual saiu da conta, e as faixas ou os eixos de agora são outros. Digite-o na faixa certa, se ainda servir, e descarte o antigo.";
}

/**
 * Entrada do motor e as pendências do estudo: o que falta ou não fecha (`entrada_incompleta`), os modelos em origens
 * diferentes (`cotas_nao_batem`) e os itens não confirmados (`nao_confirmado`). A entrada é `null` sem geometria ou com
 * dado que impede a conta; um Ca manual incompleto só fica fora da conta (com a pendência). As pendências do MOTOR
 * (Ca fora do ábaco, T1, altura) vêm de `calcularEdificio` — ver `calculoDoEstudo`.
 */
export function entradaDoEstudo(doc: ConteudoVento): { entrada: EntradaEdificio | null; pendencias: Pendencia[] } {
  const pendencias: Pendencia[] = [];
  let bloqueia = false;
  const falta = (mensagem: string, alvo: string) => {
    pendencias.push({ codigo: "entrada_incompleta", mensagem, alvo });
    bloqueia = true;
  };

  const geo = geometriaDoDocumento(doc);
  const entrada = geo.ok ? montarEntrada(doc, geo) : null;
  if (!geo.ok) falta(geo.motivo, "modelos");
  if (!doc.categoria) falta(PENDENCIA_CATEGORIA, "escolhas");
  if (geo.ok && geo.origensDiferentes) {
    // Avisa e não calcula (spec 5.3): a arquitetura foi ignorada e a forma seria só a da estrutura.
    pendencias.push({ codigo: "cotas_nao_batem", mensagem: MOTIVO_ORIGENS_DIFERENTES, alvo: "modelos" });
    bloqueia = true;
  }
  const problemas = entrada ? problemasDaEntrada(entrada) : problemasDosFatores({ v0: doc.v0.valor, fv: doc.fv, s1: doc.s1 });
  for (const p of problemas) {
    const { mensagem, alvo } = problemaNoEstudo(p, entrada ?? { topo: 1, cotaTerreno: 0 });
    falta(mensagem, alvo);
  }
  for (const [chave, c] of Object.entries(caManualAtual(doc, geo))) {
    const rotulo = rotuloDoCa(doc, chave);
    if (!rotulo || !caPreenchido(c)) continue;
    if (!positivo(c.valor)) {
      pendencias.push({ codigo: "entrada_incompleta", mensagem: `${rotulo}: o Ca manual deve ser um número maior que zero.`, alvo: `ca:${chave}` });
    } else if (c.justificativa.trim() === "") {
      pendencias.push({
        codigo: "entrada_incompleta",
        mensagem: `${rotulo}: escreva a justificativa do Ca manual. Ela sai na memória ao lado do valor do ábaco.`,
        alvo: `ca:${chave}`,
      });
    }
  }
  for (const c of caVencidos(doc, geo)) {
    if (c.guardado) continue;
    pendencias.push({
      codigo: "nao_confirmado",
      mensagem: `${c.rotulo}: ${motivoDoVencido(c)}`,
      alvo: `ca:${c.chave}`,
    });
  }
  for (const item of pendentesDeConfirmacao(valoresConfirmaveis(doc, geo), doc.confirmacoes)) {
    pendencias.push({ codigo: "nao_confirmado", mensagem: `Confirme: ${ROTULO_ITEM_CONFIRMAVEL[item]}.`, alvo: item });
  }

  return { entrada: bloqueia ? null : entrada, pendencias };
}

export type CalculoDoEstudo = {
  entrada: EntradaEdificio | null;
  resultado: ResultadoEdificio | null;
  /** As do estudo e as do motor: zero = a memória pode sair. */
  pendencias: Pendencia[];
  /** Não bloqueiam: os da leitura dos IFCs, o do terreno e os do motor. */
  avisos: string[];
  geometria: GeometriaDoDocumento;
};

/** O estudo inteiro: entrada, resultado do motor, todas as pendências e os avisos. */
export function calculoDoEstudo(doc: ConteudoVento): CalculoDoEstudo {
  const { entrada, pendencias } = entradaDoEstudo(doc);
  const resultado = entrada ? calcularEdificio(entrada) : null;
  const geometria = geometriaDoDocumento(doc);
  const avisos = [
    ...(geometria.ok ? geometria.avisos : []),
    ...avisosDoLocal(doc),
    ...(resultado?.avisos ?? []),
  ];
  return { entrada, resultado, pendencias: [...pendencias, ...(resultado?.pendencias ?? [])], avisos, geometria };
}

/** O upload lido não é mais o vigente da série dele (versão nova, ou a série saiu do projeto). */
export function modeloMudou(doc: ConteudoVento, vigentes: { estrutural: string | null; arquitetura: string | null }): boolean {
  const mudou = (lido: string | null, vigente: string | null) => lido !== null && vigente !== lido;
  return mudou(doc.modelos.estruturalUploadId, vigentes.estrutural) || mudou(doc.modelos.arquiteturaUploadId, vigentes.arquitetura);
}

/** Itens confirmáveis na ordem da memória, com quem confirmou (só os confirmados com o valor atual). */
export function confirmacoesValidas(doc: ConteudoVento): { item: ItemConfirmavel; por: string; em: string }[] {
  const valores = valoresConfirmaveis(doc);
  return ITENS_CONFIRMAVEIS.filter((i) => situacaoDaConfirmacao(doc, i, valores) === "confirmado").map((i) => ({
    item: i,
    por: doc.confirmacoes[i]!.por,
    em: doc.confirmacoes[i]!.em,
  }));
}
