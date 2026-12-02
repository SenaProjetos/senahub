"use client";

import { useRef } from "react";
import { LARGURA_MAXIMA, LARGURA_MINIMA, PASSO_TECLADO } from "@/modules/planejamento/gantt-larguras";

/**
 * Alça de largura na borda direita de um cabeçalho de coluna (reunião de 29/09/2026): arrastar, ou setas no teclado;
 * duplo clique volta ao padrão. O cabeçalho precisa de `position: relative`.
 *
 * `onMudar` recebe a largura nova a cada movimento (quem chama encaixa nos limites e guarda); `onSoltar` é a hora de
 * gravar a preferência — ao soltar o arrasto, depois do duplo clique e de cada tecla.
 */
export function AlcaLarguraColuna({
  rotulo,
  largura,
  padrao,
  onMudar,
  onSoltar,
}: {
  rotulo: string;
  largura: number;
  padrao: number;
  onMudar: (px: number) => void;
  onSoltar: () => void;
}) {
  const arrasto = useRef<{ x0: number; w0: number } | null>(null);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`Largura da coluna ${rotulo}`}
      aria-valuenow={largura}
      aria-valuemin={LARGURA_MINIMA}
      aria-valuemax={LARGURA_MAXIMA}
      tabIndex={0}
      title="Arraste para mudar a largura · duplo clique volta ao padrão"
      className="absolute inset-y-0 right-0 z-10 w-1.5 cursor-col-resize touch-none hover:bg-primary/50 focus-visible:bg-primary/60 focus-visible:outline-none active:bg-primary pointer-coarse:w-3"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        arrasto.current = { x0: e.clientX, w0: largura };
      }}
      onPointerMove={(e) => {
        const a = arrasto.current;
        if (a) onMudar(a.w0 + e.clientX - a.x0);
      }}
      onPointerUp={() => {
        if (arrasto.current) onSoltar();
        arrasto.current = null;
      }}
      onPointerCancel={() => {
        arrasto.current = null;
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onMudar(padrao);
        onSoltar();
      }}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        onMudar(largura + (e.key === "ArrowRight" ? PASSO_TECLADO : -PASSO_TECLADO));
        onSoltar();
      }}
    />
  );
}
