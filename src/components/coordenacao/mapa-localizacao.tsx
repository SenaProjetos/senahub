"use client";

import { MapaLadrilhos } from "@/components/mapa/mapa-ladrilhos";
import { telaDe as telaDoPonto } from "@/lib/mapa";

/** Sem ponto marcado, o mapa abre no Brasil inteiro. */
const BRASIL = { latitude: -14.5, longitude: -51.9, zoom: 4 };

/**
 * Mapa para escolher a localização do projeto (OpenStreetMap, ladrilhos públicos): arrastar move, + e − aproximam e um
 * clique marca o ponto (latitude e longitude vão para o formulário). No teclado: setas movem, + e − aproximam e Enter
 * marca o centro (os campos de latitude e longitude, ao lado, continuam valendo). Só quem gerencia a coordenação abre o
 * mapa, ao editar a localização. O mapa em si é `MapaLadrilhos`.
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
  return (
    <MapaLadrilhos
      largura={288}
      altura={180}
      vistaInicial={temPonto ? { latitude: latitude!, longitude: longitude!, zoom: 16 } : BRASIL}
      onClicar={(lat, lon) => onEscolher(Number(lat.toFixed(6)), Number(lon.toFixed(6)))}
      rotulo="Mapa do local do projeto"
      dica="Arraste para mover, use a roda do mouse para aproximar e clique no local do projeto para marcar (no teclado: setas, + e −, Enter marca o centro)."
      camadas={(v) => {
        if (!temPonto) return null;
        const [x, y] = telaDoPonto(latitude!, longitude!, v);
        return (
          <div
            aria-hidden
            className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-red-600 shadow"
            style={{ left: x, top: y }}
          />
        );
      }}
    />
  );
}
