import "server-only";
import type { Prisma } from "@/generated/prisma/client";

type Tx = Prisma.TransactionClient;

export type CameraApontamento = { position: [number, number, number]; target: [number, number, number] };

/**
 * Trava dos apontamentos do projeto até o fim da transação. Quem precisa decidir "já existe?" antes de criar (a
 * importação BCF, pelo Guid do tópico) toma a trava antes de ler; a mesma sessão pode tomá-la de novo no criar.
 */
export async function travarApontamentosDoProjetoNoTx(tx: Tx, projetoId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`apontamento-coordenacao-numero:${projetoId}`}))`;
}

/**
 * O ÚNICO escritor de `ApontamentoCoordenacao` novo (criar na tela, importar BCF, aceitar pedido 3D do cliente): o
 * número é o seguinte do projeto, e a trava por projeto (`pg_advisory_xact_lock`, solta no fim da transação) faz dois
 * apontamentos criados ao mesmo tempo nunca lerem o mesmo máximo.
 */
export async function criarApontamentoCoordenacaoNoTx(
  tx: Tx,
  p: {
    projetoId: string;
    disciplinaId: string | null;
    /** uploadId cru (disciplina) ou `d:<documentoVersaoId>` (recebido do cliente). */
    uploadId: string;
    titulo: string;
    texto: string;
    guids: string[];
    camera: CameraApontamento;
    /** "cena" (padrão: o mundo de quem criou) ou "modelo" (o referencial do próprio modelo — pedido do cliente no 3D). */
    referencial?: "cena" | "modelo";
    autorId: string;
    snapshotPath?: string | null;
    bcfGuid?: string | null;
    /** Só a importação BCF passa outro além de "aberta": o tópico já resolvido/fechado no outro software chega assim.
     *  Quem importou fica como quem resolveu/fechou, com a data da importação. */
    status?: "aberta" | "resolvida" | "fechada";
  },
): Promise<{ id: string; numero: number }> {
  const status = p.status ?? "aberta";
  const agora = new Date();
  await travarApontamentosDoProjetoNoTx(tx, p.projetoId);
  const max = await tx.apontamentoCoordenacao.aggregate({ where: { projetoId: p.projetoId }, _max: { numero: true } });
  return tx.apontamentoCoordenacao.create({
    data: {
      projetoId: p.projetoId,
      disciplinaId: p.disciplinaId,
      uploadId: p.uploadId,
      numero: (max._max.numero ?? 0) + 1,
      titulo: p.titulo,
      texto: p.texto,
      guids: p.guids,
      camera: p.camera,
      referencial: p.referencial ?? "cena",
      status,
      ...(status === "resolvida" ? { resolvidoPorId: p.autorId, resolvidoEm: agora } : {}),
      ...(status === "fechada" ? { fechadoPorId: p.autorId, fechadoEm: agora } : {}),
      autorId: p.autorId,
      snapshotPath: p.snapshotPath ?? null,
      bcfGuid: p.bcfGuid ?? null,
    },
    select: { id: true, numero: true },
  });
}

export type StatusApontamento = "aberta" | "resolvida" | "fechada" | "descartada";

/** Campos gravados junto com o status, por destino (puro; testado em apontamento-status.test.ts). */
export function camposDoStatus(para: StatusApontamento, porId: string, agora: Date) {
  switch (para) {
    case "aberta":
      return { resolvidoPorId: null, resolvidoEm: null, fechadoPorId: null, fechadoEm: null };
    case "resolvida":
      return { resolvidoPorId: porId, resolvidoEm: agora, fechadoPorId: null, fechadoEm: null };
    case "fechada":
    case "descartada":
      return { fechadoPorId: porId, fechadoEm: agora };
  }
}

/**
 * O ÚNICO escritor de mudança de status de um apontamento 3D (resolver, reabrir, fechar, descartar e a reimportação
 * BCF). Grava `statusAlteradoEm` — a reimportação compara com ele —, condiciona ao status lido (`de`) e acompanha o
 * item de checklist da tarefa: concluído fora de "aberta". Devolve false quando o status já não era `de`.
 */
export async function mudarStatusApontamentoNoTx(
  tx: Tx,
  p: { id: string; de: string; para: StatusApontamento; porId: string; tarefaItemId: string | null },
): Promise<boolean> {
  const agora = new Date();
  const { count } = await tx.apontamentoCoordenacao.updateMany({
    where: { id: p.id, status: p.de },
    data: { status: p.para, statusAlteradoEm: agora, ...camposDoStatus(p.para, p.porId, agora) },
  });
  if (count !== 1) return false;
  // `updateMany`: `tarefaItemId` é ponteiro SEM FK e pode estar órfão (o item some junto com a tarefa).
  if (p.tarefaItemId) {
    await tx.tarefaItem.updateMany({ where: { id: p.tarefaItemId }, data: { concluido: p.para !== "aberta" } });
  }
  return true;
}
