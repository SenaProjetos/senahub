"use server";

import { substituirResponsaveis } from "@/modules/projetos/responsaveis-service";
import { motivoParaNaoExcluirDisciplina } from "@/modules/projetos/excluir-disciplina";
import { revalidatePath } from "next/cache";
import { defineAction, ActionError } from "@/lib/with-action";
import { aplicarModeloNoProjeto } from "@/modules/planejamento/modelos/service";
import { aposMudarEap } from "@/modules/planejamento/pos-eap";
import { motivoExclusao } from "@/modules/projetos/nomenclatura/catalogo/todas";
import { projetosDoCard, usoParaExcluir } from "@/modules/projetos/nomenclatura/catalogo/queries";
import { prisma } from "@/lib/prisma";
import { formulariosEfetivos, recalcularBriefingsDosProjetos } from "@/modules/inputs/briefing-status";
import type { Prisma } from "@/generated/prisma/client";
import { can, podeAtuarEmDisciplinaAlheia, podeVerFinanceiro } from "@/lib/permissions";
import { whereAudiencia } from "@/lib/audiencias";
import { proximoCodigoProjeto, formatarCodigo } from "@/modules/projetos/numbering";
import { ensureCanaisProjeto } from "@/modules/chat/service";
import { refletirSincroniaCanais } from "@/lib/socket";
import {
  criarProjetoSchema,
  editarProjetoSchema,
  atualizarStatusDisciplinaSchema,
  reabrirDisciplinaSchema,
  responsaveisDisciplinaSchema,
  registrarRevisaoSchema,
  membrosProjetoSchema,
  duplicarProjetoSchema,
  editarDisciplinasEmMassaSchema,
  criarDisciplinaSchema,
  editarDisciplinaSchema,
  excluirDisciplinaSchema,
  cancelarProjetoSchema,
  concluirProjetoSchema,
  adicionarDoCatalogoSchema,
  editarCadastroDisciplinaSchema,
  idDisciplinaCatalogoSchema,
  arquivarDisciplinaCatalogoSchema,
  moverDisciplinaCatalogoSchema,
  renomearCategoriaDisciplinasSchema,
  salvarLayoutPainelProjetoSchema,
} from "@/modules/projetos/schemas";
import { motivoDoPrazoDaDisciplina } from "@/modules/planejamento/card-eap/trava-service";
import { notificarMuitos } from "@/lib/notificar";
import { logAudit } from "@/lib/audit";
import { sanitizeSvg } from "@/lib/sanitize-svg";
import { normalizar } from "@/lib/disciplinas-core";
import { casarCatalogo, catalogoDeDisciplinas } from "@/modules/projetos/catalogo-disciplina";
import { normalizarSinonimos, primeiraColisao } from "@/modules/uploads/nomenclatura/colisao-sinonimo";
import { usaEstruturaCustom, disciplinaUsaPastas } from "@/modules/projetos/estrutura-tipo";
import {
  transicaoDisciplinaPermitida,
  mensagemTransicaoDisciplina,
  motivoParaNaoConcluirProjeto,
} from "@/modules/projetos/status";
import { etapaQueDefineOPrazo, prazoPassaDoPlanejado } from "@/modules/projetos/etapas";
import { semearEtapasPadrao, sincronizarPrazoDisciplina } from "@/modules/projetos/etapas-service";
import { semearPastasTemplate, projetoUsaTemplate } from "@/modules/projetos/pastas/seed";
import { sincronizarPagamentosPorDisciplinaId } from "@/modules/uploads/pagamento";
import { duplicarProjetoNoBanco } from "@/modules/projetos/duplicar-service";
import { escopoProjeto } from "@/modules/projetos/queries";
import { projetoVisivel } from "@/modules/planejamento/queries";
import { noEscopoDoProjeto } from "@/modules/planejamento/escopo";
import { chaveLayoutPainelProjeto } from "@/modules/projetos/painel-layout";
import { deveDeslocarPrazoDoProjeto } from "@/modules/projetos/prazo-reabertura";
import { faixaConflitante } from "@/modules/projetos/faixa-numeracao";
import { motivoCodigoTravado } from "@/modules/projetos/cadastro-disciplina";
import { versaoVigenteHoje } from "@/modules/projetos/nomenclatura/versoes-queries";
import { MOTIVO_STATUS_DAS_FASES, statusVemDasFases } from "./status-pelas-fases";
import { recalcularStatusDisciplina, travarDisciplina } from "./status-pelas-fases-service";
import { PERFIL_COORDENADOR } from "./coordenacao";


/**
 * Após remover responsáveis de uma disciplina, tira da "Equipe do projeto" (ProjetoMembro)
 * quem não responde por nenhuma outra disciplina do projeto — exceto quem tem o perfil
 * Coordenador, que coordena o projeto por estar na equipe (`projetos/coordenacao.ts`; até
 * 2026-11-27 a exceção era o papel explícito do membro, que saiu).
 */
async function podarMembrosSemVinculo(
  tx: Prisma.TransactionClient,
  projetoId: string,
  removidosIds: string[],
) {
  if (removidosIds.length === 0) return;
  const aindaResp = await tx.disciplinaResponsavel.findMany({
    where: { userId: { in: removidosIds }, disciplina: { projetoId } },
    select: { userId: true },
  });
  const aindaSet = new Set(aindaResp.map((r) => r.userId));
  const podar = removidosIds.filter((id) => !aindaSet.has(id));
  if (podar.length > 0) {
    await tx.projetoMembro.deleteMany({
      where: { projetoId, userId: { in: podar }, NOT: { user: { perfil: { chave: PERFIL_COORDENADOR } } } },
    });
  }
}

function parseData(s?: string): Date | undefined {
  if (!s) return undefined;
  const d = new Date(s);
  return isNaN(d.getTime()) ? undefined : d;
}

/** O projeto de uma disciplina — para a checagem de escopo das actions que recebem só o id da disciplina. */
async function projetoDaDisciplina(disciplinaId: string): Promise<string> {
  const d = await prisma.disciplina.findUnique({ where: { id: disciplinaId }, select: { projetoId: true } });
  if (!d) throw new ActionError("Disciplina não encontrada.");
  return d.projetoId;
}


/** Salva a organização pessoal da Visão Geral, restrita aos projetos que a pessoa pode acessar. */
export const salvarLayoutPainelProjeto = defineAction(
  {
    modulo: "projetos",
    acao: "salvar-layout-painel",
    recurso: "projetos",
    permissao: "ver",
    entidade: "UserPreference",
    audit: false,
    schema: salvarLayoutPainelProjetoSchema,
  },
  async (input, ctx) => {
    const projeto = await prisma.projeto.findFirst({
      where: { id: input.projetoId, AND: [escopoProjeto(ctx.user)] },
      select: { id: true },
    });
    if (!projeto) throw new ActionError("Projeto não encontrado.");

    const preferencia = await prisma.userPreference.findUnique({ where: { userId: ctx.user.id } });
    const dados = { ...((preferencia?.dados as Record<string, unknown> | null) ?? {}) };
    dados[chaveLayoutPainelProjeto(projeto.id)] = input.layout;
    await prisma.userPreference.upsert({
      where: { userId: ctx.user.id },
      create: { userId: ctx.user.id, dados: dados as Prisma.InputJsonObject },
      update: { dados: dados as Prisma.InputJsonObject },
    });
    return { ok: true };
  },
);

export const criarProjeto = defineAction(
  {
    modulo: "projetos",
    acao: "criar-projeto",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "Projeto",
    schema: criarProjetoSchema,
    entidadeId: (d, i) => ((d ?? i) as { id: string }).id,
  },
  async (input, { user }) => {
    // Montar a EAP pelo modelo é ato do Planejamento: quem não pode aplicar modelo lá não aplica aqui.
    if (input.modeloEapId && !(await can(user, "planejamento", "gerir"))) {
      throw new ActionError("Você não tem permissão para montar a EAP pelo modelo. Crie o projeto sem o modelo.");
    }
    // Versão do padrão de nomenclatura vigente agora (D2) — fixada no projeto na criação, do
    // mesmo jeito que a migration de 2026-09-22 fixou os projetos existentes na v1. Publicar
    // uma versão nova depois NÃO muda este projeto (D2): a data de vigência só decide o padrão
    // de projeto NOVO, e é por isso que a decisão é tomada aqui, uma vez, e não a cada leitura.
    const versaoNomenclatura = await versaoVigenteHoje();
    const projeto = await prisma.$transaction(async (tx) => {
      const { ano, sequencial, codigo } = await proximoCodigoProjeto(tx);
      const p = await tx.projeto.create({
        data: {
          ano,
          sequencial,
          codigo,
          tipo: input.tipo,
          nome: input.nome,
          clienteId: input.clienteId,
          descricao: input.descricao,
          areaM2: input.areaM2,
          endereco: input.endereco,
          prazoContrato: parseData(input.prazoContrato),
          // Planejado em branco acompanha o contrato — divergir é ato deliberado.
          prazoPlanejado: parseData(input.prazoPlanejado ?? input.prazoContrato),
          valorContrato: input.valorContrato,
          tipoEmpreendimentoId: input.tipoEmpreendimentoId ?? null,
          nomenclaturaVersaoId: versaoNomenclatura?.id ?? null,
          membros: {
            create: input.membrosIds.map((userId) => ({ userId })),
          },
        },
      });
      const catalogo = input.disciplinas.length > 0 ? await catalogoDeDisciplinas(tx) : [];
      const criadas: string[] = [];
      for (const [i, d] of input.disciplinas.entries()) {
        const disc = await tx.disciplina.create({
          data: {
            projetoId: p.id,
            disciplinaTextoLegado: d.nome,
            disciplinaId: casarCatalogo(d.nome, catalogo),
            prazo: parseData(d.prazo),
            valor: d.valor,
            ordem: i,
          },
        });
        // Responsáveis só pelo serviço: ele grava o histórico (R5), que a correção de ponto lê.
        await substituirResponsaveis(tx, disc.id, d.responsaveisIds);
        if (usaEstruturaCustom(input.tipo)) {
          await semearPastasTemplate(tx, disc.id, input.tipo);
        }
        criadas.push(disc.id);
      }
      // Áudio do dono (2026-10-10): toda disciplina nasce com as etapas do ciclo de projeto, a 0%.
      await semearEtapasPadrao(tx, criadas, { tipoProjeto: input.tipo, tipoEmpreendimentoId: input.tipoEmpreendimentoId ?? null });
      return p;
    });
    refletirSincroniaCanais(await ensureCanaisProjeto(projeto.id));

    // Item 7 da reunião de 08/10/2026: o projeto já nasce com a EAP do modelo (rascunho) e as etapas
    // das disciplinas. Falhar aqui NÃO desfaz o projeto: ele foi criado, e o modelo pode ser aplicado
    // depois pela aba Planejamento — a tela recebe o motivo como aviso.
    let avisoModelo: string | null = null;
    if (input.modeloEapId) {
      try {
        await aplicarModeloNoProjeto({ projetoId: projeto.id, modeloId: input.modeloEapId });
        await aposMudarEap(projeto.id, user.id);
      } catch (e) {
        // Depois do commit, NADA vira erro: o projeto existe, e quem tentasse de novo criaria um duplicado.
        if (e instanceof ActionError) avisoModelo = e.message;
        else {
          console.error("[projetos] montar a EAP pelo modelo falhou depois de criar o projeto:", e);
          avisoModelo = "Não foi possível montar a EAP agora. Aplique o modelo pela aba Planejamento.";
        }
      }
    }
    revalidatePath("/projetos");
    revalidatePath("/planejamento");
    return { id: projeto.id, codigo: projeto.codigo, avisoModelo };
  },
);

export const editarProjeto = defineAction(
  {
    modulo: "projetos",
    acao: "editar-projeto",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "Projeto",
    schema: editarProjetoSchema,
    entidadeId: (d, i) => ((d ?? i) as { id: string }).id,
  },
  async (input, { user }) => {
    const { id, ...rest } = input;
    if (!(await projetoVisivel(user, id))) throw new ActionError("Projeto não encontrado.");
    await prisma.$transaction(async (tx) => {
      // Trocar o cliente pode trocar o formulário do briefing (o modelo padrão é do cliente): foto de antes e recálculo depois.
      const atual = rest.clienteId ? await tx.projeto.findUnique({ where: { id }, select: { clienteId: true } }) : null;
      const trocouCliente = !!atual && atual.clienteId !== rest.clienteId;
      if (trocouCliente) {
        // Trava o cliente de destino ANTES dos briefings (a ordem da fusão e de `definirModeloDoCliente`: cliente, depois
        // briefing) e só então lê: uma fusão em andamento termina primeiro e o destino arquivado é recusado aqui, em vez de
        // o projeto cair nele — e as duas não se travam em ordem inversa.
        await tx.$queryRaw`SELECT 1 FROM "cliente" WHERE "id" = ${rest.clienteId!} FOR SHARE`;
        // Cliente fundido ou inativo não recebe projeto: a fusão já levou os projetos dele para o sobrevivente.
        const destino = await tx.cliente.findUnique({ where: { id: rest.clienteId! }, select: { ativo: true, fundidoEmId: true } });
        if (!destino) throw new ActionError("Cliente não encontrado.");
        if (destino.fundidoEmId) throw new ActionError("Este cliente foi unificado com outro. Escolha o cliente que o absorveu.");
        if (!destino.ativo) throw new ActionError("Este cliente está inativo. Reative-o antes de vincular o projeto.");
      }
      const formularioAntes = trocouCliente ? await formulariosEfetivos(tx, [id]) : undefined;
      await tx.projeto.update({
        where: { id },
        data: {
          nome: rest.nome,
          tipo: rest.tipo,
          situacao: rest.situacao,
          descricao: rest.descricao,
          areaM2: rest.areaM2,
          endereco: rest.endereco,
          prazoContrato: parseData(rest.prazoContrato),
          prazoPlanejado: parseData(rest.prazoPlanejado ?? rest.prazoContrato),
          valorContrato: rest.valorContrato,
          // D13: `undefined` não mexe (formulário que não manda o campo), `null` limpa.
          ...(rest.tipoEmpreendimentoId === undefined ? {} : { tipoEmpreendimentoId: rest.tipoEmpreendimentoId }),
          abasConfig: rest.abasConfig,
          ...(rest.cor === undefined ? {} : { cor: rest.cor }),
          // P-03: troca de cliente.
          ...(rest.clienteId ? { clienteId: rest.clienteId } : {}),
        },
      });
      if (formularioAntes) await recalcularBriefingsDosProjetos(tx, [id], formularioAntes);
    });
    revalidatePath("/projetos");
    revalidatePath(`/projetos/${id}`);
    revalidatePath("/planejamento");
    return { id };
  },
);

/** Mudança de status: permitida a perfis globais OU responsável da disciplina. */
export const atualizarStatusDisciplina = defineAction(
  {
    modulo: "projetos",
    acao: "atualizar-status-disciplina",
    recurso: "projetos",
    permissao: "ver",
    entidade: "Disciplina",
    schema: atualizarStatusDisciplinaSchema,
    entidadeId: (d, i) => ((d ?? i) as { disciplinaId: string }).disciplinaId,
    // Histórico "de → para": registra o status/nome anteriores à mudança.
    capturarAntes: (input) =>
      prisma.disciplina.findUnique({
        where: { id: input.disciplinaId },
        select: { disciplinaTextoLegado: true, status: true },
      }),
  },
  noEscopoDoProjeto(async (i) => projetoDaDisciplina(i.disciplinaId), async (input, { user }) => {
    const disciplina = await prisma.disciplina.findUnique({
      where: { id: input.disciplinaId },
      include: {
        responsaveis: true,
        pastas: { select: { origem: true } },
        projeto: { select: { id: true, codigo: true, tipo: true } },
        _count: { select: { etapas: true } },
      },
    });
    if (!disciplina) throw new ActionError("Disciplina não encontrada.");

    // P-11: aprovado é terminal — só via validarEntrega.
    if (input.status === "aprovado") {
      throw new ActionError("Status 'aprovado' só pode ser definido via validação de entrega.");
    }
    // Disciplina com árvore de pastas: "entregue" só via solicitarAprovacaoDisciplina
    // (fluxo em 2 etapas). Gate por DISCIPLINA — as legadas de aprovação/laudo (sem
    // template) usam o fluxo A/B e podem ir a "entregue" pelo seletor normal.
    if (input.status === "entregue" && disciplinaUsaPastas(disciplina.pastas)) {
      throw new ActionError(
        "Esta disciplina usa o fluxo de aprovação em 2 etapas — use \"Marcar projeto aprovado\".",
      );
    }

    // P-14: permissao "ver" (todo perfil interno tem projetos:ver) só garante que está logado;
    // o gate fino abaixo separa responsável vs. gestor — acesso é por vínculo à disciplina, não por role.
    // Projetista responsável muda o status da SUA disciplina; nunca o status/situação do projeto.
    // Gestor = quem atua em disciplina alheia (era o papel admin/supervisor até 2026-09-15).
    const ehGerir = await podeAtuarEmDisciplinaAlheia(user);
    const ehResp = disciplina.responsaveis.some((r) => r.userId === user.id);
    if (!ehGerir && !ehResp) {
      throw new ActionError("Apenas responsáveis ou gestores alteram o status.");
    }
    // Spec 2026-11-13: disciplina com fase (fora do fluxo de pastas) tem o status calculado pelas fases.
    if (statusVemDasFases({ qtdFases: disciplina._count.etapas, usaPastas: disciplinaUsaPastas(disciplina.pastas) })) {
      throw new ActionError(MOTIVO_STATUS_DAS_FASES);
    }

    // Decisão de processo (2026-07-24): máquina de estados canônica da disciplina,
    // agora aplicada a TODOS os perfis (gestor ou responsável) — antes só valia para
    // não-gestores. `aprovado` já é barrado acima (só via validação). Fonte única em
    // `status.ts` (transicaoDisciplinaPermitida).
    if (!transicaoDisciplinaPermitida(disciplina.status, input.status)) {
      throw new ActionError(mensagemTransicaoDisciplina(disciplina.status, input.status));
    }

    const marcaEntregue = input.status === "entregue";
    await prisma.disciplina.update({
      where: { id: input.disciplinaId },
      data: {
        status: input.status,
        // preserva a 1ª data de entrega; limpa se voltar a status pré-entrega.
        entregueEm: marcaEntregue ? (disciplina.entregueEm ?? new Date()) : null,
      },
    });
    revalidatePath(`/projetos/${disciplina.projetoId}`);
    revalidatePath("/planejamento/cronograma");
    revalidatePath("/");

    // P-52: notificações por mudança de status.
    const href = `/projetos/${disciplina.projetoId}`;
    const codigo = formatarCodigo(disciplina.projeto.codigo);
    if (input.status === "entregue") {
      // Avisa gestores/supervisores que há uma entrega aguardando validação.
      const validadores = await prisma.user.findMany({
        where: whereAudiencia("gestao_operacional"),
        select: { id: true },
      });
      await notificarMuitos(
        validadores.map((v) => v.id),
        {
          titulo: "Entrega aguardando validação",
          corpo: `${disciplina.disciplinaTextoLegado} (${codigo}) marcada como entregue.`,
          href,
          tag: `entregue-${disciplina.id}`,
        },
        { categoria: "aprovacao_arquivo" },
      );
    } else if (input.status === "em_revisao") {
      // Avisa responsáveis que revisão foi solicitada.
      const respIds = disciplina.responsaveis.map((r) => r.userId).filter((id) => id !== user.id);
      if (respIds.length > 0) {
        await notificarMuitos(respIds, {
          titulo: "Revisão solicitada",
          corpo: `${disciplina.disciplinaTextoLegado} (${codigo}) requer revisão.`,
          href,
          tag: `revisao-${disciplina.id}`,
        });
      }
    }

    return { disciplinaId: input.disciplinaId, status: input.status };
  }),
);

/**
 * Reabrir uma disciplina aprovada — exceção sancionada à máquina de estados (mantém registro).
 * `aprovado → em_revisao`, só gestores (`projetos:gerir`), com motivo E novo prazo auditados.
 * NÃO desfaz o pagamento já liberado; a reaprovação posterior (`validarEntrega`) fecha de volta
 * para "aprovado" sem gerar pagamento novo.
 *
 * **O novo prazo pode deslocar o prazo PLANEJADO do projeto.** A validação P-08 exige
 * disciplina ≤ prazo planejado; reabrir para uma data além dele criaria justamente o estado
 * que P-08 impede. Então o planejado acompanha, com registro próprio no histórico do projeto.
 * O prazo de CONTRATO nunca se move por aqui: é compromisso com o cliente e sai de uma
 * decisão comercial, não de uma reabertura interna.
 */
export const reabrirDisciplina = defineAction(
  {
    modulo: "projetos",
    acao: "reabrir-disciplina",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "Disciplina",
    schema: reabrirDisciplinaSchema,
    entidadeId: (d, i) => ((d ?? i) as { disciplinaId: string }).disciplinaId,
    capturarAntes: (input) =>
      prisma.disciplina.findUnique({
        where: { id: input.disciplinaId },
        select: { disciplinaTextoLegado: true, status: true, prazo: true },
      }),
  },
  noEscopoDoProjeto(async (i) => projetoDaDisciplina(i.disciplinaId), async (input, ctx) => {
    const disciplina = await prisma.disciplina.findUnique({
      where: { id: input.disciplinaId },
      include: {
        responsaveis: true,
        projeto: { select: { id: true, codigo: true, prazoPlanejado: true } },
      },
    });
    if (!disciplina) throw new ActionError("Disciplina não encontrada.");
    if (disciplina.status !== "aprovado") {
      throw new ActionError("Só é possível reabrir uma disciplina aprovada.");
    }

    const novoPrazo = parseData(input.novoPrazo);
    if (!novoPrazo) throw new ActionError("Novo prazo inválido.");

    const prazoAntigoDoProjeto = disciplina.projeto.prazoPlanejado;

    // Com etapa (F4), o prazo da disciplina é CONSOLIDADO — o maior entre as etapas. Então o
    // novo prazo vai para a etapa que define esse máximo, e o deslocamento do prazo planejado
    // do projeto é decidido a partir do prazo FINAL consolidado, nunca do digitado. Decidir
    // antes (como era) deslocaria o projeto para uma data que a disciplina não tem — ou deixaria
    // de deslocar quando outra etapa já passava do planejado.
    const { deslocaProjeto, prazoFinal } = await prisma.$transaction(async (tx) => {
      await travarDisciplina(tx, input.disciplinaId);
      const etapas = await tx.disciplinaEtapa.findMany({
        where: { disciplinaId: input.disciplinaId },
        select: { id: true, prazo: true, ordem: true },
      });
      let prazoFinal: Date = novoPrazo;
      if (etapas.length > 0) {
        const alvo = etapaQueDefineOPrazo(
          etapas.map((e) => ({ ...e, prazo: e.prazo ? e.prazo.toISOString().slice(0, 10) : null })),
        )!;
        // A fase que recebe o prazo novo volta a revisão (spec 2026-11-13), qualquer que seja o status dela —
        // na disciplina paga inteira antes das fases ela pode estar "aguardando". Pagamento e `liberadaEm`
        // ficam como estão. Exceção sancionada a `transicaoEtapaPermitida` (o editor não faz isso).
        await tx.disciplinaEtapa.update({ where: { id: alvo.id }, data: { prazo: novoPrazo, status: "em_revisao" } });
        await tx.disciplina.update({ where: { id: input.disciplinaId }, data: { status: "em_revisao" } });
        await recalcularStatusDisciplina(tx, input.disciplinaId, {
          autorId: ctx.user.id,
          motivo: `disciplina reaberta: ${input.motivo}`,
        });
        const consolidado = await sincronizarPrazoDisciplina(tx, input.disciplinaId);
        if (consolidado) prazoFinal = new Date(`${consolidado}T00:00:00.000Z`);
      } else {
        await tx.disciplina.update({
          where: { id: input.disciplinaId },
          data: { status: "em_revisao", prazo: novoPrazo },
        });
      }

      const deslocaProjeto = deveDeslocarPrazoDoProjeto(prazoFinal, prazoAntigoDoProjeto);
      if (deslocaProjeto) {
        await tx.projeto.update({
          where: { id: disciplina.projetoId },
          data: { prazoPlanejado: prazoFinal },
        });
      }
      return { deslocaProjeto, prazoFinal };
    });

    // Registro próprio no histórico do projeto: `entidadeId` precisa cair no
    // id-set que `historicoDocumentosProjeto` reconstrói — daí o `projetoId`.
    if (deslocaProjeto) {
      await logAudit({
        userId: ctx.user.id,
        modulo: "projetos",
        acao: "deslocar-prazo-planejado",
        entidade: "Projeto",
        entidadeId: disciplina.projetoId,
        detalhe: {
          antes: { prazoPlanejado: prazoAntigoDoProjeto?.toISOString().slice(0, 10) ?? null },
          novo: {
            // O prazo FINAL, não o digitado: com etapa eles podem divergir, e o histórico tem de
            // dizer para onde o projeto de fato foi.
            prazoPlanejado: prazoFinal.toISOString().slice(0, 10),
            motivo: `Reabertura de ${disciplina.disciplinaTextoLegado}: ${input.motivo}`,
            disciplinaId: disciplina.id,
          },
        },
        ip: ctx.ip,
      });
    }

    revalidatePath(`/projetos/${disciplina.projetoId}`);
    revalidatePath("/planejamento/cronograma");
    revalidatePath("/");

    const href = `/projetos/${disciplina.projetoId}`;
    const codigo = formatarCodigo(disciplina.projeto.codigo);
    const respIds = disciplina.responsaveis.map((r) => r.userId);
    if (respIds.length > 0) {
      await notificarMuitos(respIds, {
        titulo: "Disciplina reaberta",
        corpo: `${disciplina.disciplinaTextoLegado} (${codigo}) reaberta para revisão até ${prazoFinal.toISOString().slice(0, 10)}. Motivo: ${input.motivo}`,
        href,
        tag: `reabertura-${disciplina.id}`,
      });
    }
    return {
      disciplinaId: input.disciplinaId,
      status: "em_revisao" as const,
      prazoProjetoDeslocado: deslocaProjeto,
      /** O prazo que a disciplina ficou — com etapa pode diferir do digitado (consolidação). */
      prazoFinal: prazoFinal.toISOString().slice(0, 10),
    };
  }),
);

export const definirResponsaveis = defineAction(
  {
    modulo: "projetos",
    acao: "definir-responsaveis",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "Disciplina",
    schema: responsaveisDisciplinaSchema,
    entidadeId: (d, i) => ((d ?? i) as { disciplinaId: string }).disciplinaId,
    // Histórico: guarda os responsáveis anteriores para o diff (+/−) no log.
    capturarAntes: async (input) => ({
      responsaveisIds: (
        await prisma.disciplinaResponsavel.findMany({
          where: { disciplinaId: input.disciplinaId },
          select: { userId: true },
        })
      ).map((r) => r.userId),
    }),
  },
  noEscopoDoProjeto(async (i) => projetoDaDisciplina(i.disciplinaId), async (input, ctx) => {
    const disciplina = await prisma.disciplina.findUnique({
      where: { id: input.disciplinaId },
      select: { projetoId: true, disciplinaTextoLegado: true, projeto: { select: { codigo: true } } },
    });
    if (!disciplina) throw new ActionError("Disciplina não encontrada.");

    const anteriores = await prisma.disciplinaResponsavel.findMany({
      where: { disciplinaId: input.disciplinaId },
      select: { userId: true },
    });
    const anteriorIds = new Set(anteriores.map((r) => r.userId));
    const novosIds = input.responsaveisIds.filter((id) => !anteriorIds.has(id));
    const mudouEquipe =
      anteriorIds.size !== new Set(input.responsaveisIds).size ||
      input.responsaveisIds.some((id) => !anteriorIds.has(id));

    await prisma.$transaction(async (tx) => {
      await substituirResponsaveis(tx, input.disciplinaId, input.responsaveisIds);
      const removidosIds = [...anteriorIds].filter((id) => !input.responsaveisIds.includes(id));
      await podarMembrosSemVinculo(tx, disciplina.projetoId, removidosIds);
      // Segundo escritor de DisciplinaResponsavel (o outro é `editarDisciplina`): sem
      // isto, trocar a equipe por aqui deixava o pagamento liberado no nome de quem saiu.
      if (mudouEquipe) {
        await sincronizarPagamentosPorDisciplinaId(tx, input.disciplinaId, ctx.user.id);
      }
    });
    // P-15: notificar novos responsáveis atribuídos.
    if (novosIds.length > 0) {
      await notificarMuitos(novosIds, {
        titulo: "Você foi atribuído a uma disciplina",
        corpo: `${disciplina.disciplinaTextoLegado} — projeto ${disciplina.projeto.codigo}`,
        href: `/projetos/${disciplina.projetoId}`,
        tag: `resp-${input.disciplinaId}`,
      });
    }
    refletirSincroniaCanais(await ensureCanaisProjeto(disciplina.projetoId));
    revalidatePath(`/projetos/${disciplina.projetoId}`);
    return { disciplinaId: input.disciplinaId };
  }),
);

/** Registra uma revisão (RVxx). Permitida a globais OU responsável. */
export const registrarRevisao = defineAction(
  {
    modulo: "projetos",
    acao: "registrar-revisao",
    recurso: "projetos",
    permissao: "ver",
    entidade: "RevisaoDisciplina",
    schema: registrarRevisaoSchema,
    // Correlação no histórico pela disciplina — o id da revisão não está no id-set.
    entidadeId: (d, i) => (i as { disciplinaId: string }).disciplinaId,
  },
  noEscopoDoProjeto(async (i) => projetoDaDisciplina(i.disciplinaId), async (input, { user }) => {
    const disciplina = await prisma.disciplina.findUnique({
      where: { id: input.disciplinaId },
      include: { responsaveis: true },
    });
    if (!disciplina) throw new ActionError("Disciplina não encontrada.");
    // P-14: permissao "ver" só garante login; gate fino por vínculo de responsável.
    const ehResp = disciplina.responsaveis.some((r) => r.userId === user.id);
    if (!ehResp && !(await podeAtuarEmDisciplinaAlheia(user))) {
      throw new ActionError("Apenas responsáveis ou gestores registram revisões.");
    }

    const revisao = await prisma.$transaction(async (tx) => {
      const ultima = await tx.revisaoDisciplina.findFirst({
        where: { disciplinaId: input.disciplinaId },
        orderBy: { numero: "desc" },
      });
      const numero = ultima ? ultima.numero + 1 : 0;
      return tx.revisaoDisciplina.create({
        data: {
          disciplinaId: input.disciplinaId,
          numero,
          motivo: input.motivo,
          autorId: user.id,
        },
      });
    });

    // P-16: notificar responsáveis (exceto quem registrou) sobre nova revisão.
    const respIds = disciplina.responsaveis.map((r) => r.userId).filter((id) => id !== user.id);
    if (respIds.length > 0) {
      await notificarMuitos(respIds, {
        titulo: `Revisão R${revisao.numero} registrada`,
        corpo: `${disciplina.disciplinaTextoLegado}: ${input.motivo || "sem motivo informado"}.`,
        href: `/projetos/${disciplina.projetoId}`,
        tag: `revisao-${revisao.id}`,
      });
    }

    revalidatePath(`/projetos/${disciplina.projetoId}`);
    return { id: revisao.id, numero: revisao.numero };
  }),
);

export const definirMembros = defineAction(
  {
    modulo: "projetos",
    acao: "definir-membros",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "ProjetoMembro",
    schema: membrosProjetoSchema,
    entidadeId: (d, i) => ((d ?? i) as { projetoId: string }).projetoId,
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (input) => {
    await prisma.$transaction([
      prisma.projetoMembro.deleteMany({ where: { projetoId: input.projetoId } }),
      prisma.projetoMembro.createMany({
        data: input.membros.map((m) => ({ projetoId: input.projetoId, userId: m.userId })),
        skipDuplicates: true,
      }),
    ]);
    // C3-2: sincroniza os canais e faz os novos membros entrarem no room ao vivo.
    refletirSincroniaCanais(await ensureCanaisProjeto(input.projetoId));
    revalidatePath(`/projetos/${input.projetoId}`);
    return { projetoId: input.projetoId };
  }),
);

/**
 * Duplica um projeto (regras em `duplicar-service.ts`): novo código, mesmo cliente/tipo, disciplinas
 * e, conforme as flags, responsáveis, membros, EAP e composição de preço.
 */
export const duplicarProjeto = defineAction(
  {
    modulo: "projetos",
    acao: "duplicar-projeto",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "Projeto",
    schema: duplicarProjetoSchema,
    entidadeId: (d, i) => ((d ?? i) as { id: string }).id,
  },
  async (input, { user }) => {
    // A origem tem de estar no escopo de quem duplica: senão um perfil sem escopo global clonaria
    // equipe, EAP e composição de um projeto que nem enxerga.
    const visivel = await prisma.projeto.findFirst({ where: { id: input.id, AND: [escopoProjeto(user)] }, select: { id: true } });
    if (!visivel) throw new ActionError("Projeto não encontrado.");
    // A composição de preço é informação do financeiro do projeto (mesma regra da aba Financeiro).
    if (input.copiarComposicao && !(await podeVerFinanceiro(user))) {
      throw new ActionError("Copiar a composição de preço exige acesso ao financeiro do projeto.");
    }
    const novo = await duplicarProjetoNoBanco(input, user.id);
    refletirSincroniaCanais(await ensureCanaisProjeto(novo.id));
    revalidatePath("/projetos");
    revalidatePath("/planejamento");
    return { id: novo.id, codigo: novo.codigo };
  },
);

/** P-48: editar várias disciplinas de uma só vez (status, prazo, responsável único). */
export const editarDisciplinasEmMassa = defineAction(
  { modulo: "projetos", acao: "editar-disciplinas-em-massa", recurso: "projetos", permissao: "gerir", entidade: "Disciplina", schema: editarDisciplinasEmMassaSchema, entidadeId: (d, i) => (i as { projetoId: string }).projetoId },
  noEscopoDoProjeto(async (i) => i.projetoId, async (input, ctx) => {
    const atuaEmDisciplinaAlheia = await podeAtuarEmDisciplinaAlheia(ctx.user);
    const projeto = await prisma.projeto.findFirst({
      where: { id: input.projetoId, AND: [atuaEmDisciplinaAlheia ? {} : { OR: [
        { membros: { some: { userId: ctx.user.id } } },
        { disciplinas: { some: { responsaveis: { some: { userId: ctx.user.id } } } } },
      ] }] },
      select: { id: true },
    });
    if (!projeto) throw new ActionError("Projeto não encontrado.");

    // "aprovado" é terminal — só via validarEntrega/confirmarAprovacaoDisciplina, nunca em massa.
    if (input.status === "aprovado") {
      throw new ActionError("Status \"aprovado\" só pode ser definido individualmente, na validação de entrega.");
    }
    // Máquina de estados canônica (decisão 2026-07-24): valida cada disciplina do lote.
    if (input.status !== undefined) {
      const atuais = await prisma.disciplina.findMany({
        where: { id: { in: input.disciplinaIds }, projetoId: input.projetoId },
        select: { disciplinaTextoLegado: true, status: true, pastas: { select: { origem: true } }, _count: { select: { etapas: true } } },
      });
      // Spec 2026-11-13: recusa nomeando qual, no padrão do prazo em massa logo abaixo.
      const dasFases = atuais.find((d) => statusVemDasFases({ qtdFases: d._count.etapas, usaPastas: disciplinaUsaPastas(d.pastas) }));
      if (dasFases) {
        throw new ActionError(`${dasFases.disciplinaTextoLegado} tem fases — o status dela vem das fases e não muda em massa.`);
      }
      // Disciplina com árvore de pastas: "entregue" só via solicitarAprovacaoDisciplina
      // (fluxo em 2 etapas). Gate por DISCIPLINA, não pelo tipo do projeto — as legadas
      // de aprovação/laudo (sem template) usam o fluxo A/B e entram normalmente no lote.
      if (input.status === "entregue") {
        const comPastas = atuais.find((d) => disciplinaUsaPastas(d.pastas));
        if (comPastas) {
          throw new ActionError(
            `${comPastas.disciplinaTextoLegado} usa o fluxo de aprovação em 2 etapas — não é possível marcar "entregue" em massa.`,
          );
        }
      }
      const invalida = atuais.find((d) => !transicaoDisciplinaPermitida(d.status, input.status!));
      if (invalida) {
        throw new ActionError(`${invalida.disciplinaTextoLegado}: ${mensagemTransicaoDisciplina(invalida.status, input.status!)}`);
      }
    }

    // F4: prazo em massa não alcança disciplina com etapa — o prazo dela é consolidado das
    // etapas, e gravá-lo aqui seria desfeito na próxima consolidação sem ninguém ver. Recusa
    // nomeando qual, em vez de pular em silêncio (o lote pareceria ter funcionado inteiro).
    if (input.prazo !== undefined) {
      const comEtapa = await prisma.disciplina.findFirst({
        where: { id: { in: input.disciplinaIds }, projetoId: input.projetoId, etapas: { some: {} } },
        select: { disciplinaTextoLegado: true },
      });
      if (comEtapa) {
        throw new ActionError(
          `${comEtapa.disciplinaTextoLegado} tem etapas — o prazo dela vem das etapas e não muda em massa.`,
        );
      }
    }

    const data: Record<string, unknown> = {};
    if (input.status !== undefined) data.status = input.status;
    if (input.prazo !== undefined) data.prazo = input.prazo ? new Date(input.prazo) : null;

    if (Object.keys(data).length > 0) {
      await prisma.$transaction(async (tx) => {
        // Spec 2026-11-27 §6.3: prazo de disciplina sem fase que vem do cronograma aprovado não muda em massa.
        // Só recusa quem mudaria de dia (o mesmo prazo não é mudança). Conferido com cada disciplina travada, em
        // ordem de id (a ordem da sincronização da linha de base): uma aprovação no meio não é desfeita.
        if (input.prazo !== undefined) {
          const lote = await tx.disciplina.findMany({
            where: { id: { in: input.disciplinaIds }, projetoId: input.projetoId },
            orderBy: { id: "asc" },
            select: { id: true, disciplinaTextoLegado: true },
          });
          for (const d of lote) {
            await travarDisciplina(tx, d.id);
            const motivo = await motivoDoPrazoDaDisciplina(tx, { disciplinaId: d.id, prazo: input.prazo ?? null });
            if (motivo) throw new ActionError(`${d.disciplinaTextoLegado}: ${motivo}`);
          }
        }
        await tx.disciplina.updateMany({
          where: { id: { in: input.disciplinaIds }, projetoId: input.projetoId },
          data: data as Parameters<typeof prisma.disciplina.updateMany>[0]["data"],
        });
      });
    }

    // Substituir responsável de cada disciplina selecionada. Terceiro escritor de
    // DisciplinaResponsavel (com `editarDisciplina` e `definirResponsaveis`) — troca de
    // responsável é troca de quem recebe, então sincroniza o financeiro junto. Uma
    // transação para o lote inteiro: se alguma disciplina recusar (pagamento efetivado),
    // nenhuma troca é aplicada, em vez de deixar metade do lote alterada.
    if (input.responsavelId !== undefined) {
      const entraram: { disciplinaId: string }[] = [];
      await prisma.$transaction(async (tx) => {
        const sairam = new Set<string>();
        for (const disciplinaId of input.disciplinaIds) {
          const { entram, saem } = await substituirResponsaveis(tx, disciplinaId, input.responsavelId ? [input.responsavelId] : []);
          for (const u of saem) sairam.add(u);
          if (entram.length > 0) entraram.push({ disciplinaId });
          await sincronizarPagamentosPorDisciplinaId(tx, disciplinaId, ctx.user.id);
        }
        // Mesma poda dos outros caminhos: quem saiu e não responde por mais nada no projeto sai da
        // equipe (salvo o perfil Coordenador) — senão continuaria podendo marcar horas no projeto (R2).
        await podarMembrosSemVinculo(tx, input.projetoId, [...sairam]);
      });
      // Quem saiu da disciplina sai também do chat dela (e do projeto, se não tem outro vínculo).
      refletirSincroniaCanais(await ensureCanaisProjeto(input.projetoId));
      // P-15, como em `definirResponsaveis`: quem entrou é avisado, um aviso por disciplina.
      if (input.responsavelId && entraram.length > 0) {
        const nomes = await prisma.disciplina.findMany({
          where: { id: { in: entraram.map((e) => e.disciplinaId) } },
          select: { id: true, disciplinaTextoLegado: true, projeto: { select: { codigo: true } } },
        });
        for (const d of nomes) {
          await notificarMuitos([input.responsavelId], {
            titulo: "Você foi atribuído a uma disciplina",
            corpo: `${d.disciplinaTextoLegado} — projeto ${d.projeto.codigo}`,
            href: `/projetos/${input.projetoId}`,
            tag: `resp-${d.id}`,
          });
        }
      }
    }

    revalidatePath(`/projetos/${input.projetoId}`);
  }),
);

// ─── P-02: CRUD de disciplina pós-criação ────────────────────────────────────

export const criarDisciplina = defineAction(
  {
    modulo: "projetos",
    acao: "criar-disciplina",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "Disciplina",
    schema: criarDisciplinaSchema,
    // Correlação no histórico: a disciplina recém-criada entra no id-set do projeto.
    entidadeId: (d) => (d as { disciplinaId: string }).disciplinaId,
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (input) => {
    const projeto = await prisma.projeto.findUnique({
      where: { id: input.projetoId },
      select: { id: true, tipo: true, prazoPlanejado: true, tipoEmpreendimentoId: true },
    });
    if (!projeto) throw new ActionError("Projeto não encontrado.");

    // P-08: prazo da disciplina ≤ prazo PLANEJADO do projeto — o teto do trabalho
    // é a meta interna, não o compromisso de contrato (que só a reabertura move).
    if (input.prazo && projeto.prazoPlanejado) {
      const prazoD = new Date(input.prazo);
      if (prazoD > projeto.prazoPlanejado) {
        throw new ActionError(
          `O prazo da disciplina (${input.prazo}) não pode ultrapassar o prazo planejado do projeto (${projeto.prazoPlanejado.toISOString().slice(0, 10)}).`,
        );
      }
    }

    const maxOrdem = await prisma.disciplina.aggregate({
      where: { projetoId: input.projetoId },
      _max: { ordem: true },
    });

    const disciplina = await prisma.$transaction(async (tx) => {
      const d = await tx.disciplina.create({
        data: {
          projetoId: input.projetoId,
          disciplinaTextoLegado: input.nome,
          disciplinaId: casarCatalogo(input.nome, await catalogoDeDisciplinas(tx)),
          prazo: input.prazo ? new Date(input.prazo) : undefined,
          valor: input.valor,
          ordem: (maxOrdem._max.ordem ?? 0) + 1,
        },
      });
      await semearEtapasPadrao(tx, [d.id], { tipoProjeto: projeto.tipo, tipoEmpreendimentoId: projeto.tipoEmpreendimentoId });
      if (input.responsaveisIds.length > 0) {
        await substituirResponsaveis(tx, d.id, input.responsaveisIds);
        await notificarMuitos(input.responsaveisIds, {
          titulo: "Você foi atribuído a uma disciplina",
          corpo: `${input.nome} — projeto ${input.projetoId}`,
          href: `/projetos/${input.projetoId}`,
          tag: `resp-${d.id}`,
        });
      }
      // Só semeia o template se o projeto já usa a árvore nova (nasceu com ela) — projetos
      // beta pré-existentes nunca ganham o template numa disciplina adicionada depois.
      if (usaEstruturaCustom(projeto.tipo) && (await projetoUsaTemplate(tx, input.projetoId))) {
        await semearPastasTemplate(tx, d.id, projeto.tipo);
      }
      // As seções do briefing dependem das disciplinas: o status gravado acompanha.
      await recalcularBriefingsDosProjetos(tx, [input.projetoId]);
      return d;
    });

    refletirSincroniaCanais(await ensureCanaisProjeto(input.projetoId));
    revalidatePath(`/projetos/${input.projetoId}`);
    return { disciplinaId: disciplina.id };
  }),
);

export const editarDisciplina = defineAction(
  {
    modulo: "projetos",
    acao: "editar-disciplina",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "Disciplina",
    schema: editarDisciplinaSchema,
    entidadeId: (d, i) => ((d ?? i) as { disciplinaId: string }).disciplinaId,
    // Histórico: estado anterior (nome/valor/prazo + responsáveis) para o diff.
    capturarAntes: async (input) => {
      const d = await prisma.disciplina.findUnique({
        where: { id: input.disciplinaId },
        select: { disciplinaTextoLegado: true, valor: true, prazo: true },
      });
      if (!d) return null;
      const resp = await prisma.disciplinaResponsavel.findMany({
        where: { disciplinaId: input.disciplinaId },
        select: { userId: true },
      });
      return {
        nome: d.disciplinaTextoLegado,
        valor: d.valor == null ? null : Number(d.valor),
        prazo: d.prazo?.toISOString() ?? null,
        responsaveisIds: resp.map((r) => r.userId),
      };
    },
  },
  noEscopoDoProjeto(async (i) => projetoDaDisciplina(i.disciplinaId), async (input, ctx) => {
    const disciplina = await prisma.disciplina.findUnique({
      where: { id: input.disciplinaId },
      select: {
        projetoId: true,
        valor: true,
        prazo: true,
        disciplinaTextoLegado: true,
        disciplinaId: true,
        status: true,
        projeto: { select: { prazoPlanejado: true } },
        _count: { select: { etapas: true } },
      },
    });
    if (!disciplina) throw new ActionError("Disciplina não encontrada.");

    // Catálogo só é (re)ligado quando o nome muda ou a disciplina ainda não tem ligação: a FK posta
    // à mão na F1.21 (ex.: "Gases" → Gás) tem nome que não casa, e editar o prazo não pode desfazê-la.
    // Nome novo que não casa com nada mantém a ligação de antes, em vez de soltá-la.
    const religarCatalogo = input.nome !== disciplina.disciplinaTextoLegado || disciplina.disciplinaId == null;
    const catalogoId = religarCatalogo ? casarCatalogo(input.nome, await catalogoDeDisciplinas(prisma)) : null;

    // F4: com etapa, o prazo da disciplina é CONSOLIDADO (o maior entre as etapas) e não se
    // edita aqui. O formulário reenvia o prazo SEMPRE, então prazo igual ao atual é ignorado —
    // senão editar só o nome de uma disciplina com etapa quebraria — e prazo diferente é
    // recusado com o motivo, em vez de gravado e desfeito na próxima consolidação.
    const temEtapas = disciplina._count.etapas > 0;
    if (temEtapas && input.prazo !== undefined) {
      const atual = disciplina.prazo ? disciplina.prazo.toISOString().slice(0, 10) : null;
      if ((input.prazo ?? null) !== atual) {
        throw new ActionError("O prazo desta disciplina vem das etapas — ajuste o prazo na etapa.");
      }
    }
    const escrevePrazo = !temEtapas;

    // Spec 2026-11-27 §6.3: sem fase, o prazo da disciplina em execução com linha na linha de base vem do
    // cronograma aprovado. O formulário reenvia o prazo sempre: só recusa quando ele MUDA de dia. Conferido
    // DENTRO da transação, depois da trava da disciplina (uma aprovação no meio não é desfeita).

    // P-08: prazo da disciplina ≤ prazo PLANEJADO do projeto (ver `adicionarDisciplina`).
    // Só quando o prazo vai ser gravado (com etapa, a P-08 já foi checada em cada etapa) e só quando MUDA: o
    // cronograma aprovado pode ter gravado um prazo além do planejado, e o formulário o reenvia com nome e valor.
    const prazoGravado = disciplina.prazo ? disciplina.prazo.toISOString().slice(0, 10) : null;
    if (escrevePrazo && prazoPassaDoPlanejado({ novo: input.prazo, gravado: prazoGravado, planejado: disciplina.projeto.prazoPlanejado })) {
      throw new ActionError(
        `O prazo da disciplina não pode ultrapassar o prazo planejado do projeto.`,
      );
    }

    const anteriorResp = await prisma.disciplinaResponsavel.findMany({
      where: { disciplinaId: input.disciplinaId },
      select: { userId: true },
    });
    const anteriorIds = new Set(anteriorResp.map((r) => r.userId));
    const novosIds = input.responsaveisIds.filter((id) => !anteriorIds.has(id));

    // Só o que mexe em dinheiro dispara a sincronização — editar nome/prazo de uma
    // disciplina com pagamento efetivado continua livre (a sincronização recusaria).
    const valorAnterior = disciplina.valor == null ? null : Number(disciplina.valor);
    const valorNovo = input.valor === undefined ? valorAnterior : input.valor;
    const mudouValor = valorNovo !== valorAnterior;
    const mudouEquipe =
      anteriorIds.size !== new Set(input.responsaveisIds).size ||
      input.responsaveisIds.some((id) => !anteriorIds.has(id));

    await prisma.$transaction(async (tx) => {
      // Disciplina travada antes de conferir a trava do prazo: a sincronização da linha de base trava a mesma linha.
      await travarDisciplina(tx, input.disciplinaId);
      if (escrevePrazo && input.prazo !== undefined) {
        const motivo = await motivoDoPrazoDaDisciplina(tx, { disciplinaId: input.disciplinaId, prazo: input.prazo ?? null });
        if (motivo) throw new ActionError(motivo);
      }
      await tx.disciplina.update({
        where: { id: input.disciplinaId },
        data: {
          disciplinaTextoLegado: input.nome,
          ...(catalogoId ? { disciplinaId: catalogoId } : {}),
          prazo: !escrevePrazo
            ? undefined
            : input.prazo === null
              ? null
              : input.prazo
                ? new Date(input.prazo)
                : undefined,
          valor: input.valor === null ? null : input.valor,
          ...(input.exigePacoteA !== undefined ? { exigePacoteA: input.exigePacoteA } : {}),
          ...(input.exigePacoteB !== undefined ? { exigePacoteB: input.exigePacoteB } : {}),
        },
      });
      await substituirResponsaveis(tx, input.disciplinaId, input.responsaveisIds);
      if (input.responsaveisIds.length > 0) {
      }
      const removidosIds = [...anteriorIds].filter((id) => !input.responsaveisIds.includes(id));
      await podarMembrosSemVinculo(tx, disciplina.projetoId, removidosIds);
      await recalcularBriefingsDosProjetos(tx, [disciplina.projetoId]);
      if (mudouValor || mudouEquipe) {
        await sincronizarPagamentosPorDisciplinaId(tx, input.disciplinaId, ctx.user.id);
      }
    });

    if (novosIds.length > 0) {
      await notificarMuitos(novosIds, {
        titulo: "Você foi atribuído a uma disciplina",
        corpo: `${input.nome}`,
        href: `/projetos/${disciplina.projetoId}`,
        tag: `resp-${input.disciplinaId}`,
      });
    }

    // Entradas e SAÍDAS dos canais de chat — sem isto, o projetista retirado seguia no chat.
    refletirSincroniaCanais(await ensureCanaisProjeto(disciplina.projetoId));
    revalidatePath(`/projetos/${disciplina.projetoId}`);
    return { disciplinaId: input.disciplinaId };
  }),
);

export const excluirDisciplina = defineAction(
  {
    modulo: "projetos",
    acao: "excluir-disciplina",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "Disciplina",
    schema: excluirDisciplinaSchema,
    // Correlação pelo projeto: após excluir, o disciplinaId some do id-set do histórico.
    entidadeId: (d) => (d as { projetoId: string }).projetoId,
    // Histórico: nome da disciplina removida (para exibir no log após a exclusão).
    capturarAntes: (input) =>
      prisma.disciplina.findUnique({
        where: { id: input.disciplinaId },
        select: { disciplinaTextoLegado: true, projetoId: true },
      }),
  },
  noEscopoDoProjeto(async (i) => projetoDaDisciplina(i.disciplinaId), async (input) => {
    const disciplina = await prisma.disciplina.findUnique({
      where: { id: input.disciplinaId },
      select: {
        projetoId: true,
        responsaveis: { select: { userId: true } },
        _count: { select: { uploads: true, pagamentos: true, sessoesTrabalho: true, rateiosHora: true } },
      },
    });
    if (!disciplina) throw new ActionError("Disciplina não encontrada.");
    const motivo = motivoParaNaoExcluirDisciplina({
      uploads: disciplina._count.uploads,
      pagamentos: disciplina._count.pagamentos,
      sessoes: disciplina._count.sessoesTrabalho,
      rateios: disciplina._count.rateiosHora,
    });
    if (motivo) throw new ActionError(motivo);

    await prisma.$transaction(async (tx) => {
      await tx.disciplina.delete({ where: { id: input.disciplinaId } });
      // Mesma poda do editarDisciplina: responsáveis que só existiam nesta disciplina
      // saem da equipe (salvo o perfil Coordenador).
      await podarMembrosSemVinculo(
        tx,
        disciplina.projetoId,
        disciplina.responsaveis.map((r) => r.userId),
      );
      await recalcularBriefingsDosProjetos(tx, [disciplina.projetoId]);
    });
    // O canal da disciplina cai em cascata; o do projeto ainda precisa soltar quem ficou sem vínculo.
    refletirSincroniaCanais(await ensureCanaisProjeto(disciplina.projetoId));
    revalidatePath(`/projetos/${disciplina.projetoId}`);
    return { projetoId: disciplina.projetoId };
  }),
);

// ─── P-05: cancelar / arquivar projeto ────────────────────────────────────────

export const cancelarOuArquivarProjeto = defineAction(
  {
    modulo: "projetos",
    acao: "cancelar-projeto",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "Projeto",
    schema: cancelarProjetoSchema,
    entidadeId: (d, i) => ((d ?? i) as { projetoId: string }).projetoId,
    capturarAntes: (i) => prisma.projeto.findUnique({ where: { id: i.projetoId }, select: { situacao: true, descricao: true } }),
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (input) => {
    const projeto = await prisma.projeto.findUnique({
      where: { id: input.projetoId },
      select: { id: true, descricao: true, membros: { select: { userId: true } } },
    });
    if (!projeto) throw new ActionError("Projeto não encontrado.");

    // O motivo vai ao FIM da descrição: antes ele a substituía, e a descrição original do projeto se perdia.
    const marca = input.motivo ? `[${input.situacao === "cancelado" ? "CANCELADO" : "ARQUIVADO"}] ${input.motivo}` : null;
    await prisma.projeto.update({
      where: { id: input.projetoId },
      data: {
        situacao: input.situacao,
        descricao: marca ? (projeto.descricao?.trim() ? `${projeto.descricao.trim()}\n\n${marca}` : marca) : undefined,
      },
    });

    // Notifica membros do projeto.
    const verbo = input.situacao === "cancelado" ? "cancelado" : "arquivado";
    if (projeto.membros.length > 0) {
      await notificarMuitos(
        projeto.membros.map((m) => m.userId),
        {
          titulo: `Projeto ${verbo}`,
          corpo: input.motivo ?? `O projeto foi ${verbo}.`,
          href: `/projetos/${input.projetoId}`,
          tag: `proj-${verbo}-${input.projetoId}`,
        },
      );
    }

    revalidatePath(`/projetos/${input.projetoId}`);
    revalidatePath("/projetos");
  }),
);

/**
 * Conclui o projeto — só com todas as disciplinas aprovadas (`motivoParaNaoConcluirProjeto`).
 * A faixa do projeto sugere isto quando a última disciplina é aprovada. A escrita repete a
 * regra no `where` (em andamento + todas aprovadas), então dois cliques ou uma disciplina
 * que mudou no meio do caminho não gravam nada.
 */
export const concluirProjeto = defineAction(
  {
    modulo: "projetos",
    acao: "concluir-projeto",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "Projeto",
    schema: concluirProjetoSchema,
    entidadeId: (_d, i) => (i as { projetoId: string }).projetoId,
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (input) => {
    const projeto = await prisma.projeto.findUnique({
      where: { id: input.projetoId },
      select: {
        situacao: true,
        disciplinas: { select: { status: true } },
        membros: { select: { userId: true } },
      },
    });
    if (!projeto) throw new ActionError("Projeto não encontrado.");
    const motivo = motivoParaNaoConcluirProjeto(
      projeto.situacao,
      projeto.disciplinas.map((d) => d.status),
    );
    if (motivo) throw new ActionError(motivo);

    const { count } = await prisma.projeto.updateMany({
      where: {
        id: input.projetoId,
        situacao: "em_andamento",
        disciplinas: { some: {}, every: { status: "aprovado" } },
      },
      data: { situacao: "concluido" },
    });
    if (count !== 1) throw new ActionError("O projeto mudou enquanto você o concluía. Recarregue a página.");

    if (projeto.membros.length > 0) {
      await notificarMuitos(
        projeto.membros.map((m) => m.userId),
        {
          titulo: "Projeto concluído",
          corpo: "Todas as disciplinas foram aprovadas e o projeto foi concluído.",
          href: `/projetos/${input.projetoId}`,
          tag: `proj-concluido-${input.projetoId}`,
        },
      );
    }

    revalidatePath(`/projetos/${input.projetoId}`);
    revalidatePath("/projetos");
  }),
);

/** P-09: adiciona disciplinas do catálogo a um projeto, ignorando nomes já existentes. */
export const adicionarDisciplinasDoCatalogo = defineAction(
  {
    modulo: "projetos",
    acao: "adicionar-disciplinas-catalogo",
    recurso: "projetos",
    permissao: "gerir",
    entidade: "Projeto",
    schema: adicionarDoCatalogoSchema,
    entidadeId: (d, i) => ((d ?? i) as { projetoId: string }).projetoId,
  },
  noEscopoDoProjeto(async (i) => i.projetoId, async (input) => {
    const projeto = await prisma.projeto.findUnique({
      where: { id: input.projetoId },
      select: {
        id: true,
        tipo: true,
        tipoEmpreendimentoId: true,
        disciplinas: { select: { disciplinaTextoLegado: true, ordem: true } },
      },
    });
    if (!projeto) throw new ActionError("Projeto não encontrado.");

    const nomesExistentes = new Set(projeto.disciplinas.map((d) => d.disciplinaTextoLegado.toLowerCase()));
    const novas = input.nomes.filter((n) => !nomesExistentes.has(n.toLowerCase()));
    if (novas.length === 0) throw new ActionError("Todas as disciplinas selecionadas já existem no projeto.");

    const maxOrdem = Math.max(0, ...projeto.disciplinas.map((d) => d.ordem));
    await prisma.$transaction(async (tx) => {
      // Só semeia o template se o projeto já usa a árvore nova — mesma regra de
      // criarDisciplina, checada uma vez fora do loop (não muda entre as disciplinas criadas aqui).
      const semear =
        usaEstruturaCustom(projeto.tipo) && (await projetoUsaTemplate(tx, input.projetoId));
      const catalogo = await catalogoDeDisciplinas(tx);
      for (const [i, nome] of novas.entries()) {
        const d = await tx.disciplina.create({
          data: {
            projetoId: input.projetoId,
            disciplinaTextoLegado: nome,
            disciplinaId: casarCatalogo(nome, catalogo),
            ordem: maxOrdem + i + 1,
          },
        });
        if (semear) await semearPastasTemplate(tx, d.id, projeto.tipo);
        await semearEtapasPadrao(tx, [d.id], { tipoProjeto: projeto.tipo, tipoEmpreendimentoId: projeto.tipoEmpreendimentoId });
      }
      await recalcularBriefingsDosProjetos(tx, [input.projetoId]);
    });

    revalidatePath(`/projetos/${input.projetoId}`);
    return { criadas: novas.length };
  }),
);

// ─── Item 15: catálogo de disciplinas (Configurações → Disciplinas e nomenclatura) ────────────

const catalogoBase = { modulo: "projetos", recurso: "projetos", permissao: "gerir" } as const;

function revCatalogo() {
  revalidatePath("/configuracoes/nomenclatura", "layout");
  revalidatePath("/projetos");
}

/** Normaliza os campos vindos do form: código A-Z0-9, categoria/ícone opcionais, SVG sanitizado. */
function normalizarCatalogo(i: {
  nome: string;
  codigo?: string;
  numeracao?: number | null;
  numeracaoFim?: number | null;
  categoria?: string;
  icone?: string;
  iconeSvg?: string;
  sinonimos?: string[];
}) {
  const codigo = (i.codigo ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "") || null;
  const iconeSvg = i.iconeSvg ? sanitizeSvg(i.iconeSvg) : null;
  if (i.iconeSvg && !iconeSvg) throw new ActionError("SVG inválido ou acima de 20 KB.");
  const numeracao = i.numeracao ?? null;
  const numeracaoFim = i.numeracaoFim ?? null;
  if (numeracao != null && numeracaoFim != null && numeracaoFim < numeracao) {
    throw new ActionError("O fim da faixa não pode ser menor que o início.");
  }
  return {
    nome: i.nome.trim(),
    codigo,
    numeracao,
    numeracaoFim,
    categoria: i.categoria?.trim() || null,
    // ícone custom (SVG) tem prioridade; ao enviar SVG, zera a chave da galeria.
    icone: iconeSvg ? null : i.icone?.trim() || null,
    iconeSvg,
    // Motor de nomenclatura (F2): sinônimo só faz sentido ancorado a um código; sem código,
    // a lista fica vazia em vez de guardar sinônimo órfão que nunca vai casar com nada.
    sinonimos: codigo ? normalizarSinonimos(codigo, i.sinonimos ?? []) : [],
  };
}

/**
 * Governança leve da categoria (Fase B do conselho): se a categoria digitada casar com uma já
 * existente ignorando caixa/acento, reusa a grafia canônica — evita grupos duplicados
 * (ex.: "CIVIL" vs "Civil"). Categoria nova entra como digitada.
 */
async function canonizarCategoria(cat: string | null): Promise<string | null> {
  if (!cat) return null;
  const existentes = await prisma.disciplinaCatalogo.findMany({
    where: { categoria: { not: null } },
    select: { categoria: true },
    distinct: ["categoria"],
  });
  const alvo = normalizar(cat);
  const match = existentes.find((e) => normalizar(e.categoria!) === alvo);
  return match?.categoria ?? cat;
}

/**
 * Garante nome e código únicos no catálogo (ignora a própria linha ao editar), e que nenhum
 * sinônimo desta disciplina colida com o código ou sinônimo de outra (F2 da spec do motor de
 * nomenclatura). Colisão com o próprio código é aceitável — só interessa colisão com OUTRA.
 */
async function garantirUnicosCatalogo(nome: string, codigo: string | null, sinonimos: string[], ignoreId: string | null) {
  const naoEu = ignoreId ? { id: { not: ignoreId } } : {};
  if (await prisma.disciplinaCatalogo.findFirst({ where: { nome, ...naoEu }, select: { id: true } })) {
    throw new ActionError("Já existe uma disciplina com esse nome.");
  }
  if (
    codigo &&
    (await prisma.disciplinaCatalogo.findFirst({ where: { codigo, ...naoEu }, select: { id: true } }))
  ) {
    throw new ActionError("Já existe uma disciplina com esse código.");
  }
  if (sinonimos.length > 0) {
    const outras = await prisma.disciplinaCatalogo.findMany({
      where: { ...naoEu, codigo: { not: null } },
      select: { id: true, codigo: true, sinonimos: true },
    });
    const colisao = primeiraColisao(
      { sigla: codigo ?? "", sinonimos },
      outras.map((o) => ({ id: o.id, sigla: o.codigo as string, sinonimos: o.sinonimos })),
    );
    if (colisao) {
      throw new ActionError(`"${colisao.valor}" já é usado por outra disciplina do catálogo.`);
    }
  }
}

/**
 * Recusa faixa de numeração que cruze a de outra disciplina ATIVA. Sem isso a faixa que começa
 * depois fica inalcançável em silêncio no reconhecimento por número — ver `faixa-numeracao.ts`.
 * Disciplina inativa não entra no vocabulário do motor, então também não disputa número.
 */
async function garantirFaixaLivre(
  numeracao: number | null,
  numeracaoFim: number | null,
  ignoreId: string | null,
) {
  if (numeracao === null || numeracaoFim === null) return;
  const outras = await prisma.disciplinaCatalogo.findMany({
    where: {
      ativo: true,
      numeracao: { not: null },
      numeracaoFim: { not: null },
      ...(ignoreId ? { id: { not: ignoreId } } : {}),
    },
    select: { nome: true, numeracao: true, numeracaoFim: true },
  });
  const conflito = faixaConflitante({ numeracao, numeracaoFim }, outras);
  if (conflito) {
    throw new ActionError(
      `A faixa ${numeracao}–${numeracaoFim} cruza com ${conflito.nome} (${conflito.numeracao}–${conflito.numeracaoFim}). Duas disciplinas não podem disputar o mesmo número.`,
    );
  }
}

/**
 * `Disciplina.disciplinaTextoLegado` (linha de projeto) casa com o catálogo por TEXTO.
 * A F1.19c criou `disciplinaId`, mas ele é NULLABLE e ainda há disciplina sem FK (as grafias
 * que a F1.21 resolve à mão), então o texto continua sendo o elo real — e é ele que a tela
 * exibe. Renomear no catálogo sem cascatear orfana toda disciplina em uso: perde a sigla (que compõe
 * a pasta e o prefixo do arquivo no storage) e perde o bloco-base — a próxima folha da Lista
 * Mestre reiniciaria em 1 em vez de `bloco+1`, sem erro visível. Por isso o rename anda junto,
 * na mesma transação. Quando a F1.21 zerar as FKs nulas, este cascateamento pode sair.
 */
async function cascatearNomeDisciplina(tx: Prisma.TransactionClient, de: string, para: string) {
  const candidatas = await tx.disciplina.findMany({
    where: { disciplinaTextoLegado: de },
    select: { id: true, projetoId: true },
  });
  if (candidatas.length === 0) return;
  // Projeto que já tenha o nome de destino ficaria com duas disciplinas iguais — exigiria
  // mover uploads/tarefas. Esse caso é deixado como está, não fundido automaticamente.
  const jaTemDestino = new Set(
    (
      await tx.disciplina.findMany({
        where: { disciplinaTextoLegado: para, projetoId: { in: candidatas.map((c) => c.projetoId) } },
        select: { projetoId: true },
      })
    ).map((d) => d.projetoId),
  );
  const ids = candidatas.filter((c) => !jaTemDestino.has(c.projetoId)).map((c) => c.id);
  if (ids.length > 0) {
    await tx.disciplina.updateMany({ where: { id: { in: ids } }, data: { disciplinaTextoLegado: para } });
    // O briefing escolhe as seções pelo nome da disciplina: o status gravado acompanha o nome novo.
    const projetos = [...new Set(candidatas.filter((c) => !jaTemDestino.has(c.projetoId)).map((c) => c.projetoId))];
    await recalcularBriefingsDosProjetos(tx, projetos);
  }
}

/**
 * SVG de ícone de UMA disciplina, lido só quando o lápis abre: a lista da tela não carrega o SVG de
 * todos os cards (até 20 KB cada) a cada visita.
 */
export const iconeSvgDaDisciplina = defineAction(
  { ...catalogoBase, acao: "ler-icone-svg-disciplina", audit: false, schema: idDisciplinaCatalogoSchema },
  async (i) => {
    const d = await prisma.disciplinaCatalogo.findUnique({ where: { id: i.id }, select: { iconeSvg: true } });
    return { iconeSvg: d?.iconeSvg ?? null };
  },
);

/**
 * Lápis do catálogo (spec 2026-09-30, E9): só o que não depende de versão — nome, categoria, ícone,
 * pasta dos arquivos (`codigo`) e numeração. Nunca mexe em sinônimos, faixa de versão nem nas linhas
 * de sigla. A pasta só muda enquanto nenhum projeto usa a disciplina (E6).
 */
export const editarCadastroDisciplina = defineAction(
  {
    ...catalogoBase,
    acao: "editar-cadastro-disciplina",
    entidade: "DisciplinaCatalogo",
    schema: editarCadastroDisciplinaSchema,
    entidadeId: (_d, i) => i.id,
    capturarAntes: (i) => prisma.disciplinaCatalogo.findUnique({ where: { id: i.id } }),
  },
  async (i) => {
    const existe = await prisma.disciplinaCatalogo.findUnique({ where: { id: i.id }, select: { nome: true, codigo: true } });
    if (!existe) throw new ActionError("Disciplina não encontrada.");
    const dados = normalizarCatalogo(i);
    dados.categoria = await canonizarCategoria(dados.categoria);
    if (dados.codigo !== existe.codigo) {
      const motivo = motivoCodigoTravado(await projetosDoCard(prisma, { id: i.id, nome: existe.nome }));
      if (motivo) throw new ActionError(motivo);
    }
    await garantirUnicosCatalogo(dados.nome, dados.codigo, [], i.id);
    // Mesmo critério de `card-novo` (sem caixa): "ELÉTRICA" ao lado de "Elétrica" contaria como a mesma
    // disciplina no uso, no mapa de ícones e na cascata do nome.
    const homonima = await prisma.disciplinaCatalogo.findFirst({
      where: { nome: { equals: dados.nome, mode: "insensitive" }, id: { not: i.id } },
      select: { id: true },
    });
    if (homonima) throw new ActionError("Já existe uma disciplina com esse nome.");
    await garantirFaixaLivre(dados.numeracao, dados.numeracaoFim, i.id);
    await prisma.$transaction(async (tx) => {
      // Campos explícitos: `sinonimos` fica como está (é da lente de uma versão).
      await tx.disciplinaCatalogo.update({
        where: { id: i.id },
        data: {
          nome: dados.nome,
          categoria: dados.categoria,
          icone: dados.icone,
          iconeSvg: dados.iconeSvg,
          codigo: dados.codigo,
          numeracao: dados.numeracao,
          numeracaoFim: dados.numeracaoFim,
        },
      });
      if (dados.nome !== existe.nome) await cascatearNomeDisciplina(tx, existe.nome, dados.nome);
    });
    revCatalogo();
    return { id: i.id };
  },
);

/**
 * Arquiva/desarquiva: some do seletor sem apagar; projetos mantêm o nome. Com `ativo`, grava o estado
 * pedido — "Arquivar" numa tela velha não desarquiva o que alguém já arquivou. Sem `ativo`, alterna.
 */
export const arquivarDisciplinaCatalogo = defineAction(
  {
    ...catalogoBase,
    acao: "arquivar-disciplina-catalogo",
    entidade: "DisciplinaCatalogo",
    schema: arquivarDisciplinaCatalogoSchema,
    entidadeId: (_d, i) => i.id,
    capturarAntes: (i) => prisma.disciplinaCatalogo.findUnique({ where: { id: i.id } }),
  },
  async (i) => {
    const c = await prisma.disciplinaCatalogo.findUnique({ where: { id: i.id } });
    if (!c) throw new ActionError("Disciplina não encontrada.");
    const ativo = i.ativo ?? !c.ativo;
    if (ativo !== c.ativo) await prisma.disciplinaCatalogo.update({ where: { id: i.id }, data: { ativo } });
    revCatalogo();
    return { id: i.id, ativo };
  },
);

/** Exclusão definitiva — bloqueada se a disciplina estiver em uso em algum projeto. */
export const excluirDisciplinaCatalogo = defineAction(
  {
    ...catalogoBase,
    acao: "excluir-disciplina-catalogo",
    entidade: "DisciplinaCatalogo",
    schema: idDisciplinaCatalogoSchema,
    entidadeId: (_d, i) => i.id,
  },
  async (i) => {
    const c = await prisma.disciplinaCatalogo.findUnique({ where: { id: i.id } });
    if (!c) throw new ActionError("Disciplina não encontrada.");
    // A mesma regra e a mesma frase do menu: projetos, documentos das subs (que saem junto, em
    // cascata) e registros de outras áreas presos ao card (propostas, normas, EAP…).
    const motivo = motivoExclusao("disciplina", await usoParaExcluir(prisma, { tipo: "disciplina", id: i.id }, c.nome));
    if (motivo) throw new ActionError(motivo);
    await prisma.disciplinaCatalogo.delete({ where: { id: i.id } });
    revCatalogo();
    return { id: i.id };
  },
);

/** Reordena trocando a `ordem` de duas disciplinas (setas ↑↓ na UI). */
/**
 * Renomeia uma categoria em todas as disciplinas dela de uma vez. Categoria não é tabela — é um
 * texto repetido em cada disciplina — então, sem isto, trocar o nome de um grupo exigia abrir
 * disciplina por disciplina (e bastava errar a grafia em uma pra ela virar um grupo solto).
 *
 * `para` vazio tira a categoria: as disciplinas passam a aparecer em "Outras". Se o novo nome
 * for igual ao de outra categoria já existente (ignorando caixa/acento), os dois grupos viram
 * um só — é a mesma regra de `canonizarCategoria`, aplicada de propósito para juntar grupos que
 * só diferiam na grafia.
 */
export const renomearCategoriaDisciplinas = defineAction(
  {
    ...catalogoBase,
    acao: "renomear-categoria-disciplinas",
    entidade: "DisciplinaCatalogo",
    schema: renomearCategoriaDisciplinasSchema,
  },
  async (i) => {
    const de = i.de.trim();
    const paraDigitado = i.para.trim();
    if (!de) throw new ActionError("Categoria de origem inválida.");

    const usadaPor = await prisma.disciplinaCatalogo.count({ where: { categoria: de } });
    if (usadaPor === 0) throw new ActionError("Categoria não encontrada.");

    // Sem nome novo, a categoria deixa de existir e as disciplinas caem em "Outras".
    const para = paraDigitado ? ((await canonizarCategoria(paraDigitado)) ?? paraDigitado) : null;
    if (para === de) return { total: 0 };

    const { count } = await prisma.disciplinaCatalogo.updateMany({
      where: { categoria: de },
      data: { categoria: para },
    });
    revCatalogo();
    return { total: count };
  },
);

export const moverDisciplinaCatalogo = defineAction(
  {
    ...catalogoBase,
    acao: "mover-disciplina-catalogo",
    entidade: "DisciplinaCatalogo",
    schema: moverDisciplinaCatalogoSchema,
    entidadeId: (_d, i) => i.id,
    audit: false, // reordenação é ruído no log; a ordem final fica no próprio catálogo.
  },
  async (i) => {
    const [a, b] = await Promise.all([
      prisma.disciplinaCatalogo.findUnique({ where: { id: i.id } }),
      prisma.disciplinaCatalogo.findUnique({ where: { id: i.vizinhoId } }),
    ]);
    if (!a || !b) throw new ActionError("Disciplina não encontrada.");
    // Empate de ordem (dados antigos): desempata dando ao alvo ordem-1 do vizinho.
    const [ordemA, ordemB] = a.ordem === b.ordem ? [b.ordem - 1, b.ordem] : [b.ordem, a.ordem];
    await prisma.$transaction([
      prisma.disciplinaCatalogo.update({ where: { id: a.id }, data: { ordem: ordemA } }),
      prisma.disciplinaCatalogo.update({ where: { id: b.id }, data: { ordem: ordemB } }),
    ]);
    revCatalogo();
    return { id: a.id };
  },
);
