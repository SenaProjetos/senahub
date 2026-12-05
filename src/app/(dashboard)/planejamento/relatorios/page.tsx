import type { Metadata } from "next";
import { diaDeSaoPaulo } from "@/lib/data";
import { requireInterno, requirePermission } from "@/lib/session";
import { lerParametros } from "@/modules/planejamento/relatorios/parametros";
import { opcoesDosFiltros, relatorioDaTela } from "@/modules/planejamento/relatorios/queries";
import { RelatoriosView } from "@/components/planejamento/relatorios/relatorios-view";

export const metadata: Metadata = { title: "Relatórios" };

export default async function RelatoriosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireInterno();
  const user = await requirePermission("planejamento", "relatorios");
  const hoje = diaDeSaoPaulo();
  const p = lerParametros(await searchParams, hoje);
  const dados = await relatorioDaTela(user, p);
  const opcoes = await opcoesDosFiltros(user, dados.alcance);
  return <RelatoriosView p={p} hoje={hoje} dados={dados} opcoes={opcoes} viewerId={user.id} />;
}
