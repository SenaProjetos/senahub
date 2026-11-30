import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { requireInterno } from "@/lib/session";
import { opcoesDeDisciplina, podeGerirTreinamentos, videosParaGestao } from "@/modules/treinamentos/queries";
import { GestaoTreinamentosView } from "@/components/treinamentos/gestao-treinamentos-view";

export const metadata: Metadata = { title: "Gerenciar treinamentos" };

const SITUACOES = ["rascunho", "publicado", "arquivado"] as const;
type Situacao = (typeof SITUACOES)[number];

export default async function GerenciarTreinamentosPage({ searchParams }: { searchParams: Promise<{ situacao?: string }> }) {
  const user = await requireInterno();
  if (!(await podeGerirTreinamentos(user))) redirect("/sem-permissao");

  const { situacao: bruta } = await searchParams;
  const situacao = SITUACOES.includes(bruta as Situacao) ? (bruta as Situacao) : undefined;
  const [videos, disciplinas] = [await videosParaGestao(situacao), await opcoesDeDisciplina()];

  return <GestaoTreinamentosView videos={videos} disciplinas={disciplinas} situacao={situacao ?? null} />;
}
