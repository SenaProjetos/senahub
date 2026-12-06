import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { modelosCoordenacao } from "@/modules/coordenacao/queries";
import { veModelosDoProjeto } from "@/modules/coordenacao/acesso";
import { seriesDaSelecao, type CriterioSelecao } from "@/modules/coordenacao/conflitos/arvore-selecao";
import { regraMudou } from "@/modules/coordenacao/conflitos/execucao";
import {
  chaveDoPar,
  ehSituacao,
  mesclarExecucao,
  motivoParaNaoMudarSituacao,
  type Situacao,
} from "@/modules/coordenacao/conflitos/situacao";
import type { z } from "zod";
import type { registrarExecucaoSchema, regraTesteSchema } from "@/modules/coordenacao/conflitos/schemas";

/**
 * Escrita dos testes de conflito salvos. Toda função confere que a pessoa enxerga o projeto (`veModelosDoProjeto`); a
 * permissão (`coordenacao:gerir`) já foi conferida pela action. Spec: 2026-12-05-conflitos-estilo-navisworks-design.md.
 */

type Tx = Prisma.TransactionClient;
type Usuario = Parameters<typeof veModelosDoProjeto>[0] & { id: string };
type Regra = z.infer<typeof regraTesteSchema>;
type Execucao = z.infer<typeof registrarExecucaoSchema>;

export const MOTIVO_OUTRA_PESSOA =
  "Outra pessoa mudou este teste agora (rodou ou editou a regra). Recarregue a página e tente de novo.";
const LOTE_CRIACAO = 1000;

export const MOTIVO_NOME_REPETIDO = "Já existe um teste com este nome no projeto.";
export const MOTIVO_SEM_SELECAO = "Escolha algo na Seleção A e na Seleção B.";

async function exigirProjeto(user: Usuario, projetoId: string) {
  if (!(await veModelosDoProjeto(user, projetoId))) throw new ActionError("Você não participa deste projeto.");
}

async function projetoDoTeste(testeId: string): Promise<string> {
  const teste = await prisma.testeConflito.findUnique({ where: { id: testeId }, select: { projetoId: true } });
  if (!teste) throw new ActionError("Este teste não existe mais. Recarregue a página.");
  return teste.projetoId;
}

export async function exigirTeste(user: Usuario, testeId: string): Promise<string> {
  const projetoId = await projetoDoTeste(testeId);
  await exigirProjeto(user, projetoId);
  return projetoId;
}

/** Os conflitos informados, todos do mesmo teste e de um projeto que a pessoa enxerga. */
async function exigirConflitos(user: Usuario, ids: readonly string[]) {
  const linhas = await prisma.conflitoTeste.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, testeId: true, situacao: true },
  });
  if (linhas.length !== new Set(ids).size) throw new ActionError("Algum conflito não existe mais. Recarregue a página.");
  const testes = new Set(linhas.map((l) => l.testeId));
  if (testes.size !== 1) throw new ActionError("Os conflitos escolhidos são de testes diferentes.");
  const testeId = linhas[0].testeId;
  const projetoId = await exigirTeste(user, testeId);
  return { linhas, testeId, projetoId };
}

function exigirSelecoes(r: Regra) {
  if (r.selecaoA.length === 0 || r.selecaoB.length === 0) throw new ActionError(MOTIVO_SEM_SELECAO);
}

function ehNomeRepetido(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

/**
 * Cria o teste. A regra pode nascer incompleta (a janela "Novo teste" só pede o nome; A e B se escolhem depois na aba
 * Regra) — salvar a regra e rodar é que exigem a Seleção A e a Seleção B.
 */
export async function criarTeste(user: Usuario, projetoId: string, regra: Regra) {
  await exigirProjeto(user, projetoId);
  try {
    return await prisma.testeConflito.create({
      data: {
        projetoId,
        nome: regra.nome,
        selecaoA: regra.selecaoA,
        selecaoB: regra.selecaoB,
        toleranciaMm: regra.toleranciaMm,
        refinarPorMalha: regra.refinarPorMalha,
        criadoPorId: user.id,
      },
      select: { id: true, projetoId: true, versao: true },
    });
  } catch (err) {
    if (ehNomeRepetido(err)) throw new ActionError(MOTIVO_NOME_REPETIDO, { nome: MOTIVO_NOME_REPETIDO });
    throw err;
  }
}

/**
 * Grava a regra. Se o que entra no teste mudou, os resultados antigos são apagados (outra regra, outro teste) — a tela
 * avisa antes. Trava pela versão lida.
 */
export async function salvarRegra(user: Usuario, testeId: string, versao: number, regra: Regra) {
  const projetoId = await exigirTeste(user, testeId);
  exigirSelecoes(regra);
  try {
    return await prisma.$transaction(async (tx) => {
      const antes = await tx.testeConflito.findUnique({
        where: { id: testeId },
        select: { selecaoA: true, selecaoB: true, toleranciaMm: true, refinarPorMalha: true },
      });
      if (!antes) throw new ActionError("Este teste não existe mais. Recarregue a página.");
      const r = await tx.testeConflito.updateMany({
        where: { id: testeId, versao },
        data: {
          nome: regra.nome,
          selecaoA: regra.selecaoA,
          selecaoB: regra.selecaoB,
          toleranciaMm: regra.toleranciaMm,
          refinarPorMalha: regra.refinarPorMalha,
          versao: { increment: 1 },
        },
      });
      if (r.count !== 1) throw new ActionError(MOTIVO_OUTRA_PESSOA);
      let apagados = 0;
      const anterior = {
        ...antes,
        selecaoA: antes.selecaoA as CriterioSelecao[],
        selecaoB: antes.selecaoB as CriterioSelecao[],
      };
      if (regraMudou(anterior, regra)) {
        apagados = (await tx.conflitoTeste.deleteMany({ where: { testeId } })).count;
        await tx.testeConflito.update({
          where: { id: testeId },
          data: { ultimaExecucaoEm: null, ultimaExecucaoPorId: null, modelosExecucao: Prisma.DbNull },
        });
      }
      return { projetoId, versao: versao + 1, apagados };
    });
  } catch (err) {
    if (ehNomeRepetido(err)) throw new ActionError(MOTIVO_NOME_REPETIDO, { nome: MOTIVO_NOME_REPETIDO });
    throw err;
  }
}

export async function excluirTeste(user: Usuario, testeId: string) {
  const projetoId = await exigirTeste(user, testeId);
  await prisma.testeConflito.delete({ where: { id: testeId } });
  return { projetoId };
}

type Achado = {
  chave: string;
  guidA: string;
  guidB: string;
  uploadIdA: string;
  uploadIdB: string;
  nomeA: string | null;
  nomeB: string | null;
  classeA: string | null;
  classeB: string | null;
  pavimento: string | null;
  profundidade: number;
  soPelaCaixa: boolean;
};

/** Traduz o envio compacto em pares com chave; o mesmo par duas vezes fica com a maior penetração. */
export function achadosDaExecucao(e: Pick<Execucao, "nomes" | "itens" | "modelos">): Achado[] {
  const nome = (i: number) => (i >= 0 && i < e.nomes.length ? e.nomes[i] || null : null);
  const porChave = new Map<string, Achado>();
  for (const bruto of e.itens) {
    const it = { ...bruto, ua: e.modelos[bruto.ua].uploadId, ub: e.modelos[bruto.ub].uploadId };
    const mesmoModelo = it.ua === it.ub;
    const chave = chaveDoPar(it.a, it.b);
    const invertido = mesmoModelo && chave !== `${it.a}|${it.b}`;
    const achado: Achado = invertido
      ? {
          chave,
          guidA: it.b,
          guidB: it.a,
          uploadIdA: it.ub,
          uploadIdB: it.ua,
          nomeA: nome(it.nb),
          nomeB: nome(it.na),
          classeA: nome(it.cb),
          classeB: nome(it.ca),
          pavimento: nome(it.pav),
          profundidade: it.p,
          soPelaCaixa: it.caixa,
        }
      : {
          chave,
          guidA: it.a,
          guidB: it.b,
          uploadIdA: it.ua,
          uploadIdB: it.ub,
          nomeA: nome(it.na),
          nomeB: nome(it.nb),
          classeA: nome(it.ca),
          classeB: nome(it.cb),
          pavimento: nome(it.pav),
          profundidade: it.p,
          soPelaCaixa: it.caixa,
        };
    const anterior = porChave.get(chave);
    if (!anterior || achado.profundidade > anterior.profundidade) porChave.set(chave, achado);
  }
  return [...porChave.values()];
}

/**
 * Grava uma execução: mescla com o que estava gravado (`mesclarExecucao`) numa transação, com o teste travado e
 * condicionado à versão lida. Só vale com TODOS os modelos das seleções carregados, nas revisões vigentes — senão o que
 * não foi conferido viraria "Resolvido".
 */
export async function registrarExecucao(user: Usuario, e: Execucao) {
  const projetoId = await exigirTeste(user, e.testeId);
  const teste = await prisma.testeConflito.findUnique({
    where: { id: e.testeId },
    select: { selecaoA: true, selecaoB: true },
  });
  if (!teste) throw new ActionError("Este teste não existe mais. Recarregue a página.");
  const vigentes = new Map((await modelosCoordenacao(projetoId)).map((m) => [m.serie, m.uploadId] as const));
  for (const m of e.modelos) {
    if (vigentes.get(m.serie) !== m.uploadId) {
      throw new ActionError("Um dos modelos tem revisão nova (ou saiu do projeto). Recarregue a página e rode de novo.");
    }
  }
  const enviadas = new Set(e.modelos.map((m) => m.serie));
  const series = seriesDaSelecao(teste.selecaoA as CriterioSelecao[], teste.selecaoB as CriterioSelecao[]);
  if (series.some((s) => !enviadas.has(s))) {
    throw new ActionError("Ligue em Disciplinas todos os modelos do teste antes de rodar.");
  }
  // Só os modelos da regra: um arquivo de fora gravaria conflitos que o teste não cobre.
  const daRegra = new Set(series);
  if (enviadas.size !== e.modelos.length || e.modelos.some((m) => !daRegra.has(m.serie))) {
    throw new ActionError("O resultado cita um modelo fora do teste. Recarregue a página e rode de novo.");
  }
  if (e.itens.some((i) => i.ua >= e.modelos.length || i.ub >= e.modelos.length)) {
    throw new ActionError("O resultado cita um modelo fora do teste. Recarregue a página e rode de novo.");
  }
  const achados = achadosDaExecucao(e);
  const agora = new Date();

  return prisma.$transaction(
    async (tx) => {
      const travado = await tx.$queryRaw<{ versao: number }[]>`
        SELECT "versao" FROM "teste_conflito" WHERE "id" = ${e.testeId} FOR UPDATE`;
      if (travado.length === 0) throw new ActionError("Este teste não existe mais. Recarregue a página.");
      if (travado[0].versao !== e.versao) throw new ActionError(MOTIVO_OUTRA_PESSOA);

      const gravados = await tx.conflitoTeste.findMany({
        where: { testeId: e.testeId },
        select: { chave: true, situacao: true, numero: true },
      });
      const mudancas = mesclarExecucao(
        gravados.map((g) => ({ chave: g.chave, situacao: ehSituacao(g.situacao) ? g.situacao : "novo" })),
        achados.map((a) => a.chave),
      );
      const porChave = new Map(achados.map((a) => [a.chave, a] as const));
      let proximo = gravados.reduce((m, g) => Math.max(m, g.numero), 0) + 1;

      const criar = mudancas.filter((m) => m.tipo === "criar");
      // Em lotes: 16 colunas × 5000 linhas passaria do limite de parâmetros de uma consulta do PostgreSQL (65535).
      const novas = criar.map((m) => {
        const a = porChave.get(m.chave)!;
        return { testeId: e.testeId, numero: proximo++, ...a, encontradoEm: agora, vistoEm: agora };
      });
      for (let i = 0; i < novas.length; i += LOTE_CRIACAO) {
        await tx.conflitoTeste.createMany({ data: novas.slice(i, i + LOTE_CRIACAO) });
      }

      const resumo = { novos: criar.length, ativos: 0, resolvidos: 0 };
      // Situação: uma escrita por passagem (de → para), nunca uma por linha.
      // A situação que a EXECUÇÃO muda não é de ninguém: limpa quem marcou (senão a tela diria "Ativo por Fulano").
      const passagens = new Map<string, { para: Situacao; visto: boolean; mudou: boolean; chaves: string[] }>();
      for (const m of mudancas) {
        if (m.tipo === "criar") continue;
        if (m.tipo === "visto" && m.para === "ativo") resumo.ativos += 1;
        if (m.tipo === "sumiu" && m.de !== m.para) resumo.resolvidos += 1;
        if (m.tipo === "sumiu" && m.de === m.para) continue;
        const mudou = m.de !== m.para;
        const k = `${m.tipo}:${m.para}:${mudou}`;
        const p = passagens.get(k) ?? { para: m.para, visto: m.tipo === "visto", mudou, chaves: [] };
        passagens.set(k, p);
        p.chaves.push(m.chave);
      }
      for (const p of passagens.values()) {
        const autoria = p.mudou ? { situacaoPorId: null, situacaoEm: null } : {};
        await tx.conflitoTeste.updateMany({
          where: { testeId: e.testeId, chave: { in: p.chaves } },
          data: p.visto
            ? { situacao: p.para, vistoEm: agora, ...autoria, ...(p.para === "resolvido" ? {} : { resolvidoEm: null }) }
            : { situacao: p.para, resolvidoEm: agora, ...autoria },
        });
      }

      // O que foi visto de novo leva os dados deste encontro (revisão do modelo, nomes, penetração).
      const vistos = mudancas.filter((m) => m.tipo === "visto").map((m) => porChave.get(m.chave)!);
      if (vistos.length > 0) await atualizarDadosDosVistos(tx, e.testeId, vistos);

      await tx.testeConflito.update({
        where: { id: e.testeId },
        data: {
          versao: { increment: 1 },
          ultimaExecucaoEm: agora,
          ultimaExecucaoPorId: user.id,
          modelosExecucao: e.modelos,
        },
      });
      return { projetoId, versao: e.versao + 1, ...resumo, total: achados.length };
    },
    { timeout: 60_000 },
  );
}

async function atualizarDadosDosVistos(tx: Tx, testeId: string, vistos: readonly Achado[]) {
  const col = <K extends keyof Achado>(k: K) => vistos.map((v) => v[k]);
  await tx.$executeRaw`
    UPDATE "conflito_teste" AS c SET
      "uploadIdA" = d.ua, "uploadIdB" = d.ub, "nomeA" = d.na, "nomeB" = d.nb, "classeA" = d.ca, "classeB" = d.cb,
      "pavimento" = d.pav, "profundidade" = d.p, "soPelaCaixa" = d.caixa
    FROM unnest(
      ${col("chave")}::text[], ${col("uploadIdA")}::text[], ${col("uploadIdB")}::text[], ${col("nomeA")}::text[],
      ${col("nomeB")}::text[], ${col("classeA")}::text[], ${col("classeB")}::text[], ${col("pavimento")}::text[],
      ${col("profundidade")}::float8[], ${col("soPelaCaixa")}::bool[]
    ) AS d(chave, ua, ub, na, nb, ca, cb, pav, p, caixa)
    WHERE c."testeId" = ${testeId} AND c."chave" = d.chave`;
}

/** Situação à mão, em lote: Revisado, Aprovado ou Resolvido. */
export async function mudarSituacao(user: Usuario, ids: readonly string[], situacao: Situacao) {
  const { projetoId, testeId } = await exigirConflitos(user, ids);
  // Trava o teste como a execução: uma execução ao mesmo tempo nunca grava por cima do que a pessoa marcou (ela lê as
  // situações depois desta transação, ou esta lê as que ela gravou).
  return prisma.$transaction(async (tx) => {
    const travado = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "teste_conflito" WHERE "id" = ${testeId} FOR UPDATE`;
    if (travado.length === 0) throw new ActionError("Este teste não existe mais. Recarregue a página.");
    const linhas = await tx.conflitoTeste.findMany({
      where: { id: { in: [...ids] }, testeId },
      select: { situacao: true },
    });
    if (linhas.length !== new Set(ids).size) throw new ActionError("Algum conflito não existe mais. Recarregue a página.");
    for (const l of linhas) {
      const motivo = motivoParaNaoMudarSituacao(ehSituacao(l.situacao) ? l.situacao : "novo", situacao);
      if (motivo) throw new ActionError(motivo);
    }
    const agora = new Date();
    const r = await tx.conflitoTeste.updateMany({
      where: { id: { in: [...ids] }, testeId },
      data: {
        situacao,
        situacaoPorId: user.id,
        situacaoEm: agora,
        resolvidoEm: situacao === "resolvido" ? agora : null,
      },
    });
    return { projetoId, testeId, atualizados: r.count };
  });
}

export async function atribuir(user: Usuario, ids: readonly string[], disciplinaId: string | null) {
  const { projetoId, testeId } = await exigirConflitos(user, ids);
  if (disciplinaId) {
    const d = await prisma.disciplina.findFirst({ where: { id: disciplinaId, projetoId }, select: { id: true } });
    if (!d) throw new ActionError("Esta disciplina não é deste projeto.");
  }
  const r = await prisma.conflitoTeste.updateMany({ where: { id: { in: [...ids] } }, data: { disciplinaId } });
  return { projetoId, testeId, atualizados: r.count };
}

export async function comentar(user: Usuario, id: string, comentario: string) {
  const { projetoId } = await exigirConflitos(user, [id]);
  await prisma.conflitoTeste.update({ where: { id }, data: { comentario: comentario || null } });
  return { projetoId };
}

export async function criarGrupo(user: Usuario, testeId: string, nome: string, ids: readonly string[]) {
  const projetoId = await exigirTeste(user, testeId);
  if (ids.length > 0) {
    const doTeste = await prisma.conflitoTeste.count({ where: { id: { in: [...ids] }, testeId } });
    if (doTeste !== new Set(ids).size) throw new ActionError("Algum conflito não é deste teste. Recarregue a página.");
  }
  try {
    return await prisma.$transaction(async (tx) => {
      const grupo = await tx.grupoConflito.create({ data: { testeId, nome, criadoPorId: user.id }, select: { id: true } });
      if (ids.length > 0) {
        await tx.conflitoTeste.updateMany({ where: { id: { in: [...ids] }, testeId }, data: { grupoId: grupo.id } });
      }
      return { projetoId, grupoId: grupo.id };
    });
  } catch (err) {
    if (ehNomeRepetido(err)) throw new ActionError("Já existe um grupo com este nome no teste.");
    throw err;
  }
}

export async function moverParaGrupo(user: Usuario, ids: readonly string[], grupoId: string | null) {
  const { projetoId, testeId } = await exigirConflitos(user, ids);
  if (grupoId) {
    const g = await prisma.grupoConflito.findFirst({ where: { id: grupoId, testeId }, select: { id: true } });
    if (!g) throw new ActionError("Este grupo não é deste teste.");
  }
  const r = await prisma.conflitoTeste.updateMany({ where: { id: { in: [...ids] } }, data: { grupoId } });
  return { projetoId, testeId, atualizados: r.count };
}

async function exigirGrupo(user: Usuario, grupoId: string) {
  const g = await prisma.grupoConflito.findUnique({ where: { id: grupoId }, select: { testeId: true } });
  if (!g) throw new ActionError("Este grupo não existe mais. Recarregue a página.");
  const projetoId = await exigirTeste(user, g.testeId);
  return { projetoId, testeId: g.testeId };
}

export async function editarGrupo(user: Usuario, grupoId: string, nome: string, comentario: string) {
  const { projetoId } = await exigirGrupo(user, grupoId);
  try {
    await prisma.grupoConflito.update({ where: { id: grupoId }, data: { nome, comentario: comentario || null } });
  } catch (err) {
    if (ehNomeRepetido(err)) throw new ActionError("Já existe um grupo com este nome no teste.");
    throw err;
  }
  return { projetoId };
}

/** Desfaz o grupo: os conflitos ficam, soltos. */
export async function excluirGrupo(user: Usuario, grupoId: string) {
  const { projetoId } = await exigirGrupo(user, grupoId);
  await prisma.grupoConflito.delete({ where: { id: grupoId } });
  return { projetoId };
}

export async function criarConjunto(user: Usuario, projetoId: string, nome: string, criterios: CriterioSelecao[]) {
  await exigirProjeto(user, projetoId);
  try {
    return await prisma.conjuntoSelecaoCoordenacao.create({
      data: { projetoId, nome, criterios, criadoPorId: user.id },
      select: { id: true, projetoId: true },
    });
  } catch (err) {
    if (ehNomeRepetido(err)) throw new ActionError("Já existe um conjunto com este nome no projeto.");
    throw err;
  }
}

export async function excluirConjunto(user: Usuario, conjuntoId: string) {
  const c = await prisma.conjuntoSelecaoCoordenacao.findUnique({ where: { id: conjuntoId }, select: { projetoId: true } });
  if (!c) throw new ActionError("Este conjunto não existe mais. Recarregue a página.");
  await exigirProjeto(user, c.projetoId);
  await prisma.conjuntoSelecaoCoordenacao.delete({ where: { id: conjuntoId } });
  return { projetoId: c.projetoId };
}
