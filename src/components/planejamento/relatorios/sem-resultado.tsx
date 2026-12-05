"use client";

import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { saidasDoVazio, type MudancaParametros, type ParametrosRelatorio } from "@/modules/planejamento/relatorios/parametros";

/** Tela sem resultado com as saídas possíveis (ampliar o período, limpar os filtros, incluir em andamento). */
export function SemResultado({
  p,
  criterio,
  ir,
  titulo,
  compacto = false,
}: {
  p: ParametrosRelatorio;
  criterio: "horas" | "concluidas";
  ir: (m: MudancaParametros) => void;
  titulo: string;
  /** Dentro de um cartão do Painel: sem ícone e com menos espaço. */
  compacto?: boolean;
}) {
  const saidas = saidasDoVazio(p, criterio);
  return (
    <EmptyState
      icon={compacto ? undefined : SearchX}
      title={titulo}
      className={compacto ? "py-6" : "rounded-sm border border-dashed"}
      action={
        saidas.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            {saidas.map((s) => (
              <Button key={s.id} size="sm" variant="outline" onClick={() => ir(s.mudanca)}>
                {s.rotulo}
              </Button>
            ))}
          </div>
        )
      }
    />
  );
}
