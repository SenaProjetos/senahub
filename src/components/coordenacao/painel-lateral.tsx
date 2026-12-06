"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pin, PinOff, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MOTIVO_PAINEL, PAINEIS, type PainelId } from "@/components/coordenacao/viewer-toolbar";
import {
  CHAVE_PREFERENCIAS_PAINEL,
  gravarPreferencias,
  lerPreferencias,
  LARGURA_MAXIMA_PAINEL,
  LARGURA_MINIMA_PAINEL,
  limitarLargura,
  PASSO_LARGURA_PAINEL,
  PREFERENCIAS_PADRAO,
  type PreferenciasPainel,
} from "@/modules/coordenacao/painel-lateral";

/**
 * Painel lateral do visualizador, no jeito do Navisworks: um trilho de abas verticais à esquerda e o painel aberto ao
 * lado do modelo. Fixado, o painel empurra o modelo; solto, ele flutua por cima e fecha ao clicar no modelo. A largura
 * se ajusta pela alça da direita (ou pelas setas, com a alça em foco). Só no computador — no celular quem desenha o
 * painel é a gaveta da tela, e este componente só devolve a área do modelo.
 */
export function PainelLateral({
  habilitado,
  painelAtivo,
  onPainel,
  desabilitado,
  badges,
  conteudo,
  children,
}: {
  /** false no celular: nada de trilho nem painel. */
  habilitado: boolean;
  painelAtivo: PainelId | null;
  onPainel: (id: PainelId | null) => void;
  desabilitado?: Partial<Record<PainelId, boolean>>;
  badges?: Partial<Record<PainelId, number>>;
  /** O que vai dentro do painel aberto. */
  conteudo: React.ReactNode;
  /** A área do modelo (canvas, barra, avisos). */
  children: React.ReactNode;
}) {
  const quadroRef = useRef<HTMLDivElement>(null);
  const [prefs, setPrefs] = useState<PreferenciasPainel>(PREFERENCIAS_PADRAO);

  // Lido depois de montar: no servidor não há localStorage, e o padrão não pode divergir da hidratação.
  useEffect(() => {
    try {
      setPrefs(lerPreferencias(window.localStorage.getItem(CHAVE_PREFERENCIAS_PAINEL)));
    } catch {
      // Navegador sem localStorage: fica o padrão.
    }
  }, []);

  const guardar = useCallback((p: PreferenciasPainel) => {
    setPrefs(p);
    try {
      window.localStorage.setItem(CHAVE_PREFERENCIAS_PAINEL, gravarPreferencias(p));
    } catch {
      // Sem onde guardar: vale só nesta visita.
    }
  }, []);

  const aberto = habilitado && painelAtivo !== null;
  const info = PAINEIS.find((p) => p.id === painelAtivo);
  // Largura do quadro todo (trilho + painel + modelo): o painel nunca come o modelo inteiro.
  const [larguraQuadro, setLarguraQuadro] = useState<number | undefined>(undefined);
  useEffect(() => {
    const el = quadroRef.current;
    if (!el) return;
    const obs = new ResizeObserver(() => setLarguraQuadro(el.clientWidth));
    obs.observe(el);
    return () => obs.disconnect();
  }, [habilitado]);
  const largura = limitarLargura(prefs.largura, larguraQuadro);

  // Arrasto da alça: a largura muda ao vivo e só é guardada ao soltar.
  const arrasto = useRef<{ x: number; largura: number } | null>(null);
  const [larguraArrastando, setLarguraArrastando] = useState<number | null>(null);
  const larguraVista = larguraArrastando ?? largura;

  function iniciarArrasto(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    arrasto.current = { x: e.clientX, largura: larguraVista };
  }
  function moverArrasto(e: React.PointerEvent<HTMLDivElement>) {
    if (!arrasto.current) return;
    setLarguraArrastando(limitarLargura(arrasto.current.largura + e.clientX - arrasto.current.x, larguraQuadro));
  }
  function soltarArrasto() {
    if (!arrasto.current) return;
    arrasto.current = null;
    if (larguraArrastando !== null) guardar({ ...prefs, largura: larguraArrastando });
    setLarguraArrastando(null);
  }
  function tecladoAlca(e: React.KeyboardEvent<HTMLDivElement>) {
    const alvo =
      e.key === "ArrowRight"
        ? largura + PASSO_LARGURA_PAINEL
        : e.key === "ArrowLeft"
          ? largura - PASSO_LARGURA_PAINEL
          : e.key === "Home"
            ? LARGURA_MINIMA_PAINEL
            : e.key === "End"
              ? LARGURA_MAXIMA_PAINEL
              : null;
    if (alvo === null) return;
    e.preventDefault();
    guardar({ ...prefs, largura: limitarLargura(alvo, larguraQuadro) });
  }

  // Solto, o painel fecha com Esc.
  useEffect(() => {
    if (!aberto || prefs.fixado) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) onPainel(null);
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto, prefs.fixado, onPainel]);

  if (!habilitado) return <div className="relative h-full min-w-0 flex-1">{children}</div>;

  const painel = aberto && info && (
    <aside
      aria-label={info.titulo}
      data-painel-lateral
      style={{ width: larguraVista }}
      className={cn(
        "flex h-full min-h-0 shrink-0 flex-col border-r bg-background",
        // Solto, flutua por cima do modelo, encostado no trilho (w-9). Fica no mesmo lugar da árvore nos dois modos: fixar e
        // soltar não remonta o painel (a aba aberta, o conflito escolhido e o realce continuam).
        prefs.fixado ? "relative" : "absolute inset-y-0 left-9 z-30 shadow-xl",
      )}
    >
      <div className="flex h-10 shrink-0 items-center gap-1 border-b pl-3 pr-1">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{info.titulo}</h2>
        <Button
          size="icon"
          variant="ghost"
          className="size-7"
          aria-label="Fixar o painel ao lado do modelo"
          title={prefs.fixado ? "Soltar: o painel flutua e fecha ao clicar no modelo" : "Fixar ao lado do modelo"}
          aria-pressed={prefs.fixado}
          onClick={() => guardar({ ...prefs, fixado: !prefs.fixado })}
        >
          {prefs.fixado ? <Pin className="size-4" /> : <PinOff className="size-4" />}
        </Button>
        <Button size="icon" variant="ghost" className="size-7" aria-label="Fechar o painel" onClick={() => onPainel(null)}>
          <X className="size-4" />
        </Button>
      </div>
      {/* Os cards dos painéis ficam sem borda aqui dentro: o painel já é a moldura. A chave volta a rolagem ao topo
          quando troca o painel (senão o novo abria no meio, onde o anterior estava). */}
      <div
        key={painelAtivo ?? ""}
        className="min-h-0 flex-1 overflow-y-auto p-2 [&_[data-slot=card]]:rounded-none [&_[data-slot=card]]:bg-transparent [&_[data-slot=card]]:shadow-none [&_[data-slot=card]]:ring-0 [&>[data-slot=card]]:border-0">
        {conteudo}
      </div>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Largura do painel"
        aria-valuemin={LARGURA_MINIMA_PAINEL}
        aria-valuemax={LARGURA_MAXIMA_PAINEL}
        aria-valuenow={larguraVista}
        aria-valuetext={`${larguraVista} pixels`}
        tabIndex={0}
        onPointerDown={iniciarArrasto}
        onPointerMove={moverArrasto}
        onPointerUp={soltarArrasto}
        onPointerCancel={soltarArrasto}
        onKeyDown={tecladoAlca}
        className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none outline-none hover:bg-primary/30 focus-visible:bg-primary/40 focus-visible:ring-2 focus-visible:ring-ring"
      />
    </aside>
  );

  return (
    <div ref={quadroRef} className="relative flex h-full min-h-0 w-full">
      <nav aria-label="Painéis do visualizador" className="flex w-9 shrink-0 flex-col items-stretch gap-0.5 overflow-y-auto border-r bg-background/95 py-1 [scrollbar-width:none]">
        {PAINEIS.map((p) => {
          const ativo = painelAtivo === p.id;
          const motivo = desabilitado?.[p.id] ? MOTIVO_PAINEL[p.id] : undefined;
          const badge = badges?.[p.id] ?? 0;
          const Icone = p.icone;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={ativo}
              aria-disabled={motivo ? true : undefined}
              title={motivo ?? p.titulo}
              onClick={() => {
                if (motivo) return;
                onPainel(ativo ? null : p.id);
              }}
              className={cn(
                "relative flex flex-col items-center gap-1.5 px-1 py-2 text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                ativo
                  ? "bg-primary/10 text-primary shadow-[inset_3px_0_0] shadow-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                motivo && "cursor-not-allowed opacity-50 hover:bg-transparent hover:text-muted-foreground",
              )}
            >
              <Icone className="size-4 shrink-0" aria-hidden />
              <span className="whitespace-nowrap [writing-mode:vertical-rl] rotate-180">{p.rotulo}</span>
              {motivo && <span className="sr-only">{`: ${motivo}`}</span>}
              {badge > 0 && (
                <Badge className="absolute right-0 top-0.5 h-4 min-w-4 justify-center rounded-full px-1 text-[10px]">
                  {badge}
                  <span className="sr-only"> em aberto</span>
                </Badge>
              )}
            </button>
          );
        })}
      </nav>
      {painel}
      <div
        className="relative h-full min-w-0 flex-1"
        // Solto, clicar no modelo fecha o painel (como o auto-ocultar do Navisworks).
        onPointerDownCapture={(e) => {
          if (aberto && !prefs.fixado && e.target instanceof HTMLCanvasElement) onPainel(null);
        }}
      >
        {children}
      </div>
    </div>
  );
}
