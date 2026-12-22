import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/with-action";
import { gravarEventoNoTx } from "@/modules/uploads/historico/service";
import { conferirCarimbo, MOTIVO_CARIMBO_ILEGIVEL } from "./carimbo";
import { contextoDoNome, type CarimboDoEnvio } from "./envio-analise";
import { mensagemDosProblemas, problemasDoEnvio } from "./envio-regras";
import type { EstadoRevisao } from "./estados";
import { motivoParaNaoReemitir, trocasDaReemissao, type ArquivoReemissao, type SituacaoReemissao, type TrocaReemissao } from "./reemissao";
import { MOTIVO_MUDOU } from "./transicoes";

/**
 * Escritor único da reemissão de revisão publicada (spec 2026-12-22). A regra estrutural é pura
 * (`reemissao.ts`); aqui ficam a leitura, as conferências do envio (nome, arquivo idêntico, carimbo) e a
 * transação que move os arquivos da R(n+1) para a R(n) como versão nova e apaga a R(n+1).
 *
 * Leituras PLANAS (um model por consulta, uma por vez): dentro de transação não há `select` aninhado de
 * relação nem `Promise.all` (gotchas do projeto).
 */

type Tx = Prisma.TransactionClient;
type Db = Tx | typeof prisma;

function extensao(nome: string): string {
  const i = nome.lastIndexOf(".");
  return i > 0 ? nome.slice(i + 1).toLowerCase() : "";
}

type RevisaoLida = { id: string; numero: number; estado: EstadoRevisao; ultimaVersao: number; documentoId: string };

export type SituacaoLida = SituacaoReemissao & {
  ids: { aberta: string; anterior: string | null };
  aberta_: RevisaoLida;
  anterior_: RevisaoLida | null;
  documento: { id: string; disciplinaId: string; projetoId: string; nome: string };
  /** Autores dos arquivos vigentes da R(n+1). */
  autores: string[];
};

async function arquivosVigentes(db: Db, revisaoId: string): Promise<(ArquivoReemissao & { autorId: string; createdAt: Date })[]> {
  const uploads = await db.upload.findMany({
    where: { revisaoId, excluidoEm: null, substituidoPorId: null },
    select: { id: true, nomeArquivo: true, hashSha256: true, revisaoObs: true, autorId: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  return uploads.map((u) => ({
    id: u.id,
    nome: u.nomeArquivo,
    ext: extensao(u.nomeArquivo),
    hash: u.hashSha256,
    ajusteSolicitado: u.revisaoObs !== null,
    autorId: u.autorId,
    createdAt: u.createdAt,
  }));
}

/** O que a regra pura precisa, lido do banco (fora ou dentro da transação). */
export async function situacaoDaReemissao(db: Db, revisaoAbertaId: string): Promise<SituacaoLida> {
  const sel = { id: true, numero: true, estado: true, ultimaVersao: true, documentoId: true } as const;
  const aberta = await db.documentoRevisao.findUnique({ where: { id: revisaoAbertaId }, select: sel });
  if (!aberta) throw new ActionError("Revisão não encontrada.");
  const documento = await db.documentoDisciplina.findUniqueOrThrow({
    where: { id: aberta.documentoId },
    select: { id: true, disciplinaId: true, titulo: true, nomeArquivo: true },
  });
  const disciplina = await db.disciplina.findUniqueOrThrow({ where: { id: documento.disciplinaId }, select: { projetoId: true } });
  const maior = await db.documentoRevisao.findFirst({
    where: { documentoId: aberta.documentoId },
    orderBy: { numero: "desc" },
    select: { id: true },
  });
  const anterior = await db.documentoRevisao.findFirst({
    where: { documentoId: aberta.documentoId, numero: { lt: aberta.numero } },
    orderBy: { numero: "desc" },
    select: sel,
  });
  const arquivosAberta = await arquivosVigentes(db, aberta.id);
  const arquivosAnterior = anterior ? await arquivosVigentes(db, anterior.id) : [];
  const bloqueios = anterior
    ? await db.controleRevisao.count({ where: { revisaoId: anterior.id, tipo: "bloqueio", removidoEm: null } })
    : 0;
  const pendencias = await db.pendencia.count({ where: { OR: [{ revisaoOrigemId: aberta.id }, { revisaoResolucaoId: aberta.id }] } });
  const pedidos = await db.pedidoRevisaoCliente.count({ where: { revisaoId: aberta.id } });
  const aprovacoes = await db.aprovacaoEntregaItem.count({ where: { revisaoId: aberta.id } });
  const controles = await db.controleRevisao.count({ where: { revisaoId: aberta.id, removidoEm: null } });

  const lida = (r: typeof aberta): RevisaoLida => ({ ...r, estado: r.estado as EstadoRevisao });
  return {
    aberta: {
      numero: aberta.numero,
      estado: aberta.estado as EstadoRevisao,
      ultimaDoDocumento: maior?.id === aberta.id,
      arquivos: arquivosAberta,
      temPendencia: pendencias > 0,
      temPedidoCliente: pedidos + aprovacoes > 0,
      temControle: controles > 0,
    },
    anterior: anterior
      ? { numero: anterior.numero, estado: anterior.estado as EstadoRevisao, bloqueada: bloqueios > 0, arquivos: arquivosAnterior }
      : null,
    ids: { aberta: aberta.id, anterior: anterior?.id ?? null },
    aberta_: lida(aberta),
    anterior_: anterior ? lida(anterior) : null,
    documento: {
      id: documento.id,
      disciplinaId: documento.disciplinaId,
      projetoId: disciplina.projetoId,
      nome: documento.titulo ?? documento.nomeArquivo,
    },
    autores: [...new Set(arquivosAberta.map((a) => a.autorId))],
  };
}

export type ConferenciaReemissao = { problemas: string[]; carimboIlegivel: boolean; trocas: TrocaReemissao[] };

/**
 * TUDO o que impede a reemissão: a estrutura (`motivoParaNaoReemitir`) e, se ela passa, as conferências do
 * envio para análise contra o número da revisão PUBLICADA (nome, arquivo idêntico ao vigente dela, carimbo),
 * sem a descrição (a da publicada não muda). A prévia da tela e o escritor usam esta mesma função.
 */
export async function problemasDaReemissao(db: Db, s: SituacaoLida, carimbo: CarimboDoEnvio): Promise<ConferenciaReemissao> {
  const estrutura = motivoParaNaoReemitir(s);
  if (estrutura || !s.anterior) return { problemas: [estrutura ?? ""], carimboIlegivel: false, trocas: [] };
  const anterior = s.anterior;
  const principal = s.aberta.arquivos.find((a) => a.ext === "pdf") ?? s.aberta.arquivos[0];
  const ctx = await contextoDoNome(db, {
    projetoId: s.documento.projetoId,
    disciplinaId: s.documento.disciplinaId,
    nomeArquivo: principal.nome,
  });
  const paraEnvio = (a: ArquivoReemissao) => ({ nome: a.nome, ext: a.ext, hash: a.hash });
  const problemas = problemasDoEnvio({
    numero: anterior.numero,
    descricao: null,
    arquivos: s.aberta.arquivos.map(paraEnvio),
    anteriores: anterior.arquivos.map(paraEnvio),
    ...ctx,
    carimbo: null,
    contestada: false,
    semDescricao: true,
  });
  const conferido = carimbo
    ? conferirCarimbo(carimbo.leitura, { nomeArquivo: carimbo.nomeArquivo, numero: anterior.numero, conferirRevisao: !ctx.nomenclaturaLivre })
    : null;
  return {
    problemas: [...problemas, ...(conferido?.problemas ?? [])],
    carimboIlegivel: conferido?.leituraFalhou === true,
    trocas: trocasDaReemissao(s.aberta.arquivos, anterior.arquivos),
  };
}

export type ResultadoReemissao = {
  revisaoId: string;
  numero: number;
  versao: number;
  documentoId: string;
  nome: string;
  projetoId: string;
  disciplinaId: string;
  /** Autores dos arquivos movidos (destino do aviso, sem quem reemitiu). */
  autores: string[];
  trocas: TrocaReemissao[];
};

/**
 * Move os arquivos da R(n+1) em andamento para a R(n) publicada como versão `ultimaVersao + 1`, validados por
 * quem reemitiu; o vigente da R(n) do mesmo formato vira substituído. Os eventos da R(n+1) passam para a R(n),
 * grava `revisao_reemitida` e apaga a R(n+1). Estado, controles e ponteiros do cliente não mudam.
 */
export async function reemitirNoBanco(p: {
  revisaoAbertaId: string;
  userId: string;
  motivo: string;
  carimbo: CarimboDoEnvio;
  confirmarSemCarimbo: boolean;
}): Promise<ResultadoReemissao> {
  try {
    return await prisma.$transaction(async (tx) => {
      // Trava R(n) antes de R(n+1): a anterior é lida fora da trava só para saber QUAL travar.
      const previa = await situacaoDaReemissao(tx, p.revisaoAbertaId);
      if (previa.ids.anterior) await tx.$queryRaw`SELECT id FROM documento_revisao WHERE id = ${previa.ids.anterior} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM documento_revisao WHERE id = ${p.revisaoAbertaId} FOR UPDATE`;
      // Relida sob a trava: outra reemissão, um envio ou uma publicação no meio mudam o resultado.
      const s = await situacaoDaReemissao(tx, p.revisaoAbertaId);
      if (s.ids.anterior !== previa.ids.anterior) throw new ActionError(MOTIVO_MUDOU);
      const conf = await problemasDaReemissao(tx, s, p.carimbo);
      if (conf.problemas.length > 0) throw new ActionError(mensagemDosProblemas(conf.problemas));
      if (conf.carimboIlegivel && !p.confirmarSemCarimbo) throw new ActionError(MOTIVO_CARIMBO_ILEGIVEL);
      const anterior = s.anterior_!;
      const aberta = s.aberta_;
      const versao = anterior.ultimaVersao + 1;
      const agora = new Date();

      const sobe = await tx.documentoRevisao.updateMany({
        where: { id: anterior.id, estado: "publicado", ultimaVersao: anterior.ultimaVersao },
        data: { ultimaVersao: versao },
      });
      if (sobe.count !== 1) throw new ActionError(MOTIVO_MUDOU);

      // Todos os arquivos da R(n+1) — vigentes, substituídos e na lixeira — vão para a R(n) nesta versão. O
      // `not: undefined` escapa dos filtros globais (lixeira e `versaoAtual`).
      await tx.upload.updateMany({
        where: { revisaoId: aberta.id, substituidoPorId: { not: undefined }, excluidoEm: { not: undefined } },
        data: { revisaoId: anterior.id, versaoNaRevisao: versao },
      });
      const vigentes = s.aberta.arquivos.map((a) => a.id);
      const validados = await tx.upload.updateMany({
        where: { id: { in: vigentes }, revisaoId: anterior.id, excluidoEm: null, substituidoPorId: null },
        data: { validado: true, validadoPorId: p.userId, validadoEm: agora, revisaoEm: null, revisaoPorId: null },
      });
      if (validados.count !== vigentes.length) throw new ActionError(MOTIVO_MUDOU);
      for (const t of conf.trocas) {
        const troca = await tx.upload.updateMany({
          where: { id: t.antigoId, revisaoId: anterior.id, substituidoPorId: null },
          data: { substituidoPorId: t.novoId, substituidoEm: agora },
        });
        if (troca.count !== 1) throw new ActionError(MOTIVO_MUDOU);
      }

      await tx.documentoEvento.updateMany({ where: { revisaoId: aberta.id }, data: { revisaoId: anterior.id } });
      await gravarEventoNoTx(tx, {
        documentoId: aberta.documentoId,
        revisaoId: anterior.id,
        tipo: "revisao_reemitida",
        userId: p.userId,
        detalhe: {
          motivo: p.motivo,
          revisao: anterior.numero,
          daRevisao: aberta.numero,
          deVersao: anterior.ultimaVersao,
          paraVersao: versao,
          arquivos: conf.trocas.map((t) => t.novoNome),
          ...(conf.carimboIlegivel ? { semCarimbo: true } : {}),
        },
      });
      await tx.documentoRevisao.delete({ where: { id: aberta.id } });

      const autores = s.autores.filter((id) => id !== p.userId);
      return {
        revisaoId: anterior.id,
        numero: anterior.numero,
        versao,
        documentoId: aberta.documentoId,
        nome: s.documento.nome,
        projetoId: s.documento.projetoId,
        disciplinaId: s.documento.disciplinaId,
        autores,
        trocas: conf.trocas,
      };
    });
  } catch (err) {
    const code = (err as { code?: string }).code;
    // P2002 (corrida no unique) e P2025 (a R(n+1) já foi apagada por quem chegou antes) = mudou no meio.
    if (code === "P2002" || code === "P2025") throw new ActionError(MOTIVO_MUDOU);
    throw err;
  }
}
