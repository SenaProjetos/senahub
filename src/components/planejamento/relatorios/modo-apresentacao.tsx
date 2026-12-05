"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PortalContainerProvider } from "@/components/ui/portal-container";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";

/**
 * Modo apresentação (spec §5.10): o Painel em tela cheia, sem menu e sem filtros, para a reunião. Esc (do navegador) sai.
 * Em tela cheia só o elemento e seus descendentes aparecem, então as janelas (detalhe, seletores) se penduram nele
 * pelo `PortalContainerProvider` — senão abririam invisíveis atrás (gotcha do CLAUDE.md). O `Toaster` daqui espelha os
 * avisos do global, que mora no body (mesmo jeito do visualizador de prancha).
 */
export function ModoApresentacao({ disponivel, titulo, children }: { disponivel: boolean; titulo: string; children: React.ReactNode }) {
  const raizRef = useRef<HTMLDivElement>(null);
  const [el, setEl] = useState<HTMLElement | null>(null);
  // Navegador sem tela cheia (iPhone, iframe sem permissão): o botão não aparece. Lido depois de montar, para o HTML do
  // servidor e o primeiro render do navegador baterem.
  const [suportado, setSuportado] = useState(false);
  useEffect(() => setSuportado(document.fullscreenEnabled === true), []);

  // `fullscreenchange` mantém o estado certo quando a pessoa sai pelo Esc do navegador.
  useEffect(() => {
    const aoTrocar = () => setEl(document.fullscreenElement === raizRef.current ? raizRef.current : null);
    document.addEventListener("fullscreenchange", aoTrocar);
    return () => document.removeEventListener("fullscreenchange", aoTrocar);
  }, []);

  const alternar = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await raizRef.current?.requestFullscreen();
    } catch {
      // Navegador recusou (permissão, iframe): a página segue como estava.
    }
  }, []);

  const emTelaCheia = el !== null;

  return (
    <div ref={raizRef} className={cn("relative", emTelaCheia && "overflow-auto bg-background p-6")}>
      {((disponivel && suportado) || emTelaCheia) && (
        <div className="mb-2 flex items-center justify-between gap-2">
          {emTelaCheia ? <h2 className="text-lg font-semibold">{titulo}</h2> : <span />}
          <Button size="sm" variant="outline" onClick={alternar}>
            {emTelaCheia ? <Minimize2 className="size-3.5" aria-hidden /> : <Maximize2 className="size-3.5" aria-hidden />}
            {emTelaCheia ? "Sair da apresentação" : "Apresentar"}
          </Button>
        </div>
      )}
      <PortalContainerProvider container={el}>
        {emTelaCheia && <Toaster position="top-right" richColors />}
        {children}
      </PortalContainerProvider>
    </div>
  );
}
