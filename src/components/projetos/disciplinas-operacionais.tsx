import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { can, podeAtuarEmDisciplinaAlheia, podeVerFinanceiro } from "@/lib/permissions";

import {
  catalogoDisciplinas,
  disciplinasForaDeSLA,
  nomesUsuarios,
  obterProjeto,
  SLA_VALIDACAO_DIAS,
  usuariosInternos,
} from "@/modules/projetos/queries";
import { disciplinaUsaPastas } from "@/modules/projetos/estrutura-tipo";
import { resolverNomenclatura } from "@/modules/projetos/nomenclatura/queries";
import { valeNaVersao } from "@/modules/uploads/nomenclatura/siglas-versao";
import { estadoPagamento } from "@/modules/uploads/pagamento-fase";
import {
  tarefasDoProjeto,
  opcoesTarefa,
  colunasTarefaAtivas,
  tarefaBloqueada,
  tarefasTravadasPeloCronograma,
} from "@/modules/tarefas/queries";
import { canalDoProjeto, canaisDasDisciplinas } from "@/modules/chat/queries";
import { solicitacoesRevisaoDoProjeto, type SolicitacaoRevisaoView } from "@/modules/projetos/solicitacoes-revisao/queries";
import { PaginaDisciplinas } from "@/components/projetos/pagina-disciplinas";
import { contarPorStatus, filtrarDisciplinas, ordenarDisciplinas, statusDoFiltro } from "@/modules/projetos/ordem-disciplinas";
import { DisciplinaCard, type TarefaDaDisciplina } from "@/components/projetos/disciplina-card";
import { semPublicacaoPorDisciplina } from "@/modules/uploads/ciclo/service";
import { prisma } from "@/lib/prisma";
import { motivoDaDisciplina, travasDoProjeto } from "@/modules/planejamento/card-eap/trava-service";
import { ehJornada } from "@/lib/contratacao";

/** Área operacional preservada da ficha anterior, agora isolada na aba Disciplinas. */
export async function DisciplinasOperacionais({
  projetoId,
  sp = {},
}: {
  projetoId: string;
  /** Filtro da página (`?status=`, `?q=`) — na URL, como o resto do sistema. */
  sp?: { status?: string; q?: string };
}) {
  const user = await requirePermission("projetos", "ver");
  const projeto = await obterProjeto(user, projetoId);
  if (!projeto) notFound();

  const [podeGerir, podeValidar, atuaEmDisciplinaAlheia, podeAprovarDisciplina, podeVerValor] = await Promise.all([
    can(user, "projetos", "gerir"),
    can(user, "uploads", "validar"),
    podeAtuarEmDisciplinaAlheia(user),
    can(user, "aprovacoes", "disciplina"),
    podeVerFinanceiro(user),
  ]);
  const [internos, catalogoBruto, slaFora, canalChat, canaisDisc, nomenclatura, solicitacoesRevisao] = await Promise.all([
    podeGerir ? usuariosInternos() : Promise.resolve([]),
    podeGerir ? catalogoDisciplinas() : Promise.resolve([]),
    podeValidar ? disciplinasForaDeSLA(user) : Promise.resolve([]),
    canalDoProjeto(projeto.id),
    canaisDasDisciplinas(projeto.id),
    podeGerir ? resolverNomenclatura(projeto.id) : Promise.resolve(null),
    solicitacoesRevisaoDoProjeto(projeto.id),
  ]);
  const solicitacoesPorDisciplina = new Map<string, SolicitacaoRevisaoView[]>();
  for (const solicitacao of solicitacoesRevisao) {
    const lista = solicitacoesPorDisciplina.get(solicitacao.disciplinaId);
    if (lista) lista.push(solicitacao);
    else solicitacoesPorDisciplina.set(solicitacao.disciplinaId, [solicitacao]);
  }
  // D11 da spec de nomenclatura versionada: só oferece pra "adicionar disciplina" o que vale na
  // versão do padrão DESTE projeto (card fora dela — ex.: Cabeamento num projeto v2 — continua
  // funcionando se já estiver no projeto; só não aparece pra ADICIONAR de novo).
  const catalogo = nomenclatura?.versao
    ? catalogoBruto.filter((c) => valeNaVersao(c, nomenclatura.versao!.numero))
    : catalogoBruto;

  // Quem enxerga financeiro vê o valor; o corte continua para quem tem jornada CLT/estágio
  // (contratação desde a Onda F — era o papel).
  const ocultarValorDisciplina = ehJornada(user.contratacao) && !podeVerValor;
  const solicitantesIds = [
    ...new Set(projeto.disciplinas.map((disciplina) => disciplina.aprovacaoSolicitadaPorId).filter((id): id is string => !!id)),
  ];
  const solicitantes = await nomesUsuarios(solicitantesIds);
  const nomeSolicitante = new Map(solicitantes.map((solicitante) => [solicitante.id, solicitante.name]));

  // 6-B: o card só diz "pronta para aprovar" quando os documentos do ciclo estão publicados.
  const semPublicacao = await semPublicacaoPorDisciplina(prisma, projeto.disciplinas.map((d) => d.id));
  // Spec 2026-11-27 §6.3: prazo de disciplina sem fase que vem do cronograma aprovado — lido uma vez.
  const travas = await travasDoProjeto(prisma, projeto.id);
  const disciplinas = projeto.disciplinas.map((disciplina) => {
    const usaPastas = disciplinaUsaPastas(disciplina.pastas);
    const uploadsPacote = disciplina.uploads.filter((upload) => upload.pastaId == null);
    const uploadsPasta = disciplina.uploads.filter((upload) => upload.pastaId != null);
    const uploads = uploadsPacote.map((upload) => ({
      id: upload.id,
      pacote: upload.pacote as "A" | "B" | "OUTROS" | "RECEBIDOS",
      nomeArquivo: upload.nomeArquivo,
      versao: upload.versao,
      tamanho: upload.tamanho,
      validado: upload.validado,
      origem: upload.origem,
      ajusteObs: upload.revisaoObs,
      ajusteEm: upload.revisaoEm ? new Date(upload.revisaoEm).toISOString() : null,
      autor: upload.autor.name,
      data: new Date(upload.createdAt).toISOString(),
      aceiteToken: upload.aceite?.token ?? null,
      aceiteSituacao: upload.aceite?.situacao ?? null,
      aceiteExpiraEm: upload.aceite?.expiraEm?.toISOString() ?? null,
      aceiteRevogadoEm: upload.aceite?.revogadoEm?.toISOString() ?? null,
    }));
    return {
      id: disciplina.id,
      nome: disciplina.disciplinaTextoLegado,
      catalogoNome: disciplina.catalogo?.nome ?? null,
      status: disciplina.status,
      prazo: disciplina.prazo ? new Date(disciplina.prazo).toISOString() : null,
      valor: ocultarValorDisciplina ? null : disciplina.valor != null ? Number(disciplina.valor) : null,
      responsaveis: disciplina.responsaveis.map((responsavel) => ({ userId: responsavel.userId, name: responsavel.user.name, contratacao: responsavel.user.contratacao })),
      ehResponsavel: disciplina.responsaveis.some((responsavel) => responsavel.userId === user.id),
      revisoes: disciplina.revisoes.map((revisao) => ({
        id: revisao.id,
        numero: revisao.numero,
        motivo: revisao.motivo,
        autor: revisao.autor.name,
        data: new Date(revisao.createdAt).toISOString(),
      })),
      solicitacoesRevisao: solicitacoesPorDisciplina.get(disciplina.id) ?? [],
      uploads,
      temA: uploads.some((upload) => upload.pacote === "A"),
      temB: uploads.some((upload) => upload.pacote === "B"),
      jaValidado: disciplina.status === "aprovado",
      ...(() => {
        const e = estadoPagamento(disciplina.pagamentos, disciplina.etapas);
        // Fase entregue (ou em revisão) que ainda não liberou o pagamento — o que `aprovarEtapaDisciplina`
        // aceita. Só no modo por fase: disciplina que pagou inteira não tem mais o que aprovar por fase.
        const fasesPendentes =
          e.fases == null
            ? []
            : disciplina.etapas
                .filter((f) => f.liberadaEm == null && (f.status === "entregue" || f.status === "em_revisao"))
                .map((f) => ({ id: f.id, sigla: f.etapa.sigla, nomeFase: f.etapa.nome, percentual: Number(f.percentual) }));
        return { pagamentoLiberado: e.jaLiberouTudo, fasesLiberadas: e.fases, fasesPendentes };
      })(),
      temEtapas: disciplina._count.etapas > 0,
      motivoPrazoTravado:
        disciplina._count.etapas > 0 ? null : motivoDaDisciplina(travas, { id: disciplina.id, status: disciplina.status }),
      // Áudio do dono (2026-10-10): o card mostra TODAS as etapas, com início e fim, para o projetista saber o prazo.
      etapas: disciplina.etapas.map((f) => ({
        id: f.id,
        sigla: f.etapa.sigla,
        nome: f.etapa.nome,
        status: f.status,
        inicio: f.inicio ? f.inicio.toISOString().slice(0, 10) : null,
        prazo: f.prazo ? f.prazo.toISOString().slice(0, 10) : null,
      })),
      exigePacoteA: disciplina.exigePacoteA,
      exigePacoteB: disciplina.exigePacoteB,
      documentosSemPublicacao: semPublicacao.get(disciplina.id) ?? 0,
      usaPastas,
      pastas: disciplina.pastas,
      arquivosPasta: uploadsPasta.map((upload) => ({
        id: upload.id,
        nome: upload.nomeArquivo,
        pastaId: upload.pastaId!,
        versao: upload.versao,
        tamanho: upload.tamanho,
        autor: upload.autor.name,
        data: new Date(upload.createdAt).toISOString(),
        downloadUrl: `/api/uploads/${upload.id}/download`,
      })),
      aprovacaoSolicitadaEm: disciplina.aprovacaoSolicitadaEm ? disciplina.aprovacaoSolicitadaEm.toISOString() : null,
      aprovacaoSolicitadaPorNome: disciplina.aprovacaoSolicitadaPorId
        ? (nomeSolicitante.get(disciplina.aprovacaoSolicitadaPorId) ?? null)
        : null,
    };
  });

  const podeVerTarefas = user.tipo === "interno";
  let tarefaColunas: { id: string; nome: string }[] | null = null;
  let tarefaOpcoes: Awaited<ReturnType<typeof opcoesTarefa>> | null = null;
  let tarefasProjeto: Awaited<ReturnType<typeof tarefasDoProjeto>> = [];
  if (podeVerTarefas) {
    [tarefaColunas, tarefaOpcoes, tarefasProjeto] = await Promise.all([
      colunasTarefaAtivas(),
      opcoesTarefa(user),
      tarefasDoProjeto(user, projeto.id),
    ]);
    if (!tarefaOpcoes.projetos.some((projetoOpcao) => projetoOpcao.id === projeto.id)) {
      tarefaOpcoes.projetos.unshift({ id: projeto.id, codigo: projeto.codigo, nome: projeto.nome });
    }
    for (const disciplina of projeto.disciplinas) {
      if (!tarefaOpcoes.disciplinas.some((opcao) => opcao.id === disciplina.id)) {
        tarefaOpcoes.disciplinas.push({ id: disciplina.id, nome: disciplina.disciplinaTextoLegado, projetoId: projeto.id });
      }
    }
  }

  // F5 (D32): cards que a EAP de um cronograma aprovado manda — a tela trava os campos.
  const travadasPeloCronograma = await tarefasTravadasPeloCronograma(tarefasProjeto);

  const tarefasPorDisciplina = new Map<string, TarefaDaDisciplina[]>();
  for (const tarefa of tarefasProjeto) {
    if (!tarefa.disciplinaId) continue;
    const item: TarefaDaDisciplina = {
      id: tarefa.id,
      titulo: tarefa.titulo,
      descricao: tarefa.descricao ?? "",
      statusId: tarefa.statusId,
      prazo: tarefa.prazo ? new Date(tarefa.prazo).toISOString().slice(0, 10) : "",
      prioridade: tarefa.prioridade ?? "",
      projetoId: tarefa.projetoId ?? "",
      projetoCodigo: tarefa.projeto?.codigo ?? null,
      projetoNome: tarefa.projeto?.nome ?? null,
      disciplinaId: tarefa.disciplinaId,
      criadorId: tarefa.criadorId,
      responsaveis: tarefa.responsaveis.map((responsavel) => ({ id: responsavel.user.id, nome: responsavel.user.name, image: responsavel.user.image })),
      itens: tarefa.itens.map((itemTarefa) => ({ id: itemTarefa.id, descricao: itemTarefa.descricao, concluido: itemTarefa.concluido })),
      dependeDeIds: tarefa.dependeDe.map((dependencia) => dependencia.dependeDe.id),
      bloqueada: tarefaBloqueada(tarefa),
      travadaPeloCronograma: travadasPeloCronograma.has(tarefa.id),
      comentarios: tarefa.comentarios.map((comentario) => ({
        id: comentario.id,
        autorId: comentario.autorId,
        texto: comentario.texto,
        autor: comentario.autor.name,
        autorImage: comentario.autor.image,
        data: comentario.createdAt.toISOString(),
        anexoMime: comentario.anexoMime,
        anexoNome: comentario.anexoNome,
      })),
      statusNome: tarefa.status.nome,
      statusCor: tarefa.status.cor,
      concluido: tarefa.status.concluido,
    };
    const lista = tarefasPorDisciplina.get(tarefa.disciplinaId);
    if (lista) lista.push(item);
    else tarefasPorDisciplina.set(tarefa.disciplinaId, [item]);
  }

  const disciplinasSla = slaFora.filter((disciplina) => disciplina.projetoId === projeto.id);

  // Ordem decidida pelo dono (2026-09-29): status do que pede ação primeiro e, dentro de cada
  // status, o prazo mais próximo — o kanban saiu, a ordem e o filtro dão a visão por status.
  const filtroStatus = statusDoFiltro(sp.status);
  const busca = sp.q ?? "";
  const visiveis = filtrarDisciplinas(ordenarDisciplinas(disciplinas), { status: filtroStatus, q: busca });

  return (
    <PaginaDisciplinas
      projetoId={projeto.id}
      projetoRotulo={`${projeto.codigo} · ${projeto.nome}`}
      podeGerir={podeGerir}
      internos={internos.map((interno) => ({ id: interno.id, name: interno.name, contratacao: interno.contratacao }))}
      prazoContrato={projeto.prazoPlanejado?.toISOString() ?? null}
      catalogo={catalogo}
      filtro={filtroStatus}
      contagem={contarPorStatus(disciplinas)}
      total={disciplinas.length}
    >
      {disciplinasSla.length > 0 && (
        <div className="flex gap-2 border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p><span className="font-medium">Validação pendente há mais de {SLA_VALIDACAO_DIAS} dias:</span> {disciplinasSla.map((disciplina) => disciplina.disciplinaTextoLegado).join(", ")}</p>
        </div>
      )}

      {visiveis.length === 0 && (
        <div className="rounded-sm border border-dashed bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          {disciplinas.length === 0
            ? "Nenhuma disciplina neste projeto ainda."
            : "Nenhuma disciplina neste filtro. Escolha outro status ou limpe a busca."}
        </div>
      )}

      <div className="grid items-start gap-3 md:grid-cols-2">
        {visiveis.map((disciplina) => (
          <div key={disciplina.id} id={`disciplina-${disciplina.id}`} className="scroll-mt-24">
            <DisciplinaCard
              projetoId={projeto.id}
              disciplina={disciplina}
              podeGerir={podeGerir}
              podeValidar={podeValidar}
              internos={internos}
              canalChatId={canaisDisc.get(disciplina.id) ?? canalChat?.id}
              tarefas={tarefasPorDisciplina.get(disciplina.id) ?? []}
              tarefaOpcoes={tarefaOpcoes ?? undefined}
              tarefaColunas={tarefaColunas ?? undefined}
              meId={user.id}
              meSuper={user.superUsuario}
              gereTodasTarefas={user.gereTodasTarefas}
              atuaEmDisciplinaAlheia={atuaEmDisciplinaAlheia}
              podeAprovarDisciplina={podeAprovarDisciplina}
              podeVerValor={podeVerValor}
            />
          </div>
        ))}
      </div>
    </PaginaDisciplinas>
  );
}
