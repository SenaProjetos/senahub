import "server-only";

import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { lembrar } from "./memoria-service";
import { ID_GEN, MOTIVO_PROJETO_FORA, catalogoEfetivoDasLinhas } from "./regras";
import { chaveDaMemoria } from "./sugestao";

/**
 * Classificação assistida (R18): grava o item que uma conta principal CONFIRMOU para cada linha, com o nome padrão (R7).
 * Nada é gravado sem confirmação. Cada linha só recebe o item se ainda estiver sem classificação — a que alguém classificou
 * no meio do caminho vai para `puladas`, sem desfazer as outras.
 */
export { MOTIVO_PROJETO_FORA };

export async function confirmarClassificacao(
  i: { projetoId: string; itens: readonly { linhaId: string; codigo: string }[] },
): Promise<{ gravadas: number; puladas: string[] }> {
  const projeto = await prisma.projeto.findUnique({ where: { id: i.projetoId }, select: { situacao: true } });
  if (!projeto) throw new ActionError("Projeto não encontrado.");
  if (projeto.situacao !== "em_andamento") throw new ActionError(MOTIVO_PROJETO_FORA);

  const codigos = [...new Set(i.itens.map((x) => x.codigo))];
  const itens = await prisma.tarefaDicionario.findMany({
    where: { codigo: { in: codigos }, OR: [{ ativo: true }, { id: ID_GEN }] },
    select: { id: true, codigo: true, nome: true },
  });
  const porCodigo = new Map(itens.map((x) => [x.codigo, x]));
  const desconhecido = codigos.find((c) => !porCodigo.has(c));
  if (desconhecido) throw new ActionError(`A tarefa ${desconhecido} não existe ou está desativada.`);

  // Nome e disciplina de ANTES: é o que a memória guarda ("esta linha, com este nome, nesta disciplina, é aquela tarefa").
  const arvore = await prisma.eapTarefa.findMany({
    where: { projetoId: i.projetoId },
    select: { id: true, parentId: true, nome: true, disciplinaId: true, etapaId: true },
  });
  const disciplinas = await prisma.disciplina.findMany({ where: { projetoId: i.projetoId }, select: { id: true, disciplinaId: true } });
  const catalogo = catalogoEfetivoDasLinhas(arvore, new Map(disciplinas.map((d) => [d.id, d.disciplinaId])));
  const nomeAntes = new Map(arvore.map((l) => [l.id, l.nome]));

  const puladas: string[] = [];
  const gravadas: { linhaId: string; codigo: string }[] = [];
  await prisma.$transaction(async (tx) => {
    for (const x of i.itens) {
      const item = porCodigo.get(x.codigo)!;
      const { count } = await tx.eapTarefa.updateMany({
        where: { id: x.linhaId, projetoId: i.projetoId, tarefaDicionarioId: null, tipoEap: { in: ["atv", "mrc"] }, filhas: { none: {} } },
        data: { tarefaDicionarioId: item.id, ...(item.id !== ID_GEN ? { nome: item.nome } : {}) },
      });
      if (count === 1) gravadas.push(x);
      else puladas.push(x.linhaId);
    }
  });

  await lembrar(
    gravadas.flatMap((x) => {
      // GEN não vira lembrança (ver sugestao.ts).
      if (x.codigo === "GEN") return [];
      const nome = nomeAntes.get(x.linhaId);
      return nome ? [{ chave: chaveDaMemoria(nome, catalogo.get(x.linhaId) ?? null), codigo: x.codigo }] : [];
    }),
  ).catch((e) => console.error("[dicionario] memória:", e));
  return { gravadas: gravadas.length, puladas };
}
