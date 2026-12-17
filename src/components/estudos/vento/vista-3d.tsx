"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Download, Info, Loader2, Move3d } from "lucide-react";
import { toast } from "sonner";

import { fmtTela } from "@/components/ferramentas/tabela-cargas";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ViewerEngine } from "@/modules/coordenacao/viewer/engine";
import { sobreposicaoVento, type GeometriaDaSobreposicao } from "@/modules/coordenacao/viewer/vento-sobreposicao";
import type { EntradaEdificio, ResultadoEdificio } from "@/modules/ferramentas/calc/vento/edificio";
import type { Direcao } from "@/modules/ferramentas/calc/vento/tipos";
import type { ModeloDaVista } from "@/modules/estudos/vento/vista-3d";

// O stack 3D (three + @thatopen/fragments) só baixa no navegador, ao abrir a aba 3D: nunca no pacote inicial do estudo.
const Viewer3D = dynamic(() => import("@/components/coordenacao/viewer-3d"), {
  ssr: false,
  loading: () => <Skeleton className="size-full" />,
});

/** Foco que não é modelo nenhum: `destacarModelo` deixa todos no fantasma de sempre. */
const FOCO_FANTASMA = "__estudo-vento__";
const LARGURA_IMAGEM = 1920;
const FALHA_AO_ABRIR = "Não foi possível abrir o modelo no visualizador: a vista mostra só as caixas e as setas.";
const FALHA_IMAGEM = "A placa de vídeo não conseguiu gerar a imagem. Tente de novo com a janela menor.";

/**
 * Vista 3D do estudo de vento (só no estudo; a memória usa a elevação 2D): o modelo IFC do estudo em fantasma, as
 * faixas em caixas translúcidas, uma seta por laje na direção escolhida, eixos U/V, Norte e a rosa das 4 direções. Abre
 * de lado, perpendicular ao vento. Sem `.frag` (ou sem acesso ao visualizador), só a sobreposição, com o `aviso`.
 */
export function VistaVento3D({
  entrada,
  resultado,
  direcao,
  geometria,
  modelos,
  aviso,
}: {
  entrada: EntradaEdificio;
  resultado: ResultadoEdificio;
  direcao: Direcao;
  geometria: GeometriaDaSobreposicao;
  modelos: ModeloDaVista[];
  aviso: string | null;
}) {
  const [engine, setEngine] = useState<ViewerEngine | null>(null);
  const [abertos, setAbertos] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const [baixando, setBaixando] = useState(false);
  /** A câmera anda para a vista de lado: a imagem baixada no meio do caminho sairia torta. */
  const [movendo, setMovendo] = useState(false);
  const sobreposicao = useMemo(() => sobreposicaoVento(entrada, resultado, direcao, geometria), [entrada, resultado, direcao, geometria]);
  /** Direção para a qual a câmera já foi posta: mudar o Ca redesenha sem mexer na câmera; mudar a direção vira de lado. */
  const olhouPara = useRef<Direcao | null>(null);
  const chaveModelos = modelos.map((m) => m.modeloId).join("|");

  // Abre os modelos uma vez, um de cada vez (a estrutura primeiro), e põe todos em fantasma.
  useEffect(() => {
    if (!engine) return;
    let vivo = true;
    void (async () => {
      for (const m of modelos) {
        try {
          await engine.carregarModelo(m.modeloId, m.url);
        } catch (e) {
          console.error("[estudo de vento] modelo 3D não abriu:", e);
          if (vivo) setFalhou(true);
        }
      }
      if (!vivo) return;
      if (engine.modelosCarregados.length > 0) await engine.destacarModelo(FOCO_FANTASMA).catch(() => undefined);
      if (vivo) setAbertos(true);
    })();
    return () => {
      vivo = false;
    };
    // `modelos` muda de identidade a cada render do pai; a lista é a mesma enquanto a chave é a mesma.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, chaveModelos]);

  // A sobreposição só depois de abrir os modelos: o referencial da cena é o do primeiro modelo aberto.
  useEffect(() => {
    if (!engine || !abertos) return;
    engine.desenharSobreposicaoVento(sobreposicao);
    if (olhouPara.current !== direcao) {
      const primeira = olhouPara.current === null;
      olhouPara.current = direcao;
      void olharDeLado(engine, !primeira);
    }
  }, [engine, abertos, sobreposicao, direcao]);

  async function olharDeLado(e: ViewerEngine, animar = true) {
    setMovendo(true);
    try {
      await e.olharSobreposicaoVento(animar);
    } finally {
      setMovendo(false);
    }
  }

  async function baixarImagem() {
    if (!engine) return;
    setBaixando(true);
    try {
      const blob = await engine.imagemEmAlta(LARGURA_IMAGEM).catch((e: unknown) => {
        console.error("[estudo de vento] imagem 3D falhou:", e);
        return null;
      });
      if (!blob) return void toast.error(FALHA_IMAGEM);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `vento-${direcao}-graus-3d.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } finally {
      setBaixando(false);
    }
  }

  const linhas = resultado.porDirecao[direcao];
  const fMax = linhas && linhas.length > 0 ? Math.max(...linhas.map((l) => l.forca)) : null;
  const frase = falhou ? FALHA_AO_ABRIR : aviso;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="outline" disabled={!abertos} onClick={() => engine && void olharDeLado(engine)}>
          <Move3d aria-hidden className="mr-1.5 size-4" />
          Vista de lado
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={!abertos || baixando || movendo} onClick={() => void baixarImagem()}>
          {baixando ? <Loader2 aria-hidden className="mr-1.5 size-4 animate-spin" /> : <Download aria-hidden className="mr-1.5 size-4" />}
          Baixar imagem
        </Button>
        {!abertos && modelos.length > 0 && (
          <span role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 aria-hidden className="size-3.5 animate-spin" />
            Abrindo o modelo…
          </span>
        )}
      </div>
      {frase && (
        <p role="status" className="flex items-start gap-1.5 rounded-md border border-warning/40 bg-warning/5 px-3 py-2 text-sm">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-warning-text" />
          {frase}
        </p>
      )}
      <div className="h-[60svh] min-h-80 w-full overflow-hidden rounded-md border">
        <Viewer3D onReady={setEngine} onSelecionar={() => undefined} rotulo={`Vista 3D do estudo de vento a ${direcao}°`} />
      </div>
      <p className="text-xs text-muted-foreground">
        Caixas: as faixas do estudo.{" "}
        {fMax === null ? (
          <>Sem setas: esta direção ainda não tem a tabela de forças.</>
        ) : (
          <>
            Setas: a força por laje a {direcao}°, apontando para dentro, com a ponta na face de barlavento (a maior,{" "}
            <span className="font-mono tabular-nums">{fmtTela(fMax, 1)} kN</span>, mede 30% da maior dimensão do prédio).
          </>
        )}{" "}
        U e V: os eixos do estudo; N: o norte verdadeiro. A vista 3D não entra na memória.
      </p>
    </div>
  );
}
