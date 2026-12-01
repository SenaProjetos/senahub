"use client";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SETORES_GUIA } from "@/lib/guias";
import { useSetParams } from "@/lib/use-set-param";
import type { Periodo } from "@/modules/treinamentos/engajamento";

const PERIODOS: { valor: Periodo; rotulo: string }[] = [
  { valor: "tudo", rotulo: "Tudo" },
  { valor: "30", rotulo: "Últimos 30 dias" },
  { valor: "90", rotulo: "Últimos 90 dias" },
];
const TODOS = "__todos";

/** Abas e filtros do Engajamento, todos na URL. `setor` só na aba de vídeos. */
export function FiltrosEngajamento({
  aba,
  periodo,
  setor,
  comAbas = true,
}: {
  aba?: "videos" | "pessoas";
  periodo: Periodo;
  setor?: string | null;
  comAbas?: boolean;
}) {
  const setParams = useSetParams();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {comAbas && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Ver por">
          {(["videos", "pessoas"] as const).map((a) => (
            <Button key={a} size="sm" variant={aba === a ? "secondary" : "ghost"} aria-pressed={aba === a} onClick={() => setParams({ aba: a === "videos" ? null : a })}>
              {a === "videos" ? "Por vídeo" : "Por pessoa"}
            </Button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Período">
        {PERIODOS.map((p) => (
          <Button
            key={p.valor}
            size="sm"
            variant={periodo === p.valor ? "secondary" : "ghost"}
            aria-pressed={periodo === p.valor}
            onClick={() => setParams({ periodo: p.valor === "tudo" ? null : p.valor })}
          >
            {p.rotulo}
          </Button>
        ))}
      </div>
      {aba === "videos" && setor !== undefined && (
        <Select value={setor ?? TODOS} onValueChange={(v) => setParams({ setor: !v || v === TODOS ? null : v })}>
          <SelectTrigger className="w-full sm:w-52" aria-label="Setor">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os setores</SelectItem>
            {SETORES_GUIA.map((s) => (
              <SelectItem key={s.chave} value={s.chave}>
                {s.titulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
