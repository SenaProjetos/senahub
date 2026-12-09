import "server-only";

import { prisma } from "@/lib/prisma";
import { podeAtuarEmDisciplinaAlheia, type SubjectAutorizacao } from "@/lib/permissions";
import { efetivasDaArvore } from "@/modules/planejamento/card-eap/arvore";
import { disciplinaUsaPastas } from "./estrutura-tipo";
import { colunaIndicaInicio, faseQueATarefaInicia } from "./fase-pela-tarefa";
import { recalcularStatusDisciplina, travarDisciplina } from "./status-pelas-fases-service";

/**
 * Leva a fase da disciplina da tarefa de "aguardando" a "em_andamento" quando a tarefa começa (regra em
 * `fase-pela-tarefa.ts`) e recalcula o status da disciplina na MESMA transação, como todo escritor de fase.
 *
 * Idempotente: a escrita é condicionada a `status = aguardando` depois da trava da disciplina — dois cliques, ou o card
 * e o ponto ao mesmo tempo, iniciam a fase uma vez só, e fase que já andou não volta.
 *
 * Disciplina no fluxo de pastas fica de fora: lá o status da disciplina não vem das fases e é o fluxo que o grava.
 *
 * Quem pode: no ponto, quem apontou (a sessão já passou por `resolverDestinoDaSessao`, que confere a equipe); no
 * quadro, `exigirAutor` — responsável do card ou da disciplina, ou `projetos:atuar_disciplina_alheia`. Sem isso,
 * qualquer pessoa que enxerga o projeto criaria um card "Em andamento" e mudaria a disciplina de outra pessoa.
 *
 * Devolve o projeto quando a fase começou (quem chama revalida a tela), senão `null`.
 */
export async function iniciarFasePelaTarefa(
  tarefaId: string,
  autorId: string | null,
  origem: "quadro" | "ponto",
  exigirAutor?: SubjectAutorizacao,
): Promise<{ projetoId: string } | null> {
  const tarefa = await prisma.tarefa.findUnique({
    where: { id: tarefaId },
    select: { titulo: true, disciplinaId: true, eapTarefaId: true, arquivada: true },
  });
  if (!tarefa || tarefa.arquivada) return null;

  // Disciplina pela linha da EAP do card (própria ou herdada); só se o card não tiver uma. `eapTarefaId` não tem FK:
  // linha apagada cai no card manual. A árvore só é lida se alguma fase ainda aguarda — o caso comum do ponto (fase já
  // andando) sai com duas leituras curtas.
  let disciplinaId = tarefa.disciplinaId;
  let projetoDaLinha: string | null = null;
  if (tarefa.eapTarefaId) {
    const linha = await prisma.eapTarefa.findUnique({
      where: { id: tarefa.eapTarefaId },
      select: { projetoId: true, disciplinaId: true },
    });
    projetoDaLinha = linha?.projetoId ?? null;
    disciplinaId = disciplinaId ?? linha?.disciplinaId ?? null;
  }

  const fasesAguardando = async (id: string) =>
    prisma.disciplinaEtapa.count({ where: { disciplinaId: id, status: "aguardando" } });
  if (disciplinaId && (await fasesAguardando(disciplinaId)) === 0) return null;

  let etapaId: string | null = null;
  if (projetoDaLinha && tarefa.eapTarefaId) {
    const linhas = await prisma.eapTarefa.findMany({
      where: { projetoId: projetoDaLinha },
      select: { id: true, parentId: true, disciplinaId: true, etapaId: true },
    });
    const efetiva = efetivasDaArvore(linhas).get(tarefa.eapTarefaId);
    disciplinaId = efetiva?.disciplinaId ?? disciplinaId;
    etapaId = efetiva?.etapaId ?? null;
  }
  if (!disciplinaId) return null;

  const disciplina = await prisma.disciplina.findUnique({ where: { id: disciplinaId }, select: { projetoId: true } });
  if (!disciplina) return null;
  const fases = await prisma.disciplinaEtapa.findMany({
    where: { disciplinaId },
    select: { id: true, etapaId: true, status: true, etapa: { select: { sigla: true } } },
  });
  const alvo = faseQueATarefaInicia({ etapaId, fases });
  if (!alvo) return null;
  const pastas = await prisma.pastaProjeto.findMany({ where: { disciplinaId }, select: { origem: true } });
  if (disciplinaUsaPastas(pastas)) return null;

  if (exigirAutor) {
    const responsavel =
      (await prisma.tarefaResponsavel.count({ where: { tarefaId, userId: exigirAutor.id } })) > 0 ||
      (await prisma.disciplinaResponsavel.count({ where: { disciplinaId, userId: exigirAutor.id } })) > 0;
    if (!responsavel && !(await podeAtuarEmDisciplinaAlheia(exigirAutor))) return null;
  }

  const sigla = fases.find((f) => f.id === alvo.id)?.etapa.sigla ?? "";
  const porOnde = origem === "ponto" ? "hora apontada no ponto" : "card movido no quadro";

  const iniciou = await prisma.$transaction(async (tx) => {
    // Disciplina antes da fase: a ordem de travas de todo escritor de fase (status-pelas-fases-service).
    await travarDisciplina(tx, disciplinaId);
    const g = await tx.disciplinaEtapa.updateMany({
      where: { id: alvo.id, status: "aguardando" },
      data: { status: "em_andamento" },
    });
    if (g.count !== 1) return false;
    await tx.auditLog.create({
      data: {
        userId: autorId,
        modulo: "projetos",
        acao: "fase-iniciada-pela-tarefa",
        entidade: "DisciplinaEtapa",
        entidadeId: alvo.id,
        detalhe: {
          antes: { status: "aguardando" },
          novo: { status: "em_andamento", tarefaId, tarefa: tarefa.titulo.slice(0, 200), origem: porOnde },
        },
      },
    });
    await recalcularStatusDisciplina(tx, disciplinaId, {
      autorId,
      motivo: `fase ${sigla} iniciada pela tarefa "${tarefa.titulo}" (${porOnde})`,
    });
    return true;
  });
  return iniciou ? { projetoId: disciplina.projetoId } : null;
}

/**
 * O mesmo, sem nunca derrubar quem chamou: o card já foi movido (ou a hora apontada) e é isso que vale. A falha fica no
 * log; a fase é tentada de novo na próxima hora apontada no card ou na próxima troca de coluna.
 */
export async function iniciarFaseSemDerrubar(
  tarefaId: string,
  autorId: string | null,
  origem: "quadro" | "ponto",
  exigirAutor?: SubjectAutorizacao,
): Promise<{ projetoId: string } | null> {
  try {
    return await iniciarFasePelaTarefa(tarefaId, autorId, origem, exigirAutor);
  } catch (e) {
    console.error("[projetos] fase não iniciada pela tarefa", { tarefaId, origem }, e);
    return null;
  }
}

/**
 * Card que entrou numa coluna (criado, editado ou arrastado): inicia a fase se a coluna indica início e quem mexeu
 * responde pela disciplina. A primeira coluna é a de menor ordem entre as ativas — onde todo card nasce
 * (`recursos-service`, atas, apontamentos).
 */
export async function iniciarFaseSeCardComecou(
  tarefaId: string,
  destino: { id: string; nome: string; concluido: boolean },
  autor: SubjectAutorizacao,
): Promise<{ projetoId: string } | null> {
  try {
    const primeira = await prisma.tarefaStatus.findFirst({ where: { ativo: true }, orderBy: { ordem: "asc" }, select: { id: true } });
    if (!colunaIndicaInicio(destino, primeira?.id ?? null)) return null;
  } catch (e) {
    console.error("[projetos] fase não iniciada pela tarefa", { tarefaId, origem: "quadro" }, e);
    return null;
  }
  return iniciarFaseSemDerrubar(tarefaId, autor.id, "quadro", autor);
}
