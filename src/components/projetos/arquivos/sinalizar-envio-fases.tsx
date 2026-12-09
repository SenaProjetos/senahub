"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { enviarEtapaAnalise } from "@/modules/projetos/envio-etapa-actions";
import type { FaseParaSinalizar } from "@/modules/projetos/envio-etapa";

/**
 * Depois do envio de arquivos de entrega: "Terminou a fase X? Marcar como enviada para análise" (pedido do dono,
 * 2026-12-09). Só pergunta — o envio pode estar pela metade. O botão é o mesmo "Enviei os documentos" do card da
 * disciplina (mesma action, mesmo aviso à coordenação, desfaz até aprovar).
 */
export function SinalizarEnvioFases({ fases, onFechar }: { fases: FaseParaSinalizar[]; onFechar: () => void }) {
  const router = useRouter();
  const [enviadas, setEnviadas] = useState<Set<string>>(new Set());
  const [enviando, setEnviando] = useState<string | null>(null);
  const [, start] = useTransition();
  const fechar = useRef<HTMLButtonElement>(null);

  function marcar(f: FaseParaSinalizar) {
    setEnviando(f.id);
    start(async () => {
      try {
        const r = await enviarEtapaAnalise({ etapaId: f.id });
        if (!r.ok) {
          toast.error(r.error);
          return;
        }
        setEnviadas((atual) => new Set(atual).add(f.id));
        toast.success(`Fase ${f.sigla} de ${f.disciplina} enviada para análise. A coordenação foi avisada.`);
        router.refresh();
        // O botão marcado fica desabilitado e perde o foco: leva o teclado para "Fechar", dentro do diálogo.
        fechar.current?.focus();
      } catch {
        toast.error("Não foi possível marcar a fase agora. Tente de novo pelo card da disciplina.");
      } finally {
        setEnviando(null);
      }
    });
  }

  return (
    <div className="space-y-2 rounded-sm border bg-background/60 p-2" role="region" aria-label="Enviar fase para análise">
      <p className="px-1 text-xs text-muted-foreground">
        Terminou de enviar os documentos? Marque a fase como enviada para análise — a coordenação é avisada e dá para
        desfazer pelo card da disciplina até ela aprovar.
      </p>
      <ul className="space-y-1.5">
        {fases.map((f) => {
          const feita = enviadas.has(f.id);
          return (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-sm">
                <span className="font-medium">{f.sigla}</span> — {f.nome} · {f.disciplina}
              </span>
              <span aria-live="polite">
                <Button size="sm" variant="outline" disabled={feita || enviando !== null} onClick={() => marcar(f)}>
                  {feita ? <Check className="size-3.5" aria-hidden /> : <Send className="size-3.5" aria-hidden />}
                  {feita ? "Enviada para análise" : enviando === f.id ? "Enviando…" : "Marcar como enviada"}
                </Button>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="flex justify-end">
        <Button ref={fechar} size="sm" variant="ghost" onClick={onFechar}>
          {enviadas.size > 0 ? "Fechar" : "Agora não"}
        </Button>
      </div>
    </div>
  );
}
