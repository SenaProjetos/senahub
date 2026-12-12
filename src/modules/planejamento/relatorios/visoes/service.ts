import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { ActionError } from "@/lib/action-error";
import { prisma } from "@/lib/prisma";
import type { ParametrosRelatorio } from "../parametros";
import { parametrosSchema } from "../parametros-schema";
import {
  MOTIVO_NOME_REPETIDO,
  MOTIVO_NOME_VISAO,
  MOTIVO_VISAO_MUDOU,
  MOTIVO_VISAO_SUMIU,
  motivoParaAlterarVisao,
  motivoParaCriarVisao,
  normalizarNomeVisao,
  type OperacaoVisao,
  type QuemAltera,
} from "./regras";

/**
 * Escrita das visões salvas (spec §5.12). Os parâmetros sempre passam pelo `parametrosSchema` antes de gravar; toda
 * alteração é `updateMany`/`deleteMany` condicionado à `versao` lida (outra aba gravou antes = recusa com a frase).
 */

const ehNomeRepetido = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

function nome(n: string): string {
  try {
    return normalizarNomeVisao(n);
  } catch {
    throw new ActionError(MOTIVO_NOME_VISAO);
  }
}

const parametros = (p: unknown): ParametrosRelatorio => parametrosSchema.parse(p);

/** Conta e cria na mesma transação, com trava por dono: dois cliques ao mesmo tempo não passam juntos do teto. */
export async function criarVisao(i: { nome: string; compartilhada: boolean; parametros: unknown }, donoId: string) {
  const data = { nome: nome(i.nome), compartilhada: i.compartilhada, parametros: parametros(i.parametros), donoId };
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`visao-relatorio:${donoId}`}))`;
      const motivo = motivoParaCriarVisao(await tx.visaoRelatorioHoras.count({ where: { donoId } }));
      if (motivo) throw new ActionError(motivo);
      return tx.visaoRelatorioHoras.create({ data, select: { id: true, nome: true, versao: true } });
    });
  } catch (e) {
    if (ehNomeRepetido(e)) throw new ActionError(MOTIVO_NOME_REPETIDO);
    throw e;
  }
}

async function exigirPermissao(id: string, versao: number, u: QuemAltera, op: OperacaoVisao) {
  const v = await prisma.visaoRelatorioHoras.findUnique({ where: { id }, select: { donoId: true, compartilhada: true, versao: true } });
  if (!v) throw new ActionError(MOTIVO_VISAO_SUMIU);
  const motivo = motivoParaAlterarVisao(v, u, op);
  if (motivo) throw new ActionError(motivo);
  if (v.versao !== versao) throw new ActionError(MOTIVO_VISAO_MUDOU);
  return v;
}

async function gravar(id: string, versao: number, data: Prisma.VisaoRelatorioHorasUpdateManyMutationInput) {
  try {
    const r = await prisma.visaoRelatorioHoras.updateMany({ where: { id, versao }, data: { ...data, versao: { increment: 1 } } });
    if (r.count !== 1) throw new ActionError(MOTIVO_VISAO_MUDOU);
  } catch (e) {
    if (ehNomeRepetido(e)) throw new ActionError(MOTIVO_NOME_REPETIDO);
    throw e;
  }
}

export async function renomearVisao(i: { id: string; versao: number; nome: string }, u: QuemAltera) {
  await exigirPermissao(i.id, i.versao, u, "renomear");
  await gravar(i.id, i.versao, { nome: nome(i.nome) });
}

export async function atualizarVisao(i: { id: string; versao: number; parametros: unknown }, u: QuemAltera) {
  await exigirPermissao(i.id, i.versao, u, "atualizar");
  await gravar(i.id, i.versao, { parametros: parametros(i.parametros) });
}

export async function compartilharVisao(i: { id: string; versao: number; compartilhada: boolean }, u: QuemAltera) {
  await exigirPermissao(i.id, i.versao, u, "compartilhar");
  await gravar(i.id, i.versao, { compartilhada: i.compartilhada });
}

export async function excluirVisao(i: { id: string; versao: number }, u: QuemAltera) {
  await exigirPermissao(i.id, i.versao, u, "excluir");
  const r = await prisma.visaoRelatorioHoras.deleteMany({ where: { id: i.id, versao: i.versao } });
  if (r.count !== 1) throw new ActionError(MOTIVO_VISAO_MUDOU);
}
