import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Boxes } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { can, podeAtuarEmDisciplinaAlheia } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { projetoVisivel } from "@/modules/planejamento/queries";
import {
  modelosCoordenacao,
  apontamentosDoProjeto,
  dashboardApontamentos,
  vistasDoProjeto,
  localizacaoDoProjeto,
  enderecoDoProjeto,
} from "@/modules/coordenacao/queries";
import {
  contarConflitosAbertos,
  contarPorStatus,
  contarPorDisciplina,
  semanasCriadosEncerrados,
} from "@/modules/coordenacao/dashboard";
import { ultimaGeracao } from "@/modules/coordenacao/federado/service";
import {
  conjuntosDoProjeto,
  disciplinasParaResponsavel,
  testesDoProjeto,
} from "@/modules/coordenacao/conflitos/queries";
import { ajustesDoRelatorio } from "@/modules/coordenacao/conflitos/relatorio-ajustes-service";
import { opcoesTarefa } from "@/modules/tarefas/queries";
import { formatarCodigo } from "@/modules/projetos/numbering";
import { rotuloRevisao } from "@/lib/utils";
import { abaInicialDaCoordenacao } from "@/modules/coordenacao/nav";
import { EmptyState } from "@/components/ui/empty-state";
import { NavCoordenacao } from "@/components/coordenacao/nav-coordenacao";
import { ConversaoStatusView } from "@/components/coordenacao/conversao-status-view";
import { CoordenacaoView } from "@/components/coordenacao/coordenacao-view";
import { DashboardCoordenacao } from "@/components/coordenacao/dashboard-coordenacao";

export const metadata: Metadata = { title: "Coordenação" };

export default async function CoordenacaoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ apontamento?: string; "3d"?: string; teste?: string; conflito?: string }>;
}) {
  const user = await requirePermission("coordenacao", "ver");
  const { id } = await params;
  const sp = await searchParams;
  const projeto = await projetoVisivel(user, id);
  if (!projeto) notFound();

  const [
    modelos,
    podeGerir,
    atuaEmDisciplinaAlheia,
    apontamentos,
    minhasDisciplinas,
    resumoDashboard,
    vistas,
    ultima,
    localizacao,
    enderecoProjeto,
    testesConflito,
    conjuntosSelecao,
    disciplinasResponsavel,
    ajustesRelatorio,
  ] = await Promise.all([
    modelosCoordenacao(id),
    can(user, "coordenacao", "gerir"),
    podeAtuarEmDisciplinaAlheia(user),
    apontamentosDoProjeto(id),
    prisma.disciplinaResponsavel.findMany({
      where: { userId: user.id, disciplina: { projetoId: id } },
      select: { disciplinaId: true },
    }),
    dashboardApontamentos(id),
    vistasDoProjeto(id),
    ultimaGeracao(id),
    localizacaoDoProjeto(id),
    enderecoDoProjeto(id),
    testesDoProjeto(id),
    conjuntosDoProjeto(id),
    disciplinasParaResponsavel(id),
    ajustesDoRelatorio(),
  ]);

  // Sem nenhum IFC (EP típico) a Coordenação abre na Sobreposição 2D. O param se chama
  // `temIfcConvertido` no contrato da nav, mas aqui vale "há algum modelo IFC": com IFC ainda em
  // conversão fica no 3D, que é onde essa conversão aparece.
  const aba = abaInicialDaCoordenacao({ temIfcConvertido: modelos.length > 0, pediu3d: sp["3d"] === "1" });
  if (aba === "sobreposicao") redirect(`/projetos/${id}/coordenacao/sobreposicao`);

  if (modelos.length === 0) {
    return (
      <div className="space-y-4">
        <NavCoordenacao projetoId={id} />
        <EmptyState
          icon={Boxes}
          title="Nenhum modelo IFC neste projeto"
          description="Envie o modelo .ifc de cada disciplina na aba Arquivos para montar a maquete federada."
        />
      </div>
    );
  }

  const rows = modelos.map((m) => ({
    tipo: m.tipo,
    uploadId: m.uploadId,
    disciplinaId: m.disciplinaId,
    disciplinaNome: m.disciplinaNome,
    nomeArquivo: m.nomeArquivo,
    serie: m.serie,
    versao: m.versao,
    tamanho: m.tamanho,
    enviadoEm: m.enviadoEm.toISOString(),
    oculto: m.oculto,
    conversao: m.conversao
      ? {
          status: m.conversao.status,
          progresso: m.conversao.progresso,
          tamanhoFrag: m.conversao.tamanhoFrag,
          erro: m.conversao.erro,
        }
      : null,
  }));
  const geracao = ultima
    ? {
        status: ultima.status,
        erro: ultima.erro,
        avisos: (ultima.avisos ?? []) as string[],
        criadoEm: ultima.criadoEm.toISOString(),
        autor: ultima.autor.name,
        versao: ultima.documentoVersao
          ? { id: ultima.documentoVersao.id, revisao: rotuloRevisao(ultima.documentoVersao.numero), nomeArquivo: ultima.documentoVersao.nomeArquivo }
          : null,
      }
    : null;
  const temConvertido = rows.some((r) => r.conversao?.status === "concluido");
  // Link do relatório de conflitos (`?teste=<id>&conflito=<n>`): só um teste deste projeto.
  const numeroConflito = Number(sp.conflito);
  const conflitoInicial =
    sp.teste && testesConflito.some((t) => t.id === sp.teste) && Number.isInteger(numeroConflito) && numeroConflito > 0
      ? { testeId: sp.teste, numero: numeroConflito }
      : null;

  // Janela de confirmação da tarefa (só quem gerencia coordenação envia apontamentos).
  const [colunasTarefa, opcoes] = podeGerir
    ? await Promise.all([
        prisma.tarefaStatus.findMany({
          where: { ativo: true },
          orderBy: { ordem: "asc" },
          select: { id: true, nome: true },
        }),
        opcoesTarefa(user),
      ])
    : [[], null];

  return (
    <div className="space-y-6">
      <NavCoordenacao projetoId={id} />
      {temConvertido ? (
        <CoordenacaoView
          modelos={rows}
          apontamentosIniciais={apontamentos}
          vistasIniciais={vistas}
          localizacaoInicial={localizacao}
          enderecoProjeto={enderecoProjeto}
          projetoId={id}
          projetoCodigo={formatarCodigo(projeto.codigo)}
          projetoNome={projeto.nome}
          currentUserId={user.id}
          ehAdmin={user.superUsuario}
          perfilGlobal={atuaEmDisciplinaAlheia}
          podeGerir={podeGerir}
          minhasDisciplinas={minhasDisciplinas.map((d) => d.disciplinaId)}
          colunasTarefa={colunasTarefa}
          opcoesTarefa={opcoes}
          apontamentoInicialNumero={sp.apontamento ? Number(sp.apontamento) : null}
          ultimaGeracao={geracao}
          testesConflitoIniciais={testesConflito}
          conjuntosIniciais={conjuntosSelecao}
          disciplinasResponsavel={disciplinasResponsavel}
          ajustesRelatorio={ajustesRelatorio}
          conflitoInicial={conflitoInicial}
          autorNome={user.name}
        />
      ) : (
        <EmptyState
          icon={Boxes}
          title="Nenhum modelo convertido ainda"
          description="Converta os IFCs abaixo para montar a maquete federada 3D."
        />
      )}
      <div className="space-y-3">
        <div>
          <h3 className="text-lg font-semibold">Painel de apontamentos</h3>
          <p className="text-sm text-muted-foreground">Status, disciplina e evolução semanal.</p>
        </div>
        <DashboardCoordenacao
          conflitosAbertos={contarConflitosAbertos(resumoDashboard)}
          status={contarPorStatus(resumoDashboard)}
          disciplinas={contarPorDisciplina(resumoDashboard)}
          semanas={semanasCriadosEncerrados(resumoDashboard)}
        />
      </div>
      <div className="space-y-3">
        <div>
          <h3 className="text-lg font-semibold">Modelos e conversões</h3>
          <p className="text-sm text-muted-foreground">
            Última versão do IFC de cada disciplina. Novos envios convertem automaticamente.
          </p>
        </div>
        <ConversaoStatusView podeGerir={podeGerir} modelos={rows} />
      </div>
    </div>
  );
}
