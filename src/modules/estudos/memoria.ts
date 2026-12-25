import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";
import { montarMemoria } from "@/modules/ferramentas/service";
import type { MemoriaDoc } from "@/modules/ferramentas/memoria/types";

import { diaDeSaoPaulo } from "@/lib/data";

import { entradaEdificioSchema } from "@/modules/ferramentas/calc/vento/entrada";
import type { Leitura } from "@/modules/ferramentas/calc/vento/estruturas/leituras";
import type { ContextoMemoriaVento } from "@/modules/ferramentas/calc/vento/memoria";
import { memoriaEdificio } from "@/modules/ferramentas/calc/vento/memoria";
import type { EntradaEdificio, ResultadoEdificio } from "@/modules/ferramentas/calc/vento/edificio";
import { MemoriaBloqueadaError } from "@/modules/ferramentas/export-util";
import { entradaGalpaoSchema } from "@/modules/ferramentas/calc/vento/estruturas/galpao/entrada-schema";
import { memoriaGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/memoria";
import { entradaCoberturaSchema } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/entrada-schema";
import { memoriaCoberturaIsolada } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/memoria";
import { entradaArcoSchema } from "@/modules/ferramentas/calc/vento/estruturas/arco/entrada-schema";
import { memoriaArco } from "@/modules/ferramentas/calc/vento/estruturas/arco/memoria";

import { entradaDoMotor } from "./calculo";
import {
  FERRAMENTA_DO_ESTUDO,
  FERRAMENTA_POR_TIPO,
  situacaoDoMotor,
  TIPO_ESTUDO_CARGAS,
  TIPO_ESTUDO_CARGAS_DEMANDA,
  TIPO_ESTUDO_VENTO,
  TIPO_ESTUDO_VENTO_GALPAO,
  TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA,
  TIPO_ESTUDO_VENTO_ARCO,
} from "./acesso";
import { lerConteudo as lerConteudoVento, type ConteudoVento, type DocLocal } from "./vento/conteudo";
import {
  avisosDoTerreno,
  calculoDoEstudo,
  confirmacoesValidas,
  contornoDosEixos,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
  fraseDoDesvioDaLeitura,
  perfisValidos,
} from "./vento/entrada-do-estudo";
import { lerConteudo as lerConteudoGalpao, type ConteudoGalpao } from "./vento-galpao/conteudo";
import {
  calculoDoEstudo as calculoDoEstudoGalpao,
  confirmacoesValidas as confirmacoesValidasGalpao,
  MOTIVO_PENDENCIAS_NA_MEMORIA as MOTIVO_PENDENCIAS_GALPAO,
} from "./vento-galpao/entrada-do-estudo";
import { lerConteudo as lerConteudoCobertura, type ConteudoCobertura } from "./vento-cobertura-isolada/conteudo";
import {
  calculoDoEstudo as calculoDoEstudoCobertura,
  confirmacoesValidas as confirmacoesValidasCobertura,
  MOTIVO_PENDENCIAS_NA_MEMORIA as MOTIVO_PENDENCIAS_COBERTURA,
} from "./vento-cobertura-isolada/entrada-do-estudo";
import { lerConteudo as lerConteudoArco, type ConteudoArco } from "./vento-arco/conteudo";
import {
  calculoDoEstudo as calculoDoEstudoArco,
  confirmacoesValidas as confirmacoesValidasArco,
  MOTIVO_PENDENCIAS_NA_MEMORIA as MOTIVO_PENDENCIAS_ARCO,
} from "./vento-arco/entrada-do-estudo";
import { lerConteudo as lerConteudoCargasDemanda } from "./cargas-demanda/conteudo";
import { montarRelatorio } from "./cargas-demanda/relatorio/montar";
import type { RelatorioCargas } from "./cargas-demanda/relatorio/tipos";
import { lerConteudo } from "./conteudo";
import { exigirAcesso } from "./service";
import { tipoDaLinha } from "./tipos";

/** O que a rota exporta: a memória do estudo por ambiente (legado) ou o relatório do estudo de cargas e demanda. */
export type ExportacaoDoEstudo =
  | { tipo: typeof TIPO_ESTUDO_CARGAS; doc: MemoriaDoc; nome: string }
  | { tipo: typeof TIPO_ESTUDO_CARGAS_DEMANDA; relatorio: RelatorioCargas; nome: string }
  | MemoriaDoEstudoVento
  | MemoriaDoEstudoVentoGalpao
  | MemoriaDoEstudoVentoCobertura
  | MemoriaDoEstudoVentoArco;

/** Memória do estudo de vento e o que o Excel precisa para as abas de forças. */
export type MemoriaDoEstudoVento = {
  tipo: typeof TIPO_ESTUDO_VENTO;
  doc: MemoriaDoc;
  nome: string;
  entrada: EntradaEdificio;
  resultado: ResultadoEdificio;
  anguloEixoUGraus: number;
};

/** De onde veio cada entrada, para a tabela da memória (o que não está aqui sai "Digitado"). */
function origemDasEntradas(doc: ConteudoVento): Record<string, string> {
  return {
    pavimentos: "Modelos IFC do projeto",
    topo: "Modelos IFC do projeto",
    faixas: "Propostas pelo IFC, conferidas pelo engenheiro",
    cotaTerreno: "Conferida pelo engenheiro",
    ...origemDoLocal(doc),
  };
}

/** Origem do V0 (isopletas) e do S1 (perfil do terreno), comum aos estudos da família vento. */
function origemDoLocal(doc: DocLocal): Record<string, string> {
  const origem: Record<string, string> = {};
  if (doc.v0.sugerido !== null && doc.v0.valor === Math.round(doc.v0.sugerido)) origem.v0 = "Isopletas da Figura 1, conferido";
  if (perfisValidos(doc)) {
    const desvio = fraseDoDesvioDaLeitura(doc);
    origem.s1 = desvio ? `Perfil do terreno (ANADEM), conferido. ${desvio}` : "Perfil do terreno (ANADEM), conferido";
  }
  return origem;
}

/**
 * Leituras de tabela do galpão ou da cobertura e a aprovação do RT para a memória. A memória só sai sem pendência, então a
 * aprovação gravada é a da lista atual (`situacaoDasLeituras` = aprovado).
 */
function leiturasNaMemoria(lista: Leitura[], doc: DocLocal): NonNullable<ContextoMemoriaVento["leituras"]> {
  const ap = doc.confirmacoes.leituras_tabela;
  return { lista, aprovacao: ap ? { por: ap.por, em: ap.em, justificativa: ap.justificativa } : null };
}

/** Arquivos que o estudo leu, pelo id gravado: nome, versão e data da leitura, mesmo se já houver versão nova. */
async function modelosLidos(projetoId: string, doc: ConteudoVento): Promise<NonNullable<ContextoMemoriaVento["modelos"]>> {
  const { estruturalUploadId, arquiteturaUploadId, lidoEm } = doc.modelos;
  const saida: NonNullable<ContextoMemoriaVento["modelos"]> = [];
  for (const [papel, id] of [["Estrutura", estruturalUploadId], ["Arquitetura", arquiteturaUploadId]] as const) {
    if (id === null) continue;
    // `findUnique` enxerga a lixeira e a versão substituída; o id vem do documento, então o projeto é conferido.
    const u = await prisma.upload.findUnique({
      where: { id },
      select: { nomeArquivo: true, versao: true, disciplina: { select: { projetoId: true } } },
    });
    const doProjeto = u !== null && u.disciplina.projetoId === projetoId;
    saida.push({
      papel,
      arquivo: doProjeto ? u.nomeArquivo : "arquivo que não está mais no projeto",
      versao: doProjeto ? u.versao : null,
      lidoEm,
    });
  }
  return saida;
}

/**
 * Memória do estudo de vento (o mesmo `memoriaEdificio` da calculadora, com o contexto do estudo: origem das entradas,
 * itens confirmados, arquivos lidos, avisos das leituras, perfis, planta e local). Com pendência (do estudo, do motor ou da validação do motor, conferida
 * aqui de novo com o Zod do motor) lança `MemoriaBloqueadaError`. `null` = estudo inexistente ou documento ilegível.
 */
export async function memoriaDoEstudoVento(user: SessionUser, estudoId: string): Promise<MemoriaDoEstudoVento | null> {
  const estudo = await prisma.estudoProjeto.findUnique({
    where: { id: estudoId },
    select: {
      tipo: true,
      nome: true,
      projetoId: true,
      conteudo: true,
      updatedAt: true,
      atualizadoPor: { select: { name: true } },
      projeto: { select: { codigo: true, nome: true, endereco: true, cliente: { select: { nome: true } } } },
    },
  });
  if (!estudo || tipoDaLinha(estudo.tipo) !== TIPO_ESTUDO_VENTO) return null;
  await exigirAcesso(user, estudo.projetoId, false, TIPO_ESTUDO_VENTO);
  const doc = lerConteudoVento(estudo.conteudo);
  if (!doc) return null;

  const calc = calculoDoEstudo(doc);
  const mensagens = calc.pendencias.map((p) => p.mensagem);
  if (calc.entrada) {
    // Rede de segurança: a entrada montada no estudo passa também pelo esquema do motor (as mesmas regras, com Zod).
    const v = entradaEdificioSchema.safeParse(calc.entrada);
    if (!v.success) mensagens.push(v.error.issues[0]?.message ?? "A entrada do cálculo é inválida.");
  }
  if (mensagens.length > 0 || !calc.entrada || !calc.resultado) {
    throw new MemoriaBloqueadaError(`${MOTIVO_PENDENCIAS_NA_MEMORIA} ${mensagens.join(" ")}`.trim());
  }

  const obra = `${estudo.projeto.codigo} — ${estudo.projeto.nome}`;
  const { latitude, longitude } = doc.local;
  const ctx: ContextoMemoriaVento = {
    origem: origemDasEntradas(doc),
    confirmacoes: confirmacoesValidas(doc),
    modelos: await modelosLidos(estudo.projetoId, doc),
    avisosModelos: calc.geometria.ok ? calc.geometria.avisos : [],
    avisosTerreno: avisosDoTerreno(doc),
    perfis: perfisValidos(doc) ?? undefined,
    planta: { contorno: contornoDosEixos(doc), anguloGraus: doc.eixos.anguloGraus, norteGraus: doc.local.norteGraus },
    local: latitude !== null && longitude !== null ? { lat: latitude, lon: longitude } : undefined,
  };
  const memoria = memoriaEdificio(calc.entrada, calc.resultado, ctx, {
    ferramenta: FERRAMENTA_POR_TIPO[TIPO_ESTUDO_VENTO],
    titulo: estudo.nome,
    geradoEm: estudo.updatedAt.toISOString(),
    autor: estudo.atualizadoPor.name,
    projeto: obra,
    identificacao: { obra, cliente: estudo.projeto.cliente.nome, local: estudo.projeto.endereco ?? undefined },
  });
  // Motor em validação: a marca vai no subtítulo, como na calculadora.
  const emValidacao = situacaoDoMotor(TIPO_ESTUDO_VENTO) === "em_validacao";
  const docFinal = emValidacao ? { ...memoria, subtitulo: `${memoria.subtitulo ?? ""} — EM VALIDAÇÃO, não usar em projeto` } : memoria;
  return {
    tipo: TIPO_ESTUDO_VENTO,
    doc: docFinal,
    nome: estudo.nome,
    entrada: calc.entrada,
    resultado: calc.resultado,
    anguloEixoUGraus: doc.eixos.anguloGraus,
  };
}

/** Memória do estudo de vento em galpão. */
export type MemoriaDoEstudoVentoGalpao = { tipo: typeof TIPO_ESTUDO_VENTO_GALPAO; doc: MemoriaDoc; nome: string };

/**
 * Memória do estudo de vento em galpão: o mesmo `memoriaGalpao` da calculadora, com o contexto do estudo (origem do V0 e
 * do S1, itens confirmados) e as observações. Com pendência (do estudo, do motor ou da validação do motor, conferida aqui
 * de novo com o Zod do motor) lança `MemoriaBloqueadaError`, como o estudo do edifício. `null` = estudo inexistente,
 * de outro tipo ou documento ilegível.
 */
export async function memoriaDoEstudoVentoGalpao(user: SessionUser, estudoId: string): Promise<MemoriaDoEstudoVentoGalpao | null> {
  const estudo = await prisma.estudoProjeto.findUnique({
    where: { id: estudoId },
    select: {
      tipo: true,
      nome: true,
      projetoId: true,
      conteudo: true,
      updatedAt: true,
      atualizadoPor: { select: { name: true } },
      projeto: { select: { codigo: true, nome: true, endereco: true, cliente: { select: { nome: true } } } },
    },
  });
  if (!estudo || tipoDaLinha(estudo.tipo) !== TIPO_ESTUDO_VENTO_GALPAO) return null;
  await exigirAcesso(user, estudo.projetoId, false, TIPO_ESTUDO_VENTO_GALPAO);
  const doc: ConteudoGalpao | null = lerConteudoGalpao(estudo.conteudo);
  if (!doc) return null;

  const calc = calculoDoEstudoGalpao(doc);
  const mensagens = calc.pendencias.map((p) => p.mensagem);
  if (calc.entrada) {
    // Rede de segurança: a entrada montada no estudo passa também pelo esquema do motor (as mesmas regras, com Zod).
    const v = entradaGalpaoSchema.safeParse(calc.entrada);
    if (!v.success) mensagens.push(v.error.issues[0]?.message ?? "A entrada do cálculo é inválida.");
  }
  if (mensagens.length > 0 || !calc.entrada || !calc.resultado) {
    throw new MemoriaBloqueadaError(`${MOTIVO_PENDENCIAS_GALPAO} ${mensagens.join(" ")}`.trim());
  }

  const obra = `${estudo.projeto.codigo} — ${estudo.projeto.nome}`;
  const memoria = memoriaGalpao(
    calc.entrada,
    calc.resultado,
    { origem: origemDoLocal(doc), confirmacoes: confirmacoesValidasGalpao(doc), leituras: leiturasNaMemoria(calc.leituras, doc) },
    {
      ferramenta: FERRAMENTA_POR_TIPO[TIPO_ESTUDO_VENTO_GALPAO],
      titulo: estudo.nome,
      geradoEm: estudo.updatedAt.toISOString(),
      autor: estudo.atualizadoPor.name,
      projeto: obra,
      identificacao: { obra, cliente: estudo.projeto.cliente.nome, local: estudo.projeto.endereco ?? undefined },
    },
  );
  // As seções da memória são numeradas: a das observações segue a numeração.
  if (doc.observacoes) memoria.secoes.push({ titulo: `${memoria.secoes.length + 1}. Observações do estudo`, paragrafos: [doc.observacoes] });
  // Motor em validação: a marca vai no subtítulo, como na calculadora.
  const emValidacao = situacaoDoMotor(TIPO_ESTUDO_VENTO_GALPAO) === "em_validacao";
  const docFinal = emValidacao ? { ...memoria, subtitulo: `${memoria.subtitulo ?? ""} — EM VALIDAÇÃO, não usar em projeto` } : memoria;
  return { tipo: TIPO_ESTUDO_VENTO_GALPAO, doc: docFinal, nome: estudo.nome };
}

/** Memória do estudo de vento em cobertura isolada. */
export type MemoriaDoEstudoVentoCobertura = { tipo: typeof TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA; doc: MemoriaDoc; nome: string };

/**
 * Memória do estudo de vento em cobertura isolada: o mesmo `memoriaCoberturaIsolada` da calculadora, com o contexto do
 * estudo (origem do V0 e do S1, itens confirmados) e as observações. Com pendência (do estudo, do motor ou da validação do
 * motor, conferida aqui de novo com o Zod do motor) lança `MemoriaBloqueadaError`, como o galpão. `null` = estudo
 * inexistente, de outro tipo ou documento ilegível.
 */
export async function memoriaDoEstudoVentoCobertura(user: SessionUser, estudoId: string): Promise<MemoriaDoEstudoVentoCobertura | null> {
  const estudo = await prisma.estudoProjeto.findUnique({
    where: { id: estudoId },
    select: {
      tipo: true,
      nome: true,
      projetoId: true,
      conteudo: true,
      updatedAt: true,
      atualizadoPor: { select: { name: true } },
      projeto: { select: { codigo: true, nome: true, endereco: true, cliente: { select: { nome: true } } } },
    },
  });
  if (!estudo || tipoDaLinha(estudo.tipo) !== TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA) return null;
  await exigirAcesso(user, estudo.projetoId, false, TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA);
  const doc: ConteudoCobertura | null = lerConteudoCobertura(estudo.conteudo);
  if (!doc) return null;

  const calc = calculoDoEstudoCobertura(doc);
  const mensagens = calc.pendencias.map((p) => p.mensagem);
  if (calc.entrada) {
    // Rede de segurança: a entrada montada no estudo passa também pelo esquema do motor (as mesmas regras, com Zod).
    const v = entradaCoberturaSchema.safeParse(calc.entrada);
    if (!v.success) mensagens.push(v.error.issues[0]?.message ?? "A entrada do cálculo é inválida.");
  }
  if (mensagens.length > 0 || !calc.entrada || !calc.resultado) {
    throw new MemoriaBloqueadaError(`${MOTIVO_PENDENCIAS_COBERTURA} ${mensagens.join(" ")}`.trim());
  }

  const obra = `${estudo.projeto.codigo} — ${estudo.projeto.nome}`;
  const memoria = memoriaCoberturaIsolada(
    calc.entrada,
    calc.resultado,
    { origem: origemDoLocal(doc), confirmacoes: confirmacoesValidasCobertura(doc), leituras: leiturasNaMemoria(calc.leituras, doc) },
    {
      ferramenta: FERRAMENTA_POR_TIPO[TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA],
      titulo: estudo.nome,
      geradoEm: estudo.updatedAt.toISOString(),
      autor: estudo.atualizadoPor.name,
      projeto: obra,
      identificacao: { obra, cliente: estudo.projeto.cliente.nome, local: estudo.projeto.endereco ?? undefined },
    },
  );
  // As seções da memória são numeradas: a das observações segue a numeração.
  if (doc.observacoes) memoria.secoes.push({ titulo: `${memoria.secoes.length + 1}. Observações do estudo`, paragrafos: [doc.observacoes] });
  // Motor em validação: a marca vai no subtítulo, como na calculadora.
  const emValidacao = situacaoDoMotor(TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA) === "em_validacao";
  const docFinal = emValidacao ? { ...memoria, subtitulo: `${memoria.subtitulo ?? ""} — EM VALIDAÇÃO, não usar em projeto` } : memoria;
  return { tipo: TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA, doc: docFinal, nome: estudo.nome };
}

/** Memória do estudo de vento em cobertura em arco. */
export type MemoriaDoEstudoVentoArco = { tipo: typeof TIPO_ESTUDO_VENTO_ARCO; doc: MemoriaDoc; nome: string };

/**
 * Memória do estudo de vento em cobertura em arco: o mesmo `memoriaArco` da calculadora, com o contexto do estudo (origem
 * do V0 e do S1, itens confirmados, leituras de tabela com a aprovação do RT) e as observações. Com pendência (do estudo, do
 * motor, das leituras sem aprovação ou da validação do motor, conferida aqui de novo com o Zod do motor) lança
 * `MemoriaBloqueadaError`, como o galpão. `null` = estudo inexistente, de outro tipo ou documento ilegível.
 */
export async function memoriaDoEstudoVentoArco(user: SessionUser, estudoId: string): Promise<MemoriaDoEstudoVentoArco | null> {
  const estudo = await prisma.estudoProjeto.findUnique({
    where: { id: estudoId },
    select: {
      tipo: true,
      nome: true,
      projetoId: true,
      conteudo: true,
      updatedAt: true,
      atualizadoPor: { select: { name: true } },
      projeto: { select: { codigo: true, nome: true, endereco: true, cliente: { select: { nome: true } } } },
    },
  });
  if (!estudo || tipoDaLinha(estudo.tipo) !== TIPO_ESTUDO_VENTO_ARCO) return null;
  await exigirAcesso(user, estudo.projetoId, false, TIPO_ESTUDO_VENTO_ARCO);
  const doc: ConteudoArco | null = lerConteudoArco(estudo.conteudo);
  if (!doc) return null;

  const calc = calculoDoEstudoArco(doc);
  const mensagens = calc.pendencias.map((p) => p.mensagem);
  if (calc.entrada) {
    // Rede de segurança: a entrada montada no estudo passa também pelo esquema do motor (as mesmas regras, com Zod).
    const v = entradaArcoSchema.safeParse(calc.entrada);
    if (!v.success) mensagens.push(v.error.issues[0]?.message ?? "A entrada do cálculo é inválida.");
  }
  if (mensagens.length > 0 || !calc.entrada || !calc.resultado) {
    throw new MemoriaBloqueadaError(`${MOTIVO_PENDENCIAS_ARCO} ${mensagens.join(" ")}`.trim());
  }

  const obra = `${estudo.projeto.codigo} — ${estudo.projeto.nome}`;
  const memoria = memoriaArco(
    calc.entrada,
    calc.resultado,
    { origem: origemDoLocal(doc), confirmacoes: confirmacoesValidasArco(doc), leituras: leiturasNaMemoria(calc.leituras, doc) },
    {
      ferramenta: FERRAMENTA_POR_TIPO[TIPO_ESTUDO_VENTO_ARCO],
      titulo: estudo.nome,
      geradoEm: estudo.updatedAt.toISOString(),
      autor: estudo.atualizadoPor.name,
      projeto: obra,
      identificacao: { obra, cliente: estudo.projeto.cliente.nome, local: estudo.projeto.endereco ?? undefined },
    },
  );
  // As seções da memória são numeradas: a das observações segue a numeração.
  if (doc.observacoes) memoria.secoes.push({ titulo: `${memoria.secoes.length + 1}. Observações do estudo`, paragrafos: [doc.observacoes] });
  // Motor em validação: a marca vai no subtítulo, como na calculadora.
  const emValidacao = situacaoDoMotor(TIPO_ESTUDO_VENTO_ARCO) === "em_validacao";
  const docFinal = emValidacao ? { ...memoria, subtitulo: `${memoria.subtitulo ?? ""} — EM VALIDAÇÃO, não usar em projeto` } : memoria;
  return { tipo: TIPO_ESTUDO_VENTO_ARCO, doc: docFinal, nome: estudo.nome };
}

/**
 * Memória do estudo para os renderizadores PDF/Word/Excel da calculadora: o MESMO documento da
 * "Corrente e demanda" rodando sobre a lista achatada ("Ambiente — carga"), mais uma seção com a fonte
 * dos fatores de demanda e as observações. Sem subtotal por ambiente nesta versão. Lança `ActionError`
 * se a pessoa não pode ver; `null` se o estudo não existe ou o conteúdo gravado está ilegível.
 */
export async function memoriaDoEstudo(user: SessionUser, estudoId: string): Promise<ExportacaoDoEstudo | null> {
  const estudo = await prisma.estudoProjeto.findUnique({
    where: { id: estudoId },
    select: {
      tipo: true,
      nome: true,
      projetoId: true,
      conteudo: true,
      updatedAt: true,
      atualizadoPor: { select: { name: true } },
      projeto: { select: { codigo: true, nome: true, endereco: true, cliente: { select: { nome: true } } } },
    },
  });
  if (!estudo) return null;
  const tipo = tipoDaLinha(estudo.tipo);
  if (tipo === TIPO_ESTUDO_VENTO) return memoriaDoEstudoVento(user, estudoId);
  if (tipo === TIPO_ESTUDO_VENTO_GALPAO) return memoriaDoEstudoVentoGalpao(user, estudoId);
  if (tipo === TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA) return memoriaDoEstudoVentoCobertura(user, estudoId);
  if (tipo === TIPO_ESTUDO_VENTO_ARCO) return memoriaDoEstudoVentoArco(user, estudoId);
  if (tipo === TIPO_ESTUDO_CARGAS_DEMANDA) {
    await exigirAcesso(user, estudo.projetoId, false, TIPO_ESTUDO_CARGAS_DEMANDA);
    const doc = lerConteudoCargasDemanda(estudo.conteudo);
    if (!doc) return null;
    const relatorio = montarRelatorio(doc, {
      nomeEstudo: estudo.nome,
      obra: `${estudo.projeto.codigo} — ${estudo.projeto.nome}`,
      cliente: estudo.projeto.cliente.nome,
      local: estudo.projeto.endereco ?? undefined,
      emissao: diaDeSaoPaulo(),
    });
    return { tipo, relatorio, nome: estudo.nome };
  }
  await exigirAcesso(user, estudo.projetoId, false, TIPO_ESTUDO_CARGAS);
  const conteudo = lerConteudo(estudo.conteudo);
  if (!conteudo || conteudo.ambientes.every((a) => a.cargas.length === 0)) return null;

  const obra = `${estudo.projeto.codigo} — ${estudo.projeto.nome}`;
  const doc = montarMemoria(FERRAMENTA_DO_ESTUDO, entradaDoMotor(conteudo) as unknown as Record<string, unknown>, {
    titulo: estudo.nome,
    autor: estudo.atualizadoPor.name,
    projeto: obra,
    identificacao: { obra, cliente: estudo.projeto.cliente.nome, local: estudo.projeto.endereco ?? undefined },
    geradoEm: estudo.updatedAt.toISOString(),
  });

  const paragrafos = [
    conteudo.fonteFatorDemanda ? `Fonte dos fatores de demanda: ${conteudo.fonteFatorDemanda}` : "Fonte dos fatores de demanda: não informada.",
    ...(conteudo.observacoes ? [`Observações: ${conteudo.observacoes}`] : []),
  ];
  doc.secoes.push({ titulo: "Origem dos fatores e observações do estudo", paragrafos });
  return { tipo: TIPO_ESTUDO_CARGAS, doc, nome: estudo.nome };
}
