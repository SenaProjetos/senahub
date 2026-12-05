"use client";

import { arcosDaRosca } from "./geometria";
import { CORES_SERIE, COR_OUTROS, curto, type PropsGrafico } from "./tipos";

const R = 80;
const ESPESSURA = 26;
const LARG = 560;

/**
 * Rosca de distribuição: até 5 fatias com cor própria (quem chama já cortou o top e somou "Outros"); cada fatia tem
 * nome, valor e % escritos na legenda ao lado.
 */
export function Rosca({ dados, formato, aoClicar, descricao }: PropsGrafico) {
  const total = dados.reduce((s, d) => s + Math.max(0, d.valor), 0);
  const arcos = arcosDaRosca(
    dados.map((d) => d.valor),
    R,
    ESPESSURA,
  );
  const cor = (i: number, chave: string) => (chave === "__outros" ? COR_OUTROS : CORES_SERIE[i % CORES_SERIE.length]);
  const alt = Math.max(2 * R + 20, dados.length * 26 + 20);

  return (
    <svg data-grafico viewBox={`0 0 ${LARG} ${alt}`} className="h-auto w-full" role="img" aria-label={descricao}>
      <g transform={`translate(${R + 10} ${alt / 2})`}>
        {arcos.map((a) => {
          const d = dados[a.indice];
          return (
            <path
              key={d.chave}
              d={a.d}
              fill={cor(a.indice, d.chave)}
              className="stroke-card"
              strokeWidth={2}
              onClick={aoClicar && d.chave !== "__outros" ? () => aoClicar(d.chave) : undefined}
              style={aoClicar && d.chave !== "__outros" ? { cursor: "pointer" } : undefined}
            >
              <title>{d.dica ?? `${d.rotulo}: ${formato(d.valor)}`}</title>
            </path>
          );
        })}
        <text textAnchor="middle" y={5} className="fill-foreground text-[13px] font-semibold tabular-nums">
          {formato(total)}
        </text>
      </g>
      {dados.map((d, i) => {
        const y = alt / 2 - (dados.length * 26) / 2 + i * 26 + 14;
        const pct = total > 0 ? Math.round((d.valor / total) * 1000) / 10 : 0;
        const clicavel = aoClicar && d.chave !== "__outros";
        return (
          <g
            key={d.chave}
            className={clicavel ? "cursor-pointer" : undefined}
            onClick={clicavel ? () => aoClicar(d.chave) : undefined}
            role={clicavel ? "button" : undefined}
            tabIndex={clicavel ? 0 : undefined}
            onKeyDown={clicavel ? (e) => (e.key === "Enter" || e.key === " ") && aoClicar(d.chave) : undefined}
          >
            <rect x={2 * R + 40} y={y - 10} width={12} height={12} rx={3} fill={cor(i, d.chave)} />
            <text x={2 * R + 58} y={y} className="fill-foreground text-[12px]">
              {curto(d.rotulo, 30)}
            </text>
            <text x={LARG - 4} y={y} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
              {`${formato(d.valor)} · ${pct.toLocaleString("pt-BR")}%`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
