import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de Lançamentos de caixa: cabeçalho, período, contas, faixa de saldo, abas e linhas agrupadas por dia. */
export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando os lançamentos">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-40" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-28 shrink-0" />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-80" />
      </div>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-7 w-52 rounded-full" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-px sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <Skeleton className="h-9 w-full" />
      <div className="space-y-px overflow-hidden rounded-lg border">
        {Array.from({ length: 3 }).map((_, g) => (
          <div key={g} className="space-y-px">
            <Skeleton className="h-7 rounded-none" />
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-none opacity-70" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
