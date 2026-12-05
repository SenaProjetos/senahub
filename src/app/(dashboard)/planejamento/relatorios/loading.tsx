import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Skeleton } from "@/components/ui/skeleton";

// O cabeçalho é o mesmo da página: carregando, ele já se encaixa na barra do topo e a tela não pula quando chega.
export default function Loading() {
  return (
    <div className="space-y-3" aria-busy="true">
      <CabecalhoPagina titulo="Relatórios" descricao="Horas, custo, estouro e atraso por tarefa do dicionário." />
      <span role="status" className="sr-only">
        Carregando os relatórios…
      </span>
      <div className="flex flex-wrap gap-1">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-36" />
      </div>
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}
