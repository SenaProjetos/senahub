"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { NumBadge } from "./guia/guia-ferramenta";

/** Cabeçalho dos cards numerados da calculadora (o número casa com o grupo do guia "Como preencher"). */
export function CabecalhoCartao({ n, titulo, children }: { n?: number; titulo: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-3">
      <h2 className="flex items-center gap-2.5 text-sm font-bold">
        {n != null && <NumBadge n={n} />}
        {titulo}
      </h2>
      {children}
    </div>
  );
}

/** Valor calculado à vista (fundo cinza = calculado, como na tabela). */
export function Leitura({ rotulo, valor, detalhe, className }: { rotulo: string; valor: string; detalhe?: string; className?: string }) {
  return (
    <div className={cn("min-w-0 rounded-sm border border-border/60 bg-muted/40 px-3 py-2", className)}>
      <p className="font-mono text-[10px] font-bold tracking-[0.12em] text-muted-foreground uppercase">{rotulo}</p>
      <p className="font-mono text-lg font-extrabold tabular-nums">{valor}</p>
      {detalhe && <p className="text-xs text-muted-foreground">{detalhe}</p>}
    </div>
  );
}
