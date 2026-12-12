"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { defineAction, ActionError } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";
import { CHAVE_CONFIG_FINANCEIRO, CHAVE_ALIQUOTAS, CHAVE_EXCLUSAO, getExclusaoCompleto } from "@/modules/financeiro/config/queries";
import { hashSenha, verificarSenha } from "@/modules/financeiro/config/senha";
import { CHAVE_CONFIG_LIQUIDEZ } from "@/modules/financeiro/config/liquidez";
import { configLiquidezSchema } from "@/modules/financeiro/config/liquidez-schema";

/** Salva a configuração do planejador de caixa (valores em centavos). Requer financeiro:gerir. */
export const salvarConfigLiquidez = defineAction(
  {
    modulo: "financeiro",
    recurso: "financeiro",
    permissao: "gerir",
    acao: "salvar-config-liquidez",
    entidade: "ConfigSistema",
    schema: configLiquidezSchema,
    capturarAntes: async () => (await prisma.configSistema.findUnique({ where: { chave: CHAVE_CONFIG_LIQUIDEZ } }))?.valor ?? null,
  },
  async (i) => {
    await prisma.configSistema.upsert({
      where: { chave: CHAVE_CONFIG_LIQUIDEZ },
      create: { chave: CHAVE_CONFIG_LIQUIDEZ, valor: i },
      update: { valor: i },
    });
    revalidatePath("/financeiro");
    revalidatePath("/financeiro/configuracoes");
    return { ok: true };
  },
);

const schema = z.object({
  obrigatorios: z.object({
    centro: z.boolean(),
    forma: z.boolean(),
    projeto: z.boolean(),
    contato: z.boolean(),
    observacao: z.boolean(),
  }),
  comprovanteObrigatorioNaBaixa: z.boolean(),
});

/** Salva a configuração do módulo financeiro. Requer financeiro:gerir. */
export const salvarConfigFinanceiro = defineAction(
  {
    modulo: "financeiro",
    recurso: "financeiro",
    permissao: "gerir",
    acao: "salvar-config-financeiro",
    entidade: "ConfigSistema",
    schema,
  },
  async (i) => {
    await prisma.configSistema.upsert({
      where: { chave: CHAVE_CONFIG_FINANCEIRO },
      create: { chave: CHAVE_CONFIG_FINANCEIRO, valor: i },
      update: { valor: i },
    });
    revalidatePath("/financeiro/configuracoes");
    revalidatePath("/financeiro/lancamentos");
    revalidatePath("/financeiro/contas");
    return { ok: true };
  },
);

const aliquota = z.number().min(0).max(100);

/** Salva as alíquotas (%) de retenção/desconto do fechamento. Requer financeiro:gerir. */
export const salvarAliquotas = defineAction(
  {
    modulo: "financeiro",
    recurso: "financeiro",
    permissao: "gerir",
    acao: "salvar-aliquotas",
    entidade: "ConfigSistema",
    schema: z.object({ iss: aliquota, inss: aliquota, ir: aliquota, desconto: aliquota }),
  },
  async (i) => {
    await prisma.configSistema.upsert({
      where: { chave: CHAVE_ALIQUOTAS },
      create: { chave: CHAVE_ALIQUOTAS, valor: i },
      update: { valor: i },
    });
    revalidatePath("/financeiro/configuracoes");
    revalidatePath("/financeiro/fechamento");
    return { ok: true };
  },
);

/** Define/atualiza a senha de exclusão e se ela é exigida. Requer financeiro:gerir. */
export const salvarSenhaExclusao = defineAction(
  {
    modulo: "financeiro",
    recurso: "financeiro",
    permissao: "gerir",
    acao: "salvar-senha-exclusao",
    entidade: "ConfigSistema",
    schema: z.object({
      exigir: z.boolean(),
      senha: z.string().optional().or(z.literal("")),
      /** Obrigatória para mexer na senha ou desligar a exigência quando já existe uma (N6). */
      senhaAtual: z.string().optional().or(z.literal("")),
    }),
    // Não auditar: o input contém a senha em texto puro.
    audit: false,
  },
  async (i) => {
    const atual = await getExclusaoCompleto();
    // N6: quem já tem senha só a troca (ou desliga a exigência) sabendo a atual — senão qualquer
    // pessoa com `gerir` trocava a senha e excluía lançamento a seu gosto.
    const mexe = (i.senha && i.senha.length > 0) || i.exigir !== atual.exigir;
    if (atual.hash && mexe && !verificarSenha(i.senhaAtual ?? "", atual.hash)) {
      throw new ActionError("Informe a senha de exclusão atual para alterá-la.");
    }
    const hash = i.senha && i.senha.length > 0 ? hashSenha(i.senha) : atual.hash;
    if (i.exigir && !hash) throw new ActionError("Defina uma senha de exclusão.");
    await prisma.configSistema.upsert({
      where: { chave: CHAVE_EXCLUSAO },
      create: { chave: CHAVE_EXCLUSAO, valor: { exigir: i.exigir, hash: hash ?? "" } },
      update: { valor: { exigir: i.exigir, hash: hash ?? "" } },
    });
    revalidatePath("/financeiro/configuracoes");
    revalidatePath("/financeiro/lancamentos");
    return { ok: true };
  },
);
