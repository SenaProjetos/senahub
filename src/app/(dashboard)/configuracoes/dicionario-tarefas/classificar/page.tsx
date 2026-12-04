import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireInterno, requirePermission } from "@/lib/session";
import { ehContaPrincipal } from "@/lib/conta-principal";
import { linhasParaClassificar, projetosParaClassificar } from "@/modules/planejamento/dicionario/classificacao-queries";
import { opcoesDoDicionario } from "@/modules/planejamento/dicionario/queries";
import { ClassificacaoView } from "@/components/planejamento/dicionario/classificacao-view";

export const metadata: Metadata = { title: "Classificar EAPs em andamento" };

/** Classificação assistida (R18): só as contas principais (superusuário e sócios). */
export default async function ClassificarPage({ searchParams }: { searchParams: Promise<{ projeto?: string }> }) {
  await requireInterno();
  const user = await requirePermission("planejamento", "ver");
  if (!ehContaPrincipal(user)) notFound();
  const { projeto } = await searchParams;
  const [projetos, opcoes, aberto] = await Promise.all([
    projetosParaClassificar(),
    opcoesDoDicionario(),
    projeto ? linhasParaClassificar(projeto) : Promise.resolve(null),
  ]);
  return <ClassificacaoView projetos={projetos} opcoes={opcoes} aberto={aberto?.projeto ? aberto : null} />;
}
