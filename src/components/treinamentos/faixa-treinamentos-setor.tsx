import Link from "next/link";
import { ArrowRight, PlayCircle } from "lucide-react";

import type { CartaoVideo as Cartao } from "@/modules/treinamentos/queries";

import { CartaoVideo, GRADE_VIDEOS } from "./cartao-video";

/** Faixa "Treinamentos deste setor" no guia do setor. Sem vídeo, não renderiza nada. */
export function FaixaTreinamentosSetor({ setor, videos }: { setor: string; videos: Cartao[] }) {
  if (videos.length === 0) return null;
  return (
    <section className="space-y-3 rounded-lg border bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <PlayCircle className="size-4 text-primary" aria-hidden /> Treinamentos deste setor
        </h2>
        <Link href={`/guias/treinamentos?setor=${setor}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Ver todos <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      <div className={GRADE_VIDEOS}>
        {videos.slice(0, 4).map((v) => (
          <CartaoVideo key={v.id} v={v} />
        ))}
      </div>
    </section>
  );
}
