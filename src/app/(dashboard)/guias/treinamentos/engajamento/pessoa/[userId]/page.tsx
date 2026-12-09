import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { TreinamentosDaPessoa } from "@/components/treinamentos/treinamentos-da-pessoa";
import { requireInterno } from "@/lib/session";
import { chavesDoLeitor } from "@/modules/treinamentos/leitor";
import { alcanceDoUsuario, engajamentoDaPessoa } from "@/modules/treinamentos/queries";

export const metadata: Metadata = { title: "Treinamentos da pessoa" };

/** Pessoa fora do alcance dá 404: não confirma quem existe (mesma regra de Minha equipe). */
export default async function EngajamentoPessoaPage({ params }: { params: Promise<{ userId: string }> }) {
  const user = await requireInterno();
  const alcance = await alcanceDoUsuario(user);
  if (!alcance) redirect("/sem-permissao");
  const { userId } = await params;
  const dados = await engajamentoDaPessoa(userId, alcance, await chavesDoLeitor(user));
  if (!dados) notFound();

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={dados.nome}
        descricao="Treinamentos que esta pessoa assistiu."
        trilha={[
          { label: "Treinamentos", href: "/guias/treinamentos" },
          { label: "Engajamento", href: "/guias/treinamentos/engajamento?aba=pessoas" },
          { label: dados.nome },
        ]}
      />
      <TreinamentosDaPessoa videos={dados.videos} />
    </div>
  );
}
