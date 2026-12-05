"use client";

import { useCallback, useEffect, useState } from "react";
import type { ViewerEngine } from "@/modules/coordenacao/viewer/engine";
import type { ProjecaoViewer } from "@/modules/coordenacao/viewer/projecao";

/** Por que a vista ortogonal não está disponível agora (mesma frase no botão desabilitado). */
export const MOTIVO_ORTOGONAL_ANDANDO = "Saia do modo andar para usar a vista ortogonal.";

/**
 * Projeção atual do visualizador e a troca. Não fica guardada: toda abertura começa na perspectiva. Entrar no modo
 * andar volta o motor à perspectiva sozinho; `andando` faz a tela reler.
 */
export function useProjecaoDoViewer(engine: ViewerEngine | null, andando: boolean) {
  const [projecao, setProjecao] = useState<ProjecaoViewer>("perspectiva");
  useEffect(() => {
    setProjecao(engine?.projecao ?? "perspectiva");
  }, [engine, andando]);
  const alternar = useCallback(() => {
    if (!engine) return;
    engine.definirProjecao(engine.projecao === "ortogonal" ? "perspectiva" : "ortogonal");
    setProjecao(engine.projecao);
  }, [engine]);
  return [projecao, alternar] as const;
}
