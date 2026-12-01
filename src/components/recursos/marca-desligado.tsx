import { UserX } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Marca de usuário desativado (desligado) que ainda tem hora em linha da EAP. O pool de recursos já o tira; ele só aparece
 * pela tarefa, então a marca diz o que fazer: passar a tarefa para outra pessoa. Texto + ícone (não depende da cor).
 */
export function MarcaDesligado({ className }: { className?: string }) {
  return (
    <span
      title="Usuário desligado com tarefa no cronograma. Passe a tarefa para outra pessoa."
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-sm border border-border px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted-foreground",
        className,
      )}
    >
      <UserX className="size-3" aria-hidden /> Desligado
    </span>
  );
}
