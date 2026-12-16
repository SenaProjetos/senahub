"use client";

import { useMemo, type MouseEvent } from "react";

import type { EntradaEdificio, ResultadoEdificio } from "@/modules/ferramentas/calc/vento/edificio";
import type { Direcao } from "@/modules/ferramentas/calc/vento/tipos";
import { svgElevacao } from "@/modules/ferramentas/memoria/diagramas/vento-elevacao";

/**
 * Elevação com uma seta por pavimento (o mesmo desenho da memória). Clicar numa seta destaca a linha da tabela:
 * o clique é lido no contêiner pelo `data-pavimento` do grupo da seta. A tabela, ao lado, tem o botão de cada
 * pavimento para quem usa o teclado.
 */
export function ElevacaoForcas({
  entrada,
  resultado,
  direcao,
  destacar,
  onDestacar,
}: {
  entrada: EntradaEdificio;
  resultado: ResultadoEdificio;
  direcao: Direcao;
  destacar: number | null;
  onDestacar: (pavimento: number | null) => void;
}) {
  const svg = useMemo(
    () => svgElevacao(entrada, resultado, direcao, destacar === null ? {} : { destacar }),
    [entrada, resultado, direcao, destacar],
  );
  function clicar(ev: MouseEvent<HTMLDivElement>) {
    const alvo = (ev.target as Element).closest("[data-pavimento]");
    if (!alvo) return;
    const i = Number(alvo.getAttribute("data-pavimento"));
    if (Number.isInteger(i)) onDestacar(i === destacar ? null : i);
  }
  return (
    // O SVG é gerado por nós, com todo texto escapado (`escSvg`); é o mesmo da memória de cálculo.
    <div
      onClick={clicar}
      className="min-w-0 [&_[data-pavimento]]:cursor-pointer [&>svg]:h-auto [&>svg]:w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
