"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2 } from "lucide-react";
import { porcentagem, restanteMs, rotuloDoRestante } from "@/modules/coordenacao/progresso";
import { Button } from "@/components/ui/button";

const numero = new Intl.NumberFormat("pt-BR");

/**
 * Progresso de uma tarefa longa no centro da tela (detectar conflitos, gerar o relatório): a porcentagem, quantos de
 * quantos, quanto falta e, se der, Cancelar — para ninguém achar que o sistema travou. Não bloqueia o resto da tela.
 */
export function ProgressoCentral({
  titulo,
  feitos,
  total,
  inicio,
  aviso,
  onCancelar,
}: {
  titulo: string;
  feitos: number;
  /** 0 = ainda sem total (mostra só que está trabalhando). */
  total: number;
  /** Quando começou (performance.now()), para estimar quanto falta. */
  inicio: number;
  aviso?: string;
  onCancelar?: () => void;
}) {
  const [agora, setAgora] = useState(() => performance.now());
  useEffect(() => {
    const t = window.setInterval(() => setAgora(performance.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const pct = porcentagem(feitos, total);
  const resto = total > 0 ? restanteMs(feitos, total, agora - inicio) : null;

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto w-80 max-w-full space-y-3 rounded-lg border bg-popover p-4 text-popover-foreground shadow-lg"
      >
        <div className="flex items-center gap-2">
          <Loader2 aria-hidden className="size-4 shrink-0 animate-spin text-muted-foreground" />
          <p className="min-w-0 flex-1 text-sm font-medium">{titulo}</p>
          {total > 0 && <span className="shrink-0 text-2xl font-bold tabular-nums">{pct}%</span>}
        </div>
        {total > 0 && (
          <>
            <div
              className="h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-label={titulo}
            >
              <div className="h-full bg-primary transition-[width]" style={{ width: `${pct}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">
              {numero.format(feitos)} de {numero.format(total)}
              {resto !== null && ` · falta ${rotuloDoRestante(resto)}`}
            </p>
          </>
        )}
        {aviso && <p className="text-xs text-muted-foreground">{aviso}</p>}
        {onCancelar && (
          <Button size="sm" variant="outline" className="w-full" onClick={onCancelar}>
            Cancelar
          </Button>
        )}
      </div>
    </div>,
    document.body,
  );
}
