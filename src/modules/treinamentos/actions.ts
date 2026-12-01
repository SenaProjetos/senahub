"use server";

import { revalidatePath } from "next/cache";

import { defineAction } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";

import { edicaoVideoSchema, idVideoSchema, moverVideoSchema, novoVideoSchema, previaSchema, registroSchema } from "./schemas";
import {
  arquivarVideo,
  criarVideo,
  desarquivarVideo,
  despublicarVideo,
  editarVideo,
  excluirVideo,
  moverVideo,
  previaDoYoutube,
  publicarVideo,
  registrarVisualizacao,
} from "./service";

// Gestão do catálogo: só `treinamentos:gerir` (o admin, por bypass) e só interno. Assistir não passa por aqui.
const base = { modulo: "treinamentos", recurso: "treinamentos", permissao: "gerir", interno: true, entidade: "VideoTreinamento" } as const;

const antes = async (i: { id: string }) => prisma.videoTreinamento.findUnique({ where: { id: i.id } });
const peloId = (_d: unknown, i: { id: string }) => i.id;

function atualizar() {
  revalidatePath("/guias", "layout");
}

export const previaVideoYoutubeAction = defineAction(
  { ...base, acao: "previa-video-youtube", schema: previaSchema, audit: false },
  async (i) => previaDoYoutube(i.link),
);

export const criarVideoAction = defineAction(
  { ...base, acao: "criar-video", schema: novoVideoSchema, entidadeId: (d) => (d as { id: string }).id },
  async (i, { user }) => {
    const r = await criarVideo(user, i);
    atualizar();
    return r;
  },
);

export const editarVideoAction = defineAction(
  { ...base, acao: "editar-video", schema: edicaoVideoSchema, capturarAntes: antes, entidadeId: peloId },
  async (i, { user }) => {
    await editarVideo(user, i);
    atualizar();
  },
);

export const publicarVideoAction = defineAction(
  { ...base, acao: "publicar-video", schema: idVideoSchema, capturarAntes: antes, entidadeId: peloId },
  async (i) => {
    await publicarVideo(i.id);
    atualizar();
  },
);

export const despublicarVideoAction = defineAction(
  { ...base, acao: "despublicar-video", schema: idVideoSchema, capturarAntes: antes, entidadeId: peloId },
  async (i) => {
    await despublicarVideo(i.id);
    atualizar();
  },
);

export const moverVideoAction = defineAction(
  { ...base, acao: "mover-video", schema: moverVideoSchema, capturarAntes: antes, entidadeId: peloId },
  async (i) => {
    await moverVideo(i.id, i.direcao);
    atualizar();
  },
);

export const arquivarVideoAction = defineAction(
  { ...base, acao: "arquivar-video", schema: idVideoSchema, capturarAntes: antes, entidadeId: peloId },
  async (i) => {
    await arquivarVideo(i.id);
    atualizar();
  },
);

export const desarquivarVideoAction = defineAction(
  { ...base, acao: "desarquivar-video", schema: idVideoSchema, capturarAntes: antes, entidadeId: peloId },
  async (i) => {
    await desarquivarVideo(i.id);
    atualizar();
  },
);

export const excluirVideoAction = defineAction(
  { ...base, acao: "excluir-video", schema: idVideoSchema, capturarAntes: antes, entidadeId: peloId },
  async (i) => {
    await excluirVideo(i.id);
    atualizar();
  },
);

// Assistir é de todo interno: sem permissão de catálogo. Progresso não é mutação de negócio, e auditar a cada 15 s
// encheria o AuditLog (spec E2).
export const registrarVisualizacaoAction = defineAction(
  { modulo: "treinamentos", acao: "registrar-visualizacao", interno: true, schema: registroSchema, audit: false },
  async (i, { user }) => registrarVisualizacao(user, i),
);
