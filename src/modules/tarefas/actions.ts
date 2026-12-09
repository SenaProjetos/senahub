"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { defineAction, ActionError } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";

import { notificarMuitos } from "@/lib/notificar";
import { PRIORIDADES } from "@/modules/tarefas/prioridade";
import { escopoTarefa, tarefasTravadasPeloCronograma } from "@/modules/tarefas/queries";
import { projetoVisivel } from "@/modules/planejamento/queries";
import { avisarCardConcluido } from "@/modules/planejamento/conclusao-aviso-service";
import { iniciarFaseSeCardComecou } from "@/modules/projetos/fase-pela-tarefa-service";
import { camposDoCronogramaAlterados, motivoCampoDoCronograma } from "@/modules/tarefas/regras";
import type { SessionUser } from "@/lib/session";

const base = { modulo: "tarefas", interno: true } as const;
const rev = () => revalidatePath("/tarefas");
/** A fase da disciplina começou pela tarefa: o card da disciplina, na ficha do projeto, muda de status. */
const revFase = (r: { projetoId: string } | null) => {
  if (r) revalidatePath(`/projetos/${r.projetoId}`, "layout");
};

const opt = (s: z.ZodString) => s.optional().or(z.literal(""));

/**
 * Resolve o vínculo tarefa→disciplina: só vale se houver projeto e a disciplina pertencer a ele.
 * Sem projeto, ou disciplina de outro projeto, a tarefa fica sem disciplina.
 */
async function resolverDisciplina(projetoId: string, disciplinaId: string): Promise<string | null> {
  if (!projetoId || !disciplinaId) return null;
  const d = await prisma.disciplina.findUnique({
    where: { id: disciplinaId },
    select: { projetoId: true },
  });
  if (!d || d.projetoId !== projetoId) throw new ActionError("Disciplina não pertence ao projeto.");
  return disciplinaId;
}

async function exigirProjetoVisivel(
  user: Pick<SessionUser, "id" | "superUsuario" | "escopoGlobalPerfil" | "tipo">,
  projetoId?: string,
) {
  if (!projetoId || !(await projetoVisivel(user, projetoId))) {
    throw new ActionError("Projeto não encontrado.");
  }
}

async function exigirDependenciasVisiveis(user: Pick<SessionUser, "id" | "gereTodasTarefas">, dependeDeIds: readonly string[]) {
  const ids = [...new Set(dependeDeIds)];
  if (ids.length === 0) return;
  const encontradas = await prisma.tarefa.count({
    where: { id: { in: ids }, ...escopoTarefa(user) },
  });
  if (encontradas !== ids.length) throw new ActionError("Dependência não encontrada.");
}

async function exigirResponsaveisInternos(responsaveisIds: readonly string[]) {
  const ids = [...new Set(responsaveisIds)];
  if (ids.length === 0) return;
  const encontrados = await prisma.user.count({
    where: { id: { in: ids }, ativo: true, tipo: "interno" },
  });
  if (encontrados !== ids.length) throw new ActionError("Responsável não encontrado.");
}

async function exigirAcessoTarefa(tarefaId: string, user: Pick<SessionUser, "id" | "gereTodasTarefas">) {
  const tarefa = await prisma.tarefa.findFirst({
    where: { id: tarefaId, ...escopoTarefa(user) },
    select: { id: true },
  });
  if (!tarefa) throw new ActionError("Tarefa não encontrada.");
  return tarefa;
}

const tarefaSchema = z.object({
  titulo: z.string().min(1, "Informe o título."),
  descricao: opt(z.string()),
  statusId: z.string().min(1),
  prazo: opt(z.string()),
  prioridade: z.enum(PRIORIDADES).or(z.literal("")).optional(),
  projetoId: opt(z.string()),
  disciplinaId: opt(z.string()),
  responsaveisIds: z.array(z.string()).default([]),
  // `id` OPCIONAL no item: presente = item que já existe no banco (o diálogo o devolve como
  // veio), ausente = item novo digitado agora. É o que permite a edição PRESERVAR a linha em
  // vez de recriá-la — ver `editarTarefa`. Nunca é usado para criar com id escolhido pelo
  // cliente: em `criarTarefa` ele é descartado.
  itens: z
    .array(z.object({ id: z.string().optional(), descricao: z.string().min(1), concluido: z.boolean() }))
    .default([]),
  dependeDeIds: z.array(z.string()).default([]),
});
const editarSchema = tarefaSchema.extend({ id: z.string().min(1) });
const moverSchema = z.object({ id: z.string().min(1), statusId: z.string().min(1) });
const idSchema = z.object({ id: z.string().min(1) });
const toggleItemSchema = z.object({ id: z.string().min(1), concluido: z.boolean() });

export const criarTarefa = defineAction(
  { ...base, acao: "criar-tarefa", entidade: "Tarefa", schema: tarefaSchema },
  async (i, { user }) => {
    if (i.projetoId) await exigirProjetoVisivel(user, i.projetoId);
    await exigirDependenciasVisiveis(user, i.dependeDeIds);
    await exigirResponsaveisInternos(i.responsaveisIds);
    // Item 7: se já nasce num status final, registra a conclusão.
    const statusInicial = await prisma.tarefaStatus.findUnique({ where: { id: i.statusId }, select: { id: true, nome: true, concluido: true } });
    const disciplinaId = await resolverDisciplina(i.projetoId ?? "", i.disciplinaId ?? "");
    const t = await prisma.tarefa.create({
      data: {
        titulo: i.titulo,
        descricao: i.descricao || null,
        statusId: i.statusId,
        concluidaEm: statusInicial?.concluido ? new Date() : null,
        prazo: i.prazo ? new Date(i.prazo) : null,
        prioridade: i.prioridade || null,
        projetoId: i.projetoId || null,
        disciplinaId,
        criadorId: user.id,
        responsaveis: { create: i.responsaveisIds.map((userId) => ({ userId })) },
        // `id` do payload é descartado de propósito: tarefa nova só tem item novo, e aceitar
        // id vindo do cliente deixaria escolher a chave primária da linha.
        itens: { create: i.itens.map((it, idx) => ({ descricao: it.descricao, concluido: it.concluido, ordem: idx })) },
        dependeDe: { create: i.dependeDeIds.map((dependeDeId) => ({ dependeDeId })) },
      },
    });
    if (i.responsaveisIds.length > 0) {
      await notificarMuitos(i.responsaveisIds, {
        titulo: "Nova tarefa atribuída",
        corpo: i.titulo,
        href: "/tarefas",
        tag: `tarefa-${t.id}`,
      });
    }
    // Nasceu numa coluna de trabalho (Em andamento…): a fase da disciplina começa junto.
    if (statusInicial) revFase(await iniciarFaseSeCardComecou(t.id, statusInicial, user));
    rev();
    return { id: t.id };
  },
);

/** Item 27 (beta): só o criador da tarefa ou quem tem `tarefas:gerir_todas` edita/arquiva. */
async function exigirCriadorOuGlobal(tarefaId: string, user: Pick<SessionUser, "id" | "gereTodasTarefas">) {
  if (user.gereTodasTarefas) return;
  const t = await prisma.tarefa.findUnique({ where: { id: tarefaId }, select: { criadorId: true } });
  if (!t) throw new ActionError("Tarefa não encontrada.");
  if (t.criadorId !== user.id) throw new ActionError("Só quem criou a tarefa (ou quem gere as tarefas de todos) pode editá-la.");
}

export const editarTarefa = defineAction(
  { ...base, acao: "editar-tarefa", entidade: "Tarefa", schema: editarSchema },
  async (i, { user }) => {
    const { id, ...r } = i;
    await exigirCriadorOuGlobal(id, user);
    if (r.projetoId) await exigirProjetoVisivel(user, r.projetoId);
    await exigirDependenciasVisiveis(user, r.dependeDeIds);
    await exigirResponsaveisInternos(r.responsaveisIds);
    if (r.dependeDeIds.includes(id)) throw new ActionError("Tarefa não pode depender dela mesma.");
    // Item 7: mantém concluidaEm coerente com o status escolhido na edição.
    const [destino, atual, antigosResp, itensAtuais] = await Promise.all([
      prisma.tarefaStatus.findUnique({ where: { id: r.statusId }, select: { id: true, nome: true, concluido: true } }),
      prisma.tarefa.findUnique({
        where: { id },
        select: { statusId: true, concluidaEm: true, eapTarefaId: true, titulo: true, prazo: true, projetoId: true, disciplinaId: true },
      }),
      prisma.tarefaResponsavel.findMany({ where: { tarefaId: id }, select: { userId: true } }),
      prisma.tarefaItem.findMany({ where: { tarefaId: id }, select: { id: true } }),
    ]);
    // Card que veio do cronograma (F5 — D32): o que a EAP escreve não se edita aqui, senão a
    // próxima reprogramação desfaria a edição sem ninguém ver.
    //
    // Trava SÓ com o cronograma aprovado — a mesma condição em que a sincronização age. Antes
    // da F5 o botão "gerar card" criava card em RASCUNHO, sem responsável; esses cards seguem
    // livres até a aprovação (quando a EAP passa a mandar neles). Linha da EAP apagada solta
    // o card (`eapTarefaId` não tem FK), e ele volta a ser editável por inteiro.
    const travada = atual ? (await tarefasTravadasPeloCronograma([{ id, eapTarefaId: atual.eapTarefaId }])).has(id) : false;
    if (atual && travada) {
      const alterados = camposDoCronogramaAlterados(
        {
          titulo: atual.titulo,
          prazo: atual.prazo ? atual.prazo.toISOString().slice(0, 10) : null,
          projetoId: atual.projetoId,
          disciplinaId: atual.disciplinaId,
          responsaveisIds: antigosResp.map((a) => a.userId),
        },
        {
          titulo: r.titulo,
          prazo: r.prazo ? r.prazo.slice(0, 10) : null,
          projetoId: r.projetoId || null,
          disciplinaId: r.disciplinaId || null,
          responsaveisIds: r.responsaveisIds,
        },
      );
      if (alterados.length > 0) throw new ActionError(motivoCampoDoCronograma(alterados));
    }
    const concluidaEm = destino?.concluido ? (atual?.concluidaEm ?? new Date()) : null;
    const disciplinaId = await resolverDisciplina(r.projetoId ?? "", r.disciplinaId ?? "");

    /**
     * Checklist é reconciliado POR ID, não recriado.
     *
     * Antes eram `deleteMany` + `createMany`: cada edição da tarefa apagava todos os itens e
     * criava outros com ids NOVOS. O texto e o `concluido` sobreviviam (vêm do formulário),
     * mas os IDS trocavam — e `Pendencia.tarefaItemId` / `ApontamentoCoordenacao.tarefaItemId`
     * são ponteiros SEM FK, então ficavam órfãos e a próxima transição do apontamento
     * estourava P2025 ("Erro ao processar a solicitação." na tela do usuário).
     *
     * Agora: item com `id` conhecido é ATUALIZADO, item sem `id` é criado, e só some do banco
     * o que o usuário realmente removeu na tela — o vínculo apontamento↔item sobrevive à edição.
     */
    const idsAtuais = new Set(itensAtuais.map((it) => it.id));
    const manter = r.itens.map((it) => it.id).filter((itemId): itemId is string => !!itemId && idsAtuais.has(itemId));
    await prisma.$transaction([
      prisma.tarefa.update({
        where: { id },
        data: {
          titulo: r.titulo,
          descricao: r.descricao || null,
          statusId: r.statusId,
          concluidaEm,
          prazo: r.prazo ? new Date(r.prazo) : null,
          prioridade: r.prioridade || null,
          projetoId: r.projetoId || null,
          disciplinaId,
        },
      }),
      prisma.tarefaResponsavel.deleteMany({ where: { tarefaId: id } }),
      prisma.tarefaResponsavel.createMany({
        data: r.responsaveisIds.map((userId) => ({ tarefaId: id, userId })),
        skipDuplicates: true,
      }),
      prisma.tarefaItem.deleteMany({ where: { tarefaId: id, id: { notIn: manter } } }),
      ...r.itens.map((it, idx) =>
        it.id && idsAtuais.has(it.id)
          ? prisma.tarefaItem.update({
              where: { id: it.id },
              data: { descricao: it.descricao, concluido: it.concluido, ordem: idx },
            })
          : prisma.tarefaItem.create({
              data: { tarefaId: id, descricao: it.descricao, concluido: it.concluido, ordem: idx },
            }),
      ),
      prisma.tarefaDependencia.deleteMany({ where: { tarefaId: id } }),
      prisma.tarefaDependencia.createMany({
        data: r.dependeDeIds.map((dependeDeId) => ({ tarefaId: id, dependeDeId })),
        skipDuplicates: true,
      }),
    ]);
    // Concluiu agora (não estava concluída): quem valida a EAP é avisado.
    if (destino?.concluido && !atual?.concluidaEm) {
      await avisarCardConcluido({ tarefaId: id, autorId: user.id, autorNome: user.name });
    }
    // Mudou de coluna para uma de trabalho: a fase da disciplina começa (fase-pela-tarefa.ts).
    if (destino && atual && atual.statusId !== r.statusId) revFase(await iniciarFaseSeCardComecou(id, destino, user));
    // Notifica só quem foi ADICIONADO agora como responsável (exceto o próprio editor).
    const jaResp = new Set(antigosResp.map((a) => a.userId));
    const novosResp = r.responsaveisIds.filter((uid) => !jaResp.has(uid) && uid !== user.id);
    if (novosResp.length > 0) {
      await notificarMuitos(novosResp, {
        titulo: "Tarefa atribuída a você",
        corpo: r.titulo,
        href: "/tarefas",
        tag: `tarefa-${id}`,
      });
    }
    rev();
    return { id };
  },
);

/** Drag do Kanban. Responsáveis, criador e perfis globais podem mover; tarefa bloqueada não entra em coluna concluída. */
export const moverTarefa = defineAction(
  { ...base, acao: "mover-tarefa", entidade: "Tarefa", schema: moverSchema },
  async (i, { user }) => {
    await exigirAcessoTarefa(i.id, user);
    const destino = await prisma.tarefaStatus.findUnique({ where: { id: i.statusId } });
    if (!destino) throw new ActionError("Status não encontrado.");
    if (destino.concluido) {
      const deps = await prisma.tarefaDependencia.findMany({
        where: { tarefaId: i.id },
        include: { dependeDe: { select: { status: { select: { concluido: true } } } } },
      });
      if (deps.some((d) => !d.dependeDe.status.concluido)) {
        throw new ActionError("Tarefa bloqueada: conclua as dependências primeiro.");
      }
    }
    // Item 7: marca a data de conclusão ao entrar num status final (preserva a 1ª);
    // limpa ao reabrir (sair de um status concluído).
    const atual = await prisma.tarefa.findUnique({ where: { id: i.id }, select: { statusId: true, concluidaEm: true } });
    // Mudou de coluna para uma de trabalho: a fase da disciplina começa (fase-pela-tarefa.ts). Depois da escrita do card.
    const aposMover = async () => {
      if (atual && atual.statusId !== i.statusId) revFase(await iniciarFaseSeCardComecou(i.id, destino, user));
    };
    // Primeira conclusão: escrita condicionada a `concluidaEm: null`, para dois cliques (ou dois aparelhos) no "Terminei"
    // não avisarem duas vezes — só quem de fato gravou a conclusão avisa o gestor.
    if (destino.concluido && !atual?.concluidaEm) {
      const g = await prisma.tarefa.updateMany({ where: { id: i.id, concluidaEm: null }, data: { statusId: i.statusId, concluidaEm: new Date() } });
      if (g.count === 1) await avisarCardConcluido({ tarefaId: i.id, autorId: user.id, autorNome: user.name });
      await aposMover();
      rev();
      return { id: i.id };
    }
    await prisma.tarefa.update({
      where: { id: i.id },
      data: {
        statusId: i.statusId,
        concluidaEm: destino.concluido ? (atual?.concluidaEm ?? new Date()) : null,
      },
    });
    await aposMover();
    rev();
    return { id: i.id };
  },
);

export const toggleItemTarefa = defineAction(
  { ...base, acao: "toggle-item-tarefa", entidade: "TarefaItem", schema: toggleItemSchema },
  async (i, { user }) => {
    const item = await prisma.tarefaItem.findFirst({
      where: { id: i.id, tarefa: escopoTarefa(user) },
      select: { id: true },
    });
    if (!item) throw new ActionError("Item da tarefa não encontrado.");
    await prisma.tarefaItem.update({ where: { id: item.id }, data: { concluido: i.concluido } });
    rev();
    return { id: i.id };
  },
);

export const arquivarTarefa = defineAction(
  { ...base, acao: "arquivar-tarefa", entidade: "Tarefa", schema: idSchema },
  async (i, { user }) => {
    await exigirCriadorOuGlobal(i.id, user);
    await prisma.tarefa.update({ where: { id: i.id }, data: { arquivada: true } });
    rev();
    return { id: i.id };
  },
);

const comentarioSchema = z
  .object({
    tarefaId: z.string().min(1),
    texto: z.string().max(2000).default(""),
    anexoPath: z.string().optional(),
    anexoNome: z.string().optional(),
    anexoMime: z.string().optional(),
  })
  .refine((v) => v.texto.trim().length > 0 || !!v.anexoPath, { message: "Comentário vazio.", path: ["texto"] });

export const comentarTarefa = defineAction(
  { ...base, acao: "comentar-tarefa", entidade: "TarefaComentario", schema: comentarioSchema },
  async (i, { user }) => {
    await exigirAcessoTarefa(i.tarefaId, user);
    const c = await prisma.tarefaComentario.create({
      data: {
        tarefaId: i.tarefaId,
        autorId: user.id,
        texto: i.texto,
        anexoPath: i.anexoPath || null,
        anexoNome: i.anexoNome || null,
        anexoMime: i.anexoMime || null,
      },
    });
    rev();
    return { id: c.id };
  },
);

export const removerComentario = defineAction(
  { ...base, acao: "rm-comentario-tarefa", entidade: "TarefaComentario", schema: idSchema },
  async (i, { user }) => {
    const c = await prisma.tarefaComentario.findFirst({
      where: { id: i.id, tarefa: escopoTarefa(user) },
      select: { autorId: true },
    });
    if (!c) throw new ActionError("Comentário não encontrado.");
    if (c.autorId !== user.id && !user.superUsuario) throw new ActionError("Só o autor remove.");
    await prisma.tarefaComentario.delete({ where: { id: i.id } });
    rev();
    return { id: i.id };
  },
);
