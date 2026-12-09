import "server-only";

import { prisma } from "@/lib/prisma";
import { notificarMuitos } from "@/lib/notificar";
import { podeAtuarEmDisciplinaAlheia, type SubjectAutorizacao } from "@/lib/permissions";
import { efetivasDaArvore } from "@/modules/planejamento/card-eap/arvore";
import { formatarCodigo } from "./numbering";
import { disciplinaUsaPastas } from "./estrutura-tipo";
import {
  cardAberto,
  cardsAbertosPorResponsavel,
  colunaIndicaInicio,
  faseQueATarefaInicia,
  linhaIndicaInicio,
  type CardDaFase,
} from "./fase-pela-tarefa";
import { recalcularStatusDisciplina, travarDisciplina } from "./status-pelas-fases-service";

type Iniciada = { projetoId: string } | null;

/**
 * O escritor único de "a fase começou": leva a fase de "aguardando" a "em_andamento" (regra em `fase-pela-tarefa.ts`) e
 * recalcula o status da disciplina na MESMA transação, como todo escritor de fase. Quem chama já sabe a disciplina e a
 * fase EFETIVAS (card, linha da EAP ou arquivo enviado).
 *
 * Idempotente: a escrita é condicionada a `status = aguardando` depois da trava da disciplina — dois cliques, ou o card
 * e o ponto ao mesmo tempo, iniciam a fase uma vez só, e fase que já andou não volta.
 *
 * Disciplina no fluxo de pastas fica de fora: lá o status da disciplina não vem das fases e é o fluxo que o grava.
 */
async function iniciarFaseDaDisciplina(p: {
  disciplinaId: string;
  etapaId: string | null;
  autorId: string | null;
  /** Ação do AuditLog. */
  acao: string;
  /** Vai em `detalhe.novo` do AuditLog, ao lado do status. */
  detalhe: Record<string, unknown>;
  /** Motivo do recálculo do status da disciplina, a partir da sigla da fase. */
  motivo: (sigla: string) => string;
  /** Quem mexeu precisa responder pela disciplina (ou pelo card): o quadro, onde qualquer um que enxerga o projeto mexe. */
  exigirAutor?: { subject: SubjectAutorizacao; tarefaId?: string };
}): Promise<Iniciada> {
  const { disciplinaId } = p;
  const disciplina = await prisma.disciplina.findUnique({ where: { id: disciplinaId }, select: { projetoId: true } });
  if (!disciplina) return null;
  const fases = await prisma.disciplinaEtapa.findMany({
    where: { disciplinaId },
    select: { id: true, etapaId: true, status: true, etapa: { select: { sigla: true } } },
  });
  const alvo = faseQueATarefaInicia({ etapaId: p.etapaId, fases });
  if (!alvo) return null;
  const pastas = await prisma.pastaProjeto.findMany({ where: { disciplinaId }, select: { origem: true } });
  if (disciplinaUsaPastas(pastas)) return null;

  if (p.exigirAutor) {
    const { subject, tarefaId } = p.exigirAutor;
    const responsavel =
      (tarefaId ? (await prisma.tarefaResponsavel.count({ where: { tarefaId, userId: subject.id } })) > 0 : false) ||
      (await prisma.disciplinaResponsavel.count({ where: { disciplinaId, userId: subject.id } })) > 0;
    if (!responsavel && !(await podeAtuarEmDisciplinaAlheia(subject))) return null;
  }

  const sigla = fases.find((f) => f.id === alvo.id)?.etapa.sigla ?? "";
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
        userId: p.autorId,
        modulo: "projetos",
        acao: p.acao,
        entidade: "DisciplinaEtapa",
        entidadeId: alvo.id,
        detalhe: { antes: { status: "aguardando" }, novo: { status: "em_andamento", ...p.detalhe } },
      },
    });
    await recalcularStatusDisciplina(tx, disciplinaId, { autorId: p.autorId, motivo: p.motivo(sigla) });
    return true;
  });
  return iniciou ? { projetoId: disciplina.projetoId } : null;
}

/** Alguma fase da disciplina ainda aguarda? Atalho barato antes de ler a árvore da EAP (o caso comum é "não"). */
async function temFaseAguardando(disciplinaId: string | null): Promise<boolean> {
  if (!disciplinaId) return true; // ainda não se sabe a disciplina: segue para a árvore
  return (await prisma.disciplinaEtapa.count({ where: { disciplinaId, status: "aguardando" } })) > 0;
}

/** Disciplina e fase efetivas de uma linha da EAP (próprias ou herdadas do agrupamento). */
async function efetivaDaLinha(projetoId: string, linhaId: string) {
  const linhas = await prisma.eapTarefa.findMany({
    where: { projetoId },
    select: { id: true, parentId: true, disciplinaId: true, etapaId: true },
  });
  return efetivasDaArvore(linhas).get(linhaId) ?? null;
}

/**
 * A tarefa (card) começou: no quadro ou pela hora apontada no ponto. A fase é a da linha da EAP do card (própria ou
 * herdada); card manual só decide com a disciplina de UMA fase.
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
): Promise<Iniciada> {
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
  if (!(await temFaseAguardando(disciplinaId))) return null;

  let etapaId: string | null = null;
  if (projetoDaLinha && tarefa.eapTarefaId) {
    const efetiva = await efetivaDaLinha(projetoDaLinha, tarefa.eapTarefaId);
    disciplinaId = efetiva?.disciplinaId ?? disciplinaId;
    etapaId = efetiva?.etapaId ?? null;
  }
  if (!disciplinaId) return null;

  const porOnde = origem === "ponto" ? "hora apontada no ponto" : "card movido no quadro";
  return iniciarFaseDaDisciplina({
    disciplinaId,
    etapaId,
    autorId,
    acao: "fase-iniciada-pela-tarefa",
    detalhe: { tarefaId, tarefa: tarefa.titulo.slice(0, 200), origem: porOnde },
    motivo: (sigla) => `fase ${sigla} iniciada pela tarefa "${tarefa.titulo}" (${porOnde})`,
    ...(exigirAutor ? { exigirAutor: { subject: exigirAutor, tarefaId } } : {}),
  });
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
): Promise<Iniciada> {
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
): Promise<Iniciada> {
  try {
    const primeira = await prisma.tarefaStatus.findFirst({ where: { ativo: true }, orderBy: { ordem: "asc" }, select: { id: true } });
    if (!colunaIndicaInicio(destino, primeira?.id ?? null)) return null;
  } catch (e) {
    console.error("[projetos] fase não iniciada pela tarefa", { tarefaId, origem: "quadro" }, e);
    return null;
  }
  return iniciarFaseSemDerrubar(tarefaId, autor.id, "quadro", autor);
}

/**
 * A linha da EAP ganhou início real ou % (execução, edição da linha, "Salvar" do painel): a fase dela começa. Quem grava
 * a execução já passou pela permissão do cronograma — não há conferência de autor aqui. Nunca derruba quem chamou: a
 * linha já foi gravada.
 */
export async function iniciarFasePelaLinhaEap(linhaId: string, autorId: string | null): Promise<Iniciada> {
  try {
    const linha = await prisma.eapTarefa.findUnique({
      where: { id: linhaId },
      select: {
        projetoId: true,
        nome: true,
        tipoEap: true,
        status: true,
        progresso: true,
        inicioReal: true,
        disciplinaId: true,
        _count: { select: { filhas: true } },
      },
    });
    if (!linha) return null;
    const comecou = linhaIndicaInicio({
      tipoEap: linha.tipoEap,
      ehResumo: linha._count.filhas > 0,
      status: linha.status,
      progresso: linha.progresso,
      temInicioReal: linha.inicioReal != null,
    });
    if (!comecou || !(await temFaseAguardando(linha.disciplinaId))) return null;
    const efetiva = await efetivaDaLinha(linha.projetoId, linhaId);
    if (!efetiva?.disciplinaId) return null;
    return await iniciarFaseDaDisciplina({
      disciplinaId: efetiva.disciplinaId,
      etapaId: efetiva.etapaId,
      autorId,
      acao: "fase-iniciada-pela-eap",
      detalhe: { eapTarefaId: linhaId, linha: linha.nome.slice(0, 200), origem: "execução registrada na EAP" },
      motivo: (sigla) => `fase ${sigla} iniciada pela linha "${linha.nome}" da EAP`,
    });
  } catch (e) {
    console.error("[projetos] fase não iniciada pela linha da EAP", { linhaId }, e);
    return null;
  }
}

/**
 * Arquivos de entrega (pacote A/B) enviados: a fase de cada documento começa — quem já mandou pranchas do Executivo
 * começou o Executivo. Documento sem fase só decide na disciplina de UMA fase. A rota de envio já exigiu responsável da
 * disciplina (ou `atuar_disciplina_alheia`). Nunca derruba o envio.
 */
export async function iniciarFasesPeloEnvio(p: {
  disciplinaId: string;
  /** Fase de cada documento enviado (`null` = sem fase). */
  etapaIds: readonly (string | null)[];
  autorId: string;
  arquivos: number;
}): Promise<Iniciada> {
  try {
    if (!(await temFaseAguardando(p.disciplinaId))) return null;
    let iniciada: Iniciada = null;
    for (const etapaId of new Set(p.etapaIds)) {
      const r = await iniciarFaseDaDisciplina({
        disciplinaId: p.disciplinaId,
        etapaId,
        autorId: p.autorId,
        acao: "fase-iniciada-pelo-envio",
        detalhe: { origem: "arquivo de entrega enviado", arquivos: p.arquivos },
        motivo: (sigla) => `fase ${sigla} iniciada pelo envio de arquivos de entrega`,
      });
      iniciada = iniciada ?? r;
    }
    return iniciada;
  } catch (e) {
    console.error("[projetos] fase não iniciada pelo envio", { disciplinaId: p.disciplinaId }, e);
    return null;
  }
}

/**
 * Fase aprovada com card aberto: avisa os responsáveis dos cards (pedido do dono, 2026-12-09 — só avisar, nunca fechar:
 * pode haver trabalho de verdade pendente). Chamado DEPOIS da aprovação gravada, pelas três aprovações (por fase,
 * disciplina inteira e confirmação de aprovação). `etapaIds = "todas"` = toda fase aprovada da disciplina. Nunca
 * derruba a aprovação. Devolve quantos foram avisados.
 */
export async function avisarCardsAbertosDaFaseAprovada(p: {
  disciplinaId: string;
  etapaIds: readonly string[] | "todas";
  autorId: string | null;
  notificar?: typeof notificarMuitos;
}): Promise<number> {
  try {
    const disciplina = await prisma.disciplina.findUnique({
      where: { id: p.disciplinaId },
      select: { status: true, disciplinaTextoLegado: true, projetoId: true, projeto: { select: { codigo: true } } },
    });
    if (!disciplina) return 0;
    const fases = await prisma.disciplinaEtapa.findMany({
      where: { disciplinaId: p.disciplinaId, status: "aprovado" },
      select: { etapaId: true, etapa: { select: { sigla: true } } },
    });
    const aprovadas = fases.filter((f) => p.etapaIds === "todas" || p.etapaIds.includes(f.etapaId));
    if (aprovadas.length === 0 && disciplina.status !== "aprovado") return 0;

    // Cards da disciplina: os ligados à EAP (pela disciplina efetiva da linha) e os manuais (pela do card).
    const efetivas = efetivasDaArvore(
      await prisma.eapTarefa.findMany({
        where: { projetoId: disciplina.projetoId },
        select: { id: true, parentId: true, disciplinaId: true, etapaId: true },
      }),
    );
    const linhasDaDisciplina = [...efetivas.entries()].filter(([, e]) => e.disciplinaId === p.disciplinaId).map(([id]) => id);
    const tarefas = await prisma.tarefa.findMany({
      where: {
        arquivada: false,
        OR: [{ eapTarefaId: { in: linhasDaDisciplina } }, { disciplinaId: p.disciplinaId, eapTarefaId: null }],
      },
      select: {
        id: true,
        titulo: true,
        arquivada: true,
        eapTarefaId: true,
        status: { select: { nome: true, concluido: true } },
        responsaveis: { select: { userId: true } },
      },
    });
    const cards: CardDaFase[] = tarefas.map((t) => ({
      id: t.id,
      titulo: t.titulo,
      responsaveis: t.responsaveis.map((r) => r.userId),
      etapaId: t.eapTarefaId ? (efetivas.get(t.eapTarefaId)?.etapaId ?? null) : null,
      aberto: cardAberto({ arquivada: t.arquivada, coluna: t.status }),
    }));
    const porPessoa = cardsAbertosPorResponsavel({
      cards,
      etapasAprovadas: new Set(aprovadas.map((f) => f.etapaId)),
      disciplinaAprovada: disciplina.status === "aprovado",
      autorId: p.autorId,
    });
    if (porPessoa.size === 0) return 0;

    const siglas = aprovadas.map((f) => f.etapa.sigla).join(", ");
    const codigo = formatarCodigo(disciplina.projeto.codigo);
    const oQue =
      aprovadas.length === 0
        ? `${disciplina.disciplinaTextoLegado} (${codigo}) foi aprovada`
        : aprovadas.length === 1
          ? `A fase ${siglas} de ${disciplina.disciplinaTextoLegado} (${codigo}) foi aprovada`
          : `As fases ${siglas} de ${disciplina.disciplinaTextoLegado} (${codigo}) foram aprovadas`;
    const notificar = p.notificar ?? notificarMuitos;
    for (const [userId, abertos] of porPessoa) {
      const lista = abertos.slice(0, 3).map((c) => `"${c.titulo}"`).join(", ") + (abertos.length > 3 ? "…" : "");
      // Uma pessoa que falha não tira o aviso das outras.
      await notificar(
        [userId],
        {
          titulo: "Fase aprovada com card aberto",
          corpo: `${oQue} e você ainda tem ${abertos.length} card(s) aberto(s): ${lista}. Conclua ou arquive.`,
          href: "/tarefas",
          tag: `cards-fase-aprovada-${p.disciplinaId}`,
        },
        { categoria: "aprovacao_disciplina" },
      ).catch((e) => console.error("[projetos] aviso de card aberto não enviado", { userId }, e));
    }
    return porPessoa.size;
  } catch (e) {
    console.error("[projetos] aviso de cards abertos da fase aprovada falhou", { disciplinaId: p.disciplinaId }, e);
    return 0;
  }
}
