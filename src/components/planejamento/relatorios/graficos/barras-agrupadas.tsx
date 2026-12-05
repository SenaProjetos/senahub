"use client";

import { escalaLinear, rotuloQueCabe } from "./geometria";
import { aoTeclar, CLASSE_FOCO, comMarca, CORES_SERIE, papelDoGrafico, type PropsGrafico } from "./tipos";

const LARG = 640;
const ROTULO = 200;
const VALOR = 80;
const ALT_GRUPO = 44;
const BARRA = 12;

/** Duas séries por categoria (orçado × realizado), lado a lado, com legenda e o número de cada barra escrito. */
export function BarrasAgrupadas({ dados, formato, aoClicar, descricao, series }: PropsGrafico & { series: [string, string] }) {
  const max = Math.max(1, ...dados.flatMap((d) => [d.valor, d.valor2 ?? 0]));
  const x = escalaLinear([0, max], [ROTULO, LARG - VALOR]);
  const topo = 24;
  const alt = topo + Math.max(1, dados.length) * ALT_GRUPO;

  return (
    <svg data-grafico viewBox={`0 0 ${LARG} ${alt}`} className="h-auto w-full" role={papelDoGrafico(Boolean(aoClicar))} aria-label={descricao}>
      {series.map((s, i) => (
        <g key={s}>
          <rect x={ROTULO + i * 140} y={4} width={12} height={12} rx={3} fill={CORES_SERIE[i]} />
          <text x={ROTULO + i * 140 + 18} y={14} className="fill-foreground text-[12px]">
            {s}
          </text>
        </g>
      ))}
      {dados.map((d, i) => {
        const y = topo + i * ALT_GRUPO;
        const valores = [d.valor, d.valor2 ?? 0];
        return (
          <g
            key={d.chave}
            className={aoClicar ? `cursor-pointer ${CLASSE_FOCO}` : undefined}
            onClick={aoClicar ? () => aoClicar(d.chave) : undefined}
            role={aoClicar ? "button" : undefined}
            tabIndex={aoClicar ? 0 : undefined}
            onKeyDown={aoClicar ? aoTeclar(() => aoClicar(d.chave)) : undefined}
            aria-label={comMarca(`${d.rotulo}: ${series[0]} ${formato(valores[0])}, ${series[1]} ${formato(valores[1])}`, d.marca)}
          >
            <title>{`${d.rotulo} — ${series[0]}: ${formato(valores[0])} · ${series[1]}: ${formato(valores[1])}`}</title>
            <rect className="foco" x={0} y={y} width={LARG} height={ALT_GRUPO} fill="transparent" />
            <text x={ROTULO - 8} y={y + 20} textAnchor="end" className="fill-foreground text-[12px]">
              {rotuloQueCabe(d.rotulo, ROTULO - 16)}
            </text>
            {valores.map((v, j) => {
              const yy = y + 4 + j * (BARRA + 2);
              const w = Math.max(2, x(v) - ROTULO);
              return (
                <g key={j}>
                  <rect x={ROTULO} y={yy} width={w} height={BARRA} rx={4} fill={CORES_SERIE[j]} />
                  <text x={ROTULO + w + 6} y={yy + BARRA - 2} className="fill-muted-foreground text-[11px] tabular-nums">
                    {formato(v)}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
