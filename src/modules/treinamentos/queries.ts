import "server-only";

import { usuariosComAlguma } from "@/lib/permissao-efetiva";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";

import { curvaDeAbandono, faixasDoVideo, percentualVisto } from "./blocos";
import { casaBusca } from "./busca";
import type { Capitulo } from "./capitulos";
import { capitulosDoBanco } from "./capitulos-banco";
import {
  alcanceDoEngajamento,
  desdeDoPeriodo,
  resumoDoVideo,
  resumoPorPessoa,
  type Alcance,
  type LinhaPessoa,
  type Periodo,
  type Pessoa,
  type ResumoVideo,
} from "./engajamento";
import { chavesDoPublico, chavesForaDoCatalogo, ondeLeitorVe, restritoParaTela, type Leitor } from "./restricao";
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
  /** Permissões do vídeo restrito, só para quem gere (selo "Restrito"); para os demais, sempre vazio. */
  restrito: string[];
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
  /** Já tem engajamento registrado: não sai de vez nem troca de link (E2). */
  temVisualizacao: boolean;
  /** Quem pode ver (vazio = todo interno) e as chaves que saíram do catálogo (aviso D9). */
  permissoes: string[];
  foraDoCatalogo: string[];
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
  permissoes: true,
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
  permissoes: string[];
  createdAt: Date;
  updatedAt: Date;
};

function detalhe(l: Linha, leitor: Leitor): VideoDetalhe {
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
    restrito: restritoParaTela(l.permissoes, leitor),
  };
}

function cartao(l: Linha, leitor: Leitor): CartaoVideo {
  const d = detalhe(l, leitor);
  return {
    id: d.id,
    youtubeId: d.youtubeId,
    titulo: d.titulo,
    setor: d.setor,
    disciplina: d.disciplina,
    duracaoSeg: d.duracaoSeg,
    totalCapitulos: d.totalCapitulos,
    publicado: d.publicado,
    restrito: d.restrito,
  };
}

/** Ordem de exibição: setor na ordem dos Guias, depois a ordem manual, depois a data de cadastro. */
function porOrdem(a: Linha, b: Linha): number {
  return ordemDoSetor(a.setor) - ordemDoSetor(b.setor) || a.ordem - b.ordem || a.createdAt.getTime() - b.createdAt.getTime();
}

// Toda leitura de vídeo recebe o leitor (`leitor.ts`) e filtra no `where`: o vídeo restrito nunca sai do servidor para
// quem não pode vê-lo — nem pela busca em memória, que roda depois (spec 2026-12-01, Antiobjetivos).

export async function videosPublicados(f: { setor?: string; disciplinaId?: string; q?: string }, leitor: Leitor): Promise<CartaoVideo[]> {
  const linhas = await prisma.videoTreinamento.findMany({
    where: {
      publicado: true,
      arquivadoEm: null,
      ...(f.setor ? { setor: f.setor } : {}),
      ...(f.disciplinaId ? { disciplinaCatalogoId: f.disciplinaId } : {}),
      ...ondeLeitorVe(leitor),
    },
    select: SELECT,
  });
  return linhas
    .filter((l) => !f.q || casaBusca({ titulo: l.titulo, descricao: l.descricao, capitulos: capitulosDoBanco(l.capitulos) }, f.q))
    .sort(porOrdem)
    .map((l) => cartao(l, leitor));
}

/** Rascunho só para quem gerencia; arquivado para ninguém (spec D7); restrito = a mesma resposta (D5). */
export async function videoParaAssistir(id: string, leitor: Leitor): Promise<VideoDetalhe | null> {
  const l = await prisma.videoTreinamento.findFirst({ where: { id, ...ondeLeitorVe(leitor) }, select: SELECT });
  if (!l || l.arquivadoEm) return null;
  if (!l.publicado && leitor !== "tudo") return null;
  return detalhe(l, leitor);
}

export async function maisDoSetor(setor: string, excetoId: string, leitor: Leitor, limite = 6): Promise<CartaoVideo[]> {
  return (await videosPublicados({ setor }, leitor)).filter((v) => v.id !== excetoId).slice(0, limite);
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

  const comVisualizacao = new Set(
    (await prisma.visualizacaoTreinamento.groupBy({ by: ["videoId"], where: { videoId: { in: linhas.map((l) => l.id) }, blocosVistos: { gt: 0 } } })).map((g) => g.videoId),
  );

  return linhas.map((l) => {
    const doSetor = ativosPorSetor.get(l.setor) ?? [];
    return {
      ...detalhe(l, "tudo"),
      permissoes: l.permissoes,
      foraDoCatalogo: chavesForaDoCatalogo(l.permissoes),
      arquivado: l.arquivadoEm !== null,
      ordem: l.ordem,
      versao: l.versao,
      disciplinaCatalogoId: l.disciplinaCatalogoId,
      atualizadoEm: l.updatedAt,
      primeiroDoSetor: doSetor[0] === l.id,
      ultimoDoSetor: doSetor.at(-1) === l.id,
      temVisualizacao: comVisualizacao.has(l.id),
    };
  });
}

/** Vídeos publicados por setor, para o índice dos Guias. */
export async function contagemPorSetor(leitor: Leitor): Promise<Record<string, number>> {
  const grupos = await prisma.videoTreinamento.groupBy({
    by: ["setor"],
    where: { publicado: true, arquivadoEm: null, ...ondeLeitorVe(leitor) },
    _count: { _all: true },
  });
  return Object.fromEntries(grupos.map((g) => [g.setor, g._count._all]));
}

export async function disciplinasComVideo(leitor: Leitor): Promise<{ id: string; nome: string }[]> {
  return prisma.disciplinaCatalogo.findMany({
    where: { videosTreinamento: { some: { publicado: true, arquivadoEm: null, ...ondeLeitorVe(leitor) } } },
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

// ── Engajamento (E2) ──────────────────────────────────────────────────────────────────────────────
// O alcance (todos × equipe) entra no `where` de toda leitura: pessoa fora dele nunca sai do servidor (D4).

export async function alcanceDoUsuario(user: SessionUser): Promise<Alcance | null> {
  const liderados = await prisma.liderancaPessoa.findMany({
    where: { liderId: user.id, fim: null, liderado: { ativo: true } },
    select: { userId: true },
  });
  return alcanceDoEngajamento({
    podeGerir: await podeGerirTreinamentos(user),
    gereRh: user.gereRh === true,
    lideradosAtivos: liderados.map((l) => l.userId),
  });
}

/** Quem deveria assistir (D5): internos ativos, ou os liderados ativos. */
export async function publicoDoAlcance(alcance: Alcance): Promise<Pessoa[]> {
  const pessoas = await prisma.user.findMany({
    where: { tipo: "interno", ativo: true, ...(alcance.tipo === "equipe" ? { id: { in: alcance.userIds } } : {}) },
    select: { id: true, name: true },
  });
  return pessoas.map((p) => ({ userId: p.id, nome: p.name }));
}

/** Público de um vídeo: o do alcance, e no vídeo restrito só quem pode vê-lo HOJE (quem não pode não "nunca abriu"). */
async function publicoDoVideo(alcance: Alcance, permissoes: string[]): Promise<Pessoa[]> {
  const publico = await publicoDoAlcance(alcance);
  const chaves = chavesDoPublico(permissoes);
  if (chaves === "todos") return publico;
  // Só chaves que saíram do catálogo: ninguém (usuariosComAlguma com lista vazia devolveria todos).
  if (chaves.length === 0) return [];
  const podem = await usuariosComAlguma(publico.map((p) => p.userId), chaves);
  return publico.filter((p) => podem.has(p.userId));
}

function ondeVisualizacao(alcance: Alcance, periodo: Periodo) {
  const desde = desdeDoPeriodo(periodo, new Date());
  return {
    blocosVistos: { gt: 0 },
    ...(alcance.tipo === "equipe" ? { userId: { in: alcance.userIds } } : {}),
    ...(desde ? { ultimaVezEm: { gte: desde } } : {}),
  };
}

export type LinhaEngajamentoVideo = {
  videoId: string;
  titulo: string;
  setor: string;
  arquivado: boolean;
  abriram: number;
  concluiram: number;
  mediaVista: number | null;
  /** Selo "Restrito", só para quem gere (vazio para os demais). */
  restrito: string[];
};

// Restrição (spec 2026-12-01, D7): quem lê o relatório só vê os vídeos que ELE pode ver; o público de um vídeo restrito
// é quem pode vê-lo hoje; as visualizações gravadas continuam contando (histórico).

export async function engajamentoPorVideo(alcance: Alcance, periodo: Periodo, leitor: Leitor, setor?: string): Promise<LinhaEngajamentoVideo[]> {
  const linhas = await prisma.visualizacaoTreinamento.findMany({
    where: ondeVisualizacao(alcance, periodo),
    select: { videoId: true, blocosVistos: true, totalBlocos: true, concluidoEm: true },
  });
  const comLinha = [...new Set(linhas.map((l) => l.videoId))];
  const videos = await prisma.videoTreinamento.findMany({
    where: {
      AND: [{ OR: [{ publicado: true, arquivadoEm: null }, { id: { in: comLinha } }] }, ondeLeitorVe(leitor)],
      ...(setor ? { setor } : {}),
    },
    select: { id: true, titulo: true, setor: true, arquivadoEm: true, permissoes: true },
  });
  return videos
    .map((v) => {
      const dele = linhas.filter((l) => l.videoId === v.id);
      const percentuais = dele.map((l) => percentualVisto(l.blocosVistos, l.totalBlocos));
      return {
        videoId: v.id,
        titulo: v.titulo,
        setor: v.setor,
        arquivado: v.arquivadoEm !== null,
        abriram: dele.length,
        concluiram: dele.filter((l) => l.concluidoEm !== null).length,
        mediaVista: dele.length > 0 ? Math.round(percentuais.reduce((a, b) => a + b, 0) / dele.length) : null,
        restrito: restritoParaTela(v.permissoes, leitor),
      };
    })
    .sort((a, b) => b.abriram - a.abriram || a.titulo.localeCompare(b.titulo, "pt-BR"));
}

export type EngajamentoDoVideo = {
  /** `permissoes`: as do vídeo restrito, só para quem gere (linha "Público: …"); vazia para os demais. */
  video: { id: string; titulo: string; arquivado: boolean; duracaoSeg: number | null; capitulos: Capitulo[]; permissoes: string[] };
  resumo: ResumoVideo;
  curva: { rotulo: string; percentual: number }[];
};

export async function engajamentoDoVideo(videoId: string, alcance: Alcance, periodo: Periodo, leitor: Leitor): Promise<EngajamentoDoVideo | null> {
  const v = await prisma.videoTreinamento.findFirst({
    where: { id: videoId, ...ondeLeitorVe(leitor) },
    select: { id: true, titulo: true, arquivadoEm: true, duracaoSeg: true, capitulos: true, publicado: true, permissoes: true },
  });
  if (!v) return null;
  // Rascunho/arquivado só existe no relatório se alguém do alcance já abriu, em qualquer período.
  if (!v.publicado && (await prisma.visualizacaoTreinamento.count({ where: { videoId, ...ondeVisualizacao(alcance, "tudo") } })) === 0) return null;
  const linhas = await prisma.visualizacaoTreinamento.findMany({
    where: { videoId, ...ondeVisualizacao(alcance, periodo) },
    select: { userId: true, blocos: true, totalBlocos: true, blocosVistos: true, concluidoEm: true, ultimaVezEm: true, user: { select: { name: true } } },
  });
  const capitulos = capitulosDoBanco(v.capitulos);
  const resumo = resumoDoVideo(
    linhas.map((l) => ({
      userId: l.userId,
      nome: l.user.name,
      percentual: percentualVisto(l.blocosVistos, l.totalBlocos),
      concluido: l.concluidoEm !== null,
      ultimaVezEm: l.ultimaVezEm,
    })),
    await publicoDoVideo(alcance, v.permissoes),
    periodo === "tudo",
  );
  const curva = v.duracaoSeg
    ? curvaDeAbandono(
        linhas.map((l) => ({ blocos: new Uint8Array(l.blocos), totalBlocos: l.totalBlocos })),
        faixasDoVideo(v.duracaoSeg, capitulos),
        v.duracaoSeg,
      )
    : [];
  return {
    video: { id: v.id, titulo: v.titulo, arquivado: v.arquivadoEm !== null, duracaoSeg: v.duracaoSeg, capitulos, permissoes: restritoParaTela(v.permissoes, leitor) },
    resumo,
    curva,
  };
}

export async function engajamentoPorPessoa(alcance: Alcance, periodo: Periodo): Promise<LinhaPessoa[]> {
  const linhas = await prisma.visualizacaoTreinamento.findMany({
    where: ondeVisualizacao(alcance, periodo),
    select: { userId: true, concluidoEm: true, ultimaVezEm: true },
  });
  const porPessoa = resumoPorPessoa(
    linhas.map((l) => ({ userId: l.userId, concluido: l.concluidoEm !== null, ultimaVezEm: l.ultimaVezEm })),
    await publicoDoAlcance(alcance),
  );
  if (periodo === "tudo") return porPessoa;
  // Com período, "última vez" continua sendo a real: quem viu antes do período não vira "nunca" (D6).
  const ultimas = await prisma.visualizacaoTreinamento.groupBy({
    by: ["userId"],
    where: ondeVisualizacao(alcance, "tudo"),
    _max: { ultimaVezEm: true },
  });
  const ultimaDe = new Map(ultimas.map((u) => [u.userId, u._max.ultimaVezEm]));
  return porPessoa.map((p) => ({ ...p, ultimaVezEm: ultimaDe.get(p.userId) ?? null }));
}

export type VideoDaPessoa = {
  videoId: string;
  titulo: string;
  setor: string;
  arquivado: boolean;
  /** Publicado e não arquivado: a equipe consegue abrir. */
  disponivel: boolean;
  percentual: number;
  concluido: boolean;
  ultimaVezEm: Date;
};

/** Só os vídeos que QUEM LÊ pode ver: o líder sem a permissão não vê o título do vídeo restrito do liderado (D7). */
export async function engajamentoDaPessoa(userId: string, alcance: Alcance, leitor: Leitor): Promise<{ nome: string; videos: VideoDaPessoa[] } | null> {
  if (alcance.tipo === "equipe" && !alcance.userIds.includes(userId)) return null;
  const pessoa = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, tipo: true } });
  if (!pessoa || pessoa.tipo !== "interno") return null;
  const linhas = await prisma.visualizacaoTreinamento.findMany({
    where: { userId, blocosVistos: { gt: 0 }, video: ondeLeitorVe(leitor) },
    select: {
      blocosVistos: true,
      totalBlocos: true,
      concluidoEm: true,
      ultimaVezEm: true,
      video: { select: { id: true, titulo: true, setor: true, arquivadoEm: true, publicado: true } },
    },
    orderBy: { ultimaVezEm: "desc" },
  });
  return {
    nome: pessoa.name,
    videos: linhas.map((l) => ({
      videoId: l.video.id,
      titulo: l.video.titulo,
      setor: l.video.setor,
      arquivado: l.video.arquivadoEm !== null,
      disponivel: l.video.publicado && l.video.arquivadoEm === null,
      percentual: percentualVisto(l.blocosVistos, l.totalBlocos),
      concluido: l.concluidoEm !== null,
      ultimaVezEm: l.ultimaVezEm,
    })),
  };
}

/** Progresso da própria pessoa, para os selos da lista e da página do vídeo. */
export async function meuProgresso(userId: string): Promise<Record<string, { percentual: number; concluido: boolean }>> {
  const linhas = await prisma.visualizacaoTreinamento.findMany({
    where: { userId, blocosVistos: { gt: 0 } },
    select: { videoId: true, blocosVistos: true, totalBlocos: true, concluidoEm: true },
  });
  return Object.fromEntries(
    linhas.map((l) => [l.videoId, { percentual: percentualVisto(l.blocosVistos, l.totalBlocos), concluido: l.concluidoEm !== null }]),
  );
}
