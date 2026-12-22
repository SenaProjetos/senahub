"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LADO_LADRILHO, ladrilhoDe, latLonDoLadrilho } from "@/modules/coordenacao/viewer/sol";
import { centroAoZoomNoPonto, latLonDaTela, passosDaRoda, telaDe, type Vista } from "@/lib/mapa";

const ZOOM_MIN = 3;
const ZOOM_MAX = 18;
/** Quanto as setas do teclado movem o mapa (px). */
const PASSO_TECLADO = 64;

type Props = {
  /** Altura do quadro (px). */
  altura: number;
  /** Largura do quadro (px); ausente = a largura do pai. */
  largura?: number;
  vistaInicial: { latitude: number; longitude: number; zoom: number };
  /** Clique sem arraste (ou Enter, no centro). */
  onClicar?: (latitude: number, longitude: number) => void;
  /** Desenhado sobre os ladrilhos, em px do quadro. Um elemento com arraste próprio para a propagação no pointerdown. */
  camadas?: (v: Vista) => ReactNode;
  /** Ponto que precisa ficar no quadro: quando ele muda e cai fora, o mapa vai até ele (o zoom fica). */
  manterVisivel?: { latitude: number; longitude: number } | null;
  /** Quando `manterVisivel` passa de nenhum ponto a um ponto (marcado agora), o mapa aproxima até este zoom. */
  zoomAoMarcar?: number;
  rotulo: string;
  dica: string;
};

/**
 * Mapa de ladrilhos do OpenStreetMap feito à mão (sem biblioteca): arrastar move, + e − (ou a roda do mouse, no ponto do
 * cursor) aproximam, clique escolhe um
 * ponto; no teclado, setas movem, + e − aproximam e Enter escolhe o centro. Só busca as imagens do mapa: o servidor do
 * OpenStreetMap vê a região pedida, nunca o nome, o endereço ou outro dado do projeto. Uso leve e interativo, com
 * atribuição, como a política de uso dos ladrilhos pede.
 */
export function MapaLadrilhos({ altura, largura, vistaInicial, onClicar, camadas, manterVisivel, zoomAoMarcar, rotulo, dica }: Props) {
  const [zoom, setZoom] = useState(vistaInicial.zoom);
  const [centro, setCentro] = useState({ latitude: vistaInicial.latitude, longitude: vistaInicial.longitude });
  const [larguraMedida, setLarguraMedida] = useState(largura ?? 0);
  const idDica = useId();
  const quadro = useRef<HTMLDivElement>(null);
  const arraste = useRef<{ x: number; y: number; moveu: boolean; centro: { x: number; y: number } } | null>(null);

  useLayoutEffect(() => {
    if (largura !== undefined || !quadro.current) return;
    const el = quadro.current;
    const medir = () => setLarguraMedida(el.clientWidth);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [largura]);

  const w = largura ?? larguraMedida;
  const vista: Vista = { centro, zoom, largura: w, altura };

  // Roda do mouse aproxima e afasta no ponto do cursor (como no Google Maps). O ouvinte é nativo e não passivo: só
  // assim a página não rola junto. A vista mais recente vem por ref (o ouvinte é ligado uma vez).
  const vistaAtual = useRef(vista);
  vistaAtual.current = vista;
  const rodaAcumulada = useRef(0);
  useEffect(() => {
    const el = quadro.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      // Firefox manda em linhas (deltaMode 1) ou páginas (2): converte para px.
      const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
      const r = passosDaRoda(rodaAcumulada.current, px);
      rodaAcumulada.current = r.resto;
      if (r.passos === 0) return;
      const v = vistaAtual.current;
      const novo = Math.min(Math.max(v.zoom + r.passos, ZOOM_MIN), ZOOM_MAX);
      if (novo === v.zoom || v.largura <= 0) return;
      const caixa = el.getBoundingClientRect();
      setCentro(centroAoZoomNoPonto(v, e.clientX - caixa.left, e.clientY - caixa.top, novo));
      setZoom(novo);
    };
    el.addEventListener("wheel", roda, { passive: false });
    return () => el.removeEventListener("wheel", roda);
  }, []);

  const alvoLat = manterVisivel?.latitude;
  const alvoLon = manterVisivel?.longitude;
  const tinhaPonto = useRef(manterVisivel != null);
  useEffect(() => {
    const temPonto = alvoLat !== undefined && alvoLon !== undefined;
    const acabouDeMarcar = temPonto && !tinhaPonto.current;
    tinhaPonto.current = temPonto;
    if (!temPonto || w <= 0) return;
    if (acabouDeMarcar && zoomAoMarcar !== undefined && zoom < zoomAoMarcar) {
      setZoom(zoomAoMarcar);
      setCentro({ latitude: alvoLat, longitude: alvoLon });
      return;
    }
    const [x, y] = telaDe(alvoLat, alvoLon, { centro, zoom, largura: w, altura });
    if (x < 0 || x > w || y < 0 || y > altura) setCentro({ latitude: alvoLat, longitude: alvoLon });
    // Só quando o ponto muda (ou o quadro mede): arrastar o mapa para longe da obra continua permitido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alvoLat, alvoLon, w]);

  const c = ladrilhoDe(centro.latitude, centro.longitude, zoom);
  const x0 = c.x - w / 2 / LADO_LADRILHO;
  const y0 = c.y - altura / 2 / LADO_LADRILHO;
  const n = 2 ** zoom;
  const ladrilhos: { chave: string; url: string; left: number; top: number }[] = [];
  if (w > 0) {
    for (let tx = Math.floor(x0); tx <= Math.floor(x0 + w / LADO_LADRILHO); tx++) {
      for (let ty = Math.floor(y0); ty <= Math.floor(y0 + altura / LADO_LADRILHO); ty++) {
        if (ty < 0 || ty >= n) continue;
        const txMod = ((tx % n) + n) % n;
        ladrilhos.push({
          chave: `${zoom}/${tx}/${ty}`,
          url: `https://tile.openstreetmap.org/${zoom}/${txMod}/${ty}.png`,
          left: (tx - x0) * LADO_LADRILHO,
          top: (ty - y0) * LADO_LADRILHO,
        });
      }
    }
  }

  function teclado(e: React.KeyboardEvent<HTMLDivElement>) {
    const passo = PASSO_TECLADO / LADO_LADRILHO;
    const mover: Record<string, [number, number]> = {
      ArrowLeft: [-passo, 0],
      ArrowRight: [passo, 0],
      ArrowUp: [0, -passo],
      ArrowDown: [0, passo],
    };
    if (mover[e.key]) {
      const [dx, dy] = mover[e.key];
      setCentro(latLonDoLadrilho(c.x + dx, c.y + dy, zoom));
    } else if (e.key === "+" || e.key === "=") {
      setZoom((z) => Math.min(z + 1, ZOOM_MAX));
    } else if (e.key === "-") {
      setZoom((z) => Math.max(z - 1, ZOOM_MIN));
    } else if ((e.key === "Enter" || e.key === " ") && onClicar) {
      onClicar(centro.latitude, centro.longitude);
    } else {
      return;
    }
    e.preventDefault();
  }

  return (
    <div className="min-w-0 space-y-1">
      <div
        ref={quadro}
        className="relative touch-none select-none overflow-hidden rounded-md border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring data-[clica=true]:cursor-crosshair"
        data-clica={onClicar ? "true" : "false"}
        style={{ width: largura ?? "100%", height: altura }}
        role="application"
        aria-label={rotulo}
        aria-describedby={idDica}
        tabIndex={0}
        onKeyDown={teclado}
        onPointerDown={(e) => {
          // Só o botão principal (o direito e o do meio não marcam nem arrastam).
          if (e.pointerType === "mouse" && e.button !== 0) return;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          arraste.current = { x: e.clientX, y: e.clientY, moveu: false, centro: c };
        }}
        onPointerMove={(e) => {
          const a = arraste.current;
          if (!a) return;
          const dx = e.clientX - a.x;
          const dy = e.clientY - a.y;
          if (Math.hypot(dx, dy) > 4) a.moveu = true;
          if (!a.moveu) return;
          setCentro(latLonDoLadrilho(a.centro.x - dx / LADO_LADRILHO, a.centro.y - dy / LADO_LADRILHO, zoom));
        }}
        onPointerUp={(e) => {
          const a = arraste.current;
          arraste.current = null;
          if (!a || a.moveu || !onClicar) return;
          const caixa = (e.currentTarget as HTMLElement).getBoundingClientRect();
          const p = latLonDaTela(e.clientX - caixa.left, e.clientY - caixa.top, vista);
          onClicar(p.latitude, p.longitude);
        }}
      >
        {ladrilhos.map((l) => (
          <div
            key={l.chave}
            aria-hidden
            className="absolute bg-cover"
            style={{ left: l.left, top: l.top, width: LADO_LADRILHO, height: LADO_LADRILHO, backgroundImage: `url(${l.url})` }}
          />
        ))}
        {w > 0 && camadas?.(vista)}
        <div className="absolute right-1 top-1 flex flex-col gap-1">
          <Button
            type="button"
            size="icon"
            variant="secondary"
            className="size-7"
            aria-label="Aproximar o mapa"
            disabled={zoom >= ZOOM_MAX}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setZoom((z) => Math.min(z + 1, ZOOM_MAX))}
          >
            <Plus className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="secondary"
            className="size-7"
            aria-label="Afastar o mapa"
            disabled={zoom <= ZOOM_MIN}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setZoom((z) => Math.max(z - 1, ZOOM_MIN))}
          >
            <Minus className="size-3.5" />
          </Button>
        </div>
        <span className="absolute bottom-0 right-0 bg-white/90 px-1 text-[10px] text-slate-800">© OpenStreetMap</span>
      </div>
      <p id={idDica} className="text-xs text-muted-foreground">
        {dica}
      </p>
    </div>
  );
}
