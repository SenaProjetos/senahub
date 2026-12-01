import Link from "next/link";

import { StatusBadge } from "@/components/ui/status-badge";
import { formatarData } from "@/lib/utils";
import type { VideoDaPessoa } from "@/modules/treinamentos/queries";
import { tituloDoSetor } from "@/modules/treinamentos/setor";

/** O que uma pessoa assistiu (E2): página da pessoa no Engajamento e seção do liderado em Minha equipe. */
export function TreinamentosDaPessoa({ videos }: { videos: VideoDaPessoa[] }) {
  if (videos.length === 0) {
    return <p className="text-sm text-muted-foreground">Ainda não assistiu a nenhum treinamento.</p>;
  }
  return (
    <ul className="divide-y rounded-lg border">
      {videos.map((v) => (
        <li key={v.videoId} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2.5">
          <span className="min-w-0 flex-1 basis-56">
            {!v.disponivel ? (
              <span className="block truncate text-sm font-medium">{v.titulo}</span>
            ) : (
              <Link href={`/guias/treinamentos/${v.videoId}`} className="block truncate text-sm font-medium hover:underline">
                {v.titulo}
              </Link>
            )}
            <span className="block text-xs text-muted-foreground">
              {tituloDoSetor(v.setor)} · última vez em {formatarData(v.ultimaVezEm)}
            </span>
          </span>
          {v.arquivado ? <StatusBadge tone="neutral">Arquivado</StatusBadge> : !v.disponivel ? <StatusBadge tone="neutral">Fora do ar</StatusBadge> : null}
          {v.concluido ? (
            <StatusBadge tone="success">Assistido</StatusBadge>
          ) : (
            <span className="text-sm tabular-nums text-muted-foreground">{v.percentual}% assistido</span>
          )}
        </li>
      ))}
    </ul>
  );
}
