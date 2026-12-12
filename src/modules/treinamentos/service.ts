import { randomUUID } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import type { SessionUser } from "@/lib/session";
import { Prisma } from "@/generated/prisma/client";

import {
  MOTIVO_ARQUIVADO_NAO_PUBLICA,
  MOTIVO_EXCLUIR_COM_VISUALIZACAO,
  MOTIVO_LINK_COM_VISUALIZACAO,
  MOTIVO_EXCLUIR_SO_ARQUIVADO,
  MOTIVO_JA_PRIMEIRO,
  MOTIVO_JA_ULTIMO,
} from "./acoes";
import { concluiu, contarBlocos, duracaoPlausivel, juntarBlocos, reescalarBlocos, totalDeBlocos } from "./blocos";
import { lerCapitulos, type Capitulo } from "./capitulos";
import { capitulosDoBanco } from "./capitulos-banco";
import { chavesDoLeitor } from "./leitor";
import { chavesForaDoCatalogo, motivoPermissaoInexistente, normalizarPermissoes, podeVerVideo } from "./restricao";
import type { EdicaoVideo, NovoVideo } from "./schemas";
import { extrairIdDoYoutube, linkNoYoutube, MOTIVO_LINK_INVALIDO } from "./youtube";

/**
 * Regras de escrita do catálogo de Treinamentos, compartilhadas pelas actions e pelo smoke (sem Next/HTTP).
 * A permissão (`treinamentos:gerir`) é do `defineAction`; aqui ficam as regras de estado.
 */

export const AVISO_SEM_INCORPORACAO =
  "Este vídeo não permite incorporação ou é privado. No YouTube Studio, deixe-o não listado e ative Permitir incorporação.";
export const AVISO_NAO_ENCONTRADO = "Vídeo não encontrado no YouTube. Confira o link.";
export const AVISO_SEM_RESPOSTA = "Não foi possível consultar o YouTube agora. Preencha o título à mão.";
export const AVISO_JA_NO_CATALOGO = "Este vídeo já está no catálogo.";

export const MOTIVO_JA_NO_CATALOGO = "Este vídeo já está no catálogo.";
export const MOTIVO_EDITADO_POR_OUTRA_PESSOA = "Outra pessoa editou este vídeo. Recarregue a página.";
export const MOTIVO_VIDEO_INEXISTENTE = "Vídeo não encontrado.";
export const MOTIVO_LISTA_MUDOU = "A lista mudou enquanto você mexia. Recarregue a página.";
export const MOTIVO_DISCIPLINA_INEXISTENTE = "Disciplina não encontrada.";

export type PreviaYoutube = { youtubeId: string; titulo: string | null; aviso: string | null; existenteId: string | null };

async function videoComYoutubeId(youtubeId: string): Promise<string | null> {
  const v = await prisma.videoTreinamento.findUnique({ where: { youtubeId }, select: { id: true } });
  return v?.id ?? null;
}

/**
 * Prévia do cadastro: o ID do link e o título pelo oEmbed público do YouTube (sem chave de API). A consulta leva só
 * o link do vídeo. Falha do YouTube vira aviso, nunca bloqueia: quem gerencia confere na prévia do player.
 */
export async function previaDoYoutube(
  link: string,
  buscar: typeof fetch = fetch,
  acharExistente: (youtubeId: string) => Promise<string | null> = videoComYoutubeId,
): Promise<PreviaYoutube> {
  const youtubeId = extrairIdDoYoutube(link);
  if (!youtubeId) throw new ActionError(MOTIVO_LINK_INVALIDO, { link: MOTIVO_LINK_INVALIDO });

  let titulo: string | null = null;
  let aviso: string | null = null;
  try {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(linkNoYoutube(youtubeId))}&format=json`;
    const r = await buscar(url, { signal: AbortSignal.timeout(5000) });
    if (r.ok) {
      const corpo = (await r.json()) as { title?: unknown };
      titulo = typeof corpo.title === "string" && corpo.title.trim() ? corpo.title.trim() : null;
    } else if (r.status === 401 || r.status === 403) aviso = AVISO_SEM_INCORPORACAO;
    else if (r.status === 404) aviso = AVISO_NAO_ENCONTRADO;
    else aviso = AVISO_SEM_RESPOSTA;
  } catch {
    aviso = AVISO_SEM_RESPOSTA;
  }

  const existenteId = await acharExistente(youtubeId);
  if (existenteId) aviso = AVISO_JA_NO_CATALOGO;
  return { youtubeId, titulo, aviso, existenteId };
}

// ── Escrita ───────────────────────────────────────────────────────────────────────────────────────

function capitulosOuErro(texto: string, duracaoSeg: number | null): Capitulo[] | null {
  const r = lerCapitulos(texto, duracaoSeg);
  if (!r.ok) throw new ActionError(r.erro, { capitulosTexto: r.erro });
  return r.capitulos.length > 0 ? r.capitulos : null;
}

/** `atual`: a disciplina que o vídeo já tem continua valendo mesmo depois de arquivada no catálogo. */
async function exigirDisciplina(id: string | null, atual: string | null = null): Promise<void> {
  if (!id || id === atual) return;
  const d = await prisma.disciplinaCatalogo.findFirst({ where: { id, ativo: true }, select: { id: true } });
  if (!d) throw new ActionError(MOTIVO_DISCIPLINA_INEXISTENTE, { disciplinaCatalogoId: MOTIVO_DISCIPLINA_INEXISTENTE });
}

/** D9 da restrição: chave que saiu do catálogo não libera ninguém, então não se grava. Publicar/arquivar não olham. */
function permissoesOuErro(lista: readonly string[]): string[] {
  const fora = chavesForaDoCatalogo(lista);
  if (fora.length > 0) throw new ActionError(motivoPermissaoInexistente(fora[0]), { permissoes: motivoPermissaoInexistente(fora[0]) });
  return normalizarPermissoes(lista);
}

async function proximaOrdem(setor: string): Promise<number> {
  const r = await prisma.videoTreinamento.aggregate({ where: { setor }, _max: { ordem: true } });
  return (r._max.ordem ?? -1) + 1;
}

async function comYoutubeUnico<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw new ActionError(MOTIVO_JA_NO_CATALOGO, { link: MOTIVO_JA_NO_CATALOGO });
    throw e;
  }
}

export async function criarVideo(user: SessionUser, i: NovoVideo): Promise<{ id: string }> {
  const capitulos = capitulosOuErro(i.capitulosTexto, i.duracaoSeg);
  const permissoes = permissoesOuErro(i.permissoes);
  await exigirDisciplina(i.disciplinaCatalogoId);
  const ordem = await proximaOrdem(i.setor);
  return comYoutubeUnico(() =>
    prisma.videoTreinamento.create({
      data: {
        youtubeId: i.youtubeId,
        titulo: i.titulo,
        descricao: i.descricao,
        setor: i.setor,
        disciplinaCatalogoId: i.disciplinaCatalogoId,
        duracaoSeg: i.duracaoSeg,
        capitulos: capitulos ?? undefined,
        permissoes,
        ordem,
        publicado: i.publicar,
        publicadoEm: i.publicar ? new Date() : null,
        criadoPorId: user.id,
      },
      select: { id: true },
    }),
  );
}

export async function editarVideo(_user: SessionUser, i: EdicaoVideo): Promise<void> {
  const capitulos = capitulosOuErro(i.capitulosTexto, i.duracaoSeg);
  const permissoes = permissoesOuErro(i.permissoes);
  const atual = await prisma.videoTreinamento.findUnique({ where: { id: i.id }, select: { setor: true, disciplinaCatalogoId: true, youtubeId: true, duracaoSeg: true } });
  if (!atual) throw new ActionError(MOTIVO_VIDEO_INEXISTENTE);
  // D7a: com engajamento registrado, os blocos descrevem ESTE vídeo; trocar o link mudaria o filme.
  if (atual.youtubeId !== i.youtubeId && (await temVisualizacao(i.id))) {
    throw new ActionError(MOTIVO_LINK_COM_VISUALIZACAO, { link: MOTIVO_LINK_COM_VISUALIZACAO });
  }
  await exigirDisciplina(i.disciplinaCatalogoId, atual.disciplinaCatalogoId);
  const ordem = atual.setor !== i.setor ? await proximaOrdem(i.setor) : undefined;

  const r = await comYoutubeUnico(() =>
    prisma.videoTreinamento.updateMany({
      where: { id: i.id, versao: i.versao },
      data: {
        youtubeId: i.youtubeId,
        titulo: i.titulo,
        descricao: i.descricao,
        setor: i.setor,
        disciplinaCatalogoId: i.disciplinaCatalogoId,
        duracaoSeg: i.duracaoSeg,
        capitulos: capitulos ?? Prisma.DbNull,
        permissoes,
        ...(ordem !== undefined ? { ordem } : {}),
        versao: { increment: 1 },
      },
    }),
  );
  if (r.count === 0) await motivoDeNenhumaLinha(i.id, MOTIVO_EDITADO_POR_OUTRA_PESSOA);
  // E2: duração corrigida leva o engajamento junto (cada linha na mesma proporção, no novo total).
  if (i.duracaoSeg && atual.duracaoSeg !== i.duracaoSeg) await reescalarVisualizacoes(i.id, i.duracaoSeg);
}

async function motivoDeNenhumaLinha(id: string, motivoSeExiste: string): Promise<never> {
  const existe = await prisma.videoTreinamento.findUnique({ where: { id }, select: { id: true } });
  throw new ActionError(existe ? motivoSeExiste : MOTIVO_VIDEO_INEXISTENTE);
}

export async function publicarVideo(id: string): Promise<void> {
  const r = await prisma.videoTreinamento.updateMany({
    where: { id, arquivadoEm: null, publicado: false },
    data: { publicado: true, publicadoEm: new Date() },
  });
  if (r.count === 1) return;
  const v = await prisma.videoTreinamento.findUnique({ where: { id }, select: { arquivadoEm: true } });
  if (!v) throw new ActionError(MOTIVO_VIDEO_INEXISTENTE);
  if (v.arquivadoEm) throw new ActionError(MOTIVO_ARQUIVADO_NAO_PUBLICA);
  // Já publicado: sem efeito.
}

export async function despublicarVideo(id: string): Promise<void> {
  const r = await prisma.videoTreinamento.updateMany({ where: { id, publicado: true }, data: { publicado: false } });
  if (r.count === 0) await existeOuErro(id);
}

export async function arquivarVideo(id: string): Promise<void> {
  const r = await prisma.videoTreinamento.updateMany({
    where: { id, arquivadoEm: null },
    data: { arquivadoEm: new Date(), publicado: false },
  });
  if (r.count === 0) await existeOuErro(id);
}

export async function desarquivarVideo(id: string): Promise<void> {
  const v = await prisma.videoTreinamento.findUnique({ where: { id }, select: { setor: true, arquivadoEm: true } });
  if (!v) throw new ActionError(MOTIVO_VIDEO_INEXISTENTE);
  if (!v.arquivadoEm) return;
  const ordem = await proximaOrdem(v.setor);
  await prisma.videoTreinamento.updateMany({ where: { id, arquivadoEm: { not: null } }, data: { arquivadoEm: null, ordem } });
}

export async function excluirVideo(id: string): Promise<void> {
  // D7: o engajamento não some por uma exclusão; a FK Restrict é a rede.
  if (await temVisualizacao(id)) throw new ActionError(MOTIVO_EXCLUIR_COM_VISUALIZACAO);
  // Linhas sem bloco (anteriores a esta regra) não são engajamento e não podem segurar a exclusão.
  await prisma.visualizacaoTreinamento.deleteMany({ where: { videoId: id, blocosVistos: 0, video: { arquivadoEm: { not: null } } } });
  const r = await prisma.videoTreinamento.deleteMany({ where: { id, arquivadoEm: { not: null } } });
  if (r.count === 0) await motivoDeNenhumaLinha(id, MOTIVO_EXCLUIR_SO_ARQUIVADO);
}

async function existeOuErro(id: string): Promise<void> {
  const v = await prisma.videoTreinamento.findUnique({ where: { id }, select: { id: true } });
  if (!v) throw new ActionError(MOTIVO_VIDEO_INEXISTENTE);
}

/** Troca o vídeo de lugar com o vizinho do mesmo setor (só não arquivados). Trava por setor contra dois cliques. */
export async function moverVideo(id: string, direcao: "subir" | "descer"): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const v = await tx.videoTreinamento.findUnique({ where: { id }, select: { setor: true, arquivadoEm: true } });
    if (!v || v.arquivadoEm) throw new ActionError(MOTIVO_VIDEO_INEXISTENTE);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"treinamentos:ordem:" + v.setor}))`;

    const lista = await tx.videoTreinamento.findMany({
      where: { setor: v.setor, arquivadoEm: null },
      orderBy: [{ ordem: "asc" }, { createdAt: "asc" }],
      select: { id: true, ordem: true },
    });
    const i = lista.findIndex((x) => x.id === id);
    // Arquivado ou trocado de setor por outra pessoa entre a leitura e a trava.
    if (i === -1) throw new ActionError(MOTIVO_LISTA_MUDOU);
    const j = direcao === "subir" ? i - 1 : i + 1;
    if (j < 0) throw new ActionError(MOTIVO_JA_PRIMEIRO);
    if (j >= lista.length) throw new ActionError(MOTIVO_JA_ULTIMO);

    const nova = [...lista];
    [nova[i], nova[j]] = [nova[j], nova[i]];
    for (let k = 0; k < nova.length; k++) {
      if (nova[k].ordem !== k) await tx.videoTreinamento.update({ where: { id: nova[k].id }, data: { ordem: k } });
    }
  });
}

// ── Engajamento (E2) ──────────────────────────────────────────────────────────────────────────────

async function temVisualizacao(videoId: string): Promise<boolean> {
  return (await prisma.visualizacaoTreinamento.count({ where: { videoId, blocosVistos: { gt: 0 } } })) > 0;
}

/**
 * Junta os blocos de 5 s que o player tocou (OR) na linha da pessoa. Só vídeo publicado e não arquivado (D7b). Recusa
 * calada (`registrado: false`): a tela nunca mostra erro de gravação. Duas abas ao mesmo tempo somam: a linha é criada
 * sem conflito e travada antes de juntar.
 */
export async function registrarVisualizacao(
  user: SessionUser,
  i: { videoId: string; blocos: number[]; duracaoSeg: number | null },
): Promise<{ registrado: boolean }> {
  if (i.blocos.length === 0) return { registrado: false };
  const video = await prisma.videoTreinamento.findUnique({
    where: { id: i.videoId },
    select: { publicado: true, arquivadoEm: true, duracaoSeg: true, capitulos: true, permissoes: true },
  });
  if (!video || !video.publicado || video.arquivadoEm) return { registrado: false };
  // D6 da restrição: quem não pode ver o vídeo não registra (recusa calada, como rascunho e arquivado).
  if (video.permissoes.length > 0 && !podeVerVideo(video.permissoes, await chavesDoLeitor(user))) return { registrado: false };

  let duracao = video.duracaoSeg;
  if (duracao === null) {
    // O catálogo é de todos: só aprende uma duração plausível, e quem chega primeiro vale (relida depois de gravar).
    if (i.duracaoSeg === null || !duracaoPlausivel(i.duracaoSeg, capitulosDoBanco(video.capitulos))) return { registrado: false };
    await prisma.videoTreinamento.updateMany({ where: { id: i.videoId, duracaoSeg: null }, data: { duracaoSeg: i.duracaoSeg } });
    duracao = (await prisma.videoTreinamento.findUnique({ where: { id: i.videoId }, select: { duracaoSeg: true } }))?.duracaoSeg ?? null;
    if (!duracao) return { registrado: false };
  }
  const total = totalDeBlocos(duracao);
  // Nenhum bloco dentro do vídeo: nada a gravar (uma linha vazia travaria excluir e trocar o link).
  if (!i.blocos.some((b) => Number.isInteger(b) && b >= 0 && b < total)) return { registrado: false };

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      INSERT INTO "visualizacao_treinamento" ("id", "userId", "videoId", "blocos", "totalBlocos", "blocosVistos", "ultimaVezEm")
      VALUES (${randomUUID()}, ${user.id}, ${i.videoId}, ${new Uint8Array()}, ${total}, 0, now())
      ON CONFLICT ("userId", "videoId") DO NOTHING`;
    const [linha] = await tx.$queryRaw<{ id: string; blocos: Uint8Array; totalBlocos: number; concluidoEm: Date | null }[]>`
      SELECT "id", "blocos", "totalBlocos", "concluidoEm" FROM "visualizacao_treinamento"
      WHERE "userId" = ${user.id} AND "videoId" = ${i.videoId} FOR UPDATE`;
    // Linha gravada com outra duração: leva para o total atual antes de juntar.
    const base = linha.totalBlocos === total ? new Uint8Array(linha.blocos) : reescalarBlocos(new Uint8Array(linha.blocos), linha.totalBlocos, total);
    const blocos = juntarBlocos(base, i.blocos, total);
    const vistos = contarBlocos(blocos, total);
    await tx.visualizacaoTreinamento.update({
      where: { id: linha.id },
      data: {
        blocos,
        totalBlocos: total,
        blocosVistos: vistos,
        ultimaVezEm: new Date(),
        ...(linha.concluidoEm === null && concluiu(vistos, total) ? { concluidoEm: new Date() } : {}),
      },
    });
  });
  return { registrado: true };
}

/** Duração do vídeo mudou: reescala cada linha para o novo total, numa transação com as linhas travadas. */
async function reescalarVisualizacoes(videoId: string, duracaoSeg: number): Promise<void> {
  const total = totalDeBlocos(duracaoSeg);
  await prisma.$transaction(async (tx) => {
    const linhas = await tx.$queryRaw<{ id: string; blocos: Uint8Array; totalBlocos: number; concluidoEm: Date | null }[]>`
      SELECT "id", "blocos", "totalBlocos", "concluidoEm" FROM "visualizacao_treinamento" WHERE "videoId" = ${videoId} FOR UPDATE`;
    for (const l of linhas) {
      if (l.totalBlocos === total) continue;
      const blocos = reescalarBlocos(new Uint8Array(l.blocos), l.totalBlocos, total);
      const vistos = contarBlocos(blocos, total);
      await tx.visualizacaoTreinamento.update({
        where: { id: l.id },
        data: { blocos, totalBlocos: total, blocosVistos: vistos, ...(l.concluidoEm === null && concluiu(vistos, total) ? { concluidoEm: new Date() } : {}) },
      });
    }
  });
}
