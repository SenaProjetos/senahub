"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CHAVE_QUALIDADE_VIEWER,
  ehQualidadeViewer,
  qualidadeInicial,
  QUALIDADES_VIEWER,
  type QualidadeViewer,
} from "@/modules/coordenacao/viewer/qualidade";
import {
  CHAVE_FUNDO_VIEWER,
  ehFundoViewer,
  fundoInicial,
  FUNDOS_VIEWER,
  type FundoViewer,
} from "@/modules/coordenacao/viewer/aparencia";
import {
  chaveDoEstilo,
  ehEstiloViewer,
  ESTILOS_VIEWER,
  estiloInicial,
  type ContextoViewer,
  type EstiloViewer,
} from "@/modules/coordenacao/viewer/estilo";
import type { ViewerEngine } from "@/modules/coordenacao/viewer/engine";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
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

/** O fundo guardado neste navegador ou, sem ele, o céu. Só no navegador. */
export function lerFundoDoNavegador(): FundoViewer {
  try {
    return fundoInicial(window.localStorage.getItem(CHAVE_FUNDO_VIEWER));
  } catch {
    return fundoInicial(null);
  }
}

/** Fundo atual da cena e a troca (aplica no motor e guarda neste navegador). Null até o motor existir. */
export function useFundoDoViewer(engine: ViewerEngine | null) {
  const [fundo, setFundo] = useState<FundoViewer | null>(null);
  useEffect(() => {
    setFundo(engine?.fundo ?? null);
  }, [engine]);
  const mudar = useCallback(
    (novo: FundoViewer) => {
      if (!engine) return;
      engine.definirFundo(novo);
      try {
        window.localStorage.setItem(CHAVE_FUNDO_VIEWER, novo);
      } catch {
        // Sem armazenamento a escolha vale só até fechar a tela.
      }
      setFundo(novo);
    },
    [engine],
  );
  return [fundo, mudar] as const;
}

/** Os fundos como opções de rádio, para dentro de um `DropdownMenuContent`. */
export function ItensFundo({ fundo, onFundo }: { fundo: FundoViewer; onFundo: (fundo: FundoViewer) => void }) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>Fundo</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={fundo}
        onValueChange={(valor: unknown) => {
          if (ehFundoViewer(valor)) onFundo(valor);
        }}
      >
        {FUNDOS_VIEWER.map((f) => (
          <DropdownMenuRadioItem key={f.id} value={f.id} closeOnClick className="items-start">
            <span className="flex flex-col">
              <span>{f.rotulo}</span>
              <span className="text-xs text-muted-foreground">{f.descricao}</span>
            </span>
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  );
}

/** O estilo guardado neste navegador para esta tela ou, sem ele, o padrão da tela. Só no navegador. */
export function lerEstiloDoNavegador(contexto: ContextoViewer): EstiloViewer {
  try {
    return estiloInicial(window.localStorage.getItem(chaveDoEstilo(contexto)), contexto);
  } catch {
    return estiloInicial(null, contexto);
  }
}

/** Estilo atual (cores do projeto × apresentação) e a troca, guardada para esta tela. Null até o motor existir. */
export function useEstiloDoViewer(engine: ViewerEngine | null, contexto: ContextoViewer) {
  const [estilo, setEstilo] = useState<EstiloViewer | null>(null);
  useEffect(() => {
    setEstilo(engine?.estilo ?? null);
  }, [engine]);
  const mudar = useCallback(
    (novo: EstiloViewer) => {
      if (!engine) return;
      engine.definirEstilo(novo);
      try {
        window.localStorage.setItem(chaveDoEstilo(contexto), novo);
      } catch {
        // Sem armazenamento a escolha vale só até fechar a tela.
      }
      setEstilo(novo);
    },
    [engine, contexto],
  );
  return [estilo, mudar] as const;
}

/** Os estilos como opções de rádio, para dentro de um `DropdownMenuContent`. */
export function ItensEstilo({ estilo, onEstilo }: { estilo: EstiloViewer; onEstilo: (estilo: EstiloViewer) => void }) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>Estilo</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={estilo}
        onValueChange={(valor: unknown) => {
          if (ehEstiloViewer(valor)) onEstilo(valor);
        }}
      >
        {ESTILOS_VIEWER.map((e) => (
          <DropdownMenuRadioItem key={e.id} value={e.id} closeOnClick className="items-start">
            <span className="flex flex-col">
              <span>{e.rotulo}</span>
              <span className="text-xs text-muted-foreground">{e.descricao}</span>
            </span>
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  );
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
  /** O motor baixou a qualidade sozinho (o giro travava): a tela acompanha e avisa; a escolha guardada não muda. */
  const aoBaixarSozinho = useCallback((nova: QualidadeViewer) => {
    setQualidade(nova);
    const rotulo = QUALIDADES_VIEWER.find((q) => q.id === nova)?.rotulo ?? nova;
    toast.info(`O 3D estava travando: a qualidade passou para ${rotulo}. Dá para voltar em Aparência.`);
  }, []);
  return [qualidade, mudar, aoBaixarSozinho] as const;
}

/** Larguras da imagem baixada (px): Full HD e 4K. */
export const LARGURAS_IMAGEM = [
  { largura: 1920, rotulo: "Baixar imagem Full HD (1920 px)" },
  { largura: 3840, rotulo: "Baixar imagem 4K (3840 px)" },
] as const;

/** Desenha o quadro na largura pedida e baixa como PNG. Devolve false se a placa não conseguiu. */
export async function baixarImagemDoViewer(engine: ViewerEngine, largura: number): Promise<boolean> {
  let blob: Blob | null = null;
  try {
    blob = await engine.imagemEmAlta(largura);
  } catch (e) {
    // Placa sem memória para o tamanho pedido: quem chama avisa e sugere a resolução menor.
    console.error("[viewer] imagem em alta resolução falhou:", e);
  }
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const hoje = new Date();
  const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
  a.download = `modelo-3d-${dia}-${largura}px.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

/** Itens "Baixar imagem" (Full HD e 4K), para dentro de um `DropdownMenuContent`. */
export function ItensImagem({ onBaixar }: { onBaixar: (largura: number) => void }) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>Imagem</DropdownMenuLabel>
      {LARGURAS_IMAGEM.map((l) => (
        <DropdownMenuItem key={l.largura} onClick={() => onBaixar(l.largura)}>
          {l.rotulo}
        </DropdownMenuItem>
      ))}
    </DropdownMenuGroup>
  );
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
