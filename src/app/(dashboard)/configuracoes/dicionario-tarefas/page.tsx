import type { Metadata } from "next";
import { requireInterno, requirePermission } from "@/lib/session";
import { ehContaPrincipal } from "@/lib/conta-principal";
import { catalogosDoFormulario, listarDicionario, listarSistemas, listarSolicitacoesAbertas } from "@/modules/planejamento/dicionario/queries";
import { DicionarioView } from "@/components/planejamento/dicionario/dicionario-view";
import { SolicitacoesAba } from "@/components/planejamento/dicionario/solicitacoes-aba";

export const metadata: Metadata = { title: "Dicionário de tarefas" };

type Aba = "tarefas" | "sistemas" | "solicitacoes";

export default async function DicionarioTarefasPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  await requireInterno();
  const user = await requirePermission("planejamento", "ver");
  const podeGerir = ehContaPrincipal(user);
  const { aba: abaPedida } = await searchParams;
  const [itens, sistemas, catalogos] = await Promise.all([listarDicionario(), listarSistemas(), catalogosDoFormulario()]);
  const aba: Aba = abaPedida === "sistemas" ? "sistemas" : abaPedida === "solicitacoes" && podeGerir ? "solicitacoes" : "tarefas";
  // A fila de pedidos é só das contas principais (R17).
  const solicitacoes = podeGerir ? await listarSolicitacoesAbertas() : null;
  return (
    <DicionarioView
      aba={aba}
      itens={itens}
      sistemas={sistemas}
      catalogos={catalogos}
      podeGerir={podeGerir}
      pedidosAbertos={solicitacoes?.length}
      solicitacoes={solicitacoes ? <SolicitacoesAba solicitacoes={solicitacoes} itens={itens} catalogos={{ ...catalogos, sistemas }} /> : undefined}
    />
  );
}
