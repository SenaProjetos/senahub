"use client";

import { useId, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { LADO_LADRILHO, ladrilhoDe, latLonDoLadrilho } from "@/modules/coordenacao/viewer/sol";
import { Button } from "@/components/ui/button";

const LARGURA = 288;
const ALTURA = 180;
const ZOOM_MIN = 3;
const ZOOM_MAX = 18;
/** Sem ponto marcado, o mapa abre no Brasil inteiro. */
const BRASIL = { latitude: -14.5, longitude: -51.9, zoom: 4 };
/** Quanto as setas do teclado movem o mapa (px). */
const PASSO_TECLADO = 64;

/**
 * Mapa para escolher a localização do projeto (OpenStreetMap, ladrilhos públicos): arrastar move, + e − aproximam e um
 * clique marca o ponto (latitude e longitude vão para o formulário). No teclado: setas movem, + e − aproximam e Enter
 * marca o centro (os campos de latitude e longitude, ao lado, continuam valendo). Só busca as imagens do mapa: o
 * servidor do OpenStreetMap vê a região pedida (inclusive a do projeto, quando o mapa abre nela), nunca o nome, o
 * endereço ou outro dado do projeto. Uso leve e interativo, com atribuição, como a política de uso dos ladrilhos pede;
 * só quem gerencia a coordenação abre o mapa, ao editar a localização.
 */
export function MapaLocalizacao({
  latitude,
  longitude,
  onEscolher,
}: {
  latitude: number | null;
  longitude: number | null;
  onEscolher: (latitude: number, longitude: number) => void;
}) {
  const temPonto = latitude != null && longitude != null && Number.isFinite(latitude) && Number.isFinite(longitude);
  const [zoom, setZoom] = useState(temPonto ? 16 : BRASIL.zoom);
  const [centro, setCentro] = useState(() =>
    temPonto ? { latitude: latitude!, longitude: longitude! } : { latitude: BRASIL.latitude, longitude: BRASIL.longitude },
  );
  const idDica = useId();
  const arraste = useRef<{ x: number; y: number; moveu: boolean; centro: { x: number; y: number } } | null>(null);

  const c = ladrilhoDe(centro.latitude, centro.longitude, zoom);
  // Canto superior esquerdo do quadro, em ladrilhos.
  const x0 = c.x - LARGURA / 2 / LADO_LADRILHO;
  const y0 = c.y - ALTURA / 2 / LADO_LADRILHO;
  const n = 2 ** zoom;
  const ladrilhos: { chave: string; url: string; left: number; top: number }[] = [];
  for (let tx = Math.floor(x0); tx <= Math.floor(x0 + LARGURA / LADO_LADRILHO); tx++) {
    for (let ty = Math.floor(y0); ty <= Math.floor(y0 + ALTURA / LADO_LADRILHO); ty++) {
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
  const marcador = temPonto ? ladrilhoDe(latitude!, longitude!, zoom) : null;

  function marcar(x: number, y: number) {
    const p = latLonDoLadrilho(x, y, zoom);
    onEscolher(Number(p.latitude.toFixed(6)), Number(p.longitude.toFixed(6)));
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
    } else if (e.key === "Enter" || e.key === " ") {
      marcar(c.x, c.y);
    } else {
      return;
    }
    e.preventDefault();
  }

  return (
    <div className="space-y-1">
      <div
        className="relative cursor-crosshair touch-none select-none overflow-hidden rounded-md border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ width: LARGURA, height: ALTURA }}
        role="application"
        aria-label="Mapa do local do projeto"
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
          const novo = latLonDoLadrilho(a.centro.x - dx / LADO_LADRILHO, a.centro.y - dy / LADO_LADRILHO, zoom);
          setCentro(novo);
        }}
        onPointerUp={(e) => {
          const a = arraste.current;
          arraste.current = null;
          if (!a || a.moveu) return;
          const caixa = (e.currentTarget as HTMLElement).getBoundingClientRect();
          marcar(x0 + (e.clientX - caixa.left) / LADO_LADRILHO, y0 + (e.clientY - caixa.top) / LADO_LADRILHO);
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
        {marcador && (
          <div
            aria-hidden
            className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-red-600 shadow"
            style={{ left: (marcador.x - x0) * LADO_LADRILHO, top: (marcador.y - y0) * LADO_LADRILHO }}
          />
        )}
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
        Arraste para mover e clique no local do projeto para marcar (no teclado: setas, + e −, Enter marca o centro).
      </p>
    </div>
  );
}
