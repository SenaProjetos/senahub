"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CHAVE_QUALIDADE_VIEWER,
  ehQualidadeViewer,
  qualidadeInicial,
  QUALIDADES_VIEWER,
  type QualidadeViewer,
} from "@/modules/coordenacao/viewer/qualidade";
import type { ViewerEngine } from "@/modules/coordenacao/viewer/engine";
import {
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";

/** A escolha guardada neste navegador ou, sem ela, o nível do aparelho. Só no navegador (lê `navigator`). */
export function lerQualidadeDoNavegador(): QualidadeViewer {
  let salva: string | null = null;
  try {
    salva = window.localStorage.getItem(CHAVE_QUALIDADE_VIEWER);
  } catch {
    // Armazenamento bloqueado (modo privado): fica o nível do aparelho.
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  return qualidadeInicial(salva, { memoriaGb: nav.deviceMemory, nucleos: nav.hardwareConcurrency });
}

function guardarQualidade(qualidade: QualidadeViewer): void {
  try {
    window.localStorage.setItem(CHAVE_QUALIDADE_VIEWER, qualidade);
  } catch {
    // Sem armazenamento a escolha vale só até fechar a tela.
  }
}

/** Nível atual do visualizador e a troca (aplica no motor e guarda neste navegador). Null até o motor existir. */
export function useQualidadeDoViewer(engine: ViewerEngine | null) {
  const [qualidade, setQualidade] = useState<QualidadeViewer | null>(null);
  useEffect(() => {
    setQualidade(engine?.qualidade ?? null);
  }, [engine]);
  const mudar = useCallback(
    (nova: QualidadeViewer) => {
      if (!engine) return;
      engine.definirQualidade(nova);
      guardarQualidade(nova);
      setQualidade(nova);
    },
    [engine],
  );
  return [qualidade, mudar] as const;
}

/** Os níveis como opções de rádio, para dentro de um `DropdownMenuContent`. */
export function ItensQualidade({
  qualidade,
  onQualidade,
}: {
  qualidade: QualidadeViewer;
  onQualidade: (qualidade: QualidadeViewer) => void;
}) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>Qualidade da imagem</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={qualidade}
        onValueChange={(valor: unknown) => {
          if (ehQualidadeViewer(valor)) onQualidade(valor);
        }}
      >
        {QUALIDADES_VIEWER.map((q) => (
          // Escolheu, fecha: a imagem muda na hora e o menu cobriria o modelo.
          <DropdownMenuRadioItem key={q.id} value={q.id} closeOnClick className="items-start">
            <span className="flex flex-col">
              <span>{q.rotulo}</span>
              <span className="text-xs text-muted-foreground">{q.descricao}</span>
            </span>
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  );
}
