import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/with-action";
import { gravarEventoNoTx } from "@/modules/uploads/historico/service";
import {
  alvoDaViolacao,
  assinaturaDaViolacao,
  ehDispensavel,
  MOTIVO_DISPENSA_ENCERRADA,
  MOTIVO_JA_DISPENSADA,
  MOTIVO_JA_RESOLVIDA,
  pendenciasDispensadasPelaExclusao,
  type TipoPendencia,
} from "./pendencias";
import type { EstadoRevisao } from "./estados";
import { encontrarViolacoes, type Violacao } from "./integridade";
import { violacoesDoCiclo } from "./varredura";

/**
 * Dispensar e desfazer a dispensa de uma pendência do ciclo documental. Escrita SÓ aqui: transação, com a
 * revalidação da assinatura DENTRO dela e o evento no histórico do documento. Não muda estado nem controle
 * de revisão (isso é só de `service.ts`).
 */

const filtroDoAlvo = (tipo: TipoPendencia, alvoId: string): Prisma.DocumentoRevisaoWhereInput =>
  tipo === "duas_publicadas" ? { documentoId: alvoId } : { id: alvoId };

export async function dispensarNoBanco(input: {
  alvoId: string;
  tipo: TipoPendencia;
  chave: string;
  motivo: string;
  userId: string;
}): Promise<void> {
  const motivo = input.motivo.trim();
  try {
    await prisma.$transaction(async (tx) => {
      // Mesma trava de `levarParaLixeiraNoTx`: dispensa à mão e exclusão com motivo na mesma revisão em fila.
      if (input.tipo !== "duas_publicadas") {
        await tx.$queryRaw`SELECT id FROM documento_revisao WHERE id = ${input.alvoId} FOR UPDATE`;
      }
      // A pendência ainda existe, com a MESMA assinatura que a tela mostrou? Senão a tela está velha.
      const violacoes = await violacoesDoCiclo(tx, new Date(), filtroDoAlvo(input.tipo, input.alvoId));
      const v = violacoes.filter(ehDispensavel).find((x) => x.tipo === input.tipo && alvoDaViolacao(x) === input.alvoId);
      if (!v || assinaturaDaViolacao(v) !== input.chave) throw new ActionError(MOTIVO_JA_RESOLVIDA);

      const ativa = await tx.dispensaPendenciaCiclo.findFirst({ where: { alvoId: input.alvoId, tipo: input.tipo, desfeitaEm: null } });
      if (ativa?.chave === input.chave) throw new ActionError(MOTIVO_JA_DISPENSADA);
      // Dispensa de uma assinatura ANTIGA ainda ativa (o job não passou): é encerrada e substituída.
      if (ativa) {
        await tx.dispensaPendenciaCiclo.updateMany({
          where: { id: ativa.id, desfeitaEm: null },
          data: { desfeitaEm: new Date(), desfeitaPorId: input.userId },
        });
      }

      await tx.dispensaPendenciaCiclo.create({
        data: { alvoId: input.alvoId, tipo: input.tipo, chave: input.chave, motivo, criadaPorId: input.userId },
      });
      await gravarEventoNoTx(tx, {
        documentoId: v.documentoId,
        revisaoId: v.tipo === "duas_publicadas" ? null : v.revisaoId,
        tipo: "pendencia_dispensada",
        userId: input.userId,
        detalhe: { pendencia: v.tipo, motivo },
      });
    });
  } catch (err) {
    // Dois cliques simultâneos: o índice parcial (uma ativa por alvo+tipo) barra o segundo.
    if ((err as { code?: string }).code === "P2002") throw new ActionError(MOTIVO_JA_DISPENSADA);
    throw err;
  }
}

export async function desfazerDispensaNoBanco(input: { alvoId: string; tipo: TipoPendencia; userId: string }): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.dispensaPendenciaCiclo.updateMany({
      where: { alvoId: input.alvoId, tipo: input.tipo, desfeitaEm: null },
      data: { desfeitaEm: new Date(), desfeitaPorId: input.userId },
    });
    if (count !== 1) throw new ActionError(MOTIVO_DISPENSA_ENCERRADA);

    const documentoId =
      input.tipo === "duas_publicadas"
        ? input.alvoId
        : (await tx.documentoRevisao.findUnique({ where: { id: input.alvoId }, select: { documentoId: true } }))?.documentoId;
    // Documento ou revisão apagados: não há histórico onde gravar (o evento tem FK para o documento).
    const documento = documentoId ? await tx.documentoDisciplina.findUnique({ where: { id: documentoId }, select: { id: true } }) : null;
    if (documento) {
      await gravarEventoNoTx(tx, {
        documentoId: documento.id,
        revisaoId: input.tipo === "duas_publicadas" ? null : input.alvoId,
        tipo: "pendencia_dispensa_desfeita",
        userId: input.userId,
        detalhe: { pendencia: input.tipo },
      });
    }
  });
}

/**
 * Leva os arquivos para a lixeira e, quando a ida foi justificada (administrador com motivo, I6 D5-b),
 * grava a dispensa da pendência de lixeira que a própria exclusão cria — mesma transação, mesmo evento
 * `pendencia_dispensada` da dispensa à mão, marcado `automatico`. Regra de quando dispensar:
 * `pendenciasDispensadasPelaExclusao`. As revisões afetadas ficam travadas (`FOR UPDATE`) do "antes" ao
 * "depois": duas exclusões simultâneas na mesma revisão não leem o mesmo "antes".
 */
export async function levarParaLixeiraNoTx(
  tx: Prisma.TransactionClient,
  input: { uploadIds: readonly string[]; userId: string; motivo?: string | null },
): Promise<void> {
  const agora = new Date();
  const motivo = input.motivo?.trim() ?? "";
  const ids = [...input.uploadIds];

  const protegidas = motivo
    ? [
        ...new Set(
          (
            await tx.upload.findMany({
              // Escape do filtro de versão atual: o documento inteiro leva também as versões substituídas.
              where: { id: { in: ids }, substituidoPorId: { not: undefined }, revisao: { estado: { in: ["publicado", "arquivado"] } } },
              select: { revisaoId: true },
            })
          )
            .map((u) => u.revisaoId)
            .filter((id): id is string => id !== null),
        ),
      ]
    : [];

  if (protegidas.length === 0) {
    await tx.upload.updateMany({ where: { id: { in: ids } }, data: { excluidoEm: agora, excluidoPorId: input.userId } });
    return;
  }

  await tx.$queryRaw`SELECT id FROM documento_revisao WHERE id = ANY(${protegidas}::text[]) ORDER BY id FOR UPDATE`;
  const antes = await violacoesDeLixeiraNoTx(tx, protegidas, agora);
  const dispensas = (
    await tx.dispensaPendenciaCiclo.findMany({
      where: { alvoId: { in: protegidas }, tipo: "publicada_com_lixeira", desfeitaEm: null },
    })
  ).map((d) => ({ ...d, tipo: d.tipo as TipoPendencia }));

  await tx.upload.updateMany({ where: { id: { in: ids } }, data: { excluidoEm: agora, excluidoPorId: input.userId } });

  const depois = await violacoesDeLixeiraNoTx(tx, protegidas, agora);
  for (const v of pendenciasDispensadasPelaExclusao({ revisaoIds: protegidas, antes, dispensas, depois })) {
    await tx.dispensaPendenciaCiclo.updateMany({
      where: { alvoId: v.revisaoId, tipo: v.tipo, desfeitaEm: null },
      data: { desfeitaEm: agora, desfeitaPorId: input.userId },
    });
    await tx.dispensaPendenciaCiclo.create({
      data: { alvoId: v.revisaoId, tipo: v.tipo, chave: assinaturaDaViolacao(v), motivo, criadaPorId: input.userId },
    });
    await gravarEventoNoTx(tx, {
      documentoId: v.documentoId,
      revisaoId: v.revisaoId,
      tipo: "pendencia_dispensada",
      userId: input.userId,
      detalhe: { pendencia: v.tipo, motivo, automatico: true },
    });
  }
}

/**
 * A pendência de lixeira (I6) das revisões dadas, pela MESMA regra da varredura (`encontrarViolacoes`), mas
 * lida plana, um model por consulta: `carregarRevisoesVarridas` usa select aninhado, que dentro de transação
 * dispara consultas paralelas na conexão única. Só a pendência de lixeira sai daqui — controles de pasta e
 * análise parada não são lidos.
 */
async function violacoesDeLixeiraNoTx(
  tx: Prisma.TransactionClient,
  revisaoIds: readonly string[],
  agora: Date,
): Promise<Violacao[]> {
  const revisoes = await tx.documentoRevisao.findMany({
    where: { id: { in: [...revisaoIds] }, documento: { substituidoPorId: null } },
    select: { id: true, documentoId: true, numero: true, estado: true, estadoEm: true },
  });
  const documentos = await tx.documentoDisciplina.findMany({
    where: { id: { in: revisoes.map((r) => r.documentoId) } },
    select: { id: true, nomeArquivo: true, titulo: true, disciplinaId: true },
  });
  const disciplinas = await tx.disciplina.findMany({
    where: { id: { in: documentos.map((d) => d.disciplinaId) } },
    select: { id: true, projetoId: true },
  });
  const naLixeira = await tx.upload.findMany({
    // Escape do filtro de versão atual: a versão substituída que foi para a lixeira também conta (como na varredura).
    where: { revisaoId: { in: [...revisaoIds] }, excluidoEm: { not: null }, substituidoPorId: { not: undefined } },
    select: { id: true, revisaoId: true },
  });
  const documentoPorId = new Map(documentos.map((d) => [d.id, d]));
  const projetoPorDisciplina = new Map(disciplinas.map((d) => [d.id, d.projetoId]));
  const varridas = revisoes.flatMap((r) => {
    const doc = documentoPorId.get(r.documentoId);
    const projetoId = doc ? projetoPorDisciplina.get(doc.disciplinaId) : undefined;
    if (!doc || !projetoId) return [];
    return [
      {
        id: r.id,
        documentoId: r.documentoId,
        projetoId,
        documentoNome: doc.titulo ?? doc.nomeArquivo,
        numero: r.numero,
        estado: r.estado as EstadoRevisao,
        estadoEm: r.estadoEm,
        controlesDePasta: [],
        idsNaLixeira: naLixeira.filter((u) => u.revisaoId === r.id).map((u) => u.id),
      },
    ];
  });
  return encontrarViolacoes(varridas, { agora, diasAlertaPorProjeto: () => Number.POSITIVE_INFINITY }).filter(
    (v) => v.tipo === "publicada_com_lixeira",
  );
}

/** Chamado pelo job diário com `dispensasObsoletas(...)`: encerra pelo sistema (`desfeitaPorId` nulo). */
export async function encerrarDispensasObsoletasNoBanco(ids: readonly string[]): Promise<number> {
  if (ids.length === 0) return 0;
  const { count } = await prisma.dispensaPendenciaCiclo.updateMany({
    where: { id: { in: [...ids] }, desfeitaEm: null },
    data: { desfeitaEm: new Date(), desfeitaPorId: null },
  });
  return count;
}
