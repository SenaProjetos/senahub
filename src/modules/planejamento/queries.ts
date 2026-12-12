import "server-only";
import { prisma } from "@/lib/prisma";
import { acessoGlobal, type EscopoDeDados } from "@/lib/roles";
import { whereAudiencia } from "@/lib/audiencias";
import { escopoProjeto } from "@/modules/projetos/queries";
import { progressoDoStatus } from "@/modules/projetos/status";
import { diaLocal, minutosPorDiaSessao } from "@/modules/ponto/engine";
import { gradesEmLote } from "@/modules/rh/escalas/queries";
import { chaveSemanaIso, diaEstaNaFaixa, minutosDisponiveisNoDia, percentualAlocadoNoDia } from "@/modules/planejamento/disponibilidade";
import { montarCalendario, paraDia, planoDoProjeto, type PlanoDoProjeto } from "@/modules/planejamento/agenda";
import { diaDeSaoPaulo, inicioDoDiaUtc } from "@/lib/data";
import {
  custoRealDaFolha,
  duracaoReal,
  duracaoRestante,
  somaNaArvore,
  trabalhoRealDaFolha,
  type ValorReal,
} from "@/modules/planejamento/execucao-real";
import type { Prisma } from "@/generated/prisma/client";
import { cargaDaEquipe, RECURSO_NO_POOL } from "@/modules/planejamento/recursos-queries";
import { ehEtapaDeTerceiro, ROTULO_PAPEL } from "@/modules/planejamento/recursos";
import { percentualDaCapacidade } from "@/modules/planejamento/heatmap-recursos";
import { projetosSemCronogramaPorPessoa } from "@/modules/planejamento/recursos-filtros";
import { semDatasDaLinha } from "@/modules/planejamento/visao-sem-datas";
import type { Trecho } from "@/modules/planejamento/pausas";
import { lerPausas } from "@/modules/planejamento/pausas-schema";
import { contextoDeArquivos, sugerirProgresso } from "@/modules/planejamento/progresso-sugerido";
import { terminosPendentes, type PontoDaLinha, type TerminoPendente } from "@/modules/planejamento/termino-pendente";
import { minutosSessao } from "@/modules/ponto/format";
import { custosDoProjeto } from "@/modules/planejamento/custo-service";
import type { CustoLinha } from "@/modules/planejamento/custo";
import type { DatasDaBaseline, VersaoBaseline } from "./baselines";
import { catalogoEfetivoDasLinhas } from "./dicionario/regras";

type Viewer = { id: string; ehSocio?: boolean } & EscopoDeDados;

const iso = (d: Date) => d.toISOString().slice(0, 10);

/**
 * O `include` de linha que o mapeador precisa — UM só, usado pelas duas queries. Antes cada
 * uma repetia o seu, e é assim que o DTO do Gantt diverge entre a EAP e o Painel Mestre.
 */
const INCLUDE_LINHA = {
  disciplina: { select: { id: true, disciplinaTextoLegado: true, status: true } },
  // Dicionário de tarefas: o item da linha (o painel mostra e trava o nome; o verificador compara a disciplina).
  tarefaDicionario: { select: { id: true, codigo: true, nome: true, disciplinaCatalogoId: true } },
  predecessoras: { select: { predecessoraId: true, tipo: true, lagDias: true } },
  origem: { select: { sigla: true } },
  // F7.0: fase da linha — liga o marco à etapa da disciplina (D31).
  etapa: { select: { sigla: true } },
  // F5: quem está na linha. Principal primeiro — é quem a tela mostra quando cabe um só.
  atribuicoes: {
    select: {
      id: true,
      userId: true,
      papel: true,
      horasPrevistas: true,
      horasAutomaticas: true,
      principal: true,
      user: { select: { name: true, image: true } },
      // Pool de recursos, parte 6: o nome da etapa de terceiro.
      parceiroId: true,
      parceiro: { select: { nome: true } },
    },
    orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
  },
} satisfies Prisma.EapTarefaInclude;

type EapTarefaComRelacoes = Prisma.EapTarefaGetPayload<{ include: typeof INCLUDE_LINHA }>;

/**
 * O que o sistema já sabe sobre cada linha e a tela usa para SUGERIR o % e mostrar o apontado
 * (F6). Só a EAP do projeto carrega isto (3 leituras em lote); o Painel Mestre não precisa e
 * recebe o vazio.
 */
type ApoioDaLinha = {
  /** Minutos apontados no ponto, por linha (via card gerado dela). */
  apontadoMin: Map<string, number>;
  /** Os mesmos minutos, por pessoa — o Custo real multiplica cada um pela taxa de quem apontou (Lote 7). */
  apontadoPorPessoa: Map<string, Map<string, number>>;
  /** Checklist do card gerado da linha. */
  checklist: Map<string, { feitos: number; total: number }>;
  /** Linha → dia (`YYYY-MM-DD`) em que o card dela foi concluído; só entra se TODO card da linha está concluído. */
  cardConcluidoEm: Map<string, string>;
  /** DOCUMENTOS por disciplina (unidade de contagem do sistema: PDF + DWG = 1). */
  arquivosPorDisciplina: Map<string, number>;
  /** Primeiro e último dia (São Paulo) com hora apontada na linha — o "falta o término real" (`termino-pendente.ts`). */
  ponto: Map<string, PontoDaLinha>;
};

const SEM_APOIO: ApoioDaLinha = {
  apontadoMin: new Map(),
  apontadoPorPessoa: new Map(),
  checklist: new Map(),
  cardConcluidoEm: new Map(),
  arquivosPorDisciplina: new Map(),
  ponto: new Map(),
};

async function carregarApoioDasLinhas(linhas: readonly { id: string; disciplinaId: string | null }[]): Promise<ApoioDaLinha> {
  const linhaIds = linhas.map((l) => l.id);
  const disciplinaIds = [...new Set(linhas.map((l) => l.disciplinaId).filter((d): d is string => d != null))];
  const [cards, sessoes, arquivos] = await Promise.all([
    prisma.tarefa.findMany({
      where: { eapTarefaId: { in: linhaIds } },
      select: { eapTarefaId: true, concluidaEm: true, status: { select: { concluido: true } }, itens: { select: { concluido: true } } },
    }),
    prisma.sessaoTrabalho.findMany({
      where: { tarefa: { eapTarefaId: { in: linhaIds } } },
      select: { userId: true, inicio: true, fim: true, tarefa: { select: { eapTarefaId: true } } },
    }),
    // A unidade é o DOCUMENTO (`DocumentoDisciplina`), não o upload: cada versão e cada
    // extensão é um upload, e contá-los inflaria o número (mesma regra da contagem por fase
    // do link público). Canônico e com upload validado, como lá.
    disciplinaIds.length === 0
      ? Promise.resolve([])
      : prisma.documentoDisciplina.groupBy({
          by: ["disciplinaId"],
          where: {
            disciplinaId: { in: disciplinaIds },
            substituidoPorId: null,
            uploads: { some: { validado: true, excluidoEm: null, substituidoPorId: null } },
          },
          _count: { _all: true },
        }),
  ]);

  const apoio: ApoioDaLinha = {
    apontadoMin: new Map(),
    apontadoPorPessoa: new Map(),
    checklist: new Map(),
    cardConcluidoEm: new Map(),
    arquivosPorDisciplina: new Map(),
    ponto: new Map(),
  };
  const abertos = new Set<string>();
  for (const c of cards) {
    if (c.eapTarefaId) {
      apoio.checklist.set(c.eapTarefaId, { feitos: c.itens.filter((i) => i.concluido).length, total: c.itens.length });
      if (!c.status.concluido) abertos.add(c.eapTarefaId);
      else if (c.concluidaEm && !abertos.has(c.eapTarefaId)) apoio.cardConcluidoEm.set(c.eapTarefaId, iso(c.concluidaEm));
    }
  }
  // Linha com mais de um card só vale concluída quando nenhum deles está aberto.
  for (const id of abertos) apoio.cardConcluidoEm.delete(id);
  const agora = new Date();
  for (const ss of sessoes) {
    const id = ss.tarefa?.eapTarefaId;
    if (!id) continue;
    const minutos = minutosSessao(ss.inicio, ss.fim ?? agora);
    apoio.apontadoMin.set(id, (apoio.apontadoMin.get(id) ?? 0) + minutos);
    const porPessoa = apoio.apontadoPorPessoa.get(id) ?? new Map<string, number>();
    porPessoa.set(ss.userId, (porPessoa.get(ss.userId) ?? 0) + minutos);
    apoio.apontadoPorPessoa.set(id, porPessoa);
    // Sessão aberta conta até hoje: a pessoa está nela agora.
    const primeiro = diaLocal(ss.inicio);
    const ultimo = diaLocal(ss.fim ?? agora);
    const visto = apoio.ponto.get(id);
    apoio.ponto.set(id, {
      primeiro: visto && visto.primeiro < primeiro ? visto.primeiro : primeiro,
      ultimo: visto && visto.ultimo > ultimo ? visto.ultimo : ultimo,
    });
  }
  for (const a of arquivos) apoio.arquivosPorDisciplina.set(a.disciplinaId, a._count._all);
  return apoio;
}

/** O realizado de uma linha (Lote 7). `custo`/`terceiro` só existem para quem vê financeiro. */
type RealizadoDaLinha = {
  duracaoReal: number | null;
  duracaoRestante: number | null;
  trabalho: ValorReal;
  custo: ValorReal | null;
  terceiro: number | null;
};

/**
 * Dur. real/rest., Trab. real e Custo real de cada linha (Lote 7) — regras em `execucao-real.ts`. O
 * Custo real usa o custo/hora de quem APONTOU (não só de quem está atribuído) e, como o previsto, é
 * taxa de remuneração: sem `verCusto` nem é calculado.
 */
async function realizadoDasLinhas(
  tarefas: readonly EapTarefaComRelacoes[],
  plano: PlanoDoProjeto | null,
  apoio: ApoioDaLinha,
  verCusto: boolean,
): Promise<Map<string, RealizadoDaLinha>> {
  const hoje = paraDia(inicioDoDiaUtc());
  const pais = new Set(tarefas.map((t) => t.parentId).filter((id): id is string => id != null));
  const quemApontou = [...new Set([...apoio.apontadoPorPessoa.values()].flatMap((m) => [...m.keys()]))];
  const custoHora = new Map(
    verCusto && quemApontou.length
      ? (
          await prisma.recurso.findMany({
            where: { userId: { in: quemApontou }, custoHora: { not: null } },
            select: { userId: true, custoHora: true },
          })
        ).map((r) => [r.userId, Number(r.custoHora)] as const)
      : [],
  );

  const trabalhoFolhas = new Map<string, ValorReal>();
  const custoFolhas = new Map<string, ValorReal>();
  for (const t of tarefas) {
    if (pais.has(t.id)) {
      // Agrupamento com hora apontada nele mesmo (era atividade antes de ganhar filhas): esse trabalho foi feito e
      // entra na soma dos filhos (`somaNaArvore`). Só a hora: o valor de terceiro digitado é da atividade de terceiro.
      const minutos = apoio.apontadoMin.get(t.id) ?? 0;
      if (minutos > 0) {
        trabalhoFolhas.set(t.id, trabalhoRealDaFolha({ deTerceiro: false, minutos }));
        if (verCusto) {
          custoFolhas.set(
            t.id,
            custoRealDaFolha({ deTerceiro: false, custoRealTerceiro: null, minutosPorPessoa: apoio.apontadoPorPessoa.get(t.id) ?? new Map(), custoHora }),
          );
        }
      }
      continue;
    }
    const deTerceiro = ehEtapaDeTerceiro(t.atribuicoes);
    trabalhoFolhas.set(t.id, trabalhoRealDaFolha({ deTerceiro, minutos: apoio.apontadoMin.get(t.id) ?? 0 }));
    if (verCusto) {
      custoFolhas.set(
        t.id,
        custoRealDaFolha({
          deTerceiro,
          custoRealTerceiro: t.custoRealTerceiro == null ? null : Number(t.custoRealTerceiro),
          minutosPorPessoa: apoio.apontadoPorPessoa.get(t.id) ?? new Map(),
          custoHora,
        }),
      );
    }
  }
  const trabalho = somaNaArvore(tarefas, trabalhoFolhas);
  const custo = verCusto ? somaNaArvore(tarefas, custoFolhas) : null;

  const real = new Map<string, RealizadoDaLinha>();
  for (const t of tarefas) {
    const agendada = plano?.resultado.linhas.get(t.id);
    const marco = t.tipoEap === "mrc";
    real.set(t.id, {
      duracaoReal: plano
        ? duracaoReal(
            { marco, inicioReal: t.inicioReal ? iso(t.inicioReal) : null, fimReal: t.fimReal ? iso(t.fimReal) : null, hoje },
            plano.calendario,
          )
        : null,
      duracaoRestante: plano
        ? duracaoRestante(
            {
              marco,
              status: t.status,
              progresso: agendada?.progresso ?? t.progresso,
              inicioPrevisto: agendada?.inicio ?? iso(t.inicioPrevisto),
              fimPrevisto: agendada?.fim ?? iso(t.fimPrevisto),
              hoje,
            },
            plano.calendario,
          )
        : null,
      trabalho: trabalho.get(t.id) ?? { valor: null, parcial: false },
      custo: custo ? (custo.get(t.id) ?? { valor: null, parcial: false }) : null,
      terceiro: verCusto && t.custoRealTerceiro != null ? Number(t.custoRealTerceiro) : null,
    });
  }
  return real;
}

/** Mapeador único do DTO de linha da EAP (`eapDoProjeto`). */
function mapearTarefaDTO(
  t: EapTarefaComRelacoes,
  plano: PlanoDoProjeto | null,
  apoio: ApoioDaLinha = SEM_APOIO,
  /** F7.1: só vem para quem vê financeiro; ausente = a linha sai sem custo (nulo). */
  custo?: CustoLinha,
  /** Lote 7: ausente (Painel Mestre) = tudo do realizado sai nulo. */
  real?: RealizadoDaLinha,
  /** A sucessora começou e esta segue sem término real; ausente (Painel Mestre) = nulo. */
  terminoPendente?: TerminoPendente,
) {
  const agendada = plano?.resultado.linhas.get(t.id);
  const apontadoMin = apoio.apontadoMin.get(t.id) ?? 0;
  return {
    id: t.id,
    idCorporativo: t.idCorporativo,
    codigoEap: t.codigoEap,
    parentId: t.parentId,
    nome: t.nome,
    ordem: t.ordem,
    // D19 (2026-09-23, mais nova que a P-33): o % é INFORMADO pelo coordenador. Folha mostra o
    // valor gravado; linha-resumo mostra o do MOTOR, ponderado por horas dos filhos (D26).
    // A P-33 derivava o % do status da disciplina e o mostrava no lugar do gravado — só que o
    // motor, a qualidade, a Saúde e a linha de base leem o gravado e o rollup, então a tela
    // contradizia tudo o que ela mesma alimenta (e o Valor Agregado da F8 leria o número do
    // motor). O status da disciplina agora é SUGESTÃO (`sugestoesProgresso`), com confirmação.
    progresso: agendada?.progresso ?? t.progresso,
    /** Linha-resumo: o % é calculado dos filhos e não se digita (Doc 03 §23). */
    progressoDerivado: agendada?.ehResumo ?? false,
    // Datas do MOTOR (B2): a tela nunca mostra uma data gravada que ficou para trás. O banco é
    // reagendado a cada mudança, mas feriado cadastrado depois também move o calendário.
    inicioPrevisto: agendada?.inicio ?? iso(t.inicioPrevisto),
    fimPrevisto: agendada?.fim ?? iso(t.fimPrevisto),
    /**
     * Dividir tarefa: as pausas gravadas e os pedaços de trabalho do MOTOR (sem plano, um pedaço só). O 1º pedaço pode
     * começar depois do início (atividade começada empurrada pela Data de Status): o Gantt desenha pelos pedaços.
     */
    pausas: lerPausas(t.pausas),
    trechos: agendada?.trechos ?? ([{ inicio: iso(t.inicioPrevisto), fim: iso(t.fimPrevisto) }] satisfies Trecho[]),
    /** Pausas que não abriram buraco (o trabalho antes delas já chega na retomada). */
    pausasAbsorvidas: agendada?.pausasAbsorvidas ?? 0,
    /** Pausas que caem em trabalho já feito: ficam guardadas, o motor as ignora, só se removem. */
    pausasPassadas: agendada?.pausasPassadas ?? 0,
    inicioBaseline: t.inicioBaseline ? iso(t.inicioBaseline) : null,
    fimBaseline: t.fimBaseline ? iso(t.fimBaseline) : null,
    disciplinaId: t.disciplinaId,
    disciplinaNome: t.disciplina?.disciplinaTextoLegado ?? null,
    /** F7.0: fase da linha (catálogo de fases) — `null` = sem fase. */
    etapaId: t.etapaId,
    etapaSigla: t.etapa?.sigla ?? null,
    /** F7.0: datas reais ("Atualizar tarefa"). */
    inicioReal: t.inicioReal ? iso(t.inicioReal) : null,
    fimReal: t.fimReal ? iso(t.fimReal) : null,
    predecessoraIds: t.predecessoras.map((p) => p.predecessoraId),
    // Detalhe completo do vínculo (tipo + lag), pra tela editar sem outra ida ao banco.
    predecessoras: t.predecessoras.map((p) => ({
      predecessoraId: p.predecessoraId,
      tipo: p.tipo,
      lagDias: Number(p.lagDias),
    })),
    // `marco` é DERIVADO de tipoEap (F0): a natureza da linha vive no TEAP, não
    // num booleano paralelo. O contrato da UI segue o mesmo, como `progressoDerivado`.
    marco: t.tipoEap === "mrc",
    tipoEap: t.tipoEap,
    duracaoDias: Number(t.duracaoDias),
    status: t.status,
    restricaoTipo: t.restricaoTipo,
    restricaoData: t.restricaoData ? iso(t.restricaoData) : null,
    motivoBloqueio: t.motivoBloqueio,
    /** Anotação livre da linha (acompanhamento; `planejamento/anotacao.ts`). */
    anotacao: t.anotacao,
    previsaoDesbloqueio: t.previsaoDesbloqueio ? iso(t.previsaoDesbloqueio) : null,
    // Criticidade e folga vêm do MOTOR, não do cliente: calcular no navegador voltaria
    // a contar dias corridos, porque o feriado só existe no banco.
    critica: plano?.resultado.criticas.has(t.id) ?? false,
    folgaTotal: agendada?.folgaTotal ?? 0,
    folgaLivre: agendada?.folgaLivre ?? 0,
    conflitoRestricao: agendada?.conflitoRestricao ?? false,
    /** L1: a Data de Status empurrou o trabalho não feito desta linha para depois dela. */
    reprogramada: agendada?.reprogramada ?? false,
    // ── F5: recursos na linha ──
    /** Linha com filhos — não recebe gente (as horas estão nos filhos). */
    ehResumo: agendada?.ehResumo ?? false,
    /** Etapa de terceiro (tem o recurso "Externo"): não gera card nem cobra hora. */
    deTerceiro: ehEtapaDeTerceiro(t.atribuicoes),
    /** Horas da linha pelo motor — no resumo, a soma; `null` = alguma folha sem estimativa. */
    trabalhoHoras: agendada?.trabalhoHoras ?? null,
    atribuicoes: t.atribuicoes.map((a) => ({
      id: a.id,
      /** `null` = perfil (recurso genérico). */
      userId: a.userId,
      nome: a.user?.name ?? null,
      image: a.user?.image ?? null,
      papel: a.papel,
      rotuloPapel: ROTULO_PAPEL[a.papel],
      horas: Number(a.horasPrevistas),
      /** Pool de recursos (decisão 2): as horas são do sistema (dias úteis × 8 h ÷ jornada × dedicação). */
      automatica: a.horasAutomaticas,
      principal: a.principal,
      /** Só no Externo: o parceiro que dá nome à etapa de terceiro (pool de recursos, parte 6). */
      parceiroId: a.parceiroId,
      parceiro: a.parceiro?.nome ?? null,
    })),
    // ── F6: o que o ponto e o card já sabem desta linha ──
    /** Horas APONTADAS no ponto nesta linha (via o card gerado dela); o "real" do previsto × real. */
    horasApontadas: Math.round((apontadoMin / 60) * 10) / 10,
    /**
     * O que o sistema sugere para o % (checklist do card, situação da disciplina) — o
     * coordenador confirma, nunca grava sozinho (D19). Horas apontadas NÃO viram sugestão: ver
     * `progresso-sugerido.ts`.
     */
    /** Dia em que o responsável concluiu o card da linha — o "verde" da EAP (falta o gestor validar). */
    cardConcluidoEm: apoio.cardConcluidoEm.get(t.id) ?? null,
    sugestoesProgresso: sugerirProgresso({
      cardConcluidoEm: apoio.cardConcluidoEm.get(t.id) ?? null,
      checklist: apoio.checklist.get(t.id) ?? null,
      progressoDoStatusDaDisciplina: t.disciplina ? progressoDoStatus(t.disciplina.status) : null,
    }),
    /** Contexto de arquivos (só texto): enviar não é entregar. */
    contextoArquivos: t.disciplinaId ? contextoDeArquivos(apoio.arquivosPorDisciplina.get(t.disciplinaId) ?? 0) : null,
    // ── F7.1: custo previsto (horas × custo/hora) — nulo para quem não vê financeiro ──
    custo: custo?.custo ?? null,
    /** Por que não há custo (só quando o viewer vê custo e ele é desconhecido). */
    custoMotivo: custo?.motivo ?? null,
    // ── Lote 7: o realizado (colunas do Gantt de controle) ──
    /** Dias úteis do início real até o término real ou hoje. */
    duracaoReal: real?.duracaoReal ?? null,
    /** Dias úteis de hoje até o término previsto; 0 = concluída ou vencida. */
    duracaoRestante: real?.duracaoRestante ?? null,
    /** Horas do ponto; agrupamento = soma; `null` = não se mede (terceiro). */
    trabalhoReal: real?.trabalho.valor ?? null,
    /** `null` para quem não vê financeiro. */
    custoReal: real?.custo?.valor ?? null,
    /** Alguém apontou horas sem custo/hora cadastrado. */
    custoRealParcial: real?.custo?.parcial ?? false,
    /** O valor digitado da tarefa de terceiro; `null` para quem não vê financeiro. */
    custoRealTerceiro: real?.terceiro ?? null,
    /**
     * A sucessora (término → início) já começou e esta segue sem término real: a célula Térm. real fica amarela, com o
     * último dia de ponto como sugestão (`termino-pendente.ts`). Nada é gravado — quem acompanha confirma.
     */
    terminoPendente: terminoPendente ?? null,
  };
}

/**
 * Projetos visíveis ao viewer + resumo do plano (página índice de Planejamento). `verDatas` é OBRIGATÓRIO: o
 * compilador enumera quem chama, e ninguém esquece a decisão #3 (quem só consulta não vê datas).
 */
export async function projetosComPlano(viewer: Viewer, opcoes: { verDatas: boolean }) {
  const projetos = await prisma.projeto.findMany({
    where: escopoProjeto(viewer),
    orderBy: [{ ano: "desc" }, { sequencial: "desc" }],
    select: {
      id: true,
      codigo: true,
      nome: true,
      situacao: true,
      eapTarefas: {
        select: { id: true, parentId: true, inicioPrevisto: true, fimPrevisto: true, progresso: true },
      },
    },
  });
  return projetos.map((p) => {
    const t = p.eapTarefas;
    const inicio = t.length ? new Date(Math.min(...t.map((x) => x.inicioPrevisto.getTime()))) : null;
    const fim = t.length ? new Date(Math.max(...t.map((x) => x.fimPrevisto.getTime()))) : null;
    // Média do % INFORMADO das folhas (D19) — a mesma base do motor, sem o P-33 que substituía
    // o gravado pelo status da disciplina. É uma aproximação de índice: o rollup ponderado por
    // horas exige rodar o motor por projeto, e esta lista não paga isso.
    const paisIds = new Set(t.map((x) => x.parentId).filter((id): id is string => id != null));
    const folhas = t.filter((x) => !paisIds.has(x.id));
    const progresso = folhas.length ? Math.round(folhas.reduce((s, x) => s + x.progresso, 0) / folhas.length) : 0;
    return {
      id: p.id,
      codigo: p.codigo,
      nome: p.nome,
      situacao: p.situacao,
      totalTarefas: t.length,
      inicio: opcoes.verDatas && inicio ? iso(inicio) : null,
      fim: opcoes.verDatas && fim ? iso(fim) : null,
      progresso,
    };
  });
}

/** Um projeto pode ser visto pelo viewer? (escopo). */
export async function projetoVisivel(viewer: Viewer, projetoId: string) {
  if (acessoGlobal(viewer)) {
    return prisma.projeto.findUnique({
      where: { id: projetoId },
      select: { id: true, codigo: true, nome: true, tipo: true, ano: true, sequencial: true },
    });
  }
  return prisma.projeto.findFirst({
    where: { AND: [{ id: projetoId }, escopoProjeto(viewer)] },
    // `ano`/`sequencial`: o motor de nomenclatura compara o código lido do nome do arquivo com
    // o do projeto (ano de 2 dígitos + sequencial) para avisar sobre arquivo de outro projeto.
    select: { id: true, codigo: true, nome: true, tipo: true, ano: true, sequencial: true },
  });
}

/** EAP completa de um projeto (lista plana ordenada por hierarquia; árvore montada no client). */
export async function eapDoProjeto(
  projetoId: string,
  opcoes: {
    /** F7.1: custo por linha é taxa de remuneração — só calcula (e só envia) para quem vê financeiro. */
    verCusto?: boolean;
    /**
     * Decisão #3: sem datas, a linha sai só com a estrutura (`semDatasDaLinha`). OBRIGATÓRIO — quem chama
     * decide por `podeVerDatasDoPlanejamento`, e o compilador acusa quem esquecer.
     */
    verDatas: boolean;
  },
) {
  const tarefas = await prisma.eapTarefa.findMany({
    where: { projetoId },
    orderBy: { ordem: "asc" },
    include: INCLUDE_LINHA,
  });
  const disciplinas = await prisma.disciplina.findMany({
    where: { projetoId },
    orderBy: { ordem: "asc" },
    select: {
      id: true,
      disciplinaTextoLegado: true,
      disciplinaId: true,
      // F7.0: as fases que a disciplina tem (F4) — as que a linha da EAP pode apontar.
      etapas: {
        orderBy: [{ ordem: "asc" }, { id: "asc" }],
        select: { etapaId: true, etapa: { select: { sigla: true, nome: true } } },
      },
      // Pool de recursos (decisão 5): a dedicação de cada responsável, editada no agrupamento da disciplina.
      responsaveis: {
        orderBy: { user: { name: "asc" } },
        select: { userId: true, dedicacao: true, user: { select: { name: true, recurso: { select: { capacidade: true } } } } },
      },
    },
  });
  // O motor roda sobre o estado ATUAL do banco e não grava nada: a tela mostra folga e
  // caminho crítico corretos mesmo antes de alguém clicar em "reagendar".
  const [plano, apoio] = await Promise.all([planoDoProjeto(projetoId), carregarApoioDasLinhas(tarefas)]);
  const custos = opcoes.verCusto ? await custosDoProjeto(plano, tarefas) : null;
  const realizado = await realizadoDasLinhas(tarefas, plano, apoio, opcoes.verCusto ?? false);
  const terminos = terminosPendentes(
    tarefas.map((t) => ({
      id: t.id,
      parentId: t.parentId,
      nome: t.nome,
      tipoEap: t.tipoEap,
      status: t.status,
      inicioReal: t.inicioReal ? iso(t.inicioReal) : null,
      fimReal: t.fimReal ? iso(t.fimReal) : null,
      predecessoras: t.predecessoras,
    })),
    apoio.ponto,
  );
  const catalogoEfetivo = catalogoEfetivoDasLinhas(tarefas, new Map(disciplinas.map((d) => [d.id, d.disciplinaId])));
  return {
    tarefas: tarefas.map((t) => {
      const dto = {
        ...mapearTarefaDTO(t, plano, apoio, custos?.porLinha.get(t.id), realizado.get(t.id), terminos.get(t.id)),
        /** Tarefa do dicionário: nulo = sem classificação (EAP antiga). */
        dicionario: t.tarefaDicionario,
        /** Disciplina efetiva de catálogo (própria ou herdada); nulo = sem disciplina ou disciplina legada. */
        disciplinaCatalogoIdEfetiva: catalogoEfetivo.get(t.id) ?? null,
      };
      return opcoes.verDatas ? dto : semDatasDaLinha(dto);
    }),
    /** `null` = o viewer não vê custo (a coluna nem aparece). */
    custoTotal: custos ? custos.total : null,
    /**
     * O calendário do MOTOR (dias úteis e feriados): o Gantt sombreia os dias não úteis com ele — a mesma
     * régua que agenda as linhas. Sem plano (projeto sem EAP), o calendário padrão da empresa.
     */
    calendario: {
      diasUteis: plano ? [...plano.calendario.diasSemana] : [1, 2, 3, 4, 5],
      feriados: plano ? [...plano.calendario.feriados] : ([] as string[]),
    },
    // Volta a se chamar `nome` na fronteira da UI (`EapWorkspace` fala "nome"): a F1.19c
    // renomeou a coluna no schema, não o rótulo exibido.
    disciplinas: disciplinas.map((d) => ({
      id: d.id,
      nome: d.disciplinaTextoLegado,
      etapas: d.etapas.map((e) => ({ etapaId: e.etapaId, sigla: e.etapa.sigla, nome: e.etapa.nome })),
      responsaveis: d.responsaveis.map((r) => ({
        userId: r.userId,
        nome: r.user.name,
        dedicacao: r.dedicacao,
        /** O padrão do cadastro de Recursos, em % (sem cadastro = 100). */
        padrao: Math.round(Number(r.user.recurso?.capacidade ?? 1) * 100),
      })),
    })),
    temLinhaBase: tarefas.some((t) => t.inicioBaseline != null),
  };
}

export type EapTarefaDTO = Awaited<ReturnType<typeof eapDoProjeto>>["tarefas"][number];

/**
 * P-28: plano × real do projeto no mês corrente — alocação planejada (%) por pessoa
 * vs. horas reais lançadas no projeto (SessaoTrabalho). Inclui quem trabalhou sem
 * alocação (percentual 0) para revelar esforço não planejado.
 */
export async function planoVsRealProjeto(projetoId: string) {
  const agora = new Date();
  // Mês corrente de São Paulo, não o do fuso da máquina.
  const [ano, mes] = diaDeSaoPaulo(agora).split("-").map(Number);
  const inicioIso = `${ano}-${String(mes).padStart(2, "0")}-01`;
  const fimIso = new Date(Date.UTC(ano, mes, 1)).toISOString().slice(0, 10);
  // Alocação tem vigência por data; sessão tem horário local de Brasília.
  const inicioVigencia = new Date(`${inicioIso}T00:00:00Z`);
  const fimVigencia = new Date(`${fimIso}T00:00:00Z`);
  const inicioSessao = new Date(`${inicioIso}T00:00:00-03:00`);
  const fimSessao = new Date(`${fimIso}T00:00:00-03:00`);

  const [alocacoes, sessoes] = await Promise.all([
    prisma.alocacao.findMany({
      where: {
        projetoId,
        AND: [{ OR: [{ inicio: null }, { inicio: { lt: fimVigencia } }] }, { OR: [{ fim: null }, { fim: { gte: inicioVigencia } }] }],
      },
      include: { recurso: { include: { user: { select: { id: true, name: true } } } } },
    }),
    prisma.sessaoTrabalho.findMany({
      where: {
        projetoId,
        inicio: { lt: fimSessao },
        OR: [{ fim: { gte: inicioSessao } }, { fim: null }],
      },
      select: { userId: true, inicio: true, fim: true },
    }),
  ]);

  const horasPorUser = new Map<string, number>();
  for (const s of sessoes) {
    let minutosNoMes = 0;
    for (const [dia, minutos] of minutosPorDiaSessao(s.inicio, s.fim, agora)) {
      if (dia >= inicioIso && dia < fimIso) minutosNoMes += minutos;
    }
    horasPorUser.set(s.userId, (horasPorUser.get(s.userId) ?? 0) + minutosNoMes);
  }

  const diasDoMes = Array.from({ length: new Date(ano, mes, 0).getDate() }, (_, indice) => {
    return `${ano}-${String(mes).padStart(2, "0")}-${String(indice + 1).padStart(2, "0")}`;
  }).filter((dia) => dia >= inicioIso && dia < fimIso);
  const alocacoesPorUser = new Map<string, typeof alocacoes>();
  for (const alocacao of alocacoes) {
    const userId = alocacao.recurso.user.id;
    alocacoesPorUser.set(userId, [...(alocacoesPorUser.get(userId) ?? []), alocacao]);
  }
  const linhas = [...alocacoesPorUser.entries()].map(([userId, alocacoesDaPessoa]) => ({
    userId,
    nome: alocacoesDaPessoa[0].recurso.user.name,
    percentual: Math.max(0, ...diasDoMes.map((dia) => percentualAlocadoNoDia(dia, alocacoesDaPessoa.map((a) => ({
      inicio: a.inicio ? iso(a.inicio) : null,
      fim: a.fim ? iso(a.fim) : null,
      percentual: a.percentual,
    }))))),
    horasReais: Math.round(((horasPorUser.get(userId) ?? 0) / 60) * 10) / 10,
  }));

  // Quem trabalhou no projeto sem alocação planejada.
  const comAloc = new Set(linhas.map((l) => l.userId));
  const semAloc = [...horasPorUser.keys()].filter((id) => !comAloc.has(id));
  if (semAloc.length > 0) {
    const users = await prisma.user.findMany({ where: { id: { in: semAloc } }, select: { id: true, name: true } });
    const nome = new Map(users.map((u) => [u.id, u.name]));
    for (const id of semAloc) {
      linhas.push({
        userId: id,
        nome: nome.get(id) ?? "—",
        percentual: 0,
        horasReais: Math.round(((horasPorUser.get(id) ?? 0) / 60) * 10) / 10,
      });
    }
  }

  linhas.sort((a, b) => b.horasReais - a.horasReais || a.nome.localeCompare(b.nome));
  const totalHoras = Math.round(linhas.reduce((s, l) => s + l.horasReais, 0) * 10) / 10;
  return { ano, mes, linhas, totalHoras };
}

/**
 * N-33: Horas reais trabalhadas por pessoa × semana (SessaoTrabalho).
 * Retorna as últimas `semanas` semanas + nomes dos recursos.
 * Cada semana = chave ISO "YYYY-Www". Horas arredondadas a 1 decimal.
 */
export async function cargaSemanalPorRecurso(semanas = 12) {
  const agora = new Date();
  const hoje = diaLocal(agora);
  const inicioSemanaAtual = inicioDaSemana(hoje);
  const inicio = adicionarDias(inicioSemanaAtual, -7 * (semanas - 1));
  const fimExclusivo = adicionarDias(inicioSemanaAtual, 7);
  const chavesSemana = Array.from({ length: semanas }, (_, indice) => chaveSemanaIso(adicionarDias(inicio, indice * 7)));
  const inicioSessao = new Date(`${inicio}T00:00:00-03:00`);
  const fimSessao = new Date(`${fimExclusivo}T00:00:00-03:00`);
  const inicioVigencia = new Date(`${inicio}T00:00:00Z`);
  const fimVigencia = new Date(`${fimExclusivo}T00:00:00Z`);

  const recursos = await prisma.recurso.findMany({
    where: RECURSO_NO_POOL,
    select: {
      capacidade: true,
      user: { select: { id: true, name: true, image: true, contratacao: true } },
    },
    orderBy: { user: { name: "asc" } },
  });
  if (recursos.length === 0) return { semanas: chavesSemana, linhas: [] };

  const userIds = recursos.map((recurso) => recurso.user.id);
  const [sessoes, grades, calendario, ferias, abonos] = await Promise.all([
    prisma.sessaoTrabalho.findMany({
      where: {
        userId: { in: userIds },
        inicio: { lt: fimSessao },
        OR: [{ fim: { gte: inicioSessao } }, { fim: null }],
      },
      select: { userId: true, inicio: true, fim: true },
      orderBy: { inicio: "asc" },
    }),
    gradesEmLote(recursos.map((recurso) => ({ id: recurso.user.id, contratacao: recurso.user.contratacao }))),
    // O MESMO calendário do cronograma e da carga planejada (F5): lido direto da tabela
    // `Feriado`, um ano sem feriado importado daria capacidade diferente da planejada.
    montarCalendario([Number(inicio.slice(0, 4)), Number(fimExclusivo.slice(0, 4))]),
    prisma.ferias.findMany({
      where: { userId: { in: userIds }, status: "aprovado", inicio: { lt: fimVigencia }, fim: { gte: inicioVigencia } },
      select: { userId: true, inicio: true, fim: true },
    }),
    prisma.abonoFalta.findMany({
      where: { userId: { in: userIds }, status: "aprovado", dataInicio: { lt: fimVigencia }, dataFim: { gte: inicioVigencia } },
      select: { userId: true, dataInicio: true, dataFim: true },
    }),
  ]);

  const feriados = calendario.feriados;
  const ausenciasPorUsuario = new Map<string, Set<string>>();
  for (const ausencia of [...ferias.map((f) => ({ userId: f.userId, inicio: f.inicio, fim: f.fim })), ...abonos.map((a) => ({ userId: a.userId, inicio: a.dataInicio, fim: a.dataFim }))]) {
    const dias = ausenciasPorUsuario.get(ausencia.userId) ?? new Set<string>();
    for (let dia = iso(ausencia.inicio); dia <= iso(ausencia.fim); dia = adicionarDias(dia, 1)) {
      if (dia >= inicio && dia < fimExclusivo) dias.add(dia);
    }
    ausenciasPorUsuario.set(ausencia.userId, dias);
  }

  const minutosPorUsuarioSemana = new Map<string, Map<string, number>>();
  for (const sessao of sessoes) {
    const porSemana = minutosPorUsuarioSemana.get(sessao.userId) ?? new Map<string, number>();
    for (const [dia, minutos] of minutosPorDiaSessao(sessao.inicio, sessao.fim, agora)) {
      if (dia < inicio || dia >= fimExclusivo) continue;
      const semana = chaveSemanaIso(dia);
      porSemana.set(semana, (porSemana.get(semana) ?? 0) + minutos);
    }
    minutosPorUsuarioSemana.set(sessao.userId, porSemana);
  }

  const arredondar = (minutos: number) => Math.round((minutos / 60) * 10) / 10;
  const linhas = recursos.map((recurso) => {
    const porSemana: Record<string, number> = {};
    const capacidadePorSemana: Record<string, number> = {};
    const grade = grades.get(recurso.user.id) ?? [];
    const ausencias = ausenciasPorUsuario.get(recurso.user.id) ?? new Set<string>();
    const realizado = minutosPorUsuarioSemana.get(recurso.user.id) ?? new Map<string, number>();
    for (let dia = inicio; dia < fimExclusivo; dia = adicionarDias(dia, 1)) {
      const semana = chaveSemanaIso(dia);
      const diaDaSemana = new Date(`${dia}T00:00:00Z`).getUTCDay();
      const jornada = grade.find((item) => item.diaSemana === diaDaSemana);
      const minutosDisponiveis = minutosDisponiveisNoDia(
        jornada?.ativo ? jornada.horasDia * 60 : 0,
        Number(recurso.capacidade),
        feriados.has(dia) || ausencias.has(dia),
      );
      capacidadePorSemana[semana] = (capacidadePorSemana[semana] ?? 0) + minutosDisponiveis;
    }
    for (const semana of chavesSemana) {
      porSemana[semana] = arredondar(realizado.get(semana) ?? 0);
      capacidadePorSemana[semana] = arredondar(capacidadePorSemana[semana] ?? 0);
    }
    return { userId: recurso.user.id, nome: recurso.user.name, image: recurso.user.image, porSemana, capacidadePorSemana };
  });

  return { semanas: chavesSemana, linhas };
}

function adicionarDias(dia: string, quantidade: number): string {
  const [ano, mes, diaDoMes] = dia.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, diaDoMes + quantidade)).toISOString().slice(0, 10);
}

function inicioDaSemana(dia: string): string {
  const [ano, mes, diaDoMes] = dia.split("-").map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, diaDoMes));
  return adicionarDias(dia, -((data.getUTCDay() + 6) % 7));
}

/**
 * Matriz de recursos: pessoas (recursos) × projetos, SÓ LEITURA das EAPs (Lote 2, 2026-11-02).
 * P-30: capacidade efetiva desconta ausências de hoje (férias/abono aprovados, feriado).
 *
 * O percentual sai das horas das atribuições nas linhas dos projetos com cronograma aprovado, na
 * semana corrente, sobre a semana útil da pessoa (régua: 100 = tudo o que ela dedica a projeto).
 * A alocação digitada (`Alocacao`) NÃO é lida aqui: não aparece nem soma. Quem tem projeto ativo
 * sem cronograma aprovado ganha `projetosSemCronograma` — um sinal, sem horas e sem sobrecarga.
 */
export async function matrizRecursos(opcoes: { verCusto: boolean }) {
  const hojeIso = diaLocal(new Date());

  const [recursos, projetos, usuariosSemRecurso, ferias, abonos, feriados, carga, semCronograma] = await Promise.all([
    prisma.recurso.findMany({
      where: RECURSO_NO_POOL,
      include: {
        user: { select: { id: true, name: true, contratacao: true, image: true } },
      },
    }),
    prisma.projeto.findMany({
      where: { situacao: { in: ["em_andamento", "concluido"] } },
      orderBy: [{ ano: "desc" }, { sequencial: "desc" }],
      select: { id: true, codigo: true, nome: true },
    }),
    prisma.user.findMany({
      where: { ...whereAudiencia("planejamento_recurso"), recurso: null },
      select: { id: true, name: true, contratacao: true, image: true },
      orderBy: { name: "asc" },
    }),
    prisma.ferias.findMany({
      where: { status: "aprovado" },
      select: { userId: true, inicio: true, fim: true },
    }),
    prisma.abonoFalta.findMany({
      where: { status: "aprovado" },
      select: { userId: true, dataInicio: true, dataFim: true },
    }),
    prisma.feriado.findMany({ select: { data: true, nome: true } }),
    cargaDaEquipe({ semanas: 1, hoje: hojeIso, incluirDigitada: false }),
    prisma.projeto.findMany({
      where: { situacao: "em_andamento", OR: [{ cronograma: { is: null } }, { cronograma: { aprovado: false } }] },
      select: {
        id: true,
        codigo: true,
        nome: true,
        membros: { select: { userId: true } },
        disciplinas: { select: { responsaveis: { select: { userId: true } } } },
        // Mesma regra do seletor do ponto (`projetosDoUsuario`): quem só tem atividade aberta no projeto também conta.
        tarefas: {
          where: { arquivada: false, status: { concluido: false } },
          select: { responsaveis: { select: { userId: true } } },
        },
      },
    }),
  ]);
  const sinaisPorUser = projetosSemCronogramaPorPessoa(
    semCronograma.map((p) => ({
      id: p.id,
      codigo: p.codigo,
      nome: p.nome,
      userIds: [
        ...p.membros.map((m) => m.userId),
        ...p.disciplinas.flatMap((d) => d.responsaveis.map((r) => r.userId)),
        ...p.tarefas.flatMap((t) => t.responsaveis.map((r) => r.userId)),
      ],
    })),
  );

  const calculados = new Set(carga.projetosCalculados);
  const semanaAtual = carga.semanas[0];
  const cargaPorUser = new Map(carga.pessoas.map((p) => [p.userId, p]));
  const projetoPorId = new Map(projetos.map((p) => [p.id, p]));

  // Motivo de ausência de hoje por usuário (feriado afeta todos).
  const ausenciaPorUser = new Map<string, string>();
  for (const f of ferias) {
    if (diaEstaNaFaixa(hojeIso, { inicio: iso(f.inicio), fim: iso(f.fim) })) ausenciaPorUser.set(f.userId, "férias");
  }
  for (const a of abonos) {
    if (!ausenciaPorUser.has(a.userId) && diaEstaNaFaixa(hojeIso, { inicio: iso(a.dataInicio), fim: iso(a.dataFim) })) {
      ausenciaPorUser.set(a.userId, "abono");
    }
  }
  const feriadoHoje = feriados.find((feriado) => iso(feriado.data) === hojeIso)?.nome ?? null;

  const linhas = recursos
    .map((r) => {
      // O % digitado é da capacidade da PRÓPRIA pessoa (decisão do time, 2026-09-25): 100 é tudo o que
      // ela dedica a projeto — quem trabalha meio período se enche com 100%, não com 50%. O multiplicador
      // (`capacidade`) só encolhe as horas dela (`cargaDaEquipe`); não muda a régua do percentual.
      const capacidadePct = 100;
      // Horas da semana corrente em cada projeto aprovado, sobre a semana útil da pessoa.
      const cargaPessoa = cargaPorUser.get(r.user.id);
      const base = cargaPessoa?.semanaUtil[semanaAtual] ?? 0;
      const calculadas = Object.entries(cargaPessoa?.porProjeto ?? {})
        .filter(([projetoId]) => calculados.has(projetoId))
        .map(([projetoId, porSemana]) => {
          const horasSemana = porSemana[semanaAtual] ?? 0;
          const projeto = projetoPorId.get(projetoId);
          return {
            projetoId,
            projetoCodigo: projeto?.codigo ?? "",
            projetoNome: projeto?.nome ?? "",
            horasSemana,
            // Mesma régua do "50% no projeto" digitado (100 = capacidade dela). Sem semana útil (jornada
            // vazia), percentual não tem base: fica nulo em vez de inventar. A sobrecarga de
            // `cargaDaEquipe`, em horas, continua acusando.
            percentual: percentualDaCapacidade(horasSemana, base),
            rascunho: false,
          };
        })
        .filter((c) => c.horasSemana > 0);
      // Reunião de 08/10/2026 (item 4): o que a EAP em RASCUNHO já prevê aparece à parte, para o filtro
      // por projeto achar quem está escalado antes da aprovação. Nunca soma no "alocado hoje".
      const emRascunho = Object.entries(cargaPessoa?.rascunhoPorProjeto ?? {})
        .map(([projetoId, porSemana]) => {
          const horasSemana = porSemana[semanaAtual] ?? 0;
          const projeto = projetoPorId.get(projetoId);
          return {
            projetoId,
            projetoCodigo: projeto?.codigo ?? "",
            projetoNome: projeto?.nome ?? "",
            horasSemana,
            percentual: percentualDaCapacidade(horasSemana, base),
            rascunho: true,
          };
        })
        .filter((c) => c.horasSemana > 0);
      const alocadoHoje = calculadas.reduce((s, c) => s + (c.percentual ?? 0), 0);
      const motivoAusencia = feriadoHoje ? `feriado (${feriadoHoje})` : (ausenciaPorUser.get(r.user.id) ?? null);
      const ausente = motivoAusencia != null;
      const capacidadeEfetivaPct = ausente ? 0 : capacidadePct;
      // Feriado zera o dia de TODO mundo e o % é da capacidade útil da pessoa: alocação num
      // feriado não é excesso. Só férias e abono (ausência PESSOAL) viram conflito.
      const ausentePessoal = ausenciaPorUser.has(r.user.id);
      const indisponibilidades = [
        ...ferias
          .filter((f) => f.userId === r.user.id)
          .map((f) => ({ inicio: iso(f.inicio), fim: iso(f.fim), tipo: "ferias" as const, motivo: "férias" })),
        ...abonos
          .filter((a) => a.userId === r.user.id)
          .map((a) => ({ inicio: iso(a.dataInicio), fim: iso(a.dataFim), tipo: "abono" as const, motivo: "abono" })),
        ...feriados.map((f) => ({ inicio: iso(f.data), fim: iso(f.data), tipo: "feriado" as const, motivo: `feriado (${f.nome})` })),
      ];
      return {
        recursoId: r.id,
        userId: r.user.id,
        nome: r.user.name,
        image: r.user.image,
        contratacao: r.user.contratacao,
        capacidade: Number(r.capacidade),
        capacidadePct,
        capacidadeEfetivaPct,
        ausente,
        motivoAusencia,
        indisponibilidades,
        cor: r.cor,
        // Taxa é dado do financeiro: mascarada AQUI, no servidor — esconder só na tela ainda a mandaria no
        // payload. Mesma regra do custo na EAP (`podeVerFinanceiro`).
        custoHora: opcoes.verCusto && r.custoHora != null ? Number(r.custoHora) : null,
        totalAlocado: alocadoHoje,
        alocadoHoje,
        // P-29: superalocação avalia a carga de HOJE contra a capacidade — zerada só por ausência pessoal.
        superalocado: alocadoHoje > (ausentePessoal ? 0 : capacidadePct),
        /** Disciplinas das EAPs aprovadas em que ela tem atribuição — filtro da tela. */
        disciplinas: cargaPessoa?.disciplinas ?? [],
        /** Projetos ativos sem cronograma aprovado em que ela está: só um sinal, nunca soma. */
        projetosSemCronograma: sinaisPorUser.get(r.user.id) ?? [],
        /** Alocação calculada das linhas: aprovado (D17) e, marcada `rascunho`, a EAP ainda não aprovada. */
        calculadas: [...calculadas, ...emRascunho],
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome));

  return { linhas, projetos, usuariosSemRecurso, feriadoHoje };
}

/**
 * Estado de governança do cronograma (F2): aprovado, Data de Status, âncora, versão de
 * baseline vigente. Tela usa isto para decidir "Aprovar" vs "Replanejar" e mostrar a
 * régua de apuração.
 */
export async function cronogramaProjetoInfo(projetoId: string) {
  const [cronograma, versoesBaseline, alocacoesTipadas] = await Promise.all([
    prisma.cronogramaProjeto.findUnique({
      where: { projetoId },
      select: {
        aprovado: true,
        aprovadoEm: true,
        dataStatus: true,
        inicioProjeto: true,
        emRevisao: true,
        revisaoAbertaEm: true,
        revisaoAlterada: true,
      },
    }),
    // Todas as versões, da mais nova para a mais antiga (reunião de 29/09/2026: lista e comparação de BL).
    prisma.eapBaseline.findMany({
      where: { projetoId },
      orderBy: { numero: "desc" },
      select: { numero: true, motivo: true, createdAt: true, autor: { select: { name: true } }, _count: { select: { linhas: true } } },
    }),
    // F5 (D17): quantas alocações DIGITADAS o projeto tem — aprovar sem hora estimada nas
    // linhas as tira da carga da equipe sem substituir por nada. A tela precisa avisar
    // ANTES de aprovar, não depois: `alocacoesSubstituidas` só existe no resultado.
    prisma.alocacao.count({ where: { projetoId } }),
  ]);
  // A versão mais nova já está nas tarefas (cache `inicioBaseline`/`fimBaseline`); só as ANTERIORES precisam
  // das datas, e só quando há mais de uma. `tarefaId` nulo = linha excluída depois: não há onde desenhar.
  const anteriores = versoesBaseline.slice(1).map((b) => b.numero);
  const linhasAnteriores = anteriores.length
    ? await prisma.eapBaselineLinha.findMany({
        where: { tarefaId: { not: null }, baseline: { projetoId, numero: { in: anteriores } } },
        select: { tarefaId: true, inicio: true, fim: true, baseline: { select: { numero: true } } },
      })
    : [];
  const datasPorBaseline: Record<number, DatasDaBaseline> = {};
  for (const l of linhasAnteriores) {
    (datasPorBaseline[l.baseline.numero] ??= {})[l.tarefaId!] = [iso(l.inicio), iso(l.fim)];
  }
  const versoes: VersaoBaseline[] = versoesBaseline.map((b) => ({
    numero: b.numero,
    motivo: b.motivo,
    criadaEm: iso(b.createdAt),
    autor: b.autor?.name ?? null,
    linhas: b._count.linhas,
  }));
  const ultimaBaseline = versoesBaseline[0] ?? null;
  return {
    aprovado: cronograma?.aprovado ?? false,
    aprovadoEm: cronograma?.aprovadoEm ? iso(cronograma.aprovadoEm) : null,
    dataStatus: cronograma?.dataStatus ? iso(cronograma.dataStatus) : null,
    inicioProjeto: cronograma?.inicioProjeto ? iso(cronograma.inicioProjeto) : null,
    /** "Revisar planejamento" aberto (`trava-plano.ts`): o plano aprovado está destravado até a nova BL. */
    emRevisao: cronograma?.emRevisao ?? false,
    revisaoAbertaEm: cronograma?.revisaoAbertaEm ? iso(cronograma.revisaoAbertaEm) : null,
    /** O plano mudou nesta revisão: ela só fecha com a nova linha de base (não dá mais para cancelar). */
    revisaoAlterada: cronograma?.revisaoAlterada ?? false,
    ultimaBaseline: ultimaBaseline
      ? { numero: ultimaBaseline.numero, motivo: ultimaBaseline.motivo, criadaEm: iso(ultimaBaseline.createdAt) }
      : null,
    /** Todas as versões da linha de base, da mais nova para a mais antiga. */
    versoes,
    /** Datas de cada versão ANTERIOR à atual: `numero → tarefaId → [início, término]`. */
    datasPorBaseline,
    alocacoesTipadas,
  };
}

/** Pessoa ou perfil para atribuir numa linha da EAP (F5) — gente da casa, ativa. */
export async function pessoasParaAtribuicao() {
  const pessoas = await prisma.user.findMany({
    where: { ativo: true, tipo: "interno" },
    select: {
      id: true,
      name: true,
      image: true,
      contratacao: true,
      // Habilidade que a pessoa declarou (nível preenchido): a lista da célula põe no topo quem trabalha com a disciplina da linha.
      habilidades: { where: { nivel: { not: null } }, select: { habilidade: { select: { nome: true } } } },
    },
    orderBy: { name: "asc" },
  });
  return pessoas.map(({ habilidades, ...p }) => ({ ...p, habilidades: habilidades.map((h) => h.habilidade.nome) }));
}

/**
 * Verificador de qualidade + Saúde do Cronograma, para RSC (`page.tsx`). Fino wrapper
 * sobre `avaliarQualidade` (service.ts): é leitura pura, mas a convenção do repo é a
 * página ler por `queries.ts` — mesmo padrão de `planoDoProjeto` sendo consumido aqui.
 */
export async function qualidadeDoProjeto(projetoId: string) {
  const { avaliarQualidade } = await import("@/modules/planejamento/service");
  return avaliarQualidade(projetoId);
}
