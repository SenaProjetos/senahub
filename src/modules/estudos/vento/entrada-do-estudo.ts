/**
 * Estudo de vento → entrada do motor (NBR 6123:2023) — **puro** e sem Zod: roda no editor (navegador), na rota da
 * memória e no smoke. O documento (`conteudo.ts`) guarda as entradas; aqui se montam a geometria (pareamento dos IFCs),
 * as sugestões (eixos, cota do terreno, faixas, S1 pelo perfil), as pendências do que falta ou não fecha e as de
 * confirmação (`calc/vento/confirmacoes.ts`: confirmado com outro valor = pendente de novo).
 */

import {
  assinaturaDoItem,
  ITENS_CONFIRMAVEIS,
  pendentesDeConfirmacao,
  ROTULO_ITEM_CONFIRMAVEL,
  type ItemConfirmavel,
} from "@/modules/ferramentas/calc/vento/confirmacoes";
import { calcularEdificio, type CaManual, type EntradaEdificio, type ResultadoEdificio } from "@/modules/ferramentas/calc/vento/edificio";
import { periodoFundamental } from "@/modules/ferramentas/calc/vento/fatores";
import { propostaDeFaixas, retanguloMinimo, type Faixa, type PavimentoGeo, type Ponto2 } from "@/modules/ferramentas/calc/vento/geometria";
import type { Pendencia } from "@/modules/ferramentas/calc/vento/pendencias";
import type { ParametrosS1, ParametrosS1Feicao } from "@/modules/ferramentas/calc/vento/s1";
import { DIRECOES, type Direcao } from "@/modules/ferramentas/calc/vento/tipos";

import type { ConteudoVento } from "./conteudo";
import {
  geometriaDoEstudo,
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
export const ETAPA_DO_ITEM: Record<ItemConfirmavel, "local" | "modelos" | "terreno"> = {
  v0: "local",
  s1_0: "terreno",
  s1_90: "terreno",
  s1_180: "terreno",
  s1_270: "terreno",
  pareamento: "modelos",
  faixas: "modelos",
  eixos: "modelos",
  cota_terreno: "modelos",
};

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
      /** Pavimentos do estudo (cota da estrutura, contorno da arquitetura pareada), na ordem do modelo estrutural. */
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

/** Faixas propostas pelo IFC (mudança de largura entre pavimentos), com as larguras arredondadas para cima ao cm. */
export function faixasDoModelo(pavimentos: PavimentoGeo[], anguloGraus: number, cotaTerreno: number): Faixa[] {
  return propostaDeFaixas(pavimentos, anguloGraus, cotaTerreno).map((f) => ({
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

/** Refaz eixos, cota do terreno e faixas pela geometria do documento; o Ca manual (chave por faixa) recomeça. */
function comSugestoesDosModelos(doc: ConteudoVento): ConteudoVento {
  const geo = geometriaDoDocumento(doc);
  if (!geo.ok) return { ...doc, faixas: [], caManual: {} };
  const s = sugestaoDosModelos(geo.pavimentos);
  return { ...doc, eixos: { anguloGraus: s.anguloGraus }, cotaTerreno: s.cotaTerreno, faixas: s.faixas, caManual: {} };
}

/**
 * Grava no documento o instantâneo lido dos IFCs e as sugestões que saem dele. O prédio escolhido fica, se ainda
 * existe no arquivo; senão, o primeiro. As confirmações não são apagadas: a que não bate mais com o valor caduca.
 */
export function aplicarLeituraDosModelos(
  doc: ConteudoVento,
  leitura: { geometrias: GeometriaIfc[]; estruturalUploadId: string; arquiteturaUploadId: string | null; lidoEm: string },
): ConteudoVento {
  const est = leitura.geometrias.find((g) => g.uploadId === leitura.estruturalUploadId);
  const predioGlobalId = est?.predios.some((p) => p.globalId === doc.modelos.predioGlobalId)
    ? doc.modelos.predioGlobalId
    : (est?.predios[0]?.globalId ?? null);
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
  return { ...doc, faixas: faixasDoModelo(geo.pavimentos, doc.eixos.anguloGraus, doc.cotaTerreno), caManual: {} };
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
export function lugarDaLeitura(doc: ConteudoVento): LugarDaLeitura {
  const { latitude, longitude, norteGraus } = doc.local;
  return { latitude, longitude, norteGraus, anguloEixoUGraus: doc.eixos.anguloGraus };
}

/**
 * Os perfis lidos, enquanto valem: depois de mudar o local, o norte ou os eixos eles são de outras linhas do terreno
 * e saem da tela, da sugestão e da memória (`null`) até a leitura nova.
 */
export function perfisValidos(doc: ConteudoVento): Record<Direcao, AmostraPerfil[]> | null {
  const { perfis, lidoPara } = doc.terreno;
  if (!perfis || !lidoPara) return null;
  const agora = lugarDaLeitura(doc);
  const igual = (Object.keys(agora) as (keyof LugarDaLeitura)[]).every((k) => agora[k] === lidoPara[k]);
  return igual ? perfis : null;
}

/** Sugestão do S1 pelo perfil lido da direção (com a descrição, que pode trazer avisos); `null` sem perfil. */
export function sugestaoDoS1(doc: ConteudoVento, d: Direcao): { params: ParametrosS1; descricao: string } | null {
  const perfil = perfisValidos(doc)?.[d];
  if (!perfil || perfil.length === 0) return null;
  try {
    const s = classificarPerfil(perfil, alturaDeReferencia(doc));
    return { ...s, params: aoCentesimo(s.params) };
  } catch {
    return null; // perfil sem a amostra do prédio: sem sugestão
  }
}

/** Grava os perfis lidos (para o lugar pedido na leitura) e põe no S1 de cada direção a sugestão do terreno. */
export function aplicarTerreno(
  doc: ConteudoVento,
  perfis: Record<Direcao, AmostraPerfil[]>,
  lidoEm: string,
  lidoPara: LugarDaLeitura,
): ConteudoVento {
  const novo: ConteudoVento = { ...doc, terreno: { perfis, lidoEm, lidoPara } };
  const s1 = { ...doc.s1 };
  for (const d of DIRECOES) {
    const s = sugestaoDoS1(novo, d);
    if (s) s1[d] = s.params;
  }
  return { ...novo, s1 };
}

// ─── Confirmações ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Valor atual de cada item confirmável (o que a assinatura cobre). Sem geometria, só V0 e S1. O S1 leva junto o perfil
 * lido e o lugar (ponto, norte e eixos): ler o terreno de novo, mudar o local ou girar os eixos pede nova confirmação.
 */
export function valoresConfirmaveis(doc: ConteudoVento, geo: GeometriaDoDocumento = geometriaDoDocumento(doc)): Partial<Record<ItemConfirmavel, unknown>> {
  const v: Partial<Record<ItemConfirmavel, unknown>> = {};
  if (Number.isFinite(doc.v0.valor) && doc.v0.valor > 0) v.v0 = doc.v0.valor;
  const perfis = perfisValidos(doc);
  const lugar = lugarDaLeitura(doc);
  for (const d of DIRECOES) v[itemDoS1(d)] = { s1: doc.s1[d], perfil: perfis?.[d] ?? null, lugar };
  if (geo.ok) {
    if (geo.pareamento && geo.arquitetura) {
      const arq = geo.arquitetura;
      v.pareamento = geo.pareamento.map((p) => {
        const e = geo.estrutural.pavimentos[p.estrutural];
        const a = p.arquitetura === null ? null : arq.pavimentos[p.arquitetura];
        return [e.globalId, e.cota, a?.globalId ?? null, a?.cota ?? null];
      });
    }
    v.faixas = doc.faixas;
    v.eixos = doc.eixos.anguloGraus;
    v.cota_terreno = doc.cotaTerreno;
  }
  return v;
}

/** Confirma o valor ATUAL do item (`por` = nome de quem confirmou, `em` = ISO). Item sem valor: nada muda. */
export function confirmarItem(doc: ConteudoVento, item: ItemConfirmavel, por: string, em: string): ConteudoVento {
  const valor = valoresConfirmaveis(doc)[item];
  if (valor === undefined) return doc;
  return { ...doc, confirmacoes: { ...doc.confirmacoes, [item]: { assinatura: assinaturaDoItem(item, valor), por, em } } };
}

export type SituacaoConfirmacao = "confirmado" | "pendente" | "mudou" | "sem_valor";

/** Para o botão de confirmar: confirmado, nunca confirmado, confirmado com outro valor (mudou) ou sem valor ainda. */
export function situacaoDaConfirmacao(
  doc: ConteudoVento,
  item: ItemConfirmavel,
  valores: Partial<Record<ItemConfirmavel, unknown>>,
): SituacaoConfirmacao {
  if (valores[item] === undefined) return "sem_valor";
  const c = doc.confirmacoes[item];
  if (!c) return "pendente";
  return c.assinatura === assinaturaDoItem(item, valores[item]) ? "confirmado" : "mudou";
}

// ─── Pendências e entrada do motor ───────────────────────────────────────────────────────────────────────────────

const positivo = (n: number) => Number.isFinite(n) && n > 0;

function motivoDaFeicao(f: ParametrosS1Feicao): string | null {
  if (!positivo(f.dt)) return "informe a altura dt do talude ou morro (maior que zero).";
  if (!(Number.isFinite(f.thetaGraus) && f.thetaGraus >= 0)) return "informe a inclinação θ da encosta (zero ou mais).";
  if (!positivo(f.distanciaAB)) return "informe a distância de A a B (maior que zero).";
  if (!Number.isFinite(f.distanciaDeB)) return "informe a posição do prédio em relação a B.";
  return null;
}

function motivoDoS1(p: ParametrosS1): string | null {
  switch (p.tipo) {
    case "plano":
    case "vale":
      return null;
    case "direto":
      return positivo(p.valor) ? null : "informe o S1 (maior que zero).";
    case "talude":
    case "morro":
      return motivoDaFeicao(p);
    case "envoltoria":
      if (p.feicoes.length === 0) return "a envoltória precisa de ao menos uma elevação do terreno.";
      for (const f of p.feicoes) {
        const m = motivoDaFeicao(f);
        if (m) return m;
      }
      return null;
  }
}

/** Problemas da geometria e das faixas, com as mesmas regras de `calc/vento/entrada.ts` (aqui sem Zod). */
function problemasDaGeometria(doc: ConteudoVento, pavimentos: PavimentoGeo[], topo: number): { mensagem: string; alvo: string }[] {
  const saida: { mensagem: string; alvo: string }[] = [];
  const n = pavimentos.length;
  if (!(topo > doc.cotaTerreno)) {
    saida.push({ mensagem: "A cota do topo do prédio deve ficar acima da cota do terreno: confira a cota do terreno.", alvo: "modelos" });
  }
  for (let i = 1; i < n; i++) {
    if (!(pavimentos[i].cota > pavimentos[i - 1].cota)) {
      saida.push({
        mensagem:
          `Os pavimentos "${pavimentos[i - 1].nome}" e "${pavimentos[i].nome}" têm a mesma cota no modelo estrutural: ` +
          "corrija o modelo (pavimentos repetidos) e leia de novo.",
        alvo: "modelos",
      });
      break;
    }
  }
  const primeiroAcima = pavimentos.findIndex((p) => p.cota >= doc.cotaTerreno);
  if (primeiroAcima < 0) {
    saida.push({ mensagem: "Nenhum pavimento fica na cota do terreno ou acima dela: confira a cota do terreno.", alvo: "modelos" });
    return saida;
  }
  if (doc.faixas.length === 0) {
    saida.push({ mensagem: "Informe ao menos uma faixa (embasamento e/ou torre).", alvo: "faixas" });
    return saida;
  }
  let esperado = primeiroAcima;
  let quebrou = false;
  doc.faixas.forEach((f, k) => {
    const nome = f.nome.trim() || `Faixa ${k + 1}`;
    if (f.nome.trim() === "") saida.push({ mensagem: `Dê um nome à faixa ${k + 1}.`, alvo: "faixas" });
    if (!positivo(f.larguraU) || !positivo(f.larguraV)) {
      saida.push({ mensagem: `A faixa "${nome}" precisa das larguras U e V maiores que zero.`, alvo: "faixas" });
    }
    if (quebrou) return;
    if (f.ultimo < f.primeiro || f.ultimo >= n) {
      saida.push({ mensagem: `A faixa "${nome}" aponta para pavimentos que não existem.`, alvo: "faixas" });
      quebrou = true;
    } else if (f.primeiro !== esperado) {
      saida.push({
        mensagem:
          `A faixa "${nome}" deve começar no pavimento "${pavimentos[esperado]?.nome ?? esperado + 1}": as faixas cobrem os ` +
          "pavimentos acima do terreno em sequência, sem lacuna nem sobreposição.",
        alvo: "faixas",
      });
      quebrou = true;
    }
    esperado = f.ultimo + 1;
  });
  if (!quebrou && esperado !== n) {
    saida.push({ mensagem: "As faixas não chegam ao último pavimento: estenda a faixa de cima.", alvo: "faixas" });
  }
  const h = topo - doc.cotaTerreno;
  if (h > 0 && periodoFundamental(doc.sistema, h) <= 0) {
    saida.push({
      mensagem:
        "Com esse sistema estrutural a altura é pequena demais para a fórmula do período fundamental (T1 sai nulo ou " +
        "negativo). Confira o topo e o terreno ou escolha outro sistema.",
      alvo: "escolhas",
    });
  }
  return saida;
}

/** Nome da faixa e eixo de uma chave de Ca manual (`1:90`). */
function rotuloDoCa(doc: ConteudoVento, chave: string): string | null {
  const m = /^(\d+):(0|90)$/.exec(chave);
  const faixa = m ? doc.faixas[Number(m[1])] : undefined;
  if (!m || !faixa) return null;
  const eixo = Number(m[2]);
  return `Faixa "${faixa.nome.trim() || Number(m[1]) + 1}", vento a ${eixo}° e ${eixo + 180}°`;
}

/** Ca manual que entra na conta: faixa existente, valor positivo e justificativa escrita. */
function caManualValido(doc: ConteudoVento): Record<string, CaManual> {
  const saida: Record<string, CaManual> = {};
  for (const [chave, c] of Object.entries(doc.caManual)) {
    if (rotuloDoCa(doc, chave) && positivo(c.valor) && c.justificativa.trim() !== "") {
      saida[chave] = { valor: c.valor, justificativa: c.justificativa.trim() };
    }
  }
  return saida;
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
  if (!geo.ok) falta(geo.motivo, "modelos");
  if (!positivo(doc.v0.valor)) falta(PENDENCIA_V0, "local");
  if (!doc.categoria) falta(PENDENCIA_CATEGORIA, "escolhas");
  if (!positivo(doc.fv)) falta("O fator FV deve ser maior que zero.", "escolhas");
  for (const d of DIRECOES) {
    const m = motivoDoS1(doc.s1[d]);
    if (m) falta(`S1, vento a ${d}°: ${m}`, `terreno:${d}`);
  }
  if (geo.ok) {
    if (geo.origensDiferentes) {
      // Avisa e não calcula (spec 5.3): a arquitetura foi ignorada e a forma seria só a da estrutura.
      pendencias.push({ codigo: "cotas_nao_batem", mensagem: MOTIVO_ORIGENS_DIFERENTES, alvo: "modelos" });
      bloqueia = true;
    }
    for (const p of problemasDaGeometria(doc, geo.pavimentos, geo.topo)) falta(p.mensagem, p.alvo);
  }
  for (const [chave, c] of Object.entries(doc.caManual)) {
    const rotulo = rotuloDoCa(doc, chave);
    if (!rotulo || (c.valor === 0 && c.justificativa.trim() === "")) continue;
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
  for (const item of pendentesDeConfirmacao(valoresConfirmaveis(doc, geo), doc.confirmacoes)) {
    pendencias.push({ codigo: "nao_confirmado", mensagem: `Confirme: ${ROTULO_ITEM_CONFIRMAVEL[item]}.`, alvo: item });
  }

  if (!geo.ok || bloqueia || !doc.categoria) return { entrada: null, pendencias };
  const entrada: EntradaEdificio = {
    v0: doc.v0.valor,
    categoria: doc.categoria,
    grupoS3: doc.grupoS3,
    turbulencia: doc.turbulencia,
    vizinhanca: doc.vizinhanca,
    fv: doc.fv,
    ct: doc.ct,
    sistema: doc.sistema,
    cotaTerreno: doc.cotaTerreno,
    topo: geo.topo,
    pavimentos: geo.pavimentos.map((p) => ({ nome: p.nome, cota: p.cota })),
    faixas: doc.faixas.map((f) => ({ ...f, nome: f.nome.trim() })),
    s1: { 0: doc.s1[0], 90: doc.s1[90], 180: doc.s1[180], 270: doc.s1[270] },
    caManual: caManualValido(doc),
  };
  return { entrada, pendencias };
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
    ...(perfisValidos(doc) ? [] : [AVISO_SEM_TERRENO]),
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
