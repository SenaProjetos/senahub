"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { defineAction, ActionError } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";
import {
  certidaoSchema,
  editarCertidaoSchema,
  idSchema,
  criarTipoCertidaoSchema,
  editarTipoCertidaoSchema,
  criarLinkCertidoesSchema,
  atualizarLinkCertidoesSchema,
  prazosCertidoesSchema,
} from "./schemas";
import { CHAVE_CONFIG_PRAZOS_CERTIDOES } from "./prazos";

const base = { modulo: "certidoes", recurso: "certidoes", permissao: "gerir" } as const;
const rev = () => revalidatePath("/certidoes");

export const criarCertidao = defineAction(
  { ...base, acao: "criar-certidao", entidade: "Certidao", schema: certidaoSchema },
  async (i) => {
    const c = await prisma.certidao.create({
      data: {
        tipoId: i.tipoId,
        descricao: i.descricao || null,
        validade: new Date(i.validade),
        responsavelId: i.responsavelId || null,
        linkRenovacao: i.linkRenovacao,
      },
    });
    rev();
    return { id: c.id };
  },
);

export const editarCertidao = defineAction(
  {
    ...base,
    acao: "editar-certidao",
    entidade: "Certidao",
    schema: editarCertidaoSchema,
    capturarAntes: (i) => prisma.certidao.findUnique({ where: { id: i.id } }),
  },
  async (i) => {
    await prisma.certidao.update({
      where: { id: i.id },
      data: {
        descricao: i.descricao || null,
        responsavelId: i.responsavelId || null,
        linkRenovacao: i.linkRenovacao,
      },
    });
    rev();
    return { id: i.id };
  },
);

/** "Excluir" arquiva (soft delete) — some da listagem/painel/alertas, mas preserva versões e auditoria. */
export const excluirCertidao = defineAction(
  {
    ...base,
    acao: "excluir-certidao",
    entidade: "Certidao",
    schema: idSchema,
    capturarAntes: (i) => prisma.certidao.findUnique({ where: { id: i.id } }),
  },
  async (i) => {
    const c = await prisma.certidao.findUnique({ where: { id: i.id } });
    if (!c) throw new ActionError("Certidão não encontrada.");
    if (c.excluidoEm) throw new ActionError("Certidão já está excluída.");

    await prisma.certidao.update({ where: { id: i.id }, data: { excluidoEm: new Date() } });
    rev();
    return { id: i.id };
  },
);

/** Reverte a exclusão (arquivamento) de uma certidão. */
export const restaurarCertidao = defineAction(
  {
    ...base,
    acao: "restaurar-certidao",
    entidade: "Certidao",
    schema: idSchema,
    capturarAntes: (i) => prisma.certidao.findUnique({ where: { id: i.id } }),
  },
  async (i) => {
    const c = await prisma.certidao.findUnique({ where: { id: i.id } });
    if (!c) throw new ActionError("Certidão não encontrada.");
    if (!c.excluidoEm) throw new ActionError("Certidão não está excluída.");

    await prisma.certidao.update({ where: { id: i.id }, data: { excluidoEm: null } });
    rev();
    return { id: i.id };
  },
);

// ── Tipos de certidão (catálogo) ──────────────────────────────
export const criarTipoCertidao = defineAction(
  { ...base, acao: "criar-tipo-certidao", entidade: "CertidaoTipo", schema: criarTipoCertidaoSchema },
  async (i) => {
    const existente = await prisma.certidaoTipo.findUnique({ where: { nome: i.nome } });
    if (existente) throw new ActionError("Já existe um tipo com esse nome.");
    const t = await prisma.certidaoTipo.create({ data: { nome: i.nome, obrigatoria: i.obrigatoria } });
    rev();
    return { id: t.id };
  },
);

export const editarTipoCertidao = defineAction(
  {
    ...base,
    acao: "editar-tipo-certidao",
    entidade: "CertidaoTipo",
    schema: editarTipoCertidaoSchema,
    capturarAntes: (i) => prisma.certidaoTipo.findUnique({ where: { id: i.id } }),
  },
  async (i) => {
    const duplicado = await prisma.certidaoTipo.findFirst({ where: { nome: i.nome, NOT: { id: i.id } } });
    if (duplicado) throw new ActionError("Já existe um tipo com esse nome.");
    await prisma.certidaoTipo.update({ where: { id: i.id }, data: { nome: i.nome, obrigatoria: i.obrigatoria } });
    rev();
    return { id: i.id };
  },
);

export const excluirTipoCertidao = defineAction(
  { ...base, acao: "excluir-tipo-certidao", entidade: "CertidaoTipo", schema: idSchema },
  async (i) => {
    // `excluidoEm: { not: undefined }` = escape hatch da extensão de soft delete (ver lib/prisma.ts):
    // conta certidões ativas E arquivadas, senão um tipo com só arquivadas passaria aqui e a
    // exclusão do tipo quebraria na FK (Certidao.tipoId é obrigatória).
    const referencias = await prisma.certidao.count({ where: { tipoId: i.id, excluidoEm: { not: undefined } } });
    if (referencias > 0) {
      throw new ActionError(`Este tipo tem ${referencias} certidão(ões) cadastrada(s) — não é possível excluir.`);
    }
    await prisma.certidaoTipo.delete({ where: { id: i.id } });
    rev();
    return { id: i.id };
  },
);

/** Gera um link público (sem login) somente-leitura para o conjunto de certidões informado. */
export const criarLinkCertidoes = defineAction(
  { ...base, acao: "criar-link-certidoes", entidade: "LinkPublicoCertidoes", schema: criarLinkCertidoesSchema },
  async (i, { user }) => {
    const token = randomBytes(18).toString("hex");
    const link = await prisma.linkPublicoCertidoes.create({
      data: {
        token,
        certidaoIds: i.certidaoIds,
        titulo: i.titulo || null,
        expiraEm: i.expiraEm ? new Date(i.expiraEm) : null,
        criadoPorId: user.id,
      },
    });
    rev();
    return { id: link.id, token: link.token };
  },
);

/** Atualiza a whitelist/validade/estado de um link já existente. */
export const atualizarLinkCertidoes = defineAction(
  {
    ...base,
    acao: "atualizar-link-certidoes",
    entidade: "LinkPublicoCertidoes",
    schema: atualizarLinkCertidoesSchema,
    capturarAntes: (i) => prisma.linkPublicoCertidoes.findUnique({ where: { id: i.id } }),
  },
  async (i) => {
    await prisma.linkPublicoCertidoes.update({
      where: { id: i.id },
      data: {
        certidaoIds: i.certidaoIds,
        titulo: i.titulo || null,
        ativo: i.ativo,
        expiraEm: i.expiraEm ? new Date(i.expiraEm) : null,
      },
    });
    rev();
    return { id: i.id };
  },
);

/** Revoga (desativa) um link público na hora. */
export const revogarLinkCertidoes = defineAction(
  { ...base, acao: "revogar-link-certidoes", entidade: "LinkPublicoCertidoes", schema: idSchema },
  async (i) => {
    await prisma.linkPublicoCertidoes.update({ where: { id: i.id }, data: { ativo: false } });
    rev();
    return { id: i.id };
  },
);

/**
 * Prazos de "Vence em breve" e dos avisos de vencimento (`prazos.ts`). Vale para todos na hora:
 * a tela, o badge do menu e o card do Início leem a configuração a cada carregamento, e o job
 * das 08:00 lê no próprio disparo.
 */
export const salvarPrazosCertidoes = defineAction(
  {
    ...base,
    acao: "salvar-prazos-certidoes",
    entidade: "ConfigSistema",
    schema: prazosCertidoesSchema,
    capturarAntes: async () =>
      (await prisma.configSistema.findUnique({ where: { chave: CHAVE_CONFIG_PRAZOS_CERTIDOES } }))?.valor ?? null,
  },
  async (i) => {
    // `diasAvisos` já chega normalizado pelo schema (sem repetidos, do maior para o menor).
    const valor = { diasEmBreve: i.diasEmBreve, diasAvisos: i.diasAvisos };
    await prisma.configSistema.upsert({
      where: { chave: CHAVE_CONFIG_PRAZOS_CERTIDOES },
      create: { chave: CHAVE_CONFIG_PRAZOS_CERTIDOES, valor },
      update: { valor },
    });
    rev();
    revalidatePath("/");
    return valor;
  },
);
