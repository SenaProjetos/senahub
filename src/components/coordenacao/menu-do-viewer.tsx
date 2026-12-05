"use client";

import { useRef, useState } from "react";
import type { ViewerEngine } from "@/modules/coordenacao/viewer/engine";
import { itensDoMenuDoViewer, type AcaoDoViewer } from "@/modules/coordenacao/viewer/interacao";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import { AcoesMenuItens } from "@/components/ui/acoes-menu";

/**
 * Botão direito sobre o visualizador 3D (ADR-0002): com algo selecionado — ou com um elemento embaixo do cursor, que
 * passa a ser a seleção —, abre o menu de Isolar, Ocultar, Enquadrar, Propriedades, Novo apontamento e afins. Botão
 * direito ARRASTADO continua movendo a câmera (sem menu); toque longo não abre (no toque o arraste é da câmera). Toda
 * ação daqui também está na barra (regra 2 da ADR).
 */
export function MenuDoViewer({
  engine,
  podeApontar,
  podeDesfazerVisibilidade,
  onAcao,
  children,
}: {
  engine: ViewerEngine | null;
  podeApontar: boolean;
  podeDesfazerVisibilidade: boolean;
  onAcao: (acao: AcaoDoViewer) => void;
  children: React.ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  const [temSelecao, setTemSelecao] = useState(false);
  const direito = useRef<{ x: number; y: number; arrastou: boolean; solto: boolean; pedido: boolean } | null>(null);

  async function abrir() {
    const d = direito.current;
    if (!engine || !d || d.arrastou) return;
    // No Mac o pedido do menu chega ao APERTAR: espera soltar para saber se foi arraste (que é câmera, sem menu).
    if (!d.solto) {
      d.pedido = true;
      return;
    }
    // Botão direito num elemento fora da seleção: ele vira a seleção (como no Navisworks).
    if (!engine.temSelecao) await engine.selecionarEm(d.x, d.y, false);
    if (!engine.temSelecao || d.arrastou || direito.current !== d) return;
    setTemSelecao(true);
    setAberto(true);
  }

  return (
    <ContextMenu
      open={aberto}
      onOpenChange={(abrirMenu: boolean) => {
        if (!abrirMenu) setAberto(false);
        else void abrir();
      }}
    >
      <ContextMenuTrigger
        className="size-full"
        onPointerDown={(e) => {
          direito.current =
            e.button === 2 && e.pointerType === "mouse"
              ? { x: e.clientX, y: e.clientY, arrastou: false, solto: false, pedido: false }
              : null;
        }}
        onPointerUp={(e) => {
          const d = direito.current;
          if (e.button !== 2 || !d) return;
          d.solto = true;
          if (d.pedido && !d.arrastou) void abrir();
        }}
        onPointerMove={(e) => {
          const d = direito.current;
          if (d && (e.buttons & 2) !== 0 && Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 5) d.arrastou = true;
        }}
      >
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent>
        <AcoesMenuItens
          itens={itensDoMenuDoViewer({ temSelecao, podeApontar, podeDesfazerVisibilidade })}
          onSelect={(item) => {
            setAberto(false);
            onAcao(item.id as AcaoDoViewer);
          }}
        />
      </ContextMenuContent>
    </ContextMenu>
  );
}
