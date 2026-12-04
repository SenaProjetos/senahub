"use server";

import { revalidatePath } from "next/cache";
import { defineAction, ActionError } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";
import { MOTIVO_SO_CONTA_PRINCIPAL, ehContaPrincipal } from "@/lib/conta-principal";
import { ativoItemSchema, editarItemSchema, editarSistemaSchema, novoItemSchema, novoSistemaSchema } from "./schemas";
import { criarItemNoBanco, criarSistemaNoBanco, definirAtivoNoBanco, editarItemNoBanco, editarSistemaNoBanco } from "./service";

/**
 * Gestão do dicionário de tarefas e dos sistemas — só contas principais (R17). Não existe par de permissão para isso no
 * catálogo: a regra é "acesso total à plataforma", lida da sessão por `ehContaPrincipal`.
 */
const base = { modulo: "planejamento", interno: true } as const;
const TELA = "/configuracoes/dicionario-tarefas";

function exigirContaPrincipal(u: { superUsuario: boolean; ehSocio: boolean }) {
  if (!ehContaPrincipal(u)) throw new ActionError(MOTIVO_SO_CONTA_PRINCIPAL);
}

export const criarItemDicionario = defineAction(
  { ...base, acao: "criar-item-dicionario", entidade: "TarefaDicionario", schema: novoItemSchema, entidadeId: (d) => (d as { id: string }).id },
  async (input, ctx) => {
    exigirContaPrincipal(ctx.user);
    const r = await criarItemNoBanco(input, ctx.user.id);
    revalidatePath(TELA);
    return r;
  },
);

export const editarItemDicionario = defineAction(
  {
    ...base,
    acao: "editar-item-dicionario",
    entidade: "TarefaDicionario",
    schema: editarItemSchema,
    entidadeId: (_d, i) => i.id,
    capturarAntes: async (i) => prisma.tarefaDicionario.findUnique({ where: { id: i.id } }),
  },
  async (input, ctx) => {
    exigirContaPrincipal(ctx.user);
    const r = await editarItemNoBanco(input, ctx.user.id);
    revalidatePath(TELA);
    return r;
  },
);

export const definirAtivoItemDicionario = defineAction(
  {
    ...base,
    acao: "definir-ativo-item-dicionario",
    entidade: "TarefaDicionario",
    schema: ativoItemSchema,
    entidadeId: (_d, i) => i.id,
    capturarAntes: async (i) => prisma.tarefaDicionario.findUnique({ where: { id: i.id } }),
  },
  async (input, ctx) => {
    exigirContaPrincipal(ctx.user);
    await definirAtivoNoBanco(input);
    revalidatePath(TELA);
  },
);

export const criarSistemaDicionario = defineAction(
  { ...base, acao: "criar-sistema-dicionario", entidade: "EapCatalogo", schema: novoSistemaSchema, entidadeId: (d) => (d as { id: string }).id },
  async (input, ctx) => {
    exigirContaPrincipal(ctx.user);
    const r = await criarSistemaNoBanco(input);
    revalidatePath(TELA);
    return r;
  },
);

export const editarSistemaDicionario = defineAction(
  {
    ...base,
    acao: "editar-sistema-dicionario",
    entidade: "EapCatalogo",
    schema: editarSistemaSchema,
    entidadeId: (_d, i) => i.id,
    capturarAntes: async (i) => prisma.eapCatalogo.findUnique({ where: { id: i.id } }),
  },
  async (input, ctx) => {
    exigirContaPrincipal(ctx.user);
    await editarSistemaNoBanco(input);
    revalidatePath(TELA);
  },
);
