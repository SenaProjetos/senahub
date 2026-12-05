"use client";

import { useEffect, useId, useRef, useState } from "react";
import { UnfoldVertical } from "lucide-react";
import type { ViewerEngine } from "@/modules/coordenacao/viewer/engine";
import { PASSO_DO_CONTROLE_M, PASSO_MAXIMO_M } from "@/modules/coordenacao/viewer/pisos-moveis";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function metros(n: number): string {
  return `${n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;
}

/**
 * Pisos móveis: afasta os pavimentos na vertical para ver cada um por inteiro. Só o desenho se afasta; enquanto
 * separados, o visualizador desliga o que dependeria do lugar de verdade (sombra, face do corte, medir, andar).
 */
export function ControlePisos({
  engine,
  variante = "icone",
  desabilitado,
}: {
  engine: ViewerEngine | null;
  /** "icone" = botão quadrado da barra da Compatibilização; "texto" = botão do portal. */
  variante?: "icone" | "texto";
  /** Motivo para não separar agora (ex.: marcando um pedido de revisão) — o botão fica desabilitado com ele. */
  desabilitado?: string;
}) {
  const id = useId();
  const [passo, setPasso] = useState(0);
  const [pavimentos, setPavimentos] = useState<number | null>(null);
  const [calculando, setCalculando] = useState(false);
  const pedido = useRef(0);
  const visto = useRef(0);

  // O motor junta os pisos sozinho (ao andar, medir…): a tela acompanha (só quando muda).
  useEffect(() => {
    if (!engine) return;
    return engine.onFrame(() => {
      const atual = engine.passoDosPisos;
      if (atual === visto.current) return;
      visto.current = atual;
      setPasso(atual);
    });
  }, [engine]);

  // Desabilitado no meio (ex.: começou a marcar um pedido): junta.
  useEffect(() => {
    if (desabilitado && engine?.pisosSeparados) void engine.separarPisos(0);
  }, [desabilitado, engine]);

  async function aplicar(novo: number) {
    if (!engine || (desabilitado && novo > 0)) return;
    visto.current = novo;
    setPasso(novo);
    const n = ++pedido.current;
    setCalculando(true);
    try {
      const qtd = await engine.separarPisos(novo);
      if (n === pedido.current) setPavimentos(qtd);
    } finally {
      if (n === pedido.current) setCalculando(false);
    }
  }

  const rotulo = passo > 0 ? `Pisos móveis: afastados ${metros(passo)}` : "Pisos móveis";
  const semPavimentos = pavimentos !== null && pavimentos <= 1 && passo > 0;

  return (
    <Popover>
      <PopoverTrigger
        render={
          variante === "icone" ? (
            <Button
              variant={passo > 0 ? "default" : "secondary"}
              size="icon"
              aria-label={rotulo}
              title={desabilitado ?? rotulo}
              disabled={!!desabilitado}
            />
          ) : (
            <Button size="sm" variant={passo > 0 ? "default" : "outline"} aria-label={rotulo} title={desabilitado} disabled={!!desabilitado} />
          )
        }
      >
        <UnfoldVertical className="size-4" />
        {variante === "texto" && <span className="hidden sm:inline">Pisos</span>}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 space-y-3">
        <p className="text-sm font-medium">Pisos móveis</p>
        <div className="space-y-1">
          <Label htmlFor={`${id}-passo`}>Afastamento entre pavimentos: {metros(passo)}</Label>
          <input
            id={`${id}-passo`}
            type="range"
            min={0}
            max={PASSO_MAXIMO_M}
            step={PASSO_DO_CONTROLE_M}
            value={passo}
            onChange={(e) => void aplicar(Number(e.target.value))}
            className="w-full accent-primary"
            aria-valuetext={metros(passo)}
            disabled={!!desabilitado}
            aria-describedby={`${id}-dica`}
          />
        </div>
        <Button size="sm" variant="outline" className="w-full" disabled={passo === 0} onClick={() => void aplicar(0)}>
          Juntar os pavimentos
        </Button>
        <p id={`${id}-dica`} className="text-xs text-muted-foreground" aria-live="polite">
          {calculando
            ? "Separando os pavimentos…"
            : semPavimentos
              ? "Os modelos abertos informam um pavimento só, ou nenhum (IfcBuildingStorey): nada a afastar."
              : "Cada pavimento sobe conforme a ordem dele; o mais baixo fica parado. Enquanto separados, ficam desligados a sombra, o preenchimento do corte, medir, andar e os marcadores de apontamento."}
        </p>
      </PopoverContent>
    </Popover>
  );
}
