import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { SeloRestrito } from "@/components/treinamentos/selo-restrito";
import { rotuloDaPermissao } from "@/modules/treinamentos/restricao";
import { StatusBadge } from "@/components/ui/status-badge";
import { AvisoDeEquipe } from "@/components/treinamentos/aviso-equipe";
import { CurvaAbandono } from "@/components/treinamentos/curva-abandono";
import { FiltrosEngajamento } from "@/components/treinamentos/filtros-engajamento";
import { requireInterno } from "@/lib/session";
import { cn, formatarData } from "@/lib/utils";
import { periodoDe } from "@/modules/treinamentos/engajamento";
import { chavesDoLeitor } from "@/modules/treinamentos/leitor";
import { alcanceDoUsuario, engajamentoDoVideo } from "@/modules/treinamentos/queries";

export const metadata: Metadata = { title: "Engajamento do vídeo" };

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className="text-2xl font-semibold tabular-nums">
        {valor === "—" ? (
          <>
            <span aria-hidden>—</span>
            <span className="sr-only">sem dados</span>
          </>
        ) : (
          valor
        )}
      </p>
    </div>
  );
}

export default async function EngajamentoVideoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ periodo?: string }>;
}) {
  const user = await requireInterno();
  const alcance = await alcanceDoUsuario(user);
  if (!alcance) redirect("/sem-permissao");
  const { id } = await params;
  const periodo = periodoDe((await searchParams).periodo);
  const dados = await engajamentoDoVideo(id, alcance, periodo, await chavesDoLeitor(user));
  if (!dados) notFound();
  const { video, resumo, curva } = dados;

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo={video.titulo}
        descricao="Engajamento deste vídeo."
        trilha={[
          { label: "Treinamentos", href: "/guias/treinamentos" },
          { label: "Engajamento", href: "/guias/treinamentos/engajamento" },
          { label: video.titulo },
        ]}
      />
      <div className="flex flex-wrap items-center gap-3">
        <AvisoDeEquipe alcance={alcance} />
        {video.arquivado && <StatusBadge tone="neutral">Arquivado</StatusBadge>}
        <SeloRestrito permissoes={video.permissoes} />
      </div>
      <FiltrosEngajamento periodo={periodo} comAbas={false} />

      <div className="grid gap-3 sm:grid-cols-3">
        <Numero rotulo="Abriram" valor={String(resumo.abriram)} />
        <Numero rotulo="Concluíram" valor={String(resumo.concluiram)} />
        <Numero rotulo="Média vista" valor={resumo.mediaVista === null ? "—" : `${resumo.mediaVista}%`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-lg border p-4">
          {resumo.abriram === 0 ? (
            <p className="text-sm text-muted-foreground">
              Ninguém abriu este vídeo {periodo === "tudo" ? "ainda" : "no período"}.
            </p>
          ) : (
            <CurvaAbandono curva={curva} />
          )}
        </section>

        <section className="min-w-0 space-y-2">
          <h2 className="text-sm font-semibold">Pessoas</h2>
          {video.permissoes.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Público: quem tem uma destas permissões — {video.permissoes.map(rotuloDaPermissao).join("; ")}.
            </p>
          )}
          {resumo.pessoas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ninguém assistiu {periodo === "tudo" ? "ainda" : "no período"}.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {resumo.pessoas.map((p) => (
                <li key={p.userId} className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm", p.percentual === null && "text-muted-foreground")}>
                  <Link href={`/guias/treinamentos/engajamento/pessoa/${p.userId}`} className="min-w-0 flex-1 truncate hover:underline">
                    {p.nome}
                  </Link>
                  {p.percentual === null ? (
                    <span>nunca abriu</span>
                  ) : (
                    <>
                      {p.concluido ? <StatusBadge tone="success">Assistido</StatusBadge> : <span className="tabular-nums">{p.percentual}% assistido</span>}
                      <span className="text-xs text-muted-foreground">{p.ultimaVezEm ? formatarData(p.ultimaVezEm) : ""}</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
          {periodo !== "tudo" && resumo.naoAssistiram > 0 && (
            <p className="text-sm text-muted-foreground">
              {resumo.naoAssistiram} {resumo.naoAssistiram === 1 ? "pessoa não assistiu" : "pessoas não assistiram"} no período.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
