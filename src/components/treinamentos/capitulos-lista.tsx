"use client";

import { Link2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { formatarTempo, type Capitulo } from "@/modules/treinamentos/capitulos";

/** Capítulos do vídeo: clicar pula para o trecho; cada um tem o link do trecho para copiar. */
export function CapitulosLista({
  capitulos,
  atual,
  onEscolher,
  linkDoTrecho,
}: {
  capitulos: Capitulo[];
  atual: number;
  onEscolher(seg: number): void;
  linkDoTrecho(seg: number): string;
}) {
  if (capitulos.length === 0) return null;

  async function copiar(seg: number) {
    try {
      await navigator.clipboard.writeText(linkDoTrecho(seg));
      toast.success("Link do trecho copiado.");
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  }

  return (
    <ol className="divide-y rounded-lg border">
      {capitulos.map((c, i) => (
        <li key={c.inicioSeg} className={cn("flex items-center gap-1", i === atual && "bg-primary/10 shadow-[inset_3px_0_0_var(--primary)]")}>
          <button
            type="button"
            onClick={() => onEscolher(c.inicioSeg)}
            aria-current={i === atual ? "true" : undefined}
            className="flex min-w-0 flex-1 items-baseline gap-3 px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="shrink-0 font-mono text-xs tabular-nums text-primary">{formatarTempo(c.inicioSeg)}</span>
            <span className={cn("min-w-0 break-words", i === atual && "font-semibold")}>{c.titulo}</span>
          </button>
          <button
            type="button"
            onClick={() => copiar(c.inicioSeg)}
            aria-label={`Copiar link do trecho ${c.titulo}`}
            title="Copiar link deste trecho"
            className="mr-1 grid size-8 shrink-0 place-items-center rounded-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Link2 className="size-4" aria-hidden />
          </button>
        </li>
      ))}
    </ol>
  );
}
