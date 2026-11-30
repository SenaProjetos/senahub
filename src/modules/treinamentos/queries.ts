import "server-only";

import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";

import { casaBusca } from "./busca";
import { capitulosDoBanco, type Capitulo } from "./capitulos";
import { ordemDoSetor } from "./setor";

/** Leituras do catálogo de Treinamentos. O gate de página (`requireInterno`) é de quem chama. */

export type CartaoVideo = {
  id: string;
  youtubeId: string;
  titulo: string;
  setor: string;
  disciplina: { id: string; nome: string } | null;
  duracaoSeg: number | null;
  totalCapitulos: number;
  publicado: boolean;
};

export type VideoDetalhe = CartaoVideo & { descricao: string | null; capitulos: Capitulo[] };

export type LinhaGestao = VideoDetalhe & {
  arquivado: boolean;
  ordem: number;
  versao: number;
  disciplinaCatalogoId: string | null;
  atualizadoEm: Date;
  primeiroDoSetor: boolean;
  ultimoDoSetor: boolean;
};

const SELECT = {
  id: true,
  youtubeId: true,
  titulo: true,
  descricao: true,
  setor: true,
  disciplinaCatalogoId: true,
  disciplinaCatalogo: { select: { id: true, nome: true } },
  duracaoSeg: true,
  capitulos: true,
  ordem: true,
  publicado: true,
  arquivadoEm: true,
  versao: true,
  createdAt: true,
  updatedAt: true,
} as const;

type Linha = {
  id: string;
  youtubeId: string;
  titulo: string;
  descricao: string | null;
  setor: string;
  disciplinaCatalogoId: string | null;
  disciplinaCatalogo: { id: string; nome: string } | null;
  duracaoSeg: number | null;
  capitulos: unknown;
  ordem: number;
  publicado: boolean;
  arquivadoEm: Date | null;
  versao: number;
  createdAt: Date;
  updatedAt: Date;
};

function detalhe(l: Linha): VideoDetalhe {
  const capitulos = capitulosDoBanco(l.capitulos);
  return {
    id: l.id,
    youtubeId: l.youtubeId,
    titulo: l.titulo,
    descricao: l.descricao,
    setor: l.setor,
    disciplina: l.disciplinaCatalogo,
    duracaoSeg: l.duracaoSeg,
    totalCapitulos: capitulos.length,
    capitulos,
    publicado: l.publicado,
  };
}

function cartao(l: Linha): CartaoVideo {
  const d = detalhe(l);
  return { id: d.id, youtubeId: d.youtubeId, titulo: d.titulo, setor: d.setor, disciplina: d.disciplina, duracaoSeg: d.duracaoSeg, totalCapitulos: d.totalCapitulos, publicado: d.publicado };
}

/** Ordem de exibição: setor na ordem dos Guias, depois a ordem manual, depois a data de cadastro. */
function porOrdem(a: Linha, b: Linha): number {
  return ordemDoSetor(a.setor) - ordemDoSetor(b.setor) || a.ordem - b.ordem || a.createdAt.getTime() - b.createdAt.getTime();
}

export async function videosPublicados(f: { setor?: string; disciplinaId?: string; q?: string }): Promise<CartaoVideo[]> {
  const linhas = await prisma.videoTreinamento.findMany({
    where: {
      publicado: true,
      arquivadoEm: null,
      ...(f.setor ? { setor: f.setor } : {}),
      ...(f.disciplinaId ? { disciplinaCatalogoId: f.disciplinaId } : {}),
    },
    select: SELECT,
  });
  return linhas
    .filter((l) => !f.q || casaBusca({ titulo: l.titulo, descricao: l.descricao, capitulos: capitulosDoBanco(l.capitulos) }, f.q))
    .sort(porOrdem)
    .map(cartao);
}

/** Rascunho só para quem gerencia; arquivado para ninguém (spec D7). */
export async function videoParaAssistir(id: string, podeGerir: boolean): Promise<VideoDetalhe | null> {
  const l = await prisma.videoTreinamento.findUnique({ where: { id }, select: SELECT });
  if (!l || l.arquivadoEm) return null;
  if (!l.publicado && !podeGerir) return null;
  return detalhe(l);
}

export async function maisDoSetor(setor: string, excetoId: string, limite = 6): Promise<CartaoVideo[]> {
  return (await videosPublicados({ setor })).filter((v) => v.id !== excetoId).slice(0, limite);
}

export async function videosParaGestao(situacao?: "rascunho" | "publicado" | "arquivado"): Promise<LinhaGestao[]> {
  const where =
    situacao === "arquivado"
      ? { arquivadoEm: { not: null } }
      : situacao === "publicado"
        ? { arquivadoEm: null, publicado: true }
        : situacao === "rascunho"
          ? { arquivadoEm: null, publicado: false }
          : { arquivadoEm: null };
  const linhas = (await prisma.videoTreinamento.findMany({ where, select: SELECT })).sort(porOrdem);

  // Primeiro/último olham só os não arquivados do setor — a mesma lista de `moverVideo`.
  const ativosPorSetor = new Map<string, string[]>();
  if (situacao !== "arquivado") {
    const ativos = (await prisma.videoTreinamento.findMany({ where: { arquivadoEm: null }, select: SELECT })).sort(porOrdem);
    for (const a of ativos) ativosPorSetor.set(a.setor, [...(ativosPorSetor.get(a.setor) ?? []), a.id]);
  }

  return linhas.map((l) => {
    const doSetor = ativosPorSetor.get(l.setor) ?? [];
    return {
      ...detalhe(l),
      arquivado: l.arquivadoEm !== null,
      ordem: l.ordem,
      versao: l.versao,
      disciplinaCatalogoId: l.disciplinaCatalogoId,
      atualizadoEm: l.updatedAt,
      primeiroDoSetor: doSetor[0] === l.id,
      ultimoDoSetor: doSetor.at(-1) === l.id,
    };
  });
}

/** Vídeos publicados por setor, para o índice dos Guias. */
export async function contagemPorSetor(): Promise<Record<string, number>> {
  const grupos = await prisma.videoTreinamento.groupBy({
    by: ["setor"],
    where: { publicado: true, arquivadoEm: null },
    _count: { _all: true },
  });
  return Object.fromEntries(grupos.map((g) => [g.setor, g._count._all]));
}

export async function disciplinasComVideo(): Promise<{ id: string; nome: string }[]> {
  return prisma.disciplinaCatalogo.findMany({
    where: { videosTreinamento: { some: { publicado: true, arquivadoEm: null } } },
    select: { id: true, nome: true },
    orderBy: [{ ordem: "asc" }, { nome: "asc" }],
  });
}

export async function opcoesDeDisciplina(): Promise<{ id: string; nome: string }[]> {
  return prisma.disciplinaCatalogo.findMany({ where: { ativo: true }, select: { id: true, nome: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }] });
}

export async function podeGerirTreinamentos(user: SessionUser): Promise<boolean> {
  return user.tipo === "interno" && (await can(user, "treinamentos", "gerir"));
}
