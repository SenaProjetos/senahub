"use client";

import { useMemo } from "react";

import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { caNaBorda, type Turbulencia } from "@/modules/ferramentas/calc/vento/abaco-ca";
import { svgAbaco } from "@/modules/ferramentas/memoria/diagramas/vento-abaco";
import { idCampo, type CaManualTela } from "@/modules/ferramentas/vento-tela";
import { CabecalhoCartao } from "../cartoes-condicoes";
import { fmtTela } from "../tabela-cargas";

/** Uma face no painel: a faixa e o eixo do vento (0°/180° ou 90°/270°), as razões e o Ca. */
export type LinhaCa = {
  /** Chave do Ca manual na tela. */
  chave: string;
  faixa: string;
  vento: string;
  hSobreL1: number;
  l1SobreL2: number;
  abaco: number | null;
  /** O valor que entra na conta (o manual, se válido, senão o do ábaco). */
  ca: number | null;
};

const VAZIO: CaManualTela = { valor: "", justificativa: "" };
const FIGURA: Record<Turbulencia, string> = { baixa: "Figura 4 · baixa turbulência", alta: "Figura 5 · alta turbulência" };

/**
 * Coeficiente de arrasto: o Ca lido no ábaco de cada face, o campo do Ca manual (que vence o ábaco) e a
 * justificativa, obrigatória — sem ela o Ca manual não entra na conta e vira pendência. O ábaco mostra os pontos.
 * Reaproveitado pelo estudo de vento do projeto.
 */
export function PainelCa({
  linhas,
  manual,
  onChange,
  turbulencia,
  numero,
}: {
  linhas: LinhaCa[];
  manual: Record<string, CaManualTela>;
  onChange: (chave: string, valor: CaManualTela) => void;
  turbulencia: Turbulencia;
  numero?: number;
}) {
  const svg = useMemo(
    () =>
      svgAbaco(
        turbulencia,
        linhas
          .filter((l) => Number.isFinite(l.hSobreL1) && Number.isFinite(l.l1SobreL2))
          .map((l) => ({ hSobreL1: l.hSobreL1, l1SobreL2: l.l1SobreL2, rotulo: `${l.faixa} ${l.vento}`, ca: l.ca })),
      ),
    [linhas, turbulencia],
  );
  // Ponto fora do ábaco: o ábaco abre sozinho para a pessoa ver onde caiu antes de escolher a borda ou o Ca manual.
  // `open` só é reaplicado quando muda: fechar à mão continua valendo enquanto houver ponto fora.
  const fora = linhas.filter((l) => l.abaco === null && Number.isFinite(l.hSobreL1) && Number.isFinite(l.l1SobreL2)).length;
  // A justificativa aparece para toda face com Ca manual digitado (ou já justificada).
  const comManual = linhas.filter((l) => {
    const m = manual[l.chave];
    return m && (m.valor.trim() !== "" || m.justificativa.trim() !== "");
  });

  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={numero} titulo="Coeficiente de arrasto (Ca)">
        <span className="text-xs text-muted-foreground">{FIGURA[turbulencia]}</span>
      </CabecalhoCartao>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            <tr>
              <th className="px-3 py-2">Faixa</th>
              <th className="px-3 py-2">Vento</th>
              <th className="px-3 py-2 text-right">h/ℓ1</th>
              <th className="px-3 py-2 text-right">ℓ1/ℓ2</th>
              <th className="px-3 py-2 text-right">Ábaco</th>
              <th className="px-3 py-2 text-right">Ca manual</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => {
              const m = manual[l.chave] ?? VAZIO;
              const id = idCampo.caManual(l.chave, "valor");
              const falta = l.abaco === null && m.valor.trim() === "";
              const borda = l.abaco === null ? caNaBorda(turbulencia, l.hSobreL1, l.l1SobreL2) : null;
              return (
                <tr key={l.chave} className="border-t">
                  <td className="px-3 py-1.5">{l.faixa}</td>
                  <td className="px-3 py-1.5 whitespace-nowrap">{l.vento}</td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">{fmtTela(l.hSobreL1, 2)}</td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">{fmtTela(l.l1SobreL2, 2)}</td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {l.abaco === null ? (
                      <span className="inline-flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                        <span className="text-warning-text">fora do ábaco</span>
                        {borda && m.valor.trim() === "" && (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            title={borda.justificativa}
                            aria-label={`Usar borda ${fmtTela(borda.ca, 2)}: Ca da borda do ábaco, ${l.faixa}, vento ${l.vento}`}
                            onClick={() => onChange(l.chave, { valor: fmtTela(borda.ca, 2), justificativa: borda.justificativa })}
                          >
                            Usar borda {fmtTela(borda.ca, 2)}
                          </Button>
                        )}
                      </span>
                    ) : (
                      fmtTela(l.abaco, 2)
                    )}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <Input
                      id={id}
                      inputMode="decimal"
                      aria-label={`Ca manual — ${l.faixa}, vento ${l.vento}`}
                      placeholder={l.abaco === null ? "informe" : fmtTela(l.abaco, 2)}
                      value={m.valor}
                      onChange={(e) => onChange(l.chave, { ...m, valor: e.target.value })}
                      className={cn(
                        "ml-auto h-8 w-20 rounded-sm text-right font-mono tabular-nums",
                        falta && "border-warning bg-warning/10",
                      )}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {comManual.length > 0 && (
        <div className="space-y-3 border-t px-4 py-3">
          {comManual.map((l) => {
            const m = manual[l.chave] ?? VAZIO;
            const id = idCampo.caManual(l.chave, "justificativa");
            return (
              <div key={l.chave} className="space-y-1">
                <Label htmlFor={id} className="text-xs">
                  Justificativa do Ca manual — {l.faixa}, {l.vento}{" "}
                  <span className="font-normal text-muted-foreground">(sai na memória ao lado do valor do ábaco)</span>
                </Label>
                <textarea
                  id={id}
                  rows={2}
                  maxLength={500}
                  value={m.justificativa}
                  onChange={(e) => onChange(l.chave, { ...m, justificativa: e.target.value })}
                  className={cn(
                    "w-full rounded-sm border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                    m.justificativa.trim() === "" && "border-warning bg-warning/10",
                  )}
                />
              </div>
            );
          })}
        </div>
      )}
      <details className="border-t" open={fora > 0}>
        <summary className="cursor-pointer px-4 py-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
          Ver os pontos no ábaco
          {fora > 0 && (
            <span className="ml-1.5 font-normal text-warning-text">
              — {fora === 1 ? "1 ponto fora" : `${fora} pontos fora`}: confira onde caiu antes de usar a borda ou o Ca manual
            </span>
          )}
        </summary>
        {/* SVG gerado por nós (sem dado de terceiros): o mesmo da memória de cálculo. */}
        <div className="px-4 pb-4 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      </details>
    </Card>
  );
}
