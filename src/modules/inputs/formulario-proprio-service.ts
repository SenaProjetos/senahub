import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { calcularStatusBriefing, secoesDoProjeto, type SecaoBriefing, type StatusBriefing } from "@/modules/inputs/briefing-schema";
import { prepararFormularioProprio } from "@/modules/inputs/formulario-proprio";
import { impressaoDoFormulario } from "@/modules/inputs/formulario-impressao";
import type { Renomeio } from "@/modules/inputs/modelo-schema";
import { resolverModeloDoProjeto } from "@/modules/inputs/modelo-queries";

const OUTRA_PESSOA = "O formulário deste projeto mudou enquanto você editava. Recarregue a página e refaça o ajuste.";

/** Trava a linha do briefing, confere a versão lida pela tela e devolve o que a gravação precisa. */
async function travarFormularioNoTx(tx: Prisma.TransactionClient, projetoId: string, versao: number) {
  await tx.briefingProjeto.createMany({ data: [{ projetoId }], skipDuplicates: true });
  await tx.$queryRaw`SELECT 1 FROM "briefing_projeto" WHERE "projetoId" = ${projetoId} FOR UPDATE`;
  const atual = await tx.briefingProjeto.findUniqueOrThrow({
    where: { projetoId },
    select: { respostasJson: true, modeloId: true, esquemaProprio: true, esquemaProprioVersao: true, secoesOcultas: true, camposOcultos: true },
  });
  if (atual.esquemaProprioVersao !== versao) throw new ActionError(OUTRA_PESSOA);
  return atual;
}

/** Status sobre o que o projeto mostra: disciplinas e ocultações. */
async function statusNoTx(
  tx: Prisma.TransactionClient,
  projetoId: string,
  respostas: Record<string, unknown>,
  secoes: readonly SecaoBriefing[],
  ocultos: { secoes: string[]; campos: string[] },
): Promise<StatusBriefing> {
  const disciplinas = (await tx.disciplina.findMany({ where: { projetoId }, select: { disciplinaTextoLegado: true } })).map(
    (d) => d.disciplinaTextoLegado,
  );
  return calcularStatusBriefing(respostas, secoesDoProjeto([...secoes], disciplinas, ocultos));
}

export async function salvarFormularioProprioNoBanco(input: {
  projetoId: string;
  versao: number;
  esquema: unknown;
  renomeios: Renomeio[];
  /** `impressaoDoFormulario` do que o editor abriu. */
  base: string;
}): Promise<{ versao: number; migradas: number }> {
  return prisma.$transaction(async (tx) => {
    const atual = await travarFormularioNoTx(tx, input.projetoId, input.versao);
    const efetivo = await resolverModeloDoProjeto(input.projetoId, atual, tx);
    if (impressaoDoFormulario(efetivo.secoes) !== input.base) throw new ActionError(OUTRA_PESSOA);
    const r = prepararFormularioProprio({
      atual: efetivo.secoes,
      esquema: input.esquema,
      renomeios: input.renomeios,
      respostas: (atual.respostasJson ?? {}) as Record<string, unknown>,
    });
    if (!r.ok) throw new ActionError(r.erro);
    const status = await statusNoTx(tx, input.projetoId, r.respostas, r.esquema, {
      secoes: atual.secoesOcultas,
      campos: atual.camposOcultos,
    });
    await tx.briefingProjeto.update({
      where: { projetoId: input.projetoId },
      data: {
        esquemaProprio: r.esquema as unknown as Prisma.InputJsonValue,
        esquemaProprioVersao: { increment: 1 },
        respostasJson: r.respostas as unknown as Prisma.InputJsonValue,
        status,
      },
    });
    return { versao: input.versao + 1, migradas: r.migradas };
  });
}

/** Volta a seguir o modelo. As ocultações (feitas sobre o formulário próprio) zeram; as respostas ficam. */
export async function voltarAoModeloNoBanco(input: { projetoId: string; versao: number }): Promise<StatusBriefing> {
  return prisma.$transaction(async (tx) => {
    const atual = await travarFormularioNoTx(tx, input.projetoId, input.versao);
    if (atual.esquemaProprio === null) throw new ActionError("Este projeto já segue o modelo.");
    const modelo = await resolverModeloDoProjeto(input.projetoId, { modeloId: atual.modeloId, esquemaProprio: null }, tx);
    const status = await statusNoTx(tx, input.projetoId, (atual.respostasJson ?? {}) as Record<string, unknown>, modelo.secoes, {
      secoes: [],
      campos: [],
    });
    await tx.briefingProjeto.update({
      where: { projetoId: input.projetoId },
      data: {
        esquemaProprio: Prisma.DbNull,
        esquemaProprioVersao: { increment: 1 },
        secoesOcultas: [],
        camposOcultos: [],
        status,
      },
    });
    return status;
  });
}
