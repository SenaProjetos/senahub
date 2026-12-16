"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NOTA_COT_INI_TQS, type BlocoTqs } from "@/modules/ferramentas/calc/vento/tqs";
import { textoTqs } from "@/modules/ferramentas/vento-tela";
import { CabecalhoCartao } from "../cartoes-condicoes";
import { fmtTela } from "../tabela-cargas";

const NUM = "px-3 py-1.5 text-right font-mono tabular-nums";

/** Valores na ordem da tela "Dados do edifício › Cargas › Vento" do TQS, com o "Copiar valores" em texto simples. */
export function CartaoTqs({ bloco }: { bloco: BlocoTqs }) {
  const campos: [string, string][] = [
    ["V0 — Velocidade básica", `${fmtTela(bloco.v0, 2)} m/s`],
    ["S1 — Fator do terreno", fmtTela(bloco.s1, 3)],
    ["S2 — Categoria de rugosidade", bloco.categoria],
    ["S2 — Classe da edificação", bloco.classe],
    ["S3 — Fator estatístico", fmtTela(bloco.s3, 2)],
    ["FV — Fator de vizinhança", fmtTela(bloco.fv, 2)],
    ["Excentricidade em todos os casos", `${fmtTela(bloco.excentricidadePercent, 1)}%`],
    ["Turbulência do vento", bloco.turbulencia === "alta" ? "Alta" : "Baixa"],
    ["Cálculo automático de CA", "desmarcado"],
  ];

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoTqs(bloco));
      toast.success("Valores copiados. Cole num bloco de notas ao lado do TQS.");
    } catch {
      toast.error("O navegador não deixou copiar. Selecione os valores e copie à mão.");
    }
  }

  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo="Lançar no TQS — Dados do edifício › Cargas › Vento">
        <Button type="button" variant="outline" size="sm" onClick={() => void copiar()}>
          <Copy aria-hidden />
          Copiar valores
        </Button>
      </CabecalhoCartao>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-4 py-3 text-sm">
        {campos.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="text-right font-mono font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="overflow-x-auto border-t">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            <tr>
              <th className="px-3 py-2 text-right">Ângulo</th>
              <th className="px-3 py-2 text-right">C.A.</th>
              <th className="px-3 py-2 text-left">Def Cot</th>
              <th className="px-3 py-2 text-right">Cot ini</th>
            </tr>
          </thead>
          <tbody>
            {bloco.linhas.map((l, i) => (
              <tr key={`${l.angulo}-${i}`} className="border-t">
                <td className={NUM}>{l.angulo}</td>
                <td className={NUM}>{l.ca === null ? "—" : fmtTela(l.ca, 2)}</td>
                <td className="px-3 py-1.5">{l.defCot ? "Sim" : "Não"}</td>
                <td className={NUM}>{fmtTela(l.cotIni, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-1.5 border-t px-4 py-3 text-xs text-muted-foreground">
        <li>{NOTA_COT_INI_TQS}</li>
        {bloco.avisos.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
    </Card>
  );
}
