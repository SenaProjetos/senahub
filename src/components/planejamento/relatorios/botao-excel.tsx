"use client";

import { useState } from "react";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/**
 * Baixa o Excel do relatório pela rota (que refaz a leitura com o alcance de quem pede). Por `fetch` e não por link:
 * um 403 ou um erro do servidor vira aviso na tela, em vez de uma página de erro baixada como planilha.
 */
export function BotaoExcel({ busca }: { busca: string }) {
  const [baixando, setBaixando] = useState(false);

  async function baixar() {
    setBaixando(true);
    try {
      const res = await fetch(`/api/planejamento/relatorios/excel${busca ? `?${busca}` : ""}`);
      if (!res.ok) {
        const corpo = (await res.json().catch(() => null)) as { error?: string } | null;
        toast.error(corpo?.error ?? "Não foi possível gerar o Excel. Tente de novo.");
        return;
      }
      const nome = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "relatorio-horas.xlsx";
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = nome;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Não foi possível gerar o Excel. Confira a conexão e tente de novo.");
    } finally {
      setBaixando(false);
    }
  }

  return (
    <Button size="sm" variant="outline" onClick={baixar} disabled={baixando} aria-busy={baixando}>
      {baixando ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <FileSpreadsheet className="size-3.5" aria-hidden />} Excel
    </Button>
  );
}
