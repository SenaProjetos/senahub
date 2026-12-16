"use client";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Verificacao } from "@/modules/ferramentas/vento-tela";
import { CabecalhoCartao } from "../cartoes-condicoes";

const SITUACAO: Record<Verificacao["situacao"], { texto: string; classe: string }> = {
  ok: { texto: "ok", classe: "text-success-text" },
  nao_atende: { texto: "não atende", classe: "text-destructive" },
  aviso: { texto: "atenção", classe: "text-warning-text" },
  nao_se_aplica: { texto: "não se aplica", classe: "text-muted-foreground" },
};

/** Limites conferidos no edifício: T1, altura, atrito e vórtices, com o item da norma. */
export function CartaoVerificacoes({ verificacoes }: { verificacoes: Verificacao[] }) {
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo="Verificações" />
      <ul className="space-y-1.5 px-4 py-3 text-sm">
        {verificacoes.map((v) => (
          <li key={v.texto}>
            <span className="font-mono tabular-nums">{v.texto}</span>
            {" · "}
            <strong className={cn("font-semibold", SITUACAO[v.situacao].classe)}>{SITUACAO[v.situacao].texto}</strong>
            <span className="text-muted-foreground"> ({v.norma})</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
