import type { Metadata } from "next";
import { ehContaPrincipal } from "@/lib/conta-principal";
import { diaDeSaoPaulo } from "@/lib/data";
import { requireInterno, requirePermission } from "@/lib/session";
import { lerFaixasArea } from "@/modules/planejamento/relatorios/faixas-service";
import { lerParametros } from "@/modules/planejamento/relatorios/parametros";
import { opcoesDosFiltros, relatorioDaTela } from "@/modules/planejamento/relatorios/queries";
import { paraOCliente } from "@/modules/planejamento/relatorios/tela";
import { visoesDoUsuario } from "@/modules/planejamento/relatorios/visoes/queries";
import { RelatoriosView } from "@/components/planejamento/relatorios/relatorios-view";

export const metadata: Metadata = { title: "Relatórios" };

export default async function RelatoriosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireInterno();
  const user = await requirePermission("planejamento", "relatorios");
  const hoje = diaDeSaoPaulo();
  const p = lerParametros(await searchParams, hoje);
  const dados = await relatorioDaTela(user, p);
  const opcoes = await opcoesDosFiltros(user, dados.alcance);
  const visoes = await visoesDoUsuario(user, dados.alcance);
  const faixas = await lerFaixasArea();
  return (
    <RelatoriosView p={p} hoje={hoje} dados={paraOCliente(dados)} opcoes={opcoes} viewerId={user.id} visoes={visoes} contaPrincipal={ehContaPrincipal(user)} faixas={faixas} />
  );
}
