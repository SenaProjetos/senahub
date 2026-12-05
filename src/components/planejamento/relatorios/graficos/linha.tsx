"use client";

import { escalaLinear, ticksNaUnidade } from "./geometria";
import { aoTeclar, CLASSE_FOCO, comMarca, CORES_SERIE, curto, papelDoGrafico, type PropsGrafico } from "./tipos";

const LARG = 640;
const ALT = 240;
const ESQ = 56;
const DIR = 16;
const TOPO = 16;
const BASE = 36;

/** Série no tempo (P11): uma linha de 2 px, marcadores de 8 px, valor escrito no ponto quando cabe (até 12 pontos). */
export function Linha({ dados, formato, aoClicar, descricao, unidade = 1 }: PropsGrafico) {
  const ticks = ticksNaUnidade(Math.max(0, ...dados.map((d) => d.valor)), 4, unidade);
  const y = escalaLinear([0, ticks[ticks.length - 1]], [ALT - BASE, TOPO]);
  const x = escalaLinear([0, Math.max(1, dados.length - 1)], [ESQ + 10, LARG - DIR - 10]);
  const pontos = dados.map((d, i) => ({ d, px: dados.length === 1 ? (ESQ + LARG - DIR) / 2 : x(i), py: y(d.valor) }));
  const escrever = dados.length <= 12;

  return (
    <svg data-grafico viewBox={`0 0 ${LARG} ${ALT}`} className="h-auto w-full" role={papelDoGrafico(Boolean(aoClicar))} aria-label={descricao}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={ESQ} x2={LARG - DIR} y1={y(t)} y2={y(t)} className="stroke-border" strokeWidth={1} />
          <text x={ESQ - 6} y={y(t) + 4} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
            {formato(t)}
          </text>
        </g>
      ))}
      {pontos.length > 1 && (
        <polyline points={pontos.map((p) => `${p.px},${p.py}`).join(" ")} fill="none" stroke={CORES_SERIE[0]} strokeWidth={2} strokeLinejoin="round" />
      )}
      {pontos.map(({ d, px, py }, i) => (
        <g
          key={d.chave}
          className={aoClicar ? `cursor-pointer ${CLASSE_FOCO}` : undefined}
          onClick={aoClicar ? () => aoClicar(d.chave) : undefined}
          role={aoClicar ? "button" : undefined}
          tabIndex={aoClicar ? 0 : undefined}
          onKeyDown={aoClicar ? aoTeclar(() => aoClicar(d.chave)) : undefined}
          aria-label={comMarca(d.dica ?? `${d.rotulo}: ${formato(d.valor)}`, d.marca)}
        >
          <title>{d.dica ?? `${d.rotulo}: ${formato(d.valor)}`}</title>
          <circle className="foco" cx={px} cy={py} r={12} fill="transparent" />
          <circle cx={px} cy={py} r={4} fill={CORES_SERIE[0]} className="stroke-card" strokeWidth={2} />
          {escrever && (
            <text x={px} y={py - 10} textAnchor="middle" className="fill-foreground text-[11px] tabular-nums">
              {formato(d.valor)}
            </text>
          )}
          {(escrever || i % Math.ceil(dados.length / 12) === 0) && (
            <text x={px} y={ALT - BASE + 18} textAnchor="middle" className="fill-muted-foreground text-[11px]">
              {curto(d.rotulo, 14)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
