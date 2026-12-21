import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto da fila "Ajustes a validar" enquanto os pedidos carregam. */
export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando ajustes a validar">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-9 w-full" />
      <div className="divide-y rounded-lg border">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="space-y-2 px-3 py-3">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
