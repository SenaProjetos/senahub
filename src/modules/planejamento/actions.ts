"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { defineAction, ActionError } from "@/lib/with-action";
import { can, podeVerFinanceiro } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { paraDataUtc, paraDia } from "@/modules/planejamento/agenda";
import { REFINE_PAUSAS_LIDAS, lerPausas, pausasComLidas, pausasSchema } from "@/modules/planejamento/pausas-schema";
import { fotoDaExecucao, statusAoDesbloquear } from "@/modules/planejamento/execucao";
import { registrarExecucaoSchema } from "@/modules/planejamento/execucao-schema";
import { registrarExecucaoNaLinha } from "@/modules/planejamento/execucao-service";
import { inicioDoDiaUtc } from "@/lib/data";
import { notificarMuitos } from "@/lib/notificar";
import { whereAudiencia, wherePermissao } from "@/lib/audiencias";
import {
  aprovarCronograma,
  avaliarQualidade,
  gravarSaude,
  replanejar,
} from "@/modules/planejamento/service";
import { previaDatasDosCards } from "@/modules/planejamento/card-eap/sincronizar-service";
import { herdarResponsaveisNoProjeto, sincronizarCards } from "@/modules/planejamento/recursos-service";
import { gravarApuracaoValorAgregado } from "@/modules/planejamento/valor-agregado-service";
import { reservarIdsParaLinhas } from "@/modules/planejamento/id-corporativo";
import { valorInicialDaLinha } from "@/modules/planejamento/dicionario/regras";
import { trocarPredecessoras } from "@/modules/planejamento/dependencias-service";
import { MAX_LINHAS, alinharDisciplinasNoBanco } from "@/modules/planejamento/disciplina-linha-service";
import { avancarLinha, inserirLinhaAcima, moverLinha, moverLinhaNoNivel, recuarLinha } from "@/modules/planejamento/arvore-service";
import { MAX_LINHAS_LOTE } from "@/modules/planejamento/arvore-lote";
import { avancarEmLote, carregarLote, excluirEmLote, moverEmLote, recuarEmLote } from "@/modules/planejamento/arvore-lote-service";
import { lerTarefasColadas } from "@/modules/planejamento/colar-tarefas";
import { criarTarefasEmLote } from "@/modules/planejamento/colar-tarefas-service";
import { colarBloco } from "@/modules/planejamento/colar-bloco-service";
import { gerarEapDasDisciplinasNoProjeto } from "@/modules/planejamento/modelos/disciplina-service";
import { gerarEapPelasFasesNoProjeto } from "@/modules/planejamento/modelos/pelas-fases-service";
import { apagarEapDoProjeto } from "@/modules/planejamento/apagar-eap-service";
import { aposMudarEap } from "@/modules/planejamento/pos-eap";
import { avisarCascata, fotoAntesDaDataReal, fotoAntesDaDataStatus, fotoAntesDaPausa } from "@/modules/planejamento/cascata-service";
import { comPassoDaAction, projetoDaLinha, rotuloDaLinha } from "@/modules/planejamento/desfazer/passo";
import { noEscopoDoProjeto } from "@/modules/planejamento/escopo";
import { lerDataDigitada } from "@/modules/planejamento/datas-linha";
import { definirInicioDaLinha, definirTerminoDaLinha, moverRestricoesDoProjeto } from "@/modules/planejamento/datas-linha-service";
import { desfazerUltimoPasso, descartarPassos } from "@/modules/planejamento/desfazer/service";
import { editarLinhaNoBanco, faseDaLinha, salvarLinhaNoBanco } from "@/modules/planejamento/linha-service";
import {
  abrirRevisao,
  cancelarRevisao,
  exigirPlanoEditavel,
  exigirPlanoEditavelDaLinha,
} from "@/modules/planejamento/trava-plano-service";

const plan = { modulo: "planejamento", recurso: "planejamento", permissao: "gerir" } as const;
const rec = { modulo: "recursos", recurso: "recursos", permissao: "gerir" } as const;

const revProjeto = (projetoId: string) => {
  revalidatePath(`/planejamento/${projetoId}`);
  revalidatePath("/planejamento");
};
const revRecursos = () => revalidatePath("/recursos");
/** A fase de uma disciplina começou pela linha (fase-pela-tarefa): o card da disciplina, no projeto, muda de status. */
const revFase = (projetoId: string, faseIniciada: boolean) => {
  if (faseIniciada) revalidatePath(`/projetos/${projetoId}`, "layout");
};


const opt = (s: z.ZodString) => s.optional().or(z.literal(""));

// ── EAP ──────────────────────────────────────────────────────

const duracao = z
  .number()
  .positive("A duração precisa ser maior que zero.")
  .max(9999, "Duração grande demais — divida a atividade.");
const diaOpcional = opt(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."));

/**
 * B2: a linha se cria pela DURAÇÃO (dias úteis), como no MS Project — as datas saem do motor. Antes o
 * editor pedia início e fim, gravava a diferença em dias CORRIDOS e o motor, que conta dias úteis,
 * esticava a barra no primeiro reagendamento.
 */
const tarefaSchema = z
  .object({
    projetoId: z.string().min(1),
    parentId: opt(z.string()),
    disciplinaId: opt(z.string()),
    /** F7.0: fase da linha (catálogo de fases). Vazio = sem fase. */
    etapaId: opt(z.string()),
    nome: z.string().min(1, "Informe o nome."),
    /** Dias ÚTEIS. Ignorada no marco (duração 0 por definição). */
    duracaoDias: duracao.optional(),
    /** "Não iniciar antes de" (D34 — o alfinete). Vazio = o motor decide pelas dependências. */
    naoIniciarAntesDe: diaOpcional,
    progresso: z.number().int().min(0).max(100).default(0),
    marco: z.boolean().default(false),
  })
  .refine((v) => v.marco || v.duracaoDias != null, {
    message: "Informe a duração em dias úteis.",
    path: ["duracaoDias"],
  });
const editarSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1, "Informe o nome."),
  disciplinaId: opt(z.string()),
  /** F7.0: fase da linha. Ausente = não mexe; vazio = tira a fase. */
  etapaId: opt(z.string()),
  /** Dias ÚTEIS. Ausente = mantém. Ignorada em agrupamento (deriva dos filhos) e no marco (0). */
  duracaoDias: duracao.optional(),
  progresso: z.number().int().min(0).max(100),
  /** O % que a tela mostrava (`EdicaoLinha.progressoMostrado`): separa "mudou o %" de "mandou o % junto". */
  progressoMostrado: z.number().int().min(0).max(100).optional(),
  marco: z.boolean().default(false),
});
const idSchema = z.object({ id: z.string().min(1) });
const projetoIdSchema = z.object({ projetoId: z.string().min(1) });
const depSchema = z.object({ tarefaId: z.string().min(1), predecessoraId: z.string().min(1) });
const tipoVinculoSchema = z.enum(["fs", "ss", "ff", "sf"], { message: "Tipo de vínculo inválido." });
const vincularSchema = depSchema.extend({
  tipo: tipoVinculoSchema.default("fs"),
  lagDias: z.number().finite().default(0),
});
const editarVinculoSchema = depSchema.extend({
  tipo: tipoVinculoSchema,
  lagDias: z.number().finite(),
});
const bloqueioSchema = z.object({
  id: z.string().min(1),
  motivo: z.string().min(3, "Descreva o motivo do bloqueio."),
  previsaoDesbloqueio: opt(z.string()),
  origemId: opt(z.string()),
});
const restricaoSchema = z.object({
  id: z.string().min(1),
  tipo: z
    .enum([
      "iniciar_em",
      "iniciar_nao_antes_de",
      "iniciar_nao_depois_de",
      "terminar_em",
      "terminar_nao_antes_de",
      "terminar_nao_depois_de",
    ], { message: "Tipo de restrição inválido." })
    .nullable(),
  data: opt(z.string()),
});
const gerarTarefaSchema = z.object({ eapTarefaId: z.string().min(1) });

/**
 * Ponte EAP → card do projetista, sob demanda. Desde a F5 o card nasce SOZINHO quando o
 * cronograma é aprovado (e acompanha cada reprogramação — `sincronizarCards`); este botão só
 * força a sincronização para a linha e devolve o card dela.
 *
 * Recusa em rascunho (D14): card de cronograma não aprovado mostraria ao projetista um
 * prazo que ninguém combinou. E recusa linha que não gera card (D24), dizendo por quê —
 * antes o botão criava card para qualquer linha, sem responsável, até para marco.
 */
export const gerarTarefaDeEap = defineAction(
  { ...plan, acao: "gerar-tarefa-eap", entidade: "Tarefa", schema: gerarTarefaSchema },
  noEscopoDoProjeto(async (i) => projetoDaLinha(i.eapTarefaId), async (i, { user }) => {
    const existente = await prisma.tarefa.findUnique({
      where: { eapTarefaId: i.eapTarefaId },
      select: { id: true },
    });
    if (existente) return { id: existente.id, jaExistia: true };

    const eap = await prisma.eapTarefa.findUnique({
      where: { id: i.eapTarefaId },
      select: { projetoId: true, projeto: { select: { cronograma: { select: { aprovado: true } } } } },
    });
    if (!eap) throw new ActionError("Etapa da EAP não encontrada.");
    if (!eap.projeto.cronograma?.aprovado) {
      throw new ActionError("O card nasce quando o cronograma é aprovado — rascunho não gera card.");
    }

    await sincronizarCards(prisma, eap.projetoId, user.id);
    const card = await prisma.tarefa.findUnique({ where: { eapTarefaId: i.eapTarefaId }, select: { id: true } });
    if (!card) {
      throw new ActionError(
        "Esta linha não gera card: precisa ser uma atividade da equipe (não marco nem etapa de terceiro), com alguém escalado, e ainda não concluída.",
      );
    }
    revalidatePath("/tarefas");
    return { id: card.id, jaExistia: false };
  }),
);

export const criarEapTarefa = defineAction(
  { ...plan, acao: "criar-eap", entidade: "EapTarefa", schema: tarefaSchema },
  comPassoDaAction(
    { projetoDe: async (i) => i.projetoId, rotulo: (i) => `Nova tarefa "${i.nome}"` },
    async (i, { user }) => {
    await exigirPlanoEditavel(i.projetoId);
    const [max, cronograma, pai] = await Promise.all([
      prisma.eapTarefa.aggregate({ where: { projetoId: i.projetoId }, _max: { ordem: true } }),
      prisma.cronogramaProjeto.findUnique({ where: { projetoId: i.projetoId }, select: { inicioProjeto: true } }),
      i.parentId
        ? prisma.eapTarefa.findUnique({ where: { id: i.parentId }, select: { projetoId: true, tipoEap: true } })
        : Promise.resolve(null),
    ]);
    if (i.parentId && (!pai || pai.projetoId !== i.projetoId)) {
      throw new ActionError("Linha-mãe não encontrada neste projeto.");
    }
    if (pai?.tipoEap === "mrc") throw new ActionError("Marco não tem subtarefas — escolha outra linha-mãe.");
    const etapaId = await faseDaLinha(i.projetoId, i.etapaId);
    const tipoEap = i.marco ? "mrc" : "atv";
    const [idCorporativo] = await reservarIdsParaLinhas(prisma, [tipoEap]);
    // Datas provisórias (a coluna é obrigatória): `aposMudarEap`, logo abaixo, reagenda e grava as
    // datas que o motor calcula a partir da duração, das dependências e do calendário.
    const provisoria = i.naoIniciarAntesDe
      ? paraDataUtc(i.naoIniciarAntesDe)
      : (cronograma?.inicioProjeto ?? inicioDoDiaUtc());
    // dicionario-ok: linha nova nasce GEN (R6).
    const t = await prisma.eapTarefa.create({
      data: {
        idCorporativo,
        projetoId: i.projetoId,
        parentId: i.parentId || null,
        disciplinaId: i.disciplinaId || null,
        etapaId,
        nome: i.nome,
        inicioPrevisto: provisoria,
        fimPrevisto: provisoria,
        progresso: i.marco ? 0 : i.progresso,
        // Marco tem duração 0 por definição (Doc 03 §11).
        tipoEap,
        tarefaDicionarioId: valorInicialDaLinha(tipoEap),
        duracaoDias: i.marco ? 0 : i.duracaoDias!,
        ...(i.naoIniciarAntesDe
          ? { restricaoTipo: "iniciar_nao_antes_de" as const, restricaoData: paraDataUtc(i.naoIniciarAntesDe) }
          : {}),
        ordem: (max._max.ordem ?? -1) + 1,
      },
    });
    // D22: o responsável da disciplina desce para a linha nova.
    await herdarResponsaveisNoProjeto(prisma, i.projetoId, [t.id]);
    await aposMudarEap(i.projetoId, user.id);
    revProjeto(i.projetoId);
    return { id: t.id };
    },
  ),
);

/**
 * 2026-11-24: o 100% sem término real conclui pelo planejado — datas reais são de `cronograma:executado`, então só quem
 * a tem; "hoje" é o mesmo dia do "Atualizar tarefa".
 */
async function opcoesDoPercentual(user: Parameters<typeof can>[0]) {
  return { hoje: paraDia(inicioDoDiaUtc()), podeExecucao: await can(user, "cronograma", "executado") };
}

export const editarEapTarefa = defineAction(
  { ...plan, acao: "editar-eap", entidade: "EapTarefa", schema: editarSchema },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.id), rotulo: (i) => `Editar "${i.nome}"` },
    async (i, { user }) => {
    const t = await editarLinhaNoBanco(i, user.id, await opcoesDoPercentual(user));
    await aposMudarEap(t.projetoId, user.id);
    revProjeto(t.projetoId);
    revFase(t.projetoId, t.faseIniciada);
    return { id: i.id, conclusao: t.conclusao };
    },
  ),
);

/**
 * Estrutura da árvore como no Project: inserir acima, recuar (vira subtarefa da de cima) e avançar (sobe um nível).
 * Regras em `arvore-eap.ts`; cada uma reagenda o projeto UMA vez.
 */
export const inserirEapTarefaAcima = defineAction(
  { ...plan, acao: "inserir-eap-acima", entidade: "EapTarefa", schema: idSchema },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.id), rotulo: () => "Inserir linha" },
    async (i, { user }) => {
    await exigirPlanoEditavelDaLinha(i.id);
    const r = await inserirLinhaAcima(i.id);
    await aposMudarEap(r.projetoId, user.id);
    revProjeto(r.projetoId);
    return { id: r.novaId };
    },
  ),
);

export const recuarEapTarefa = defineAction(
  {
    ...plan,
    acao: "recuar-eap",
    entidade: "EapTarefa",
    schema: idSchema,
    capturarAntes: (i) => prisma.eapTarefa.findUnique({ where: { id: i.id }, select: { parentId: true, ordem: true, disciplinaId: true, etapaId: true } }),
  },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.id), rotulo: rotuloDaLinha("Recuar") },
    async (i, { user }) => {
    await exigirPlanoEditavelDaLinha(i.id);
    const r = await recuarLinha(i.id);
    await aposMudarEap(r.projetoId, user.id);
    revProjeto(r.projetoId);
    return { paiVirouAgrupamentoComGente: r.paiVirouAgrupamentoComGente };
    },
  ),
);

export const avancarEapTarefa = defineAction(
  {
    ...plan,
    acao: "avancar-eap",
    entidade: "EapTarefa",
    schema: idSchema,
    capturarAntes: (i) => prisma.eapTarefa.findUnique({ where: { id: i.id }, select: { parentId: true, ordem: true, disciplinaId: true, etapaId: true } }),
  },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.id), rotulo: rotuloDaLinha("Avançar") },
    async (i, { user }) => {
    await exigirPlanoEditavelDaLinha(i.id);
    const r = await avancarLinha(i.id);
    await aposMudarEap(r.projetoId, user.id);
    revProjeto(r.projetoId);
    return { ok: true };
    },
  ),
);

/** Arrastar a linha: vai para antes/depois de outra, no nível dela, com as subtarefas junto. */
export const moverEapTarefa = defineAction(
  {
    ...plan,
    acao: "mover-eap",
    entidade: "EapTarefa",
    schema: z.object({ id: z.string().min(1), alvoId: z.string().min(1), posicao: z.enum(["antes", "depois"]) }),
    capturarAntes: (i) => prisma.eapTarefa.findUnique({ where: { id: i.id }, select: { parentId: true, ordem: true, disciplinaId: true, etapaId: true } }),
  },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.id), rotulo: rotuloDaLinha("Mover") },
    async (i, { user }) => {
    await exigirPlanoEditavelDaLinha(i.id);
    const r = await moverLinha(i.id, i.alvoId, i.posicao);
    await aposMudarEap(r.projetoId, user.id);
    revProjeto(r.projetoId);
    return { ok: true };
    },
  ),
);

/** Mover para cima/baixo no mesmo nível (menu da linha, Alt+Shift+↑/↓). */
export const moverEapTarefaNoNivel = defineAction(
  {
    ...plan,
    acao: "mover-eap",
    entidade: "EapTarefa",
    schema: z.object({ id: z.string().min(1), direcao: z.union([z.literal(-1), z.literal(1)]) }),
    capturarAntes: (i) => prisma.eapTarefa.findUnique({ where: { id: i.id }, select: { parentId: true, ordem: true, disciplinaId: true, etapaId: true } }),
  },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.id), rotulo: rotuloDaLinha("Mover") },
    async (i, { user }) => {
    await exigirPlanoEditavelDaLinha(i.id);
    const r = await moverLinhaNoNivel(i.id, i.direcao);
    await aposMudarEap(r.projetoId, user.id);
    revProjeto(r.projetoId);
    return { ok: true };
    },
  ),
);

// ── Datas digitadas na tabela (Fase D) ──────────────────────────────────────────────────────────────────────
const diaIso = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida. Use dd/mm/aaaa.")
  .refine((v) => lerDataDigitada(v, "2000-01-01").ok, "Data inválida. Use dd/mm/aaaa.");

/** O início digitado na célula: vira a restrição "não iniciar antes de" (o alfinete); a duração se mantém. */
export const definirInicioEapTarefa = defineAction(
  { ...plan, acao: "definir-inicio-eap", entidade: "EapTarefa", schema: z.object({ id: z.string().min(1), data: diaIso }), entidadeId: (_d, i) => i.id },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.id), rotulo: rotuloDaLinha("Início de") },
    async (i, { user }) => {
      await exigirPlanoEditavelDaLinha(i.id);
      const r = await definirInicioDaLinha({ id: i.id, data: i.data });
      await aposMudarEap(r.projetoId, user.id);
      revProjeto(r.projetoId);
      // O motor pode não conseguir começar na data pedida (predecessora, dia não útil): a tela avisa a data real.
      const t = await prisma.eapTarefa.findUnique({ where: { id: i.id }, select: { inicioPrevisto: true } });
      return { inicio: t ? paraDia(t.inicioPrevisto) : i.data, pedido: i.data };
    },
  ),
);

/** O término digitado na célula: vira a DURAÇÃO (dias úteis do início do motor até a data); não cria restrição. */
export const definirTerminoEapTarefa = defineAction(
  { ...plan, acao: "definir-termino-eap", entidade: "EapTarefa", schema: z.object({ id: z.string().min(1), data: diaIso }), entidadeId: (_d, i) => i.id },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.id), rotulo: rotuloDaLinha("Término de") },
    async (i, { user }) => {
      await exigirPlanoEditavelDaLinha(i.id);
      const r = await definirTerminoDaLinha({ id: i.id, data: i.data });
      await aposMudarEap(r.projetoId, user.id);
      revProjeto(r.projetoId);
      return { duracaoDias: r.duracaoDias };
    },
  ),
);

// ── Várias linhas de uma vez (Fase C) ────────────────────────────────────────────────────────────────────────
// UMA chamada, UMA transação (tudo ou nada), UM reagendamento e UM passo de desfazer — a seleção do cronograma.

const lote = z.object({
  ids: z
    .array(z.string().min(1))
    .min(1, "Escolha ao menos uma linha.")
    .max(MAX_LINHAS_LOTE, `Escolha no máximo ${MAX_LINHAS_LOTE} linhas de uma vez.`),
});
const loteDirecao = lote.extend({ direcao: z.union([z.literal(-1), z.literal(1)]) });
const linhasTxt = (n: number) => (n === 1 ? "1 linha" : `${n} linhas`);
const projetoDoLote = <I extends { ids: string[] }>(i: I) => projetoDaLinha(i.ids[0]);
/** Valida o lote (de UM projeto, linhas existentes) e SÓ ENTÃO trava/marca o plano: a guarda marca a revisão como alterada. */
async function exigirLoteEditavel(ids: readonly string[]): Promise<string> {
  const { projetoId } = await carregarLote(ids);
  await exigirPlanoEditavel(projetoId);
  return projetoId;
}
/** O projeto vai no resultado: a auditoria de um lote aponta o projeto, e uma linha excluída já não existe para apontar. */
const entidadeDoLote = (d: unknown) => (d as { projetoId?: string } | null)?.projetoId;
/** O antes de cada linha do lote (pai, posição, disciplina e fase — o vazio segue o lugar): a auditoria de recuar/avançar/mover/excluir guarda o que mudou. */
const antesDoLote = (i: { ids: string[] }) =>
  prisma.eapTarefa.findMany({ where: { id: { in: i.ids } }, select: { id: true, nome: true, parentId: true, ordem: true, disciplinaId: true, etapaId: true } });

export const recuarEapTarefas = defineAction(
  { ...plan, acao: "recuar-eap-lote", entidade: "EapTarefa", schema: lote, entidadeId: entidadeDoLote, capturarAntes: antesDoLote },
  comPassoDaAction(
    { projetoDe: projetoDoLote, rotulo: (i) => `Recuar ${linhasTxt(i.ids.length)}` },
    async (i, { user }) => {
      await exigirLoteEditavel(i.ids);
      const r = await recuarEmLote(i.ids);
      await aposMudarEap(r.projetoId, user.id);
      revProjeto(r.projetoId);
      return { projetoId: r.projetoId, linhas: r.linhas, paisComGente: r.paisComGente };
    },
  ),
);

export const avancarEapTarefas = defineAction(
  { ...plan, acao: "avancar-eap-lote", entidade: "EapTarefa", schema: lote, entidadeId: entidadeDoLote, capturarAntes: antesDoLote },
  comPassoDaAction(
    { projetoDe: projetoDoLote, rotulo: (i) => `Avançar ${linhasTxt(i.ids.length)}` },
    async (i, { user }) => {
      await exigirLoteEditavel(i.ids);
      const r = await avancarEmLote(i.ids);
      await aposMudarEap(r.projetoId, user.id);
      revProjeto(r.projetoId);
      return { projetoId: r.projetoId, linhas: r.linhas };
    },
  ),
);

export const moverEapTarefasNoNivel = defineAction(
  { ...plan, acao: "mover-eap-lote", entidade: "EapTarefa", schema: loteDirecao, entidadeId: entidadeDoLote, capturarAntes: antesDoLote },
  comPassoDaAction(
    { projetoDe: projetoDoLote, rotulo: (i) => `Mover ${linhasTxt(i.ids.length)}` },
    async (i, { user }) => {
      await exigirLoteEditavel(i.ids);
      const r = await moverEmLote(i.ids, i.direcao);
      await aposMudarEap(r.projetoId, user.id);
      revProjeto(r.projetoId);
      return { projetoId: r.projetoId, linhas: r.linhas };
    },
  ),
);

export const excluirEapTarefas = defineAction(
  { ...plan, acao: "excluir-eap-lote", entidade: "EapTarefa", schema: lote, entidadeId: entidadeDoLote, capturarAntes: antesDoLote },
  comPassoDaAction(
    { projetoDe: projetoDoLote, rotulo: (i) => `Excluir ${linhasTxt(i.ids.length)}` },
    async (i, { user }) => {
      await exigirLoteEditavel(i.ids);
      const r = await excluirEmLote(i.ids);
      // Reagenda: sucessoras podem andar e o agrupamento-pai se refaz. (O card da linha excluída fica — nunca se apaga card.)
      await aposMudarEap(r.projetoId, user.id);
      revProjeto(r.projetoId);
      return { projetoId: r.projetoId, linhas: r.linhas, excluidas: r.excluidas };
    },
  ),
);

/**
 * "Novas tarefas": várias tarefas de uma vez a partir de um texto colado (uma por linha, `Nome<TAB>duração`). O texto vai
 * ao servidor CRU e é lido aqui com `lerTarefasColadas`, a mesma função da prévia da tela — nunca há duas leituras.
 * Entram abaixo de `depoisDeId`, no nível dele (`null` = fim da lista), com a disciplina do agrupamento (A1).
 */
export const criarEapTarefasEmLote = defineAction(
  {
    ...plan,
    acao: "criar-eap-lote",
    entidade: "EapTarefa",
    schema: z.object({
      projetoId: z.string().min(1),
      depoisDeId: z.string().min(1).nullable(),
      texto: z.string().max(100_000, "O texto colado é grande demais."),
    }),
    entidadeId: (_d, i) => i.projetoId,
    // O texto fica de fora da auditoria (pode ser enorme): ela guarda o projeto e a linha de referência.
    redact: ["texto"],
  },
  comPassoDaAction(
    {
      projetoDe: async (i) => i.projetoId,
      rotulo: (i) => {
        const r = lerTarefasColadas(i.texto);
        return r.ok ? `Colar ${r.tarefas.length === 1 ? "1 tarefa" : `${r.tarefas.length} tarefas`}` : "Colar tarefas";
      },
    },
    async (i, { user }) => {
      const leitura = lerTarefasColadas(i.texto);
      if (!leitura.ok) throw new ActionError(leitura.linha > 0 ? `Linha ${leitura.linha}: ${leitura.erro}` : leitura.erro);
      await exigirPlanoEditavel(i.projetoId);
      const r = await criarTarefasEmLote({ projetoId: i.projetoId, depoisDeId: i.depoisDeId, tarefas: leitura.tarefas });
      await aposMudarEap(i.projetoId, user.id);
      revProjeto(i.projetoId);
      return { criadas: r.ids.length };
    },
  ),
);

/**
 * Colar o bloco copiado (a linha e tudo dentro dela) abaixo de `depoisDeId`, no nível dele (`null` = fim da lista).
 * Estrutura, duração, marcos e vínculos internos vêm junto; pessoas, horas, % e restrições não. A disciplina é a do
 * agrupamento de destino (A1). Um passo de desfazer.
 */
export const colarEapBloco = defineAction(
  {
    ...plan,
    acao: "colar-eap-bloco",
    entidade: "EapTarefa",
    schema: z.object({
      projetoId: z.string().min(1),
      origemIds: z
        .array(z.string().min(1))
        .min(1, "Copie linhas antes de colar.")
        .max(MAX_LINHAS_LOTE, `Copie no máximo ${MAX_LINHAS_LOTE} linhas de uma vez.`),
      depoisDeId: z.string().min(1).nullable(),
    }),
    entidadeId: (_d, i) => i.projetoId,
  },
  comPassoDaAction(
    {
      projetoDe: async (i) => i.projetoId,
      rotulo: (i) => `Colar ${i.origemIds.length === 1 ? "1 linha copiada" : `${i.origemIds.length} linhas copiadas`}`,
    },
    async (i, { user }) => {
      await exigirPlanoEditavel(i.projetoId);
      const r = await colarBloco({ projetoId: i.projetoId, origemIds: i.origemIds, depoisDeId: i.depoisDeId });
      await aposMudarEap(i.projetoId, user.id);
      revProjeto(i.projetoId);
      return { criadas: r.criadas };
    },
  ),
);

/**
 * O botão do achado "disciplina diferente do agrupamento" (Fase A, A2): passa as linhas para a disciplina e a fase do
 * agrupamento em que estão. Recalcula do banco (a lista da tela pode estar velha) e recusa com o plano aprovado.
 */
export const alinharDisciplinaAoAgrupamento = defineAction(
  {
    ...plan,
    acao: "alinhar-disciplina-eap",
    entidade: "EapTarefa",
    schema: z.object({
      projetoId: z.string().min(1),
      tarefaIds: z.array(z.string().min(1)).min(1, "Escolha ao menos uma linha.").max(MAX_LINHAS, `Corrija no máximo ${MAX_LINHAS} linhas de uma vez.`),
    }),
    entidadeId: (_data, i) => i.projetoId,
    // O antes de cada linha pedida (disciplina e fase): a correção é em massa e o log só guardaria os ids.
    capturarAntes: (i) =>
      prisma.eapTarefa.findMany({
        where: { projetoId: i.projetoId, id: { in: i.tarefaIds } },
        select: { id: true, disciplinaId: true, etapaId: true },
      }),
  },
  comPassoDaAction(
    { projetoDe: async (i) => i.projetoId, rotulo: () => "Corrigir a disciplina das linhas" },
    async (i, { user }) => {
    const { corrigidas } = await alinharDisciplinasNoBanco(i.projetoId, i.tarefaIds);
    if (corrigidas.length === 0) throw new ActionError("Nada a corrigir: as linhas já estão na disciplina do agrupamento.");
    await aposMudarEap(i.projetoId, user.id);
    revProjeto(i.projetoId);
    return { corrigidas: corrigidas.length };
    },
  ),
);

/**
 * Ctrl+Z da EAP: desfaz a última mudança do plano feita por esta pessoa (`desfazer/service.ts`). Recusa com o plano
 * aprovado, sem passo, ou se outra pessoa editou depois.
 */
export const desfazerEap = defineAction(
  { ...plan, acao: "desfazer-eap", entidade: "EapTarefa", schema: projetoIdSchema, entidadeId: (_d, i) => i.projetoId },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i, { user }) => {
    const { rotulo } = await desfazerUltimoPasso(i.projetoId, user.id);
    await aposMudarEap(i.projetoId, user.id);
    revProjeto(i.projetoId);
    return { rotulo };
  }),
);

export const excluirEapTarefa = defineAction(
  { ...plan, acao: "excluir-eap", entidade: "EapTarefa", schema: idSchema },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.id), rotulo: rotuloDaLinha("Excluir") },
    async (i, { user }) => {
    await exigirPlanoEditavelDaLinha(i.id);
    const pre = await prisma.eapTarefa.findUnique({ where: { id: i.id }, select: { projetoId: true } });
    await prisma.eapTarefa.delete({ where: { id: i.id } });
    // Reagenda: sucessoras podem andar e o agrupamento-pai se refaz; o prazo dos cards acompanha.
    // (O card da linha excluída fica — nunca se apaga card.)
    if (pre) await aposMudarEap(pre.projetoId, user.id);
    revProjeto(pre!.projetoId);
    return { id: i.id };
    },
  ),
);

/** Define/redefine a linha de base: copia datas previstas atuais → baseline de TODAS as tarefas. */
// `definirLinhaBase` (P-era) foi REMOVIDA na F3: ela sobrescrevia inicioBaseline/fimBaseline
// direto, em silêncio, sem passar por `EapBaseline` — exatamente o que a D6/Doc 03 §20
// proíbem ("baseline nunca sobrescrita"). `aprovarCronogramaAction`/`replanejarCronograma`
// (F2, abaixo) fazem o mesmo papel, mas versionado. Deixá-la no ar seria um botão que
// alguém rewire um dia e quebra o invariante sem avisar ninguém.

// "Aplicar ao projeto" saiu (spec 2026-11-27, §6.2): o combinado desce para os cards sozinho, na mesma transação que
// congela a linha de base (`card-eap/sincronizar-service.ts`), e só com o cronograma aprovado.

/**
 * "Gerar EAP das disciplinas": cada disciplina sem linha na EAP ganha o conteúdo do modelo de DISCIPLINA escolhido
 * (fases e tarefas) ou, sem modelo, uma linha só até o prazo dela (P-36). Regra em `modelos/disciplina-service.ts`.
 */
export const gerarEapDasDisciplinas = defineAction(
  {
    ...plan,
    acao: "gerar-eap-disciplinas",
    entidade: "EapTarefa",
    schema: z.object({
      projetoId: z.string().min(1),
      /** Por disciplina, o modelo escolhido (`null` = linha única). Sem isto, o modelo padrão de cada uma. */
      escolhas: z.array(z.object({ disciplinaId: z.string().min(1), modeloId: z.string().min(1).nullable() })).max(200).optional(),
    }),
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i, { user }) => {
    await exigirPlanoEditavel(i.projetoId);
    const r = await gerarEapDasDisciplinasNoProjeto({ projetoId: i.projetoId, escolhas: i.escolhas });
    // Gerar a EAP não tem desfazer: os passos de antes ficaram para trás (e responderiam "o plano mudou").
    await descartarPassos(i.projetoId);
    await aposMudarEap(i.projetoId, user.id);
    revProjeto(i.projetoId);
    return r;
  }),
);

/**
 * "Gerar EAP das disciplinas" no formato pelas fases dos cards (spec 2026-11-27, §6.1): um agrupamento por fase e, dentro
 * dele, uma linha por disciplina com a duração e o início do card. Regra em `modelos/pelas-fases.ts`.
 */
export const gerarEapPelasFases = defineAction(
  {
    ...plan,
    acao: "gerar-eap-pelas-fases",
    entidade: "EapTarefa",
    schema: z.object({
      projetoId: z.string().min(1),
      /** Par disciplina + fase escolhido (`etapaId: null` = linha única da disciplina sem fase). */
      escolhas: z.array(z.object({ disciplinaId: z.string().min(1), etapaId: z.string().min(1).nullable() })).min(1).max(400),
    }),
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i, { user }) => {
    await exigirPlanoEditavel(i.projetoId);
    const r = await gerarEapPelasFasesNoProjeto({ projetoId: i.projetoId, escolhas: i.escolhas });
    // Gerar a EAP não tem desfazer: os passos de antes ficaram para trás (e responderiam "o plano mudou").
    await descartarPassos(i.projetoId);
    await aposMudarEap(i.projetoId, user.id);
    revProjeto(i.projetoId);
    return r;
  }),
);

/**
 * Apaga a EAP inteira do projeto para recomeçar com outro modelo (pedido do dono, 2026-09-27). Só em rascunho limpo — a
 * regra e as frases estão em `apagar-eap.ts`. A auditoria guarda quantas linhas e as linhas de cima, no projeto (as
 * linhas apagadas não existem mais para o histórico achar).
 */
export const apagarEap = defineAction(
  {
    ...plan,
    acao: "apagar-eap",
    entidade: "EapTarefa",
    schema: projetoIdSchema,
    entidadeId: (_d, i) => i.projetoId,
    capturarAntes: async (i) => ({
      linhas: await prisma.eapTarefa.count({ where: { projetoId: i.projetoId } }),
      raizes: (
        await prisma.eapTarefa.findMany({ where: { projetoId: i.projetoId, parentId: null }, select: { nome: true }, orderBy: { ordem: "asc" }, take: 50 })
      ).map((r) => r.nome),
    }),
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i, { user }) => {
    const r = await apagarEapDoProjeto(i.projetoId);
    // Apagar a EAP inteira não tem desfazer: a pilha de antes não vale mais.
    await descartarPassos(i.projetoId);
    await aposMudarEap(i.projetoId, user.id);
    revProjeto(i.projetoId);
    return r;
  }),
);

/**
 * Reagenda o projeto inteiro pelo motor: duração + calendário + dependências geram as
 * datas (F1). Substituiu o forward-pass antigo, que deduzia duração das datas digitadas
 * e contava dias corridos, sem feriado.
 *
 * Não-destrutivo: só grava a linha que mudou de data ou de posição na EAP.
 */
export const reagendarPlano = defineAction(
  { ...plan, acao: "reagendar-plano", entidade: "EapTarefa", schema: projetoIdSchema },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i, ctx) => {
    const total = await prisma.eapTarefa.count({ where: { projetoId: i.projetoId } });
    if (total === 0) throw new ActionError("Sem tarefas para reagendar.");

    const r = await aposMudarEap(i.projetoId, ctx.user.id);
    if (r.reagendadas > 0 || r.codigosAtualizados > 0) revProjeto(i.projetoId);
    return r;
  }),
);

/**
 * Define a âncora do cronograma — a "Data de Início do Projeto" do MS Project.
 * Linha sem predecessora e sem restrição passa a nascer aqui.
 */
export const definirInicioProjeto = defineAction(
  {
    ...plan,
    acao: "definir-inicio-projeto",
    entidade: "CronogramaProjeto",
    schema: z.object({
      projetoId: z.string().min(1),
      inicio: diaIso,
      /** As linhas de data fixada (o alfinete) andam junto, os mesmos dias úteis. Padrão: manter onde estão. */
      moverRestricoes: z.boolean().default(false),
    }),
    entidadeId: (_d, i) => i.projetoId,
    // O início de ANTES: a auditoria mostra de onde para onde o início andou.
    capturarAntes: async (i) => {
      const c = await prisma.cronogramaProjeto.findUnique({ where: { projetoId: i.projetoId }, select: { inicioProjeto: true } });
      return { inicioProjeto: c?.inicioProjeto ? paraDia(c.inicioProjeto) : null };
    },
  },
  comPassoDaAction(
    { projetoDe: async (i) => i.projetoId, rotulo: () => "Mudar o início do projeto" },
    async (i, { user }) => {
    await exigirPlanoEditavel(i.projetoId);
    const anterior = await prisma.cronogramaProjeto.findUnique({ where: { projetoId: i.projetoId }, select: { inicioProjeto: true } });
    // O novo início e o "mover junto" das restrições numa transação só: se um falhar, nenhum fica pela metade.
    const movidas = await prisma.$transaction(async (tx) => {
      await tx.cronogramaProjeto.upsert({
        where: { projetoId: i.projetoId },
        create: { projetoId: i.projetoId, inicioProjeto: new Date(`${i.inicio}T00:00:00.000Z`) },
        update: { inicioProjeto: new Date(`${i.inicio}T00:00:00.000Z`) },
      });
      return i.moverRestricoes && anterior?.inicioProjeto
        ? (await moverRestricoesDoProjeto(i.projetoId, paraDia(anterior.inicioProjeto), i.inicio, tx)).movidas
        : 0;
    });
    const r = await aposMudarEap(i.projetoId, user.id);
    revProjeto(i.projetoId);
    return { ...r, movidas };
    },
  ),
);

/**
 * Data de corte da análise (Doc 03 §21). É o que separa "atrasado" de "não apurado" —
 * sem ela, linha que ninguém atualizou há três semanas aparece como atrasada, e as duas
 * coisas pedem ações opostas.
 *
 * L1: ela também REPROGRAMA — o trabalho não feito vai para o dia útil seguinte a ela (o "Reprogramar
 * trabalho não concluído para iniciar após" do MS Project). Por isso reagenda, e por isso não aceita
 * data futura: empurraria o trabalho para depois de um dia que ainda não chegou.
 */
export const definirDataStatus = defineAction(
  {
    ...plan,
    recurso: "cronograma",
    permissao: "executado",
    acao: "definir-data-status",
    entidade: "CronogramaProjeto",
    schema: z.object({
      projetoId: z.string().min(1),
      dataStatus: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
    }),
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i, { user }) => {
    if (i.dataStatus > paraDia(inicioDoDiaUtc())) {
      throw new ActionError("A Data de Status não pode ser no futuro — é até quando o andamento está informado.");
    }
    // Aviso em cascata (pool de recursos, decisão 9): a carga de ANTES, para saber o que a nova data criou de conflito.
    const antes = await fotoAntesDaDataStatus(i.projetoId, i.dataStatus);
    const data = new Date(`${i.dataStatus}T00:00:00.000Z`);
    await prisma.cronogramaProjeto.upsert({
      where: { projetoId: i.projetoId },
      create: { projetoId: i.projetoId, dataStatus: data },
      update: { dataStatus: data },
    });
    // O trabalho não feito anda para depois da nova data; cards e previsões de recebimento acompanham.
    await aposMudarEap(i.projetoId, user.id);
    // A foto do dia reflete a apuração que acabou de entrar.
    await gravarSaude(i.projetoId, i.dataStatus);
    // F8: e o Valor Agregado desta apuração — o % não guarda passado; sem a foto, a curva se perde.
    // Refazer a apuração na mesma data ATUALIZA (é o coordenador reapurando). Isolado: a Data de
    // Status já foi gravada, e uma falha aqui não pode fazer a ação parecer que falhou.
    try {
      await gravarApuracaoValorAgregado(i.projetoId, { modo: "atualizar" });
    } catch (e) {
      console.error("[valor-agregado] falha ao gravar a apuração", i.projetoId, e);
    }
    const cascata = await avisarCascata({
      antes,
      origem: "data_status",
      autorId: user.id,
      verCargaDaEquipe: () => can(user, "recursos", "ver"),
    });
    revProjeto(i.projetoId);
    return { dataStatus: i.dataStatus, cascata };
  }),
);

/**
 * Aprova o cronograma: congela BL-00 e libera. Recusa com erro de qualidade aberto —
 * aprovar transforma estas datas no combinado com o cliente.
 */
export const aprovarCronogramaAction = defineAction(
  {
    ...plan,
    recurso: "cronograma",
    permissao: "aprovar",
    acao: "aprovar-cronograma",
    entidade: "CronogramaProjeto",
    schema: projetoIdSchema,
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i, ctx) => {
    // As recusas de negócio já saem como `ActionError`; erro técnico (banco, motor) vira a mensagem genérica do
    // `defineAction`, em vez de vazar o texto do Prisma para a tela.
    const r = await aprovarCronograma(i.projetoId, ctx.user.id);
    // O plano congelou: o que havia para desfazer deixa de valer (e o desfazer só existe com o plano editável).
    await descartarPassos(i.projetoId);
    revProjeto(i.projetoId);
    revalidatePath(`/projetos/${i.projetoId}`);
    return r;
  }),
);

/**
 * Prévia do que aprovar (ou a nova linha de base) grava nos cards agora: as fases e prazos que mudam e os avisos.
 * Só lê — mesma regra e mesmas linhas do motor que `congelarBaseline` usa ao gravar.
 */
export const previaDatasDosCardsAction = defineAction(
  {
    ...plan,
    recurso: "cronograma",
    permissao: "aprovar",
    acao: "previa-datas-dos-cards",
    entidade: "CronogramaProjeto",
    schema: projetoIdSchema,
    audit: false,
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i) => previaDatasDosCards(i.projetoId)),
);

/**
 * Replanejamento autorizado: nova versão de baseline, com motivo OBRIGATÓRIO.
 * Sem motivo, a série de baselines vira uma lista de datas sem história.
 */
export const replanejarCronograma = defineAction(
  {
    ...plan,
    recurso: "cronograma",
    permissao: "aprovar",
    acao: "replanejar-cronograma",
    entidade: "EapBaseline",
    schema: z.object({
      projetoId: z.string().min(1),
      motivo: z.string().min(5, "Explique o motivo do replanejamento."),
      observacao: opt(z.string()),
    }),
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i, ctx) => {
    const r = await replanejar(i.projetoId, ctx.user.id, i.motivo, i.observacao || null);
    // A revisão fechou com nova linha de base: o plano voltou a travar e os passos de antes ficaram para trás.
    await descartarPassos(i.projetoId);
    revProjeto(i.projetoId);
    // A nova linha de base pode ter mudado as datas dos cards.
    revalidatePath(`/projetos/${i.projetoId}`);
    return r;
  }),
);

/**
 * "Revisar planejamento" (`trava-plano.ts`): destrava o plano aprovado. A revisão fecha com a nova linha de base
 * (`replanejarCronograma`, com motivo) — ou é cancelada, se nada mudou. Mesmo gate de quem aprova: abrir a
 * revisão é abrir o combinado com o cliente.
 */
export const abrirRevisaoPlanejamento = defineAction(
  {
    ...plan,
    recurso: "cronograma",
    permissao: "aprovar",
    acao: "abrir-revisao-planejamento",
    entidade: "CronogramaProjeto",
    schema: projetoIdSchema,
    entidadeId: (_d, i) => i.projetoId,
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i) => {
    await abrirRevisao(i.projetoId);
    revProjeto(i.projetoId);
    return { ok: true };
  }),
);

export const cancelarRevisaoPlanejamento = defineAction(
  {
    ...plan,
    recurso: "cronograma",
    permissao: "aprovar",
    acao: "cancelar-revisao-planejamento",
    entidade: "CronogramaProjeto",
    schema: projetoIdSchema,
    entidadeId: (_d, i) => i.projetoId,
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i) => {
    await cancelarRevisao(i.projetoId);
    // Revisão cancelada: o que se fez nela não deve reaparecer como desfazível na próxima.
    await descartarPassos(i.projetoId);
    revProjeto(i.projetoId);
    return { ok: true };
  }),
);

/** Roda o verificador sob demanda, para a tela mostrar os achados sem esperar o job. */
export const conferirQualidade = defineAction(
  {
    ...plan,
    recurso: "cronograma",
    permissao: "ver",
    acao: "conferir-qualidade",
    entidade: "CronogramaProjeto",
    schema: projetoIdSchema,
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (i) => {
    const r = await avaliarQualidade(i.projetoId);
    if (!r) throw new ActionError("Projeto sem EAP: não há o que conferir.");
    return {
      achados: r.achados,
      nota: r.saude?.nota ?? null,
      faixa: r.saude?.faixa ?? null,
      provisoria: r.saude?.provisoria ?? true,
      dataStatus: r.dataStatus,
    };
  }),
);

/** Caminho de predecessoras leva a alvo? (detecção de ciclo). */
async function alcanca(deId: string, alvoId: string): Promise<boolean> {
  const visitados = new Set<string>();
  let fronteira = [deId];
  while (fronteira.length > 0) {
    if (fronteira.includes(alvoId)) return true;
    const deps = await prisma.eapDependencia.findMany({
      where: { tarefaId: { in: fronteira } },
      select: { predecessoraId: true },
    });
    fronteira = deps.map((d) => d.predecessoraId).filter((id) => !visitados.has(id));
    fronteira.forEach((id) => visitados.add(id));
  }
  return false;
}

export const vincularDependencia = defineAction(
  { ...plan, acao: "vincular-dep", entidade: "EapDependencia", schema: vincularSchema },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.tarefaId), rotulo: () => "Vincular predecessora" },
    async (i, { user }) => {
    if (i.tarefaId === i.predecessoraId) throw new ActionError("Tarefa não pode depender dela mesma.");
    await exigirPlanoEditavelDaLinha(i.tarefaId);
    const [tarefa, pred] = await Promise.all([
      prisma.eapTarefa.findUnique({ where: { id: i.tarefaId }, select: { projetoId: true } }),
      prisma.eapTarefa.findUnique({ where: { id: i.predecessoraId }, select: { projetoId: true } }),
    ]);
    if (!tarefa || !pred) throw new ActionError("Tarefa não encontrada.");
    if (tarefa.projetoId !== pred.projetoId) throw new ActionError("Dependência deve ser no mesmo projeto.");
    // Vincular tarefa→pred criaria ciclo se pred já alcança tarefa por predecessoras.
    if (await alcanca(i.predecessoraId, i.tarefaId)) {
      throw new ActionError("Dependência criaria um ciclo.");
    }
    await prisma.eapDependencia.create({
      data: { tarefaId: i.tarefaId, predecessoraId: i.predecessoraId, tipo: i.tipo, lagDias: i.lagDias },
    });
    await aposMudarEap(tarefa.projetoId, user.id);
    revProjeto(tarefa.projetoId);
    return { ok: true };
    },
  ),
);

const predecessorasSchema = z.object({
  tarefaId: z.string().min(1),
  vinculos: z
    .array(
      z.object({
        predecessoraId: z.string().min(1),
        tipo: tipoVinculoSchema,
        // Dias ÚTEIS; negativo = antecipação (Doc 03 §13).
        lagDias: z.number({ message: "Informe a defasagem em dias úteis." }).finite().min(-9999, "A defasagem vai de -9999 a 9999 dias úteis.").max(9999, "A defasagem vai de -9999 a 9999 dias úteis."),
      }),
    )
    .max(50, "Predecessoras demais para uma linha."),
});

/**
 * A célula Predecessoras do MS Project: troca o CONJUNTO de predecessoras de uma linha de uma vez — cria o que
 * é novo, muda tipo e atraso do que ficou e tira o que sumiu do texto. Uma transação e UM reagendamento: fazer
 * isto vínculo a vínculo reagendaria o projeto N vezes, e a segunda chamada trabalharia sobre datas velhas.
 *
 * O ciclo é checado sobre o conjunto INTEIRO já trocado (`criaCiclo`): dois vínculos novos podem formar um ciclo
 * só juntos, e um teste por vínculo contra o banco atual os deixaria passar.
 */
export const definirPredecessorasDaLinha = defineAction(
  {
    ...plan,
    acao: "definir-predecessoras",
    entidade: "EapDependencia",
    schema: predecessorasSchema,
    capturarAntes: (i) =>
      prisma.eapDependencia.findMany({
        where: { tarefaId: i.tarefaId },
        select: { predecessoraId: true, tipo: true, lagDias: true },
      }),
  },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.tarefaId), rotulo: () => "Mudar as predecessoras" },
    async (i, { user }) => {
    await exigirPlanoEditavelDaLinha(i.tarefaId);
    const r = await trocarPredecessoras({ tarefaId: i.tarefaId, vinculos: i.vinculos });
    await aposMudarEap(r.projetoId, user.id);
    revProjeto(r.projetoId);
    return { vinculos: i.vinculos.length };
    },
  ),
);

/** Muda o TIPO (FS/SS/FF/SF) ou o LAG de um vínculo já existente, sem recriá-lo. */
export const editarVinculo = defineAction(
  { ...plan, acao: "editar-vinculo", entidade: "EapDependencia", schema: editarVinculoSchema },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.tarefaId), rotulo: () => "Editar o vínculo" },
    async (i, { user }) => {
    const t = { projetoId: await exigirPlanoEditavelDaLinha(i.tarefaId) };
    await prisma.eapDependencia.updateMany({
      where: { tarefaId: i.tarefaId, predecessoraId: i.predecessoraId },
      data: { tipo: i.tipo, lagDias: i.lagDias },
    });
    await aposMudarEap(t.projetoId, user.id);
    revProjeto(t.projetoId);
    return { ok: true };
    },
  ),
);

/**
 * Bloqueia a linha (D40): marca, registra o motivo e notifica — NÃO para o relógio.
 * O atraso continua sendo contado; só a ORIGEM muda (Doc 03 §26/§27).
 */
export const definirBloqueio = defineAction(
  { ...plan, acao: "bloquear-eap", entidade: "EapTarefa", schema: bloqueioSchema },
  noEscopoDoProjeto(async (i) => projetoDaLinha(i.id), async (i) => {
    const atual = await prisma.eapTarefa.findUnique({ where: { id: i.id }, select: { status: true } });
    // Bloquear uma concluída apagaria a conclusão (o status é um só) sem ninguém pedir.
    if (atual?.status === "con") throw new ActionError("Linha concluída não se bloqueia — reabra a execução antes.");
    const t = await prisma.eapTarefa.update({
      where: { id: i.id },
      data: {
        status: "blq",
        motivoBloqueio: i.motivo,
        previsaoDesbloqueio: i.previsaoDesbloqueio ? new Date(i.previsaoDesbloqueio) : null,
        origemId: i.origemId || undefined,
      },
      select: { projetoId: true },
    });
    revProjeto(t.projetoId);
    return { ok: true };
  }),
);

/**
 * Desbloqueia e limpa o motivo — a linha some da lista de bloqueadas. Volta ao status que as
 * datas reais dizem (`statusAoDesbloquear`): em andamento se já começou, senão não iniciada.
 */
export const desbloquear = defineAction(
  { ...plan, acao: "desbloquear-eap", entidade: "EapTarefa", schema: idSchema },
  noEscopoDoProjeto(async (i) => projetoDaLinha(i.id), async (i) => {
    const atual = await prisma.eapTarefa.findUnique({
      where: { id: i.id },
      select: { inicioReal: true, fimReal: true },
    });
    if (!atual) throw new ActionError("Tarefa não encontrada.");
    const t = await prisma.eapTarefa.update({
      where: { id: i.id },
      data: {
        status: statusAoDesbloquear({
          inicioReal: atual.inicioReal ? paraDia(atual.inicioReal) : null,
          fimReal: atual.fimReal ? paraDia(atual.fimReal) : null,
        }),
        motivoBloqueio: null,
        previsaoDesbloqueio: null,
      },
      select: { projetoId: true },
    });
    revProjeto(t.projetoId);
    return { ok: true };
  }),
);

/**
 * Restrição de data (Doc 03 §18) — o "alfinete" da tela. `tipo: null` remove a restrição
 * e devolve a linha ao cálculo livre do motor.
 */
export const definirRestricao = defineAction(
  { ...plan, acao: "definir-restricao", entidade: "EapTarefa", schema: restricaoSchema },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.id), rotulo: rotuloDaLinha("Restrição de data em") },
    async (i, { user }) => {
    if (i.tipo && !i.data) throw new ActionError("Informe a data da restrição.");
    await exigirPlanoEditavelDaLinha(i.id);
    const t = await prisma.eapTarefa.update({
      where: { id: i.id },
      data: {
        restricaoTipo: i.tipo,
        restricaoData: i.tipo && i.data ? new Date(i.data) : null,
      },
      select: { projetoId: true },
    });
    await aposMudarEap(t.projetoId, user.id);
    revProjeto(t.projetoId);
    return { ok: true };
    },
  ),
);

export const removerDependencia = defineAction(
  { ...plan, acao: "remover-dep", entidade: "EapDependencia", schema: depSchema },
  comPassoDaAction(
    { projetoDe: (i) => projetoDaLinha(i.tarefaId), rotulo: () => "Remover predecessora" },
    async (i, { user }) => {
    await exigirPlanoEditavelDaLinha(i.tarefaId);
    const t = await prisma.eapTarefa.findUnique({
      where: { id: i.tarefaId },
      select: { projetoId: true },
    });
    await prisma.eapDependencia.deleteMany({
      where: { tarefaId: i.tarefaId, predecessoraId: i.predecessoraId },
    });
    if (t) {
      await aposMudarEap(t.projetoId, user.id);
      revProjeto(t.projetoId);
    }
    return { ok: true };
    },
  ),
);

// ── Recursos & Alocações ─────────────────────────────────────

const recursoSchema = z.object({
  userId: z.string().min(1),
  capacidade: z.number().positive("Capacidade deve ser maior que zero.").max(9.99),
  custoHora: z.number().nonnegative().optional(),
  cor: opt(z.string()),
  ativo: z.boolean().default(true),
});
/**
 * Cria/atualiza o recurso de uma pessoa (capacidade, custo/hora, cor).
 *
 * O custo/hora é do financeiro: quem não o vê e edita (`financeiro:ver` + `financeiro:gerir`) não grava
 * NEM apaga a taxa. Sem esta guarda, o formulário de quem não vê a taxa (que a recebe mascarada) a
 * devolveria vazia a cada "Salvar" de capacidade e o `?? null` a zeraria.
 */
export const salvarRecurso = defineAction(
  { ...rec, acao: "salvar-recurso", entidade: "Recurso", schema: recursoSchema },
  async (i, { user }) => {
    const editaCusto = (await podeVerFinanceiro(user)) && (await can(user, "financeiro", "gerir"));
    const r = await prisma.recurso.upsert({
      where: { userId: i.userId },
      create: {
        userId: i.userId,
        capacidade: i.capacidade,
        ...(editaCusto ? { custoHora: i.custoHora } : {}),
        cor: i.cor || undefined,
        ativo: i.ativo,
      },
      update: {
        capacidade: i.capacidade,
        ...(editaCusto ? { custoHora: i.custoHora ?? null } : {}),
        cor: i.cor || undefined,
        ativo: i.ativo,
      },
    });
    revRecursos();
    return { id: r.id };
  },
);

/**
 * "Atualizar tarefa" do MS Project (F7.0): início real e término real da linha — no marco, a data
 * em que ele aconteceu. Permissão `cronograma:executado` ("informar avanço, datas reais").
 *
 * Registrar a execução não mexe em dinheiro. Quando ela CONCLUI um marco ligado a uma fase da
 * disciplina (D31 — "Básico entregue → libera o pagamento do Básico"), a resposta traz a fase, e a
 * tela oferece aprovar — pela MESMA `aprovarEtapaDisciplina` do diálogo de Etapas, com a permissão
 * e a confirmação dela. Um caminho só de liberação: o marco não paga nada sozinho.
 *
 * L1 (D6): as datas reais entram no motor — o projeto é reagendado e o atraso real empurra as
 * sucessoras; cards e previsões de recebimento acompanham.
 */
export const registrarExecucao = defineAction(
  {
    ...plan,
    recurso: "cronograma",
    permissao: "executado",
    acao: "registrar-execucao",
    entidade: "EapTarefa",
    schema: registrarExecucaoSchema,
    entidadeId: (_d, i) => i.id,
    capturarAntes: async (i) => {
      const l = await prisma.eapTarefa.findUnique({
        where: { id: i.id },
        select: { status: true, progresso: true, inicioReal: true, fimReal: true, custoRealTerceiro: true },
      });
      return l ? fotoDaExecucao(l) : null;
    },
  },
  noEscopoDoProjeto(async (i) => projetoDaLinha(i.id), async (i, { user }) => {
    // Aviso em cascata (pool de recursos, decisão 9): só quando a data real muda — o % sozinho não dispara.
    const antes = await fotoAntesDaDataReal(i.id, { inicioReal: i.inicioReal, fimReal: i.fimReal });
    const { projetoId, nome, status, fase, parcelasAFaturar, datasPeloPlanejado, faseIniciada } = await registrarExecucaoNaLinha({
      id: i.id,
      inicioReal: i.inicioReal,
      fimReal: i.fimReal,
      progresso: i.progresso,
      custoRealTerceiro: i.custoRealTerceiro,
      esperado: i.esperado,
      // O valor do terceiro é R$: a mesma régua de quem vê o custo na EAP.
      verCusto: i.custoRealTerceiro !== undefined ? await podeVerFinanceiro(user) : false,
      hoje: paraDia(inicioDoDiaUtc()),
      autorId: user.id,
    });
    await aposMudarEap(projetoId, user.id);
    const cascata = await avisarCascata({
      antes,
      origem: "data_real",
      autorId: user.id,
      verCargaDaEquipe: () => can(user, "recursos", "ver"),
    });

    // Fase pronta para aprovar (o marco a entregou): avisa quem aprova (mesma audiência da "aprovação
    // solicitada"). Quem registrou pode nem ter a permissão — o aviso é o que leva o marco até a aprovação.
    if (fase) {
      const gestores = await prisma.user.findMany({
        where: { ...whereAudiencia("global"), id: { not: user.id } },
        select: { id: true },
      });
      await notificarMuitos(
        gestores.map((g) => g.id),
        {
          titulo: "Marco concluído — fase pronta para aprovar",
          corpo: fase.marcadaEntregue
            ? `"${nome}" concluído: a fase ${fase.sigla} de ${fase.disciplina} foi marcada como Entregue e pode ser aprovada (libera o pagamento dela).`
            : `"${nome}" concluído: a fase ${fase.sigla} de ${fase.disciplina} pode ser aprovada (libera o pagamento dela).`,
          href: `/projetos/${projetoId}`,
          tag: `marco-fase-${fase.id}`,
        },
        { categoria: "aprovacao_disciplina" },
      );
    }

    // F7.2 (D9): parcela de contrato presa a este marco pode ser faturada — o financeiro fatura.
    if (parcelasAFaturar.length > 0) {
      const financeiro = await prisma.user.findMany({
        where: { ...wherePermissao("financeiro", "gerir"), id: { not: user.id } },
        select: { id: true },
      });
      await notificarMuitos(
        financeiro.map((f) => f.id),
        {
          titulo: "Marco concluído — parcela a faturar",
          corpo:
            parcelasAFaturar.length === 1
              ? `"${nome}" concluído: a parcela "${parcelasAFaturar[0].descricao}" do ${parcelasAFaturar[0].contrato} pode ser faturada.`
              : `"${nome}" concluído: ${parcelasAFaturar.length} parcelas de contrato podem ser faturadas.`,
          href: "/financeiro/contas?tab=receita",
          tag: `marco-parcela-${i.id}`,
        },
        { categoria: "faturamento" },
      );
    }

    revProjeto(projetoId);
    // A fase que o marco entregou aparece no card da disciplina, na aba do projeto.
    if (fase?.marcadaEntregue) revalidatePath(`/projetos/${projetoId}`);
    revFase(projetoId, faseIniciada);
    return { status, fase, datasPeloPlanejado, cascata };
  }),
);

const salvarLinhaSchema = editarSchema
  .extend({
    inicio: diaIso.optional(),
    termino: diaIso.optional(),
    restricao: z
      .object({ tipo: restricaoSchema.shape.tipo, data: diaIso.optional() })
      .optional(),
    predecessoras: predecessorasSchema.shape.vinculos.optional(),
    /** 6a: a tela confirmou quantas linhas de dentro do agrupamento mudam de disciplina junto. */
    propagarDisciplina: z.object({ esperadas: z.number().int().min(0).max(MAX_LINHAS, `Limite de ${MAX_LINHAS} linhas de dentro por vez.`) }).optional(),
    /** Dividir tarefa: a lista inteira de pausas (só quando mudou), condicionada às pausas que a tela leu (obrigatórias junto). */
    pausas: pausasSchema.optional(),
    pausasLidas: pausasSchema.optional(),
  })
  .refine(pausasComLidas, REFINE_PAUSAS_LIDAS);

/**
 * O "Salvar" do painel da linha: tudo o que mudou nela numa chamada — nome, tipo, disciplina, fase, duração, %,
 * predecessoras, início (o alfinete), término (a duração) e restrição. UM reagendamento e UM passo de desfazer; tudo ou
 * nada (`salvarLinhaNoBanco`). Pessoas e bloqueio seguem nas ações deles (gravam na hora).
 */
export const salvarLinhaEap = defineAction(
  {
    ...plan,
    acao: "salvar-linha-eap",
    entidade: "EapTarefa",
    schema: salvarLinhaSchema,
    entidadeId: (_d, i) => i.id,
    // Decimal não vai para o JSON da auditoria: a duração sai como número.
    capturarAntes: async (i) => {
      const t = await prisma.eapTarefa.findUnique({
        where: { id: i.id },
        select: {
          nome: true,
          tipoEap: true,
          disciplinaId: true,
          etapaId: true,
          duracaoDias: true,
          progresso: true,
          restricaoTipo: true,
          restricaoData: true,
          pausas: true,
          predecessoras: { select: { predecessoraId: true, tipo: true, lagDias: true } },
        },
      });
      return t
        ? {
            ...t,
            duracaoDias: Number(t.duracaoDias),
            restricaoData: t.restricaoData ? paraDia(t.restricaoData) : null,
            pausas: lerPausas(t.pausas),
            predecessoras: t.predecessoras.map((p) => ({ ...p, lagDias: Number(p.lagDias) })),
          }
        : null;
    },
  },
  comPassoDaAction(
    // O nome lido ANTES: numa renomeação, o Ctrl+Z diz qual linha era.
    { projetoDe: (i) => projetoDaLinha(i.id), rotulo: rotuloDaLinha("Editar") },
    async (i, { user }) => {
      // Dividir tarefa (a pausa vem junto no "Salvar" do painel): a cascata (só no aprovado), com a lista e a carga de ANTES.
      // O aviso à coordenação de quem não coordena é só da tela por pessoa; a edição pela EAP não avisa ninguém.
      // `fotoAntesDaPausa` é nula com a mesma lista já gravada ou fora do aprovado — e aí a cascata não faz nada.
      const antes = i.pausas ? await fotoAntesDaPausa(i.id, i.pausas) : null;
      const r = await salvarLinhaNoBanco(i, user.id, await opcoesDoPercentual(user));
      const cascata = await avisarCascata({ antes, origem: "pausa", autorId: user.id, verCargaDaEquipe: () => can(user, "recursos", "ver") });
      revProjeto(r.projetoId);
      revFase(r.projetoId, r.faseIniciada);
      if (i.pausas) {
        revalidatePath("/recursos/por-pessoa");
        revalidatePath("/recursos");
      }
      return { inicio: r.inicio, fim: r.fim, conclusao: r.conclusao, cascata };
    },
  ),
);
