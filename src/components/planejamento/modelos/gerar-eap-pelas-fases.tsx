"use client";

import type { OpcaoPelasFases } from "@/modules/planejamento/modelos/pelas-fases-service";
import { chaveDaEscolha } from "@/modules/planejamento/modelos/pelas-fases";
import { Checkbox } from "@/components/ui/checkbox";

const ddmm = (dia: string | null) => (dia ? `${dia.slice(8, 10)}/${dia.slice(5, 7)}` : "?");

/**
 * Corpo do formato "Pelas fases dos cards" do "Gerar EAP das disciplinas" (spec 2026-11-27 §6.1): uma linha por
 * disciplina com uma caixa por fase do card ainda sem linha na EAP (`BS 27/11 → 04/12`) e o aviso de cada uma. O estado
 * das caixas é do diálogo (o botão "Gerar" fica no rodapé dele).
 */
export function GerarEapPelasFases({
  opcoes,
  marcado,
  onMarcar,
  agrupamentos,
  linhas,
}: {
  opcoes: OpcaoPelasFases[];
  marcado: Record<string, boolean>;
  onMarcar: (chave: string, valor: boolean) => void;
  agrupamentos: number;
  linhas: number;
}) {
  if (opcoes.length === 0) {
    return <p className="text-sm text-muted-foreground">Todas as fases dos cards já têm linha na EAP.</p>;
  }
  return (
    <div className="space-y-3">
      <ul className="divide-y rounded-sm border">
        {opcoes.map((o) => (
          <li key={o.disciplinaId} className="space-y-1.5 px-3 py-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="min-w-0 truncate text-sm font-medium">{o.nome}</span>
              {o.responsavel && <span className="text-xs text-muted-foreground">{o.responsavel}</span>}
            </div>
            {o.linhaUnica ? (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={marcado[chaveDaEscolha(o.disciplinaId, null)] ?? false}
                  onCheckedChange={(v) => onMarcar(chaveDaEscolha(o.disciplinaId, null), v === true)}
                />
                <span className="text-muted-foreground">sem fase no card: linha única até o prazo</span>
              </label>
            ) : (
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {o.fases.map((f) => {
                  const chave = chaveDaEscolha(o.disciplinaId, f.etapaId);
                  return (
                    <div key={f.etapaId} className="min-w-0">
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox checked={marcado[chave] ?? false} onCheckedChange={(v) => onMarcar(chave, v === true)} />
                        <span className="tabular-nums">
                          <strong className="font-semibold">{f.sigla}</strong> {ddmm(f.inicio)} → {ddmm(f.prazo)}
                        </span>
                      </label>
                      {f.aviso && (
                        <p className="pl-6 text-[11px] text-muted-foreground">
                          {f.sigla} {f.aviso}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="text-sm">
        Vai criar <strong className="tabular-nums">{agrupamentos}</strong> agrupamento(s) de fase e{" "}
        <strong className="tabular-nums">{linhas}</strong> linha(s). Cada linha começa no início da fase no card e dura até
        o prazo dela; as datas saem do motor.
      </p>
    </div>
  );
}
