"use client";

import { useEffect, useRef, useState } from "react";
import { MonitorX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ViewerEngine, type CaixaDeCorte, type SelecaoInfo } from "@/modules/coordenacao/viewer/engine";
import { atalhoDeVistaPermitido } from "@/modules/coordenacao/viewer/vistas";
import { comandoDeHistorico } from "@/modules/coordenacao/historico-realinhamento";
import { TECLAS_DO_ANDAR } from "@/modules/coordenacao/viewer/andar";
import {
  lerEstiloDoNavegador,
  lerFundoDoNavegador,
  lerQualidadeDoNavegador,
} from "@/components/coordenacao/qualidade-viewer";
import type { ContextoViewer } from "@/modules/coordenacao/viewer/estilo";
import type { QualidadeViewer } from "@/modules/coordenacao/viewer/qualidade";
import { ehArrasteDeArea, ehDuploClique, retanguloDe } from "@/modules/coordenacao/viewer/interacao";

/**
 * Wrapper React do ViewerEngine (three + fragments). SEMPRE importado via
 * next/dynamic com ssr:false — este módulo puxa todo o stack 3D.
 * Clique vs. órbita: só dispara seleção se o ponteiro moveu < 5px (vale também no modo andar, onde arrastar gira o olhar).
 * Duplo clique enquadra o elemento; Shift + arrastar seleciona os elementos dentro do retângulo; passar o mouse realça o
 * elemento e o giro seguinte é em volta do ponto sob o cursor.
 * Sem WebGL (aceleração de hardware desligada, acesso remoto, abas 3D demais) o motor não nasce: fica um aviso no lugar
 * do modelo e o resto da tela segue. Deixar o erro escapar do efeito derrubaria a página inteira.
 */
export default function Viewer3D({
  onReady,
  onSelecionar,
  onAndar,
  onGiro,
  onHistoricoVisibilidade,
  onQualidadeAutomatica,
  onCaixaDeCorte,
  onFalha,
  duploCliqueEnquadra = true,
  rotulo = "Visualizador 3D dos modelos",
  contexto = "coordenacao",
}: {
  onReady: (engine: ViewerEngine) => void;
  onSelecionar: (info: SelecaoInfo | null) => void;
  /** Entrou/saiu do modo andar (inclusive pelo Esc ou quando o motor sai sozinho). */
  onAndar?: (andando: boolean) => void;
  /** O giro automático começou ou parou (também quando a pessoa mexe na câmera). */
  onGiro?: (girando: boolean) => void;
  /** Mudou se há visibilidade para desfazer. */
  onHistoricoVisibilidade?: (podeDesfazer: boolean) => void;
  /** O giro travava e o motor baixou a qualidade sozinho. */
  onQualidadeAutomatica?: (qualidade: QualidadeViewer) => void;
  /** A pessoa arrastou um lado da caixa de corte na tela. */
  onCaixaDeCorte?: (caixa: CaixaDeCorte) => void;
  /** O 3D não iniciou (`true`) ou a pessoa pediu para tentar de novo (`false`). O aviso já aparece aqui dentro. */
  onFalha?: (falhou: boolean) => void;
  /** Duplo clique enquadra o elemento (desligue onde cada clique já é uma ação, como marcar um pedido). */
  duploCliqueEnquadra?: boolean;
  /** Nome acessível da área 3D (o canvas não tem texto; o foco não entra nele, então é uma imagem). */
  rotulo?: string;
  /** Tela onde o visualizador está: decide o estilo inicial (o portal abre na apresentação). Lido só ao montar. */
  contexto?: ContextoViewer;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ViewerEngine | null>(null);
  const callbacksRef = useRef({
    onReady,
    onSelecionar,
    onAndar,
    onGiro,
    onHistoricoVisibilidade,
    onQualidadeAutomatica,
    onCaixaDeCorte,
    onFalha,
  });
  callbacksRef.current = {
    onReady,
    onSelecionar,
    onAndar,
    onGiro,
    onHistoricoVisibilidade,
    onQualidadeAutomatica,
    onCaixaDeCorte,
    onFalha,
  };
  const contextoRef = useRef(contexto);
  const duploRef = useRef(duploCliqueEnquadra);
  duploRef.current = duploCliqueEnquadra;

  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    // Com a falha na tela não há container; "Tentar de novo" monta outro e este efeito roda outra vez.
    const container = containerRef.current;
    if (!container) return;

    let engine: ViewerEngine;
    try {
      engine = new ViewerEngine(container, {
        onSelecionar: (info) => callbacksRef.current.onSelecionar(info),
        onAndar: (andando) => callbacksRef.current.onAndar?.(andando),
        onGiro: (girando) => callbacksRef.current.onGiro?.(girando),
        onHistoricoVisibilidade: (pode) => callbacksRef.current.onHistoricoVisibilidade?.(pode),
        onQualidadeAutomatica: (q) => callbacksRef.current.onQualidadeAutomatica?.(q),
        onCaixaDeCorte: (c) => callbacksRef.current.onCaixaDeCorte?.(c),
        qualidade: lerQualidadeDoNavegador(),
        fundo: lerFundoDoNavegador(),
        estilo: lerEstiloDoNavegador(contextoRef.current),
      });
    } catch (err) {
      console.error("[viewer 3D] o motor não iniciou:", err);
      setFalhou(true);
      callbacksRef.current.onFalha?.(true);
      return;
    }
    engineRef.current = engine;
    callbacksRef.current.onReady(engine);

    let inicio: { x: number; y: number } | null = null;
    // Shift + arrastar: retângulo de seleção (a câmera fica parada enquanto isso).
    let area: { x: number; y: number } | null = null;
    const retangulo = document.createElement("div");
    retangulo.setAttribute("aria-hidden", "true");
    retangulo.className = "pointer-events-none absolute hidden border border-primary bg-primary/10";
    container.appendChild(retangulo);
    const desenharRetangulo = (x: number, y: number) => {
      if (!area) return;
      const caixa = container.getBoundingClientRect();
      const r = retanguloDe(area, { x, y });
      Object.assign(retangulo.style, {
        left: `${r.x0 - caixa.left}px`,
        top: `${r.y0 - caixa.top}px`,
        width: `${r.x1 - r.x0}px`,
        height: `${r.y1 - r.y0}px`,
      });
      retangulo.classList.remove("hidden");
    };
    let ultimoClique: { t: number; x: number; y: number } | null = null;
    const ferramentaAtiva = () => engine.andando || engine.medindo || engine.realinhamentoAtivo;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      inicio = { x: e.clientX, y: e.clientY };
      if (e.shiftKey && !ferramentaAtiva()) {
        area = { x: e.clientX, y: e.clientY };
        engine.cameraLivre = false;
        // O soltar chega aqui mesmo fora do visualizador (senão a câmera ficaria travada).
        container.setPointerCapture(e.pointerId);
        return;
      }
      if (e.pointerType === "mouse") engine.aoApertarParaGirar(e.clientX, e.clientY);
    };
    const onUp = (e: PointerEvent) => {
      if (e.button !== 0 || !inicio) return;
      const moveu = Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y);
      inicio = null;
      if (area) {
        const r = retanguloDe(area, { x: e.clientX, y: e.clientY });
        area = null;
        retangulo.classList.add("hidden");
        engine.cameraLivre = true;
        if (ehArrasteDeArea(r)) {
          void engine.selecionarArea(r, e.ctrlKey || e.metaKey);
          return;
        }
      }
      if (moveu >= 5) return;
      // Clique numa letra do indicador de eixos leva à vista daquele lado.
      const vistaEixo = engine.vistaNoIndicador(e.clientX, e.clientY);
      if (vistaEixo) {
        void engine.irParaVista(vistaEixo);
        return;
      }
      // "Mover por pontos" do realinhamento e medição: o clique marca um ponto em vez
      // de selecionar um elemento.
      if (engine.pegandoPontoRealinhamento) void engine.registrarPontoRealinhamento(e.clientX, e.clientY);
      else if (engine.medindo) void engine.registrarPontoMedicao(e.clientX, e.clientY);
      else {
        const agora = { t: performance.now(), x: e.clientX, y: e.clientY };
        const duplo = duploRef.current && !engine.andando && !e.shiftKey && ehDuploClique(ultimoClique, agora);
        ultimoClique = duplo ? null : agora;
        // Duplo clique: o elemento fica selecionado e enquadrado.
        if (duplo) void engine.selecionarEm(e.clientX, e.clientY, false).then((info) => info && engine.enquadrarSelecao());
        else void engine.selecionarEm(e.clientX, e.clientY, e.shiftKey);
      }
    };
    const onMove = (e: PointerEvent) => {
      if (area) {
        desenharRetangulo(e.clientX, e.clientY);
        return;
      }
      // Indicador visual de snap (vértice/aresta) — só custa o raycast em modo medição;
      // durante o arraste de realinhamento o próprio engine já cuida disso.
      if (engine.medindo) void engine.atualizarSnapHover(e.clientX, e.clientY);
      // Mouse solto sobre o modelo: realce do elemento e ponto do próximo giro.
      else if (e.pointerType === "mouse" && e.buttons === 0) engine.aoMoverCursor(e.clientX, e.clientY);
    };
    const onLeave = () => {
      engine.ocultarSnapHover();
      engine.aoSairCursor();
    };
    // Ponteiro cancelado no meio da área (alt+tab, toque interrompido): solta a câmera e some o retângulo.
    const onCancel = () => {
      if (!area) return;
      area = null;
      retangulo.classList.add("hidden");
      engine.cameraLivre = true;
    };
    // Teclado do visualizador, sempre fora de campos de digitação: no modo andar, W/A/S/D,
    // setas, Q/E, PageUp/PageDown e Shift andam e Esc sai (essas teclas são do andar enquanto
    // ele está ativo); no realinhamento, Ctrl+Z/Ctrl+Shift+Z desfazem/refazem e setas,
    // PageUp/PageDown e Q/E movem a prévia; teclas 1–7 vão para as vistas padrão.
    const teclasAndar = new Set<string>();
    const soltarTeclasAndar = () => {
      if (teclasAndar.size === 0) return;
      teclasAndar.clear();
      engine.definirTeclasAndar(teclasAndar);
    };
    const onKey = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      const alvoEditavel =
        !!alvo && (alvo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName) || !!alvo.closest("[role=dialog]"));
      if (!engine.andando) teclasAndar.clear();
      else if (!alvoEditavel && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === "Escape") {
          e.preventDefault();
          soltarTeclasAndar();
          void engine.sairAndar();
          return;
        }
        if (TECLAS_DO_ANDAR.has(e.code)) {
          e.preventDefault();
          teclasAndar.add(e.code);
          engine.definirTeclasAndar(teclasAndar);
          return;
        }
      }
      if (engine.realinhamentoAtivo && !alvoEditavel) {
        const comando = comandoDeHistorico(e);
        if (comando) {
          e.preventDefault();
          engine.desfazerRealinhamento(comando);
          return;
        }
        if (engine.moverRealinhamentoPeloTeclado(e)) {
          e.preventDefault();
          return;
        }
      }
      const vista = atalhoDeVistaPermitido({
        key: e.key,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        alvoEditavel,
      });
      if (!vista) return;
      e.preventDefault();
      void engine.irParaVista(vista);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (teclasAndar.delete(e.code)) engine.definirTeclasAndar(teclasAndar);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    // Janela sem foco não recebe o keyup: solta tudo para o andar não seguir sozinho.
    window.addEventListener("blur", soltarTeclasAndar);
    container.addEventListener("pointerdown", onDown);
    container.addEventListener("pointerup", onUp);
    container.addEventListener("pointermove", onMove);
    container.addEventListener("pointerleave", onLeave);
    container.addEventListener("pointercancel", onCancel);

    return () => {
      container.removeEventListener("pointerdown", onDown);
      container.removeEventListener("pointerup", onUp);
      container.removeEventListener("pointermove", onMove);
      container.removeEventListener("pointerleave", onLeave);
      container.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", soltarTeclasAndar);
      retangulo.remove();
      engineRef.current = null;
      void engine.dispose();
    };
  }, [falhou]);

  if (falhou) {
    // z-[5]: por cima dos avisos que a tela põe sobre o modelo ("Carregando…"), por baixo da barra de ferramentas (z-10).
    return (
      <div role="alert" className="relative z-[5] flex size-full overflow-y-auto bg-background p-4">
        <EmptyState
          icon={MonitorX}
          title="Não foi possível iniciar o 3D neste navegador"
          description="Ative a aceleração de hardware nas configurações do navegador, feche outras abas com modelos 3D e tente de novo. Se continuar, use outro navegador ou computador."
          className="m-auto max-w-md"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFalhou(false);
                onFalha?.(false);
              }}
            >
              Tentar de novo
            </Button>
          }
        />
      </div>
    );
  }

  return <div ref={containerRef} role="img" aria-label={rotulo} className="relative size-full" />;
}
