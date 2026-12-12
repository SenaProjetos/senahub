"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ehContaPrincipal } from "@/lib/conta-principal";
import { prisma } from "@/lib/prisma";
import { defineAction } from "@/lib/with-action";
import { parametrosSchema } from "../parametros-schema";
import { NOME_VISAO_MAX } from "./regras";
import { atualizarVisao, compartilharVisao, criarVisao, excluirVisao, renomearVisao } from "./service";

const base = { modulo: "planejamento", recurso: "planejamento", permissao: "relatorios", interno: true, entidade: "VisaoRelatorioHoras" } as const;
const ROTA = "/planejamento/relatorios";

const ID = z.string().min(1).max(64);
const NOME = z.string().max(NOME_VISAO_MAX + 40);
const alvo = { id: ID, versao: z.number().int().min(1) };

const criarSchema = z.object({ nome: NOME, compartilhada: z.boolean(), parametros: parametrosSchema });
const renomearSchema = z.object({ ...alvo, nome: NOME });
const atualizarSchema = z.object({ ...alvo, parametros: parametrosSchema });
const compartilharSchema = z.object({ ...alvo, compartilhada: z.boolean() });
const excluirSchema = z.object(alvo);

const antes = async (input: { id: string }) => prisma.visaoRelatorioHoras.findUnique({ where: { id: input.id } });
const quem = (u: { id: string; superUsuario: boolean; ehSocio: boolean }) => ({ id: u.id, contaPrincipal: ehContaPrincipal(u) });

export const criarVisaoAction = defineAction(
  { ...base, acao: "criar-visao-relatorio", schema: criarSchema, entidadeId: (d) => (d as { id: string } | undefined)?.id },
  async (input, ctx) => {
    const v = await criarVisao(input, ctx.user.id);
    revalidatePath(ROTA);
    return v;
  },
);

export const renomearVisaoAction = defineAction(
  { ...base, acao: "renomear-visao-relatorio", schema: renomearSchema, entidadeId: (_d, i) => i.id, capturarAntes: antes },
  async (input, ctx) => {
    await renomearVisao(input, quem(ctx.user));
    revalidatePath(ROTA);
  },
);

export const atualizarVisaoAction = defineAction(
  { ...base, acao: "atualizar-visao-relatorio", schema: atualizarSchema, entidadeId: (_d, i) => i.id, capturarAntes: antes },
  async (input, ctx) => {
    await atualizarVisao(input, quem(ctx.user));
    revalidatePath(ROTA);
  },
);

export const compartilharVisaoAction = defineAction(
  { ...base, acao: "compartilhar-visao-relatorio", schema: compartilharSchema, entidadeId: (_d, i) => i.id, capturarAntes: antes },
  async (input, ctx) => {
    await compartilharVisao(input, quem(ctx.user));
    revalidatePath(ROTA);
  },
);

export const excluirVisaoAction = defineAction(
  { ...base, acao: "excluir-visao-relatorio", schema: excluirSchema, entidadeId: (_d, i) => i.id, capturarAntes: antes },
  async (input, ctx) => {
    await excluirVisao(input, quem(ctx.user));
    revalidatePath(ROTA);
  },
);
