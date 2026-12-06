"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { defineAction, ActionError } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";
import { rotuloRevisao } from "@/lib/utils";
import { CHAVE_CONFIG_QR_PRANCHA, configQrSchema } from "./config";
import { lerConfigQrPrancha } from "./dados";
import { pdfParaServir } from "./servir";

/** Configurações → QR na prancha (spec 2026-12-06-qr-prancha §6.1). */
const salvarSchema = configQrSchema.extend({ ativo: z.boolean({ error: "Informe ligado ou desligado." }) });
const testarSchema = z.object({ uploadId: z.string({ error: "Escolha uma prancha." }).min(1, "Escolha uma prancha.") });
const buscarSchema = z.object({ q: z.string({ error: "Digite o nome do PDF." }).trim().min(2, "Digite ao menos 2 letras.").max(80, "Use até 80 caracteres.") });

const base = { modulo: "configuracoes", recurso: "configuracoes", permissao: "gerir", interno: true } as const;

export const salvarConfigQrPrancha = defineAction(
  {
    ...base,
    acao: "salvar-qr-prancha",
    entidade: "ConfigSistema",
    entidadeId: () => CHAVE_CONFIG_QR_PRANCHA,
    schema: salvarSchema,
    capturarAntes: () => lerConfigQrPrancha(),
  },
  async (i) => {
    const valor = { ativo: i.ativo, marcador: i.marcador, tamanhoMm: i.tamanhoMm };
    await prisma.configSistema.upsert({
      where: { chave: CHAVE_CONFIG_QR_PRANCHA },
      create: { chave: CHAVE_CONFIG_QR_PRANCHA, valor },
      update: { valor },
    });
    revalidatePath("/configuracoes/qr-prancha");
    return valor;
  },
);

/** Pranchas PDF para o Testar: busca pelo nome do arquivo, até 20. */
export const buscarPranchasParaTesteQr = defineAction(
  { ...base, acao: "buscar-pranchas-teste-qr", schema: buscarSchema, audit: false },
  async (i) => {
    const uploads = await prisma.upload.findMany({
      where: {
        excluidoEm: null,
        nomeArquivo: { contains: i.q, mode: "insensitive" },
        AND: [{ nomeArquivo: { endsWith: ".pdf", mode: "insensitive" } }],
      },
      select: { id: true, nomeArquivo: true, revisaoId: true, disciplinaId: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    const revisoes = await prisma.documentoRevisao.findMany({
      where: { id: { in: uploads.flatMap((u) => (u.revisaoId ? [u.revisaoId] : [])) } },
      select: { id: true, numero: true },
    });
    const disciplinas = await prisma.disciplina.findMany({
      where: { id: { in: [...new Set(uploads.map((u) => u.disciplinaId))] } },
      select: { id: true, projeto: { select: { codigo: true } } },
    });
    const numero = new Map(revisoes.map((r) => [r.id, r.numero]));
    const projeto = new Map(disciplinas.map((d) => [d.id, d.projeto.codigo]));
    return uploads.map((u) => {
      const n = u.revisaoId ? numero.get(u.revisaoId) : undefined;
      return { id: u.id, nome: u.nomeArquivo, projeto: projeto.get(u.disciplinaId) ?? "", revisao: n ? rotuloRevisao(n) : null };
    });
  },
);

/** Gera (ou reaproveita) a cópia de teste e diz se o marcador foi encontrado. Vale com a função desligada. */
export const testarQrPrancha = defineAction(
  { ...base, acao: "testar-qr-prancha", entidade: "Upload", schema: testarSchema, entidadeId: (_d, i) => i.uploadId },
  async (i) => {
    const upload = await prisma.upload.findUnique({ where: { id: i.uploadId }, select: { id: true, caminho: true, nomeArquivo: true, excluidoEm: true } });
    if (!upload || upload.excluidoEm) throw new ActionError("Arquivo não encontrado.");
    const r = await pdfParaServir(upload, { forcar: true });
    return { qr: r.qr };
  },
);
