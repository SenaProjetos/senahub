"use client";

import { escalaLinear, faixaHorizontal, rotuloQueCabe } from "./geometria";
import { aoTeclar, CLASSE_FOCO, comMarca, CORES_SERIE, COR_ALERTA, papelDoGrafico, type PropsGrafico } from "./tipos";

const LARG = 640;
const ROTULO = 220;
const VALOR = 130;
const ALT_LINHA = 30;
const BARRA = 14;

/**
 * Barras horizontais (ranking e distribuição). Valor negativo cresce para a esquerda do zero. `alerta(chave)` pinta a
 * barra no tom de alerta (estouro) — sempre com o número escrito ao lado, cor nunca é a única informação.
 */
export function BarrasHorizontais({ dados, formato, aoClicar, descricao, alerta }: PropsGrafico & { alerta?: (chave: string) => boolean }) {
  const min = Math.min(0, ...dados.map((d) => d.valor));
  const max = Math.max(0, ...dados.map((d) => d.valor));
  const x = escalaLinear([min, max === min ? min + 1 : max], faixaHorizontal(min, { largura: LARG, rotulo: ROTULO, valor: VALOR }));
  const alt = Math.max(1, dados.length) * ALT_LINHA + 8;
  const zero = x(0);

  return (
    <svg data-grafico viewBox={`0 0 ${LARG} ${alt}`} className="h-auto w-full max-w-[56rem]" role={papelDoGrafico(Boolean(aoClicar))} aria-label={descricao}>
      <line x1={zero} x2={zero} y1={0} y2={alt} className="stroke-border" strokeWidth={1} />
      {dados.map((d, i) => {
        const y = i * ALT_LINHA + 4;
        const x0 = Math.min(zero, x(d.valor));
        const w = Math.max(2, Math.abs(x(d.valor) - zero));
        const fora = d.valor < 0 ? x0 - 6 : x0 + w + 6;
        return (
          <g
            key={d.chave}
            className={aoClicar ? `cursor-pointer [&:hover_rect.marca]:opacity-80 ${CLASSE_FOCO}` : undefined}
            onClick={aoClicar ? () => aoClicar(d.chave) : undefined}
            role={aoClicar ? "button" : undefined}
            tabIndex={aoClicar ? 0 : undefined}
            onKeyDown={aoClicar ? aoTeclar(() => aoClicar(d.chave)) : undefined}
            aria-label={comMarca(d.dica ?? `${d.rotulo}: ${formato(d.valor)}`, d.marca)}
          >
            <title>{d.dica ?? `${d.rotulo}: ${formato(d.valor)}${d.marca ? ` (${d.marca})` : ""}`}</title>
            <rect className="foco" x={0} y={y - 4} width={LARG} height={ALT_LINHA} fill="transparent" />
            <text x={ROTULO - 8} y={y + BARRA - 3} textAnchor="end" className="fill-foreground text-[12px]">
              {rotuloQueCabe(d.rotulo, ROTULO - 16)}
            </text>
            <rect className="marca" x={x0} y={y} width={w} height={BARRA} rx={4} fill={alerta?.(d.chave) ? COR_ALERTA : CORES_SERIE[0]} />
            <text x={fora} y={y + BARRA - 3} textAnchor={d.valor < 0 ? "end" : "start"} className="fill-muted-foreground text-[11px] tabular-nums">
              {formato(d.valor)}
              {d.marca ? ` · ${d.marca}` : ""}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
