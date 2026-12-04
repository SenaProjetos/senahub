import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { sincronizarCards } from "@/modules/planejamento/recursos-service";
import { CODIGO_GEN, ID_GEN, motivoNomeRepetido, motivoParaAlterarGen, motivoParaMae, nomeDoItem, validarCodigo } from "./regras";
import type { NovoItem } from "./schemas";

/**
 * Gestão do dicionário de tarefas (I/O). Só as actions de conta principal chegam aqui. O código nunca muda depois de criado
 * (R8); o nome muda e leva junto o nome das linhas da EAP que usam o item (R7), na mesma transação.
 */
type Tx = Prisma.TransactionClient;

export const MOTIVO_ITEM_MUDOU = "Outra pessoa alterou esta tarefa do dicionário. Recarregue e tente de novo.";
export const MOTIVO_ITEM_NAO_ENCONTRADO = "Tarefa do dicionário não encontrada.";
export const MOTIVO_TIPO_INVALIDO = "Escolha um tipo de atividade do catálogo.";
export const MOTIVO_SISTEMA_INVALIDO = "Escolha um sistema do catálogo.";

const ehUnico = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

async function conferirCatalogos(tx: Tx, tipoAtividadeId: string, sistemaId: string | null) {
  const tipo = await tx.eapCatalogo.findUnique({ where: { id: tipoAtividadeId }, select: { categoria: true, projetoId: true } });
  if (!tipo || tipo.categoria !== "tipo_atividade" || tipo.projetoId) throw new ActionError(MOTIVO_TIPO_INVALIDO);
  if (sistemaId) {
    const s = await tx.eapCatalogo.findUnique({ where: { id: sistemaId }, select: { categoria: true, projetoId: true } });
    if (!s || s.categoria !== "sistema" || s.projetoId) throw new ActionError(MOTIVO_SISTEMA_INVALIDO);
  }
}

async function conferirMaeENome(
  tx: Tx,
  p: { id: string | null; nome: string; disciplinaCatalogoId: string | null; maeId: string | null },
) {
  // Serializa criar/editar/reativar/atender na mesma disciplina: "nome repetido" é ler-e-gravar, sem índice no banco.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`dicionario:${p.disciplinaCatalogoId ?? "-"}`}))`;
  if (p.maeId) {
    const mae = await tx.tarefaDicionario.findUnique({
      where: { id: p.maeId },
      select: { id: true, codigo: true, nome: true, disciplinaCatalogoId: true, maeId: true, ativo: true },
    });
    if (!mae) throw new ActionError("Tarefa-mãe não encontrada.");
    const temVariantes = p.id ? (await tx.tarefaDicionario.count({ where: { maeId: p.id } })) > 0 : false;
    const motivo = motivoParaMae({ id: p.id, disciplinaCatalogoId: p.disciplinaCatalogoId, temVariantes }, mae);
    if (motivo) throw new ActionError(motivo);
  }
  const mesmos = await tx.tarefaDicionario.findMany({
    where: { disciplinaCatalogoId: p.disciplinaCatalogoId, ativo: true },
    select: { id: true, codigo: true, nome: true, disciplinaCatalogoId: true, maeId: true, ativo: true },
  });
  const repetido = motivoNomeRepetido(p.nome, p.disciplinaCatalogoId, mesmos, p.id ?? undefined);
  if (repetido) throw new ActionError(repetido);
}

/** Cria um item (também usada ao atender um pedido). P2002 do código vira frase. */
export async function criarItemNoTx(tx: Tx, i: NovoItem, autorId: string): Promise<{ id: string; codigo: string }> {
  const motivoCodigo = validarCodigo(i.codigo);
  if (motivoCodigo) throw new ActionError(motivoCodigo);
  if (i.codigo === CODIGO_GEN) throw new ActionError(`Já existe uma tarefa com o código ${i.codigo}.`);
  const nome = nomeDoItem(i.nome);
  await conferirCatalogos(tx, i.tipoAtividadeId, i.sistemaId);
  await conferirMaeENome(tx, { id: null, nome, disciplinaCatalogoId: i.disciplinaCatalogoId, maeId: i.maeId });
  const existe = await tx.tarefaDicionario.findUnique({ where: { codigo: i.codigo }, select: { id: true } });
  if (existe) throw new ActionError(`Já existe uma tarefa com o código ${i.codigo}.`);
  return tx.tarefaDicionario.create({
    data: {
      codigo: i.codigo,
      nome,
      disciplinaCatalogoId: i.disciplinaCatalogoId,
      tipoAtividadeId: i.tipoAtividadeId,
      sistemaId: i.sistemaId,
      maeId: i.maeId,
      autorId,
    },
    select: { id: true, codigo: true },
  });
}

export async function criarItemNoBanco(i: NovoItem, autorId: string): Promise<{ id: string; codigo: string }> {
  try {
    return await prisma.$transaction((tx) => criarItemNoTx(tx, i, autorId));
  } catch (e) {
    if (ehUnico(e)) throw new ActionError(`Já existe uma tarefa com o código ${i.codigo}.`);
    throw e;
  }
}

/**
 * Edita nome, tipo, sistema e mãe (nunca o código). Renomear atualiza o nome de toda linha `atv`/`mrc` que usa o item, na
 * mesma transação, e depois sincroniza os cards dos projetos afetados (o título do card segue o nome da linha).
 */
export async function editarItemNoBanco(
  i: { id: string; versao: number; nome: string; tipoAtividadeId: string; sistemaId: string | null; maeId: string | null },
  autorId: string,
): Promise<{ linhasRenomeadas: number }> {
  const nome = nomeDoItem(i.nome);
  const r = await prisma.$transaction(async (tx) => {
    const antes = await tx.tarefaDicionario.findUnique({
      where: { id: i.id },
      select: { codigo: true, nome: true, disciplinaCatalogoId: true },
    });
    if (!antes) throw new ActionError(MOTIVO_ITEM_NAO_ENCONTRADO);
    const gen = motivoParaAlterarGen(antes.codigo);
    if (gen) throw new ActionError(gen);
    await conferirCatalogos(tx, i.tipoAtividadeId, i.sistemaId);
    await conferirMaeENome(tx, { id: i.id, nome, disciplinaCatalogoId: antes.disciplinaCatalogoId, maeId: i.maeId });
    const { count } = await tx.tarefaDicionario.updateMany({
      where: { id: i.id, versao: i.versao },
      data: { nome, tipoAtividadeId: i.tipoAtividadeId, sistemaId: i.sistemaId, maeId: i.maeId, versao: { increment: 1 } },
    });
    if (count !== 1) throw new ActionError(MOTIVO_ITEM_MUDOU);
    if (antes.nome === nome) return { linhasRenomeadas: 0, projetos: [] as string[] };
    // Só atividade/marco que NÃO viraram agrupamento: o agrupamento guarda o item, mas todo leitor o ignora.
    const onde = { tarefaDicionarioId: i.id, tipoEap: { in: ["atv" as const, "mrc" as const] }, filhas: { none: {} } };
    const projetos = (await tx.eapTarefa.findMany({ where: onde, select: { projetoId: true }, distinct: ["projetoId"] })).map((p) => p.projetoId);
    const ren = await tx.eapTarefa.updateMany({ where: onde, data: { nome } });
    return { linhasRenomeadas: ren.count, projetos };
  });
  for (const projetoId of r.projetos) {
    await sincronizarCards(prisma, projetoId, autorId).catch((e) => console.error("[dicionario] cards:", e));
  }
  return { linhasRenomeadas: r.linhasRenomeadas };
}

export async function definirAtivoNoBanco(i: { id: string; versao: number; ativo: boolean }): Promise<void> {
  if (i.id === ID_GEN) throw new ActionError(motivoParaAlterarGen(CODIGO_GEN)!);
  await prisma.$transaction(async (tx) => {
    if (i.ativo) {
      // Reativar não pode criar duas tarefas ativas de mesmo nome na disciplina (a mesma regra de criar e editar).
      const item = await tx.tarefaDicionario.findUnique({ where: { id: i.id }, select: { nome: true, disciplinaCatalogoId: true } });
      if (!item) throw new ActionError(MOTIVO_ITEM_NAO_ENCONTRADO);
      await conferirMaeENome(tx, { id: i.id, nome: item.nome, disciplinaCatalogoId: item.disciplinaCatalogoId, maeId: null });
    }
    const { count } = await tx.tarefaDicionario.updateMany({
      where: { id: i.id, versao: i.versao, codigo: { not: CODIGO_GEN } },
      data: { ativo: i.ativo, versao: { increment: 1 } },
    });
    if (count !== 1) throw new ActionError(MOTIVO_ITEM_MUDOU);
  });
}

export async function criarSistemaNoBanco(i: { sigla: string; nome: string }): Promise<{ id: string }> {
  const existe = await prisma.eapCatalogo.findFirst({ where: { categoria: "sistema", projetoId: null, sigla: i.sigla }, select: { id: true } });
  if (existe) throw new ActionError(`Já existe um sistema com a sigla ${i.sigla}.`);
  try {
    return await prisma.eapCatalogo.create({ data: { categoria: "sistema", sigla: i.sigla, nome: i.nome, projetoId: null }, select: { id: true } });
  } catch (e) {
    if (ehUnico(e)) throw new ActionError(`Já existe um sistema com a sigla ${i.sigla}.`);
    throw e;
  }
}

export async function editarSistemaNoBanco(i: { id: string; nome: string; ativo: boolean }): Promise<void> {
  const { count } = await prisma.eapCatalogo.updateMany({
    where: { id: i.id, categoria: "sistema", projetoId: null },
    data: { nome: i.nome, ativo: i.ativo },
  });
  if (count !== 1) throw new ActionError("Sistema não encontrado.");
}
