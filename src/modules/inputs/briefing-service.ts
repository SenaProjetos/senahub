import "server-only";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import {
  calcularStatusBriefing,
  camposDescartadosNoEnvio,
  filtrarSecoes,
  mesclarRespostasVisiveis,
  secoesDoProjeto,
  type StatusBriefing,
} from "@/modules/inputs/briefing-schema";
import { aplicarFormatosDoBriefing } from "@/modules/inputs/briefing-formato";
import { resolverModeloDoProjeto } from "@/modules/inputs/modelo-queries";
import {
  motivoParaNaoGravar,
  situacaoPortal,
  type CanalBriefing,
  type SituacaoPortalBriefing,
} from "@/modules/inputs/portal-pedido";

type Resultado =
  | { ok: true; status: StatusBriefing; statusAnterior: StatusBriefing | null; descartados: string[] }
  // `recusaDoCanal`: a gravação foi barrada pela regra do canal (pedido do portal), não por formato de campo.
  | { ok: false; erro: string; campos: Record<string, string>; recusaDoCanal?: true };

/**
 * Garante a linha do briefing do projeto, a trava (`FOR UPDATE`) e devolve a situação do pedido pelo portal.
 * Toda gravação que obedece à regra do canal lê a situação AQUI, dentro da transação que grava: encerrar
 * e gravar ao mesmo tempo não deixam uma resposta passar depois do encerramento.
 */
export async function travarBriefingNoTx(
  tx: Prisma.TransactionClient,
  projetoId: string,
): Promise<{ situacao: SituacaoPortalBriefing }> {
  await tx.briefingProjeto.createMany({ data: [{ projetoId }], skipDuplicates: true });
  await tx.$queryRaw`SELECT 1 FROM "briefing_projeto" WHERE "projetoId" = ${projetoId} FOR UPDATE`;
  const portal = await tx.briefingProjeto.findUniqueOrThrow({
    where: { projetoId },
    select: { portalPedidoEm: true, portalEncerradoEm: true },
  });
  return { situacao: situacaoPortal(portal) };
}

/**
 * Grava as respostas do briefing (no formulário do MODELO do projeto) — o caminho único da equipe (`salvarBriefing`) e do link
 * público. Só os campos VISÍVEIS no projeto mudam (o oculto é guardado, nunca sobrescrito nem
 * apagado pelo envio); e-mail/telefone mudado passa pela validação de formato; o status é
 * calculado sobre o que continua visível. Trava a linha: ocultar e salvar ao mesmo tempo não
 * deixam um status defasado. `canal` aplica a regra do pedido pelo portal (`motivoParaNaoGravar`).
 */
export async function gravarRespostasBriefing(
  projetoId: string,
  enviadas: Record<string, unknown>,
  preenchidoPor: string,
  canal: CanalBriefing = "equipe",
): Promise<Resultado> {
  return prisma.$transaction(async (tx) => {
    const { situacao } = await travarBriefingNoTx(tx, projetoId);
    const motivo = motivoParaNaoGravar(situacao, canal);
    if (motivo) return { ok: false, erro: motivo, campos: {}, recusaDoCanal: true };
    const gravado = await tx.briefingProjeto.findUniqueOrThrow({
      where: { projetoId },
      select: { respostasJson: true, status: true, secoesOcultas: true, camposOcultos: true, preenchidoEm: true, modeloId: true, esquemaProprio: true },
    });
    const anteriores = (gravado.respostasJson ?? {}) as Record<string, unknown>;
    const modelo = await resolverModeloDoProjeto(projetoId, gravado, tx);
    // O que o projeto mostra (disciplinas + ocultações): obrigatória de seção que ele não mostra não segura o status.
    const disciplinas = (await tx.disciplina.findMany({ where: { projetoId }, select: { disciplinaTextoLegado: true } })).map((d) => d.disciplinaTextoLegado);
    const visiveis = secoesDoProjeto(modelo.secoes, disciplinas, { secoes: gravado.secoesOcultas, campos: gravado.camposOcultos });
    const formatos = aplicarFormatosDoBriefing(mesclarRespostasVisiveis(anteriores, enviadas, visiveis), anteriores, modelo.secoes);
    if (!formatos.ok) return { ok: false, erro: formatos.erro, campos: formatos.campos };
    const status = calcularStatusBriefing(formatos.respostas, visiveis);
    await tx.briefingProjeto.update({
      where: { projetoId },
      data: {
        respostasJson: formatos.respostas as unknown as Prisma.InputJsonValue,
        status,
        preenchidoPor,
        preenchidoEm: new Date(),
      },
    });
    // Linha recém-criada aqui (nunca preenchida) não tinha status de verdade.
    const statusAnterior = gravado.preenchidoEm ? (gravado.status as StatusBriefing) : null;
    // O que o envio trouxe e não foi gravado (campo que saiu do formulário no meio do preenchimento): a tela avisa.
    // Rótulos só das seções das disciplinas do projeto: a chave forjada de outra disciplina não devolve a pergunta dela.
    const descartados = camposDescartadosNoEnvio(anteriores, enviadas, filtrarSecoes(disciplinas, modelo.secoes), visiveis);
    return { ok: true, status, statusAnterior, descartados };
  });
}
