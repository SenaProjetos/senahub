"use client";

import { Lock } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { rotuloDaPermissao } from "@/modules/treinamentos/restricao";

/**
 * Selo "Restrito" de um vídeo de treinamento, com as permissões na dica. Só quem gere recebe a lista (o servidor manda
 * vazia para os demais, `restritoParaTela`): lista vazia não desenha nada. Texto + ícone, nunca só cor.
 */
export function SeloRestrito({
  permissoes,
  contagem = false,
  semDica = false,
  className,
}: {
  permissoes: string[];
  contagem?: boolean;
  /** Dentro de um link (cartão): sem dica focável, que seria um controle dentro de outro; a lista vai no texto oculto. */
  semDica?: boolean;
  className?: string;
}) {
  if (permissoes.length === 0) return null;
  const lista = permissoes.map(rotuloDaPermissao);
  if (semDica) {
    return (
      <span
        title={`Só quem tem uma destas permissões: ${lista.join("; ")}`}
        className={cn("inline-flex shrink-0 items-center gap-1 rounded-sm border border-info/40 bg-info/10 px-1.5 py-0.5 text-xs font-medium text-info-text", className)}
      >
        <Lock className="size-3" aria-hidden />
        Restrito
        <span className="sr-only">: só quem tem uma destas permissões — {lista.join("; ")}</span>
      </span>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            className={cn(
              "inline-flex shrink-0 cursor-help items-center gap-1 rounded-sm border border-info/40 bg-info/10 px-1.5 py-0.5 text-xs font-medium text-info-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              className,
            )}
          >
            <Lock className="size-3" aria-hidden />
            {contagem ? `Restrito (${permissoes.length})` : "Restrito"}
            <span className="sr-only">: só quem tem uma destas permissões — {lista.join("; ")}</span>
          </span>
        }
      />
      <TooltipContent>
        <p className="font-medium">Só quem tem uma destas permissões:</p>
        <ul className="mt-1 list-disc pl-4">
          {lista.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}
