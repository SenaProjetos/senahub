"use client";

import { cn } from "@/lib/utils";
import type { EntradaEdificio, LinhaPavimento } from "@/modules/ferramentas/calc/vento/edificio";
import { faixaDaLinha } from "@/modules/ferramentas/vento-tela";
import { fmtTela } from "../tabela-cargas";

const NUM = "px-2.5 py-1.5 text-right font-mono tabular-nums whitespace-nowrap";
const CAB = "px-2.5 py-2 text-right whitespace-nowrap";

/**
 * Forças do vento por pavimento numa direção, de cima para baixo, com o total. Clicar no nome do pavimento destaca a
 * linha e a seta da elevação (o estado `destacar` é de quem desenha os dois). Reaproveitada pelo estudo de vento.
 */
export function TabelaForcas({
  entrada,
  linhas,
  destacar,
  onDestacar,
  notaAtrito,
}: {
  entrada: EntradaEdificio;
  linhas: LinhaPavimento[];
  destacar: number | null;
  onDestacar: (pavimento: number | null) => void;
  /** Linha do atrito (6.1.5) desta direção, que NÃO entra na tabela (`notaDoAtritoNaDirecao`); nula sem atrito. */
  notaAtrito?: string | null;
}) {
  const deCimaParaBaixo = [...linhas].sort((a, b) => b.cota - a.cota);
  const totalF = linhas.reduce((s, l) => s + l.forca, 0);
  const totalMt = linhas.reduce((s, l) => s + l.momento, 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Forças do vento por pavimento</caption>
        <thead className="bg-muted/40 text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
          <tr>
            <th className="px-2.5 py-2 text-left">Pavimento</th>
            <th className={CAB}>Cota (m)</th>
            <th className={CAB}>z (m)</th>
            <th className="px-2.5 py-2 text-left">Faixa</th>
            <th className="px-2.5 py-2 text-center">Classe</th>
            <th className={CAB}>S1</th>
            <th className={CAB}>S2</th>
            <th className={CAB}>Vk (m/s)</th>
            <th className={CAB}>q (N/m²)</th>
            <th className={CAB}>Ae (m²)</th>
            <th className={CAB}>F (kN)</th>
            <th className={CAB}>e (m)</th>
            <th className={CAB}>Mt +e / −e (kN·m)</th>
          </tr>
        </thead>
        <tbody>
          {deCimaParaBaixo.map((l) => {
            const ativo = destacar === l.pavimento;
            return (
              <tr key={l.pavimento} className={cn("border-t", ativo && "bg-primary/10")} aria-current={ativo || undefined}>
                <td className="px-2.5 py-1.5">
                  <button
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => onDestacar(ativo ? null : l.pavimento)}
                    className="text-left font-medium underline-offset-2 hover:underline focus-visible:underline"
                  >
                    {l.nome}
                  </button>
                </td>
                <td className={NUM}>{fmtTela(l.cota, 2)}</td>
                <td className={NUM}>{fmtTela(l.z, 2)}</td>
                <td className="px-2.5 py-1.5 whitespace-nowrap">{faixaDaLinha(entrada, l.pavimento)}</td>
                <td className="px-2.5 py-1.5 text-center">{l.classe}</td>
                <td className={NUM}>{fmtTela(l.s1, 3)}</td>
                <td className={NUM}>{fmtTela(l.s2, 3)}</td>
                <td className={NUM}>{fmtTela(l.vk, 2)}</td>
                <td className={NUM}>{fmtTela(l.q, 1)}</td>
                <td className={NUM}>{fmtTela(l.area, 2)}</td>
                <td className={cn(NUM, "font-semibold")}>{fmtTela(l.forca, 2)}</td>
                <td className={NUM}>{fmtTela(l.excentricidade, 3)}</td>
                <td className={NUM}>±{fmtTela(l.momento, 2)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="border-t bg-muted/40 font-semibold">
          <tr>
            <td className="px-2.5 py-2" colSpan={10}>
              Total
            </td>
            <td className={NUM}>{fmtTela(totalF, 2)}</td>
            <td />
            <td className={NUM}>±{fmtTela(totalMt, 2)}</td>
          </tr>
        </tfoot>
      </table>
      {notaAtrito && (
        <p className="mt-2 rounded-sm border border-warning/60 bg-warning/15 px-2.5 py-1.5 text-xs break-words">{notaAtrito}</p>
      )}
    </div>
  );
}
