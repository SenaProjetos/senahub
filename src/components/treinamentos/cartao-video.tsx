import Link from "next/link";
import { Clock, ListOrdered } from "lucide-react";

import { iconeDisciplina } from "@/lib/disciplinas";
import { formatarTempo } from "@/modules/treinamentos/capitulos";
import type { CartaoVideo as Cartao } from "@/modules/treinamentos/queries";
import { urlDaMiniatura } from "@/modules/treinamentos/youtube";

/** Cartão de um vídeo na lista: só a miniatura (nenhum iframe na lista — spec, antiobjetivos). */
export function CartaoVideo({ v }: { v: Cartao }) {
  const Icone = v.disciplina ? iconeDisciplina(v.disciplina.nome) : null;
  return (
    <Link
      href={`/guias/treinamentos/${v.id}`}
      className="group flex flex-col overflow-hidden rounded-lg border bg-card outline-none transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative aspect-video bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={urlDaMiniatura(v.youtubeId)} alt="" width={480} height={360} loading="lazy" className="absolute inset-0 size-full object-cover" />
        {v.duracaoSeg ? (
          <span className="absolute bottom-1.5 right-1.5 rounded-sm bg-black/75 px-1.5 py-0.5 font-mono text-xs text-white">
            {formatarTempo(v.duracaoSeg)}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <p className="line-clamp-2 text-sm font-semibold group-hover:text-primary">{v.titulo}</p>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {v.disciplina && Icone ? (
            <span className="inline-flex items-center gap-1">
              <Icone className="size-3.5" aria-hidden /> {v.disciplina.nome}
            </span>
          ) : null}
          {v.totalCapitulos > 0 ? (
            <span className="inline-flex items-center gap-1">
              <ListOrdered className="size-3.5" aria-hidden /> {v.totalCapitulos} {v.totalCapitulos === 1 ? "capítulo" : "capítulos"}
            </span>
          ) : null}
          {!v.duracaoSeg && v.totalCapitulos === 0 && !v.disciplina ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden /> Vídeo
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

export const GRADE_VIDEOS = "grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))]";
