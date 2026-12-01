import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" aria-label="Carregando…" className="space-y-4">
      <Skeleton className="h-8 w-60" />
      <Skeleton className="h-8 w-80" />
      <div className="space-y-2 rounded-lg border p-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    </div>
  );
}
