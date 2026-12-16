"use client";

import { CircleCheck, TriangleAlert } from "lucide-react";

import { Card } from "@/components/ui/card";
import type { PendenciaTela } from "@/modules/ferramentas/vento-tela";

/** Leva o foco ao campo da pendência (o visível, se houver mais de um com o mesmo id). */
export function focarCampo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.focus({ preventScroll: true });
}

/**
 * Pendências do cálculo de vento, acima do resultado: enquanto houver alguma a memória não exporta. Sem pendências,
 * a faixa verde diz que a memória pode sair. Reaproveitada pelo estudo de vento do projeto.
 */
export function ListaPendencias({
  pendencias,
  avisos = [],
  onIrPara = focarCampo,
}: {
  pendencias: PendenciaTela[];
  avisos?: string[];
  /** Leva ao campo (padrão: foca o elemento pelo id). */
  onIrPara?: (campo: string) => void;
}) {
  const n = pendencias.length;
  return (
    <Card className="gap-0 py-0">
      {/* Só o resumo é anunciado: a lista inteira, viva, seria relida a cada tecla. */}
      <p className="sr-only" aria-live="polite">
        {n === 0 ? "Sem pendências." : `${n} ${n === 1 ? "pendência" : "pendências"}.`}
      </p>
      {n === 0 ? (
        <p className="flex items-start gap-2.5 bg-success/10 px-4 py-3 text-sm">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success-text" />
          <strong className="font-semibold text-success-text">Sem pendências — a memória de cálculo pode ser exportada.</strong>
        </p>
      ) : (
        <div className="space-y-2.5 px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <TriangleAlert aria-hidden className="size-4 shrink-0 text-warning-text" />
            Pendências ({n}) <span className="font-normal text-muted-foreground">— a memória só exporta sem pendências</span>
          </h2>
          <ul className="space-y-2.5">
            {pendencias.map((p, i) => (
              <li key={`${i}-${p.texto}`} className="border-l-2 border-warning pl-2.5 text-sm">
                {p.texto}
                {p.campo && (
                  <button
                    type="button"
                    onClick={() => onIrPara(p.campo!)}
                    className="mt-0.5 block text-xs font-semibold underline underline-offset-2 hover:text-primary"
                  >
                    Ir para o campo
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {avisos.length > 0 && (
        <ul className="space-y-2 border-t px-4 py-3">
          {avisos.map((a) => (
            <li key={a} className="border-l-2 border-border pl-2.5 text-sm text-muted-foreground">
              <strong className="font-semibold text-foreground">Atenção:</strong> {a}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
