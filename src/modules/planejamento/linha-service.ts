import "server-only";

import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import type { Dia } from "@/lib/calendario-trabalho";
import { paraDataUtc, paraDia } from "./agenda";
import { regrasDeEdicao } from "./edicao-linha";
import { mudaCampoDoPlano } from "./trava-plano";
import { exigirPlanoEditavel, recusarSePlanoTravado } from "./trava-plano-service";
import { motivoParaRenomearLinha } from "./dicionario/regras";
import { registrarProgresso } from "./progresso-historico-service";
import { motivoParaBaixarPercentual } from "./execucao";
import {
  SELECT_CONCLUSAO,
  conclusaoDoPercentual,
  concluirPeloPlanejadoNoTx,
  type ConclusaoPeloPlanejado,
  type OpcoesDoPercentual,
} from "./concluir-pelo-planejado-service";
import { herdarResponsaveisNoProjeto } from "./recursos-service";
import { propagarDisciplinaNoTx } from "./disciplina-linha-service";
import { trocarPredecessoras } from "./dependencias-service";
import { definirInicioDaLinha, definirTerminoDaLinha } from "./datas-linha-service";
import { aposMudarEap } from "./pos-eap";
import { fotoDoPlano, voltarAFoto } from "./desfazer/service";
import { definirPausasDaLinha, MOTIVO_PAUSA_MUDOU } from "./pausas-service";
import { mesmasPausas, motivoParaGravarPausas, motivoPausasNaDuracaoNova, type Pausa } from "./pausas";
import { lerPausas } from "./pausas-schema";
import type { Vinculo } from "./gantt-linhas";
import { iniciarFasePelaLinhaEap } from "@/modules/projetos/fase-pela-tarefa-service";

/**
 * Gravação de UMA linha da EAP (I/O). `editarLinhaNoBanco` é o editar de sempre (nome, tipo, disciplina, fase, duração,
 * %); `salvarLinhaNoBanco` é o "Salvar" do painel da linha: tudo o que mudou na linha numa chamada só — um reagendamento,
 * um passo de desfazer (quem chama embrulha) e TUDO OU NADA: se uma etapa falha depois de outra já gravada, o plano volta
 * à foto tirada no começo.
 */

/**
 * Fase da linha (F7.0): um id do catálogo de FASES (global ou deste projeto) — o mesmo que a
 * etapa da disciplina usa (F4). É o que liga um marco da EAP à fase que ele entrega (D31) e o que
 * `card-eap/sincronizar.ts` usa para levar as datas da linha de base à etapa certa. Fase sem disciplina vale (2026-11-29):
 * é o agrupamento de fase ("Projeto Executivo") e a linha que nasce nele — a disciplina vem de cima ou de dentro
 * (`efetivasDaArvore`). Devolve o id a gravar (ou nulo).
 */
export async function faseDaLinha(projetoId: string, etapaId: string | null | undefined) {
  if (!etapaId) return null;
  const fase = await prisma.pranchaCatalogo.findFirst({
    where: { id: etapaId, categoria: "fase", OR: [{ projetoId: null }, { projetoId }] },
    select: { id: true },
  });
  if (!fase) throw new ActionError("Fase não encontrada no catálogo.");
  return fase.id;
}

export type EdicaoLinha = {
  id: string;
  nome: string;
  /** Vazio = sem disciplina. */
  disciplinaId?: string;
  /** Ausente = não mexe; vazio = tira a fase. */
  etapaId?: string;
  /** Dias ÚTEIS. Ausente = mantém. */
  duracaoDias?: number;
  progresso: number;
  /**
   * O % que a tela mostrava (célula, painel). Presente: o % só conta como editado quando difere dele — a célula manda o %
   * em toda edição (renomear também), e uma tela velha mandaria um % que outra pessoa já mudou (e o 100% concluiria pelo
   * planejado uma tarefa reaberta). Editado sobre um valor que mudou no banco = recusa. Ausente = como antes (scripts).
   */
  progressoMostrado?: number;
  marco: boolean;
  /**
   * 6a: a tela confirmou que trocar a disciplina deste AGRUPAMENTO leva `esperadas` linhas de dentro junto. Ausente =
   * só a linha muda (scripts e chamadas antigas não propagam sem querer). Tirar a disciplina nunca propaga.
   */
  propagarDisciplina?: { esperadas: number };
  /**
   * Dividir tarefa: quem chama confere as pausas gravadas DEPOIS, contra a duração final (o "Salvar" com lista nova ou com
   * término digitado). Ausente = a duração nova é conferida aqui contra as pausas gravadas.
   */
  pausasConferidasDepois?: boolean;
};

/** Quem não registra o executado não abre o "Atualizar tarefa": a frase de `motivoParaBaixarPercentual` não serve. */
const MOTIVO_REABRIR_SEM_EXECUCAO = "Tarefa concluída: só quem registra o executado do cronograma pode reabri-la.";
const MOTIVO_PCT_MUDOU = "O % desta linha mudou enquanto você editava. Recarregue e tente de novo.";

/**
 * O % a gravar. Com `progressoMostrado`: não editado = o do banco (a tela velha não desfaz o % de outra pessoa); editado
 * sobre um valor que já mudou no banco = recusa. Agrupamento tem % derivado (a tela mostra o do motor): fica como antes.
 */
function percentualPedido(i: { progresso: number; progressoMostrado?: number }, noBanco: number, ehResumo: boolean): number {
  if (i.progressoMostrado === undefined || ehResumo) return i.progresso;
  if (i.progresso === i.progressoMostrado) return noBanco;
  if (i.progressoMostrado !== noBanco) throw new ActionError(MOTIVO_PCT_MUDOU);
  return i.progresso;
}

/**
 * O editar da linha, SEM reagendar (quem chama reagenda uma vez no fim).
 *
 * 2026-11-24: o % que PASSA a 100 numa atividade sem término real conclui "como planejado" (`concluir-pelo-planejado.ts`)
 * quando quem edita tem `cronograma:executado` (`opcoes`); baixar o % de uma linha concluída é recusado.
 */
export async function editarLinhaNoBanco(
  i: EdicaoLinha,
  autorId: string,
  opcoes?: OpcoesDoPercentual,
): Promise<{ projetoId: string; conclusao: ConclusaoPeloPlanejado | null; faseIniciada: boolean }> {
  const antes = await prisma.eapTarefa.findUnique({
    where: { id: i.id },
    select: {
      ...SELECT_CONCLUSAO,
      disciplinaId: true,
      etapaId: true,
      projetoId: true,
      duracaoDias: true,
      pausas: true,
      nome: true,
      tarefaDicionario: { select: { codigo: true } },
      _count: { select: { filhas: true } },
    },
  });
  if (!antes) throw new ActionError("Tarefa não encontrada.");
  // Dicionário de tarefas (R7): linha de atividade com item tem o nome padrão do item.
  const motivoNome =
    i.nome !== antes.nome
      ? motivoParaRenomearLinha({ codigoItem: antes.tarefaDicionario?.codigo ?? null, tipoEap: antes.tipoEap, ehResumo: antes._count.filhas > 0 })
      : null;
  if (motivoNome) throw new ActionError(motivoNome);
  const ehResumo = antes._count.filhas > 0;
  const progresso = percentualPedido(i, antes.progresso, ehResumo);
  const motivoPct = motivoParaBaixarPercentual({ ehResumo, status: antes.status, progresso: antes.progresso }, progresso);
  if (motivoPct) throw new ActionError(opcoes?.podeExecucao ? motivoPct : MOTIVO_REABRIR_SEM_EXECUCAO);
  const conclusao = conclusaoDoPercentual(antes, ehResumo, progresso, opcoes);
  // B2 (`edicao-linha.ts`): só alterna atividade ↔ marco; agrupamento não grava duração; marco é 0.
  const regra = regrasDeEdicao(
    { tipoEap: antes.tipoEap, duracaoDias: Number(antes.duracaoDias), ehResumo: antes._count.filhas > 0 },
    { marco: i.marco, duracaoDias: i.duracaoDias },
  );
  if (!regra.ok) throw new ActionError(regra.motivo);
  const { tipoEap, duracaoDias } = regra;
  const conclusaoGravada = tipoEap === "mrc" ? null : conclusao;
  // Plano aprovado (`trava-plano.ts`): nome e % seguem livres; duração, marco, disciplina e fase, não.
  const mudaPlano = mudaCampoDoPlano(
    { tipoEap: antes.tipoEap, duracaoDias: Number(antes.duracaoDias), disciplinaId: antes.disciplinaId, etapaId: antes.etapaId },
    { tipoEap, duracaoDias, disciplinaId: i.disciplinaId || null, etapaId: i.etapaId === undefined ? undefined : i.etapaId || null },
  );
  // 6a: a propagação grava nas linhas de dentro mesmo quando o agrupamento já está na disciplina (então `mudaPlano` pode
  // ser falso) — com o plano aprovado ela nunca pode passar.
  const pedePropagacao = !!(i.propagarDisciplina && i.disciplinaId);
  // Recusa cedo (antes das outras validações) sem marcar nada; a marca de "o plano mudou na revisão" vai DENTRO da
  // transação, junto com a gravação: a recusa da contagem da propagação desfaz também a marca.
  const exigePlano = mudaPlano || pedePropagacao;
  if (exigePlano) await recusarSePlanoTravado(antes.projetoId);
  // Dividir tarefa: encurtar a duração não pode deixar uma pausa gravada fora da atividade — recusa com a mesma frase de
  // pausar (`definirTerminoDaLinha` faz o mesmo com o término digitado). Marco ignora pausa.
  if (!i.pausasConferidasDepois) {
    const motivo = motivoPausasNaDuracaoNova({ tipoEap, duracaoNova: duracaoDias, duracaoAntes: Number(antes.duracaoDias), progresso, gravadas: lerPausas(antes.pausas) });
    if (motivo) throw new ActionError(motivo);
  }
  if (regra.virouMarco) {
    // Marco não tem dia para espalhar hora: as horas ficariam gravadas e fora de toda
    // conta — carga, custo e rollup — sem ninguém ver.
    const comHoras = await prisma.eapAtribuicao.count({ where: { tarefaId: i.id, horasPrevistas: { gt: 0 } } });
    if (comHoras > 0) {
      throw new ActionError("Esta linha tem horas previstas. Zere as horas das pessoas antes de transformá-la em marco.");
    }
  }
  // Fase: ausente não mexe (quem não manda o campo não apaga a fase de ninguém); trocar de
  // disciplina sem mandar a fase a limpa — a fase de outra disciplina não aponta etapa desta.
  const mudouDisciplina = (antes.disciplinaId ?? null) !== (i.disciplinaId || null);
  // A disciplina é DESTE projeto: um id de outro (chamada montada à mão) puxaria os responsáveis de lá para as linhas.
  if (mudouDisciplina && i.disciplinaId) {
    const daDisciplina = await prisma.disciplina.findUnique({ where: { id: i.disciplinaId }, select: { projetoId: true } });
    if (daDisciplina?.projetoId !== antes.projetoId) throw new ActionError("Disciplina não encontrada neste projeto.");
  }
  const etapaId =
    i.etapaId !== undefined
      ? await faseDaLinha(antes.projetoId, i.etapaId)
      : mudouDisciplina
        ? null
        : undefined;
  // 6a: a tela confirmou levar as de dentro para a disciplina escolhida (limpar não propaga: responsável só existe com
  // disciplina). Quem decide se a confirmação ainda vale é `propagarDisciplinaNoTx`, relendo a árvore: o agrupamento que
  // perdeu as filhas, ou cujas de dentro já mudaram, recusa em vez de pular em silêncio (a tela mostraria uma contagem
  // falsa). A fase de referência é a que o agrupamento fica depois de salvar.
  const propagar =
    pedePropagacao && i.propagarDisciplina && i.disciplinaId
      ? { disciplinaId: i.disciplinaId, etapaId: etapaId !== undefined ? etapaId : antes.etapaId, esperadas: i.propagarDisciplina.esperadas }
      : null;
  // Decisão #17: a mudança do % vai para o histórico NA MESMA TRANSAÇÃO — é o histórico que responde
  // pelo número que o Valor Agregado publica numa data passada.
  const { linha: t, propagadas } = await prisma.$transaction(
    async (tx) => {
      if (exigePlano) await exigirPlanoEditavel(antes.projetoId, tx);
      const linha = await tx.eapTarefa.update({
        where: { id: i.id },
        data: {
          nome: i.nome,
          disciplinaId: i.disciplinaId || null,
          ...(etapaId !== undefined ? { etapaId } : {}),
          progresso,
          tipoEap,
          ...(duracaoDias !== undefined ? { duracaoDias } : {}),
        },
        select: { projetoId: true },
      });
      await registrarProgresso(tx, {
        tarefaId: i.id,
        projetoId: linha.projetoId,
        anterior: antes.progresso,
        progresso,
        autorId,
        origem: "informado",
        ehResumo: antes._count.filhas > 0,
      });
      // A linha que vira marco nesta mesma edição não conclui (marco não tem %).
      if (conclusaoGravada) await concluirPeloPlanejadoNoTx(tx, i.id, antes, conclusaoGravada, autorId);
      // Na mesma transação do agrupamento: tudo ou nada (a recusa da contagem desfaz também a troca dele).
      const propagadas = propagar ? await propagarDisciplinaNoTx(tx, { projetoId: linha.projetoId, agrupamentoId: i.id, ...propagar }) : [];
      return { linha, propagadas };
    },
    // Até `MAX_LINHAS` updates em sequência na propagação: o padrão de 5 s do Prisma não basta.
    { timeout: 30_000 },
  );
  // Linha que MUDOU de disciplina e está sem ninguém recebe o responsável da nova (D22).
  // Só na mudança: herdar a cada edição devolveria as pessoas a uma linha que o
  // coordenador esvaziou de propósito — bastaria renomeá-la. O agrupamento que NÃO mudou de disciplina fica fora (só as
  // de dentro que a propagação gravou).
  if (mudouDisciplina || propagadas.length > 0) {
    await herdarResponsaveisNoProjeto(prisma, t.projetoId, [...(mudouDisciplina ? [i.id] : []), ...propagadas]);
  }
  // % acima de zero numa atividade: a fase dela sai de "aguardando" (fase-pela-tarefa). Não derruba a edição gravada.
  const faseIniciada = progresso > 0 ? (await iniciarFasePelaLinhaEap(i.id, autorId)) != null : false;
  return { projetoId: t.projetoId, conclusao: conclusaoGravada, faseIniciada };
}

export type TipoRestricao =
  | "iniciar_em"
  | "iniciar_nao_antes_de"
  | "iniciar_nao_depois_de"
  | "terminar_em"
  | "terminar_nao_antes_de"
  | "terminar_nao_depois_de";

export type SalvarLinha = EdicaoLinha & {
  /** Início digitado: vira a restrição "não iniciar antes de" (o alfinete). Ignorado quando `restricao` vem. */
  inicio?: Dia;
  /** Término digitado: vira a duração (dias úteis do início do motor até ele) — vence `duracaoDias`. */
  termino?: Dia;
  /** Restrição escolhida à mão (`tipo: null` tira). */
  restricao?: { tipo: TipoRestricao | null; data?: Dia };
  /** O conjunto INTEIRO de predecessoras (só quando mudou). */
  predecessoras?: Vinculo[];
  /**
   * Dividir tarefa: a lista INTEIRA de pausas (só quando mudou; vazia = tira todas). É acompanhamento: livre também no plano
   * aprovado (nunca passa pela trava). Conferida antes de gravar qualquer coisa e gravada por último, na mesma transação do %.
   */
  pausas?: Pausa[];
  /** As pausas que a tela mostrava: com `pausas`, se a lista gravada já é outra, recusa (`MOTIVO_PAUSA_MUDOU`). */
  pausasLidas?: Pausa[];
};

export async function salvarLinhaNoBanco(
  i: SalvarLinha,
  autorId: string,
  opcoes?: OpcoesDoPercentual,
): Promise<{ projetoId: string; inicio: Dia; fim: Dia; conclusao: ConclusaoPeloPlanejado | null; faseIniciada: boolean }> {
  const linha = await prisma.eapTarefa.findUnique({
    where: { id: i.id },
    select: {
      ...SELECT_CONCLUSAO,
      projetoId: true,
      duracaoDias: true,
      pausas: true,
      nome: true,
      tarefaDicionario: { select: { codigo: true } },
      _count: { select: { filhas: true } },
    },
  });
  if (!linha) throw new ActionError("Tarefa não encontrada.");
  const { projetoId } = linha;
  const ehResumo = linha._count.filhas > 0;
  // Dicionário de tarefas (R7): linha de atividade com item tem o nome padrão do item.
  const motivoNome =
    i.nome !== linha.nome ? motivoParaRenomearLinha({ codigoItem: linha.tarefaDicionario?.codigo ?? null, tipoEap: linha.tipoEap, ehResumo }) : null;
  if (motivoNome) throw new ActionError(motivoNome);
  // A pausa vale sobre a lista que a tela leu e pela regra da pausa: recusa cedo, antes de gravar qualquer coisa. A
  // conferência que vale é a do escritor (`definirPausasDaLinha`, com a linha travada, na transação do fim); esta poupa
  // gravar o resto para depois recusar. Com término digitado a duração final só sai lá embaixo (e aí há a foto).
  if (i.pausas) {
    const gravadas = lerPausas(linha.pausas);
    if (i.pausasLidas && !mesmasPausas(gravadas, i.pausasLidas)) throw new ActionError(MOTIVO_PAUSA_MUDOU);
    const regra = regrasDeEdicao({ tipoEap: linha.tipoEap, duracaoDias: Number(linha.duracaoDias), ehResumo }, { marco: i.marco, duracaoDias: i.duracaoDias });
    if (regra.ok && !i.termino) {
      const motivo = motivoParaGravarPausas(i.pausas, {
        ehResumo,
        tipoEap: regra.tipoEap,
        status: linha.status,
        progresso: linha.progresso,
        fimReal: linha.fimReal ? paraDia(linha.fimReal) : null,
        duracaoDias: regra.duracaoDias ?? Number(linha.duracaoDias),
        antes: gravadas,
      });
      if (motivo) throw new ActionError(motivo);
    }
  }
  // Antes de gravar qualquer coisa: a recusa do % não pode deixar o resto da linha gravado pela metade.
  const progresso = percentualPedido(i, linha.progresso, ehResumo);
  const motivoPct = motivoParaBaixarPercentual({ ehResumo, status: linha.status, progresso: linha.progresso }, progresso);
  if (motivoPct) throw new ActionError(opcoes?.podeExecucao ? motivoPct : MOTIVO_REABRIR_SEM_EXECUCAO);
  let conclusao: ConclusaoPeloPlanejado | null = null;
  if (i.restricao?.tipo && !i.restricao.data) throw new ActionError("Informe a data da restrição.");
  // Predecessoras, datas e restrição são PLANO: com o plano aprovado, recusa ANTES de gravar qualquer coisa (nome e %
  // seguem livres, mas não pela metade de uma gravação recusada).
  const mexeNoPlano = !!(i.predecessoras || i.restricao || i.inicio || i.termino);
  if (mexeNoPlano) await exigirPlanoEditavel(projetoId);
  // Só uma gravação em várias etapas precisa da foto para voltar. A foto do desfazer é só do PLANO (o % é acompanhamento
  // e fica de fora dela): o % vai por último, quando todo o resto já passou — uma recusa no meio nunca deixa % gravado.
  // A pausa NÃO tira foto: ela vai na transação do fim, junto com o % (uma recusa de qualquer um não grava nenhum dos dois).
  // Assim, no plano aprovado (onde `mexeNoPlano` nunca passa) uma recusa da pausa não volta a foto do plano inteiro — que
  // desfaria o que outras pessoas gravaram nesse meio-tempo.
  const foto = mexeNoPlano ? await fotoDoPlano(projetoId) : null;
  try {
    // Com lista nova ou término digitado, as pausas são conferidas lá embaixo, contra a duração final.
    await editarLinhaNoBanco({ ...i, progresso: linha.progresso, progressoMostrado: undefined, pausasConferidasDepois: !!(i.pausas || i.termino) }, autorId);
    if (i.predecessoras) {
      await trocarPredecessoras({ tarefaId: i.id, vinculos: i.predecessoras });
    }
    if (i.restricao) {
      await prisma.eapTarefa.update({
        where: { id: i.id },
        data: { restricaoTipo: i.restricao.tipo, restricaoData: i.restricao.tipo && i.restricao.data ? paraDataUtc(i.restricao.data) : null },
      });
    } else if (i.inicio) {
      await definirInicioDaLinha({ id: i.id, data: i.inicio });
    }
    // Por último: o término conta os dias úteis a partir do início que o motor dá DEPOIS das mudanças de cima.
    if (i.termino) {
      // Com pausas no mesmo "Salvar", os vãos são os da lista nova (conferida logo abaixo contra a duração nova).
      await definirTerminoDaLinha({ id: i.id, data: i.termino, pausas: i.pausas });
    }
    // Por último, numa transação só: as pausas (depois da duração — o término digitado a muda e a pausa vale sobre a duração
    // nova; o escritor trava a linha e confere a lista gravada contra a que a tela leu) e o %.
    const mudaPct = progresso !== linha.progresso;
    if (i.pausas || mudaPct) {
      // Relê a linha: o tipo (virou marco) pode ter mudado nas etapas de cima, nesta mesma gravação. As datas previstas
      // NÃO: só o reagendamento do fim (`aposMudarEap`) as recalcula — com linha de base, que é o caso do plano aprovado,
      // elas nem entram; no rascunho, um término digitado junto com o 100% conta o término previsto de antes.
      const agora = mudaPct ? await prisma.eapTarefa.findUniqueOrThrow({ where: { id: i.id }, select: SELECT_CONCLUSAO }) : null;
      conclusao = agora ? conclusaoDoPercentual({ ...agora, progresso: linha.progresso }, ehResumo, progresso, opcoes) : null;
      await prisma.$transaction(async (tx) => {
        if (i.pausas) await definirPausasDaLinha({ id: i.id, pausas: i.pausas, pausasLidas: i.pausasLidas }, tx);
        if (!agora) return;
        // Condicionado ao % lido: se outra pessoa mudou nesse meio-tempo, recusa em vez de sobrescrever.
        const r = await tx.eapTarefa.updateMany({ where: { id: i.id, progresso: linha.progresso }, data: { progresso } });
        if (r.count !== 1) throw new ActionError(MOTIVO_PCT_MUDOU);
        await registrarProgresso(tx, {
          tarefaId: i.id,
          projetoId,
          anterior: linha.progresso,
          progresso,
          autorId,
          origem: "informado",
          ehResumo,
        });
        if (conclusao) await concluirPeloPlanejadoNoTx(tx, i.id, agora, conclusao, autorId);
      });
    }
  } catch (e) {
    if (foto) {
      try {
        await voltarAFoto(projetoId, foto);
      } catch (falha) {
        console.error("[salvar linha] falha ao voltar o plano depois de um erro:", falha);
        throw new ActionError("Não foi possível salvar, e a linha pode ter ficado gravada pela metade. Recarregue a tela e confira.");
      }
    }
    throw e;
  }
  await aposMudarEap(projetoId, autorId);
  // O % vai por último (acima): só agora a fase da linha pode começar por ele.
  const faseIniciada = progresso > 0 ? (await iniciarFasePelaLinhaEap(i.id, autorId)) != null : false;
  const t = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: i.id }, select: { inicioPrevisto: true, fimPrevisto: true } });
  return { projetoId, inicio: paraDia(t.inicioPrevisto), fim: paraDia(t.fimPrevisto), conclusao, faseIniciada };
}
