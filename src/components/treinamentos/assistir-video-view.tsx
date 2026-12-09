"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";

import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { StatusBadge } from "@/components/ui/status-badge";
import { iconeDisciplina } from "@/lib/disciplinas";
import { capituloAtual } from "@/modules/treinamentos/capitulos";
import type { CartaoVideo as Cartao, VideoDetalhe } from "@/modules/treinamentos/queries";
import { registrarVisualizacaoAction } from "@/modules/treinamentos/actions";

import { CapitulosLista } from "./capitulos-lista";
import { CartaoVideo, type ProgressoDoVideo } from "./cartao-video";
import { PlayerYoutube, type ControlePlayer } from "./player-youtube";
import { SeloRestrito } from "./selo-restrito";

export function AssistirVideoView({
  video,
  tituloSetor,
  guiaDoSetor,
  inicioSeg,
  maisDoSetor,
  progresso,
}: {
  video: VideoDetalhe;
  tituloSetor: string;
  guiaDoSetor: string | null;
  inicioSeg: number;
  maisDoSetor: Cartao[];
  /** Progresso da própria pessoa, por vídeo (E2). */
  progresso: Record<string, ProgressoDoVideo>;
}) {
  const player = useRef<ControlePlayer>(null);
  const [tempo, setTempo] = useState(inicioSeg);
  const atual = capituloAtual(video.capitulos, tempo);
  const Icone = video.disciplina ? iconeDisciplina(video.disciplina.nome) : null;
  const meu = progresso[video.id];
  // Só vídeo publicado registra (D7b); falha nunca aparece para quem assiste.
  const aoRegistrar = video.publicado
    ? async (blocos: number[], duracaoSeg: number) => {
        const r = await registrarVisualizacaoAction({ videoId: video.id, blocos, duracaoSeg });
        return r.ok && r.data.registrado;
      }
    : undefined;
  const linkDoTrecho = (seg: number) => `${window.location.origin}/guias/treinamentos/${video.id}?t=${seg}`;

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={video.titulo}
        descricao={[tituloSetor, video.disciplina?.nome].filter(Boolean).join(" · ")}
        trilha={[{ label: "Treinamentos", href: "/guias/treinamentos" }, { label: video.titulo }]}
      />

      {!video.publicado && (
        <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm font-medium text-warning-text">
          Rascunho — a equipe ainda não vê este vídeo.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <PlayerYoutube
            key={video.youtubeId}
            ref={player}
            youtubeId={video.youtubeId}
            titulo={video.titulo}
            inicioSeg={inicioSeg}
            autoCarregar={inicioSeg > 0}
            onTempo={setTempo}
            aoRegistrar={aoRegistrar}
          />
          {video.publicado && (
            <p className="text-xs text-muted-foreground">Seu progresso neste vídeo fica registrado para acompanhar o engajamento da equipe.</p>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <SeloRestrito permissoes={video.restrito} />
            {video.disciplina && Icone ? (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Icone className="size-4" aria-hidden /> {video.disciplina.nome}
              </span>
            ) : null}
            {guiaDoSetor ? (
              <Link href={guiaDoSetor} className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
                <BookOpen className="size-4" aria-hidden /> Guia de {tituloSetor}
              </Link>
            ) : null}
            {meu?.concluido ? (
              <StatusBadge tone="success">Assistido</StatusBadge>
            ) : meu ? (
              <span className="text-muted-foreground">Você assistiu {meu.percentual}%</span>
            ) : null}
          </div>
          {video.descricao ? (
            <div className="max-w-3xl space-y-2 text-sm leading-relaxed">
              {video.descricao.split(/\n{2,}/).map((p, i) => (
                <p key={i} className="whitespace-pre-line">
                  {p}
                </p>
              ))}
            </div>
          ) : null}
        </div>

        <aside className="min-w-0 space-y-5" aria-label="Capítulos e outros vídeos do setor">
          {video.capitulos.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold">Capítulos</h2>
              <CapitulosLista
                capitulos={video.capitulos}
                atual={atual}
                onEscolher={(seg) => {
                  setTempo(seg);
                  player.current?.irPara(seg);
                }}
                linkDoTrecho={linkDoTrecho}
              />
            </section>
          )}
          {maisDoSetor.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-bold">Mais de {tituloSetor}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {maisDoSetor.map((v) => (
                  <CartaoVideo key={v.id} v={v} progresso={progresso[v.id]} />
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
