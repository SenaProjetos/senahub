"use client";

import { useState } from "react";
import { PlayCircle } from "lucide-react";

import { urlDaMiniatura } from "@/modules/treinamentos/youtube";

/** Miniatura do YouTube; se a imagem não vier, mostra um ícone em vez de um quadro vazio. */
export function MiniaturaVideo({ youtubeId }: { youtubeId: string }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) {
    return (
      <span className="absolute inset-0 grid place-items-center text-muted-foreground">
        <PlayCircle className="size-10" aria-hidden />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={urlDaMiniatura(youtubeId)}
      alt=""
      width={480}
      height={360}
      loading="lazy"
      onError={() => setFalhou(true)}
      className="absolute inset-0 size-full object-cover"
    />
  );
}
