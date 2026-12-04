import type { Metadata } from "next";
import { parceirosParaEscolha } from "@/modules/planejamento/parceiros/queries";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can, podeAtuarEmDisciplinaAlheia, podeVerFinanceiro } from "@/lib/permissions";
import { MOTIVO_SO_COORDENACAO, podeEscreverNaCoordenacao } from "@/modules/projetos/diario/acesso";
import { ehCoordenadorDoProjeto } from "@/modules/projetos/diario/queries";
import type { DiarioNaLinha } from "@/components/planejamento/anotacao-secao";
import {
  projetoVisivel,
  eapDoProjeto,
  planoVsRealProjeto,
  cronogramaProjetoInfo,
  qualidadeDoProjeto,
  pessoasParaAtribuicao,
} from "@/modules/planejamento/queries";
import { podeVerDatasDoPlanejamento, podeVerRecursos } from "@/modules/planejamento/acesso";
import { EapWorkspace } from "@/components/planejamento/eap-workspace";
import { PlanoVsReal } from "@/components/planejamento/plano-vs-real";
import { ValorAgregadoPainel } from "@/components/planejamento/valor-agregado-painel";
import { valorAgregadoDoProjeto } from "@/modules/planejamento/valor-agregado-service";
import { conflitosDeRecursosDoProjeto } from "@/modules/planejamento/recursos-queries";
import { previasDosModelos } from "@/modules/planejamento/modelos/service";
import { opcoesParaGerarDisciplinas } from "@/modules/planejamento/modelos/disciplina-service";
import { opcoesPelasFases } from "@/modules/planejamento/modelos/pelas-fases-service";
import { impedimentoParaApagarEapDoProjeto } from "@/modules/planejamento/apagar-eap-service";
import { rotuloDoUltimoPasso } from "@/modules/planejamento/desfazer/service";
import { opcoesDoDicionario } from "@/modules/planejamento/dicionario/queries";
import { paraDia } from "@/modules/planejamento/agenda";
import { inicioDoDiaUtc } from "@/lib/data";
import { CHAVE_PREF_LARGURAS_GANTT, lerLarguras } from "@/modules/planejamento/gantt-larguras";
import { getPreferencias } from "@/modules/usuarios/preferencias/queries";

export const metadata: Metadata = { title: "Planejamento do projeto" };

export default async function PlanejamentoProjetoPage({
  params,
}: {
  params: Promise<{ projetoId: string }>;
}) {
  const { projetoId } = await params;
  const user = await requirePermission("planejamento", "ver");
  const projeto = await projetoVisivel(user, projetoId);
  if (!projeto) notFound();
  const verCusto = await podeVerFinanceiro(user);
  // Decisão #3: quem só consulta vê a estrutura, sem datas — o servidor nem busca o que só existe por causa delas.
  const verDatas = await podeVerDatasDoPlanejamento(user);
  // Conflito de recurso cita OUTROS projetos: o nome deles só para quem enxerga a carga da equipe (`/recursos`).
  const verRecursos = await podeVerRecursos(user);

  const [
    { tarefas, disciplinas, temLinhaBase, custoTotal, calendario },
    podeGerir,
    podeAprovar,
    podeExecutado,
    podeAprovarFase,
    planoReal,
    cronograma,
    qualidade,
    pessoas,
    valorAgregado,
    preferencias,
    conflitosRecursos,
    verProjeto,
  ] = await Promise.all([
    eapDoProjeto(projetoId, { verCusto, verDatas }),
    can(user, "planejamento", "gerir"),
    can(user, "cronograma", "aprovar"),
    can(user, "cronograma", "executado"),
    can(user, "aprovacoes", "disciplina"),
    planoVsRealProjeto(projetoId),
    verDatas ? cronogramaProjetoInfo(projetoId) : Promise.resolve(null),
    verDatas ? qualidadeDoProjeto(projetoId) : Promise.resolve(null),
    pessoasParaAtribuicao(),
    // F8: horas para quem coordena; R$ só para quem vê o financeiro (taxa de remuneração). Depende da Data
    // de Status, então também some para quem não vê datas.
    verDatas ? valorAgregadoDoProjeto(projetoId, { verCusto }) : Promise.resolve(null),
    getPreferencias(user.id),
    // Pedido da equipe (2026-11-24): quem está em outro projeto na mesma semana, antes de aprovar e durante o controle.
    verDatas ? conflitosDeRecursosDoProjeto(projetoId, { verCargaDaEquipe: verRecursos }) : Promise.resolve([]),
    // Atalho da EAP para os cards das disciplinas: a ficha do projeto exige `projetos:ver` (mesmo escopo de projeto).
    can(user, "projetos", "ver"),
  ]);

  // Decisão #5: o seletor de modelo só aparece com a EAP vazia e para quem monta — e a prévia (quantas
  // linhas cada modelo criaria AQUI) é calculada num passe só, com o contexto do projeto lido uma vez.
  const previasModelos = podeGerir && tarefas.length === 0 ? await previasDosModelos(projetoId) : [];
  const opcoesDisciplinas = podeGerir ? await opcoesParaGerarDisciplinas(projetoId) : [];
  // Spec 2026-11-27 §6.1: o mesmo diálogo gera também pelas fases dos cards (pares disciplina + fase sem linha na EAP).
  const opcoesFases = podeGerir ? await opcoesPelasFases(projetoId) : [];
  const impedimentoApagar = podeGerir && tarefas.length > 0 ? await impedimentoParaApagarEapDoProjeto(projetoId) : null;
  const ultimoPasso = podeGerir ? await rotuloDoUltimoPasso(projetoId, user.id) : null;
  // Dicionário de tarefas: a lista de escolha da linha (só quem monta a EAP escolhe).
  const dicionario = podeGerir ? await opcoesDoDicionario() : [];
  // Pool de recursos, parte 6: os parceiros externos que nomeiam a etapa de terceiro (só quem monta a EAP escolhe).
  const parceiros = podeGerir ? await parceirosParaEscolha() : [];
  // "Salvar como modelo": o tipo de empreendimento é opcional, mas a lista vem do servidor (só quem monta a EAP precisa).
  // Anotação → diário da coordenação: mesmo público da aba do diário (interno + `projetos:diario`) e a mesma regra de escrita.
  const diario: DiarioNaLinha =
    podeGerir && user.tipo === "interno" && (await can(user, "projetos", "diario"))
      ? podeEscreverNaCoordenacao({
          atuaEmDisciplinaAlheia: await podeAtuarEmDisciplinaAlheia(user),
          ehCoordenadorDoProjeto: await ehCoordenadorDoProjeto(user, projetoId),
        })
        ? { podeRegistrar: true }
        : { podeRegistrar: false, motivo: MOTIVO_SO_COORDENACAO }
      : null;
  const tiposEmpreendimento = podeGerir && tarefas.length > 0
    ? await prisma.tipoEmpreendimento.findMany({ where: { ativo: true }, select: { id: true, nome: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }] })
    : [];

  return (
    <div>
      <EapWorkspace
        projeto={projeto}
        dicionario={dicionario}
        tarefas={tarefas}
        disciplinas={disciplinas}
        pessoas={pessoas}
        parceiros={parceiros}
        temLinhaBase={temLinhaBase}
        custoTotal={custoTotal}
        podeGerir={podeGerir}
        podeAprovar={podeAprovar}
        podeExecutado={podeExecutado}
        podeAprovarFase={podeAprovarFase}
        verDatas={verDatas}
        calendario={calendario}
        hoje={paraDia(inicioDoDiaUtc())}
        cronograma={cronograma}
        qualidade={qualidade}
        conflitosRecursos={conflitosRecursos}
        verRecursos={verRecursos}
        verProjeto={verProjeto}
        previasModelos={previasModelos}
        opcoesDisciplinas={opcoesDisciplinas}
        opcoesPelasFases={opcoesFases}
        impedimentoApagar={impedimentoApagar}
        ultimoPasso={ultimoPasso}
        tiposEmpreendimento={tiposEmpreendimento}
        largurasColunas={lerLarguras(preferencias[CHAVE_PREF_LARGURAS_GANTT])}
        diario={diario}
        indicadores={
          <>
            {valorAgregado && <ValorAgregadoPainel dados={valorAgregado} />}
            <PlanoVsReal dados={planoReal} />
          </>
        }
      />
    </div>
  );
}
