import Link from "next/link";
import { ArrowRight, PlayCircle } from "lucide-react";

import type { SessionUser } from "@/lib/session";
import { chavesDoLeitor } from "@/modules/treinamentos/leitor";
import { meuProgresso, videosPublicados } from "@/modules/treinamentos/queries";
import { tituloDoSetor } from "@/modules/treinamentos/setor";

import { CartaoVideo, GRADE_VIDEOS } from "./cartao-video";

/**
 * Faixa "Treinamentos deste setor" no guia do setor. Sem vídeo, não renderiza nada. Busca os próprios vídeos e vai num
 * `<Suspense>`: a página do guia não espera o banco (esperar fazia a barra lateral divergir na hidratação) — por isso o
 * leitor (vídeo restrito) é calculado aqui dentro, e não na página.
 */
export async function FaixaTreinamentosSetor({ setor, user }: { setor: string; user: SessionUser }) {
  const videos = await videosPublicados({ setor }, await chavesDoLeitor(user));
  const progresso = videos.length > 0 ? await meuProgresso(user.id) : {};
  if (videos.length === 0) return null;
  return (
    <section className="space-y-3 rounded-lg border bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <PlayCircle className="size-4 text-primary" aria-hidden /> Treinamentos deste setor
        </h2>
        <Link href={`/guias/treinamentos?setor=${setor}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Ver todos <span className="sr-only">os treinamentos de {tituloDoSetor(setor)}</span>
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      <div className={GRADE_VIDEOS}>
        {videos.slice(0, 4).map((v) => (
          <CartaoVideo key={v.id} v={v} progresso={progresso[v.id]} />
        ))}
      </div>
    </section>
  );
}
