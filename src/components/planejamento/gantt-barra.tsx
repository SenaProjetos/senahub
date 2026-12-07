"use client";

import type { EapTarefaDTO } from "@/modules/planejamento/queries";
import { textoRecursos, type LinhaGrade } from "@/modules/planejamento/gantt-linhas";
import type { EscalaGantt } from "@/modules/planejamento/gantt-escala";
import { avancoNosPedacos, geometriaDasBarras, geometriaDoAgrupamento, pedacosNaBarra } from "@/modules/planejamento/gantt-geometria";
import { avisosDasPausas, textoDaPausa } from "@/modules/planejamento/pausas";
import { Pause } from "lucide-react";
import { cn } from "@/lib/utils";
import { dataCurta } from "@/lib/dias-iso";

/**
 * A BARRA de uma linha no gráfico do Gantt, no molde do MS Project — a do cronograma do projeto (`plano-gantt.tsx`):
 * barra de atividade com o avanço dentro, agrupamento em barra preta com as pontas, marco em losango, e a barra da linha
 * de base abaixo no modo controle. O cabeçalho da escala (`CabecalhoEscala`) e as alturas também servem ao Planejamento
 * geral, que desenha a sua barra (cor do projeto, rascunho tracejado, dia de conflito hachurado).
 *
 * Apresentacional: nada de action nem `next/*`. Os callbacks são opcionais.
 */

export type ModoGantt = "planejamento" | "controle";

/** Altura de uma linha do gráfico, e do cabeçalho de dois níveis. Compartilhadas para as metades alinharem. */
export const ROW_H = 28;
export const HEAD_H = 48;
export const TIER_H = HEAD_H / 2;
/** Lado do losango do marco. */
export const MARCO = 10;

export type LinhaBarra = LinhaGrade<EapTarefaDTO>;

/** Nome acessível da barra dividida: os pedaços de trabalho e cada pausa (o vão tracejado não diz nada ao leitor de tela). */
function textoDaBarraEmPedacos(t: EapTarefaDTO): string {
  const quando = (i: string, f: string) => (i === f ? dataCurta(i) : `${dataCurta(i)} a ${dataCurta(f)}`);
  const datas = t.trechos.map((p) => quando(p.inicio, p.fim)).join(", ");
  const partes = [t.trechos.length > 1 ? `${t.nome}: em ${t.trechos.length} pedaços, ${datas}` : `${t.nome}: trabalho em ${datas}`];
  for (const p of t.pausas) partes.push(`pausa: ${textoDaPausa(p)}`);
  return partes.join(" · ");
}

export function BarraDaLinha({
  l,
  modo,
  escala,
  geo,
  top,
  destaque,
  onHover,
  onSelecionar,
  onAbrir,
}: {
  l: LinhaBarra;
  modo: ModoGantt;
  escala: EscalaGantt;
  geo: { x: number; w: number } | undefined;
  top: number;
  destaque: boolean;
  onHover?: (dentro: boolean) => void;
  onSelecionar?: () => void;
  onAbrir?: (t: EapTarefaDTO) => void;
}) {
  const t = l.t;
  const bloqueada = t.status === "blq";
  const critica = t.critica && t.status !== "con";
  const titulo =
    [
      bloqueada && `bloqueada: ${t.motivoBloqueio ?? "sem motivo registrado"}`,
      t.restricaoTipo && `restrição: ${t.restricaoTipo} ${t.restricaoData ?? ""}`.trim(),
      t.conflitoRestricao && "conflito entre a restrição e a dependência",
      t.reprogramada && "reprogramada para depois da Data de Status",
      t.folgaTotal > 0 && `folga ${t.folgaTotal}d`,
      critica && "caminho crítico (folga 0)",
      ...t.pausas.map((p) => `pausa: ${textoDaPausa(p)}`),
    ]
      .filter(Boolean)
      .join(" · ") || undefined;

  const barras = geometriaDasBarras(modo, ROW_H);
  const grupo = geometriaDoAgrupamento(modo, ROW_H);
  const baseIni = t.inicioBaseline ? escala.x(t.inicioBaseline) : null;
  const baseFim = t.fimBaseline ? escala.xFim(t.fimBaseline) : null;
  // Dividir tarefa: a barra se desenha pelos pedaços de trabalho do motor quando eles não são a barra inteira (pausa, ou
  // o restante empurrado pela Data de Status). O 1º pedaço pode começar depois do início (começada, empurrada): esse vão
  // inicial também é tracejado.
  const divisao = geo ? pedacosNaBarra(t.trechos, { xDe: escala.x, pxPorDia: escala.pxPorDia }, geo) : null;
  const emPedacos = divisao != null;
  const pedacos = divisao?.pedacos ?? [];
  const vaos = divisao?.vaos ?? [];
  const avancos = emPedacos ? avancoNosPedacos(pedacos, t.progresso) : [];
  const avisos = avisosDasPausas(t);
  // Nomes depois da barra: só na linha de trabalho (o agrupamento soma os filhos e encheria o gráfico de nomes).
  const recursos = l.temFilhos ? "" : textoRecursos(t.atribuicoes, t.deTerceiro);
  const classeBarra = bloqueada
    ? "border-destructive [background-image:repeating-linear-gradient(45deg,transparent,transparent_3px,color-mix(in_srgb,var(--color-destructive)_35%,transparent)_3px,color-mix(in_srgb,var(--color-destructive)_35%,transparent)_6px)]"
    : critica
      ? "border-destructive bg-destructive/20"
      : "border-primary/50 bg-primary/25";

  return (
    <div
      className={cn("absolute inset-x-0 overflow-hidden border-b border-border/50", destaque && "bg-muted/60")}
      style={{ top, height: ROW_H }}
      onMouseEnter={onHover ? () => onHover(true) : undefined}
      onMouseLeave={onHover ? () => onHover(false) : undefined}
      onClick={onSelecionar}
      onDoubleClick={onAbrir ? () => onAbrir(t) : undefined}
    >
      {geo && (
        <>
          {t.marco ? (
            <div
              className={cn("absolute rotate-45 border", critica ? "border-destructive bg-destructive" : "border-foreground bg-foreground")}
              style={{ left: geo.x + escala.pxPorDia / 2 - MARCO / 2, top: (ROW_H - MARCO) / 2, width: MARCO, height: MARCO }}
              title={titulo ?? `Marco: ${t.nome}`}
            />
          ) : l.temFilhos ? (
            <div title={titulo}>
              <div className={cn("absolute", critica ? "bg-destructive" : "bg-foreground")} style={{ left: geo.x, width: geo.w, top: grupo.barraTop, height: grupo.barraAltura }} />
              {[geo.x, geo.x + geo.w - 10].map((left) => (
                <div
                  key={left}
                  className={cn("absolute h-0 w-0 border-x-[5px] border-x-transparent", critica ? "border-t-destructive" : "border-t-foreground")}
                  style={{ left, top: grupo.pontaTop, borderTopWidth: grupo.pontaAltura }}
                />
              ))}
            </div>
          ) : emPedacos ? (
            // O vão é só desenho (aria-hidden): os pedaços e as pausas vão no nome acessível da barra.
            <div title={titulo} role="img" aria-label={textoDaBarraEmPedacos(t)}>
              {/* O vão da pausa: um tracejado fino no meio da faixa, ligando um pedaço ao seguinte. */}
              {vaos.map((v) => (
                <div
                  key={`v${v.x}`}
                  aria-hidden
                  className={cn("absolute border-t border-dashed", critica ? "border-destructive" : "border-primary/70")}
                  style={{ left: v.x, width: v.largura, top: barras.execTop + Math.floor(barras.execAltura / 2) }}
                />
              ))}
              {pedacos.map((p, k) => (
                <div
                  key={`p${p.x}`}
                  className={cn("absolute overflow-hidden rounded-sm border", classeBarra)}
                  style={{ left: p.x, width: p.largura, top: barras.execTop, height: barras.execAltura }}
                >
                  {!bloqueada && avancos[k] > 0 && <div className={cn("h-full", critica ? "bg-destructive" : "bg-primary")} style={{ width: avancos[k] }} />}
                </div>
              ))}
            </div>
          ) : (
            <div
              className={cn("absolute overflow-hidden rounded-sm border", classeBarra)}
              style={{ left: geo.x, width: geo.w, top: barras.execTop, height: barras.execAltura }}
              title={titulo}
            >
              {!bloqueada && <div className={cn("h-full", critica ? "bg-destructive" : "bg-primary")} style={{ width: `${t.progresso}%` }} />}
            </div>
          )}
          {modo === "controle" && baseIni != null && baseFim != null && !t.marco && barras.baseTop != null && barras.baseAltura != null && (
            <div
              // Base e execução com a MESMA espessura, uma faixa sobre a outra (reunião de 29/10/2026, opção B do
              // mock aprovado pelo dono). Isso reverte a decisão de 29/09/2026 ("base fininha sob a barra grossa").
              // Segue sempre cinza cheio — a referência não deve chamar atenção nem competir com o caminho crítico (o
              // atraso aparece na coluna Desvio). Linha sem base mantém a faixa vazia: a espessura não alterna. No tema
              // escuro o cinza cheio pesa mais que a execução: lá ele fica a 60%.
              className="absolute rounded-sm bg-muted-foreground dark:bg-muted-foreground/60"
              style={{ left: baseIni, width: Math.max(escala.pxPorDia, baseFim - baseIni), top: barras.baseTop, height: barras.baseAltura }}
              title={`Linha de base: ${dataCurta(t.inicioBaseline)} a ${dataCurta(t.fimBaseline)}`}
            />
          )}
          <span
            className="absolute top-1/2 flex -translate-y-1/2 items-center gap-1 whitespace-nowrap text-[11px] text-muted-foreground"
            style={{ left: geo.x + geo.w + (t.marco ? MARCO : 6) }}
          >
            {avisos.length > 0 && (
              // Pausa que não abriu buraco ou que ficou no trabalho feito: o motor a ignora, e a barra não mostra por quê.
              <span role="img" aria-label={avisos.join(" ")} title={avisos.join(" ")} className="inline-flex text-warning">
                <Pause className="size-3" aria-hidden />
              </span>
            )}
            {modo === "controle" && `${t.progresso}%`}
            {/* No controle os responsáveis vêm depois do %, como no Project (pedido do dono, 07/12/2026). */}
            {recursos && <span className={cn(modo === "controle" && "text-foreground/80")}>{recursos}</span>}
          </span>
        </>
      )}
    </div>
  );
}

/**
 * O cabeçalho de dois níveis da escala (semana sobre dia, mês sobre semana, ano sobre mês). Mesma marcação
 * nas duas telas — quem envolve (a área que fica presa no topo) é de cada uma.
 */
export function CabecalhoEscala({ escala }: { escala: EscalaGantt }) {
  return (
    <>
      <div className="relative border-b" style={{ height: TIER_H }}>
        {escala.topo.map((f) => (
          <div
            key={f.chave}
            title={f.titulo}
            className="absolute top-0 flex h-full items-center overflow-hidden whitespace-nowrap border-l px-1.5 text-[11px] font-medium"
            style={{ left: f.x, width: f.largura }}
          >
            {f.rotulo}
          </div>
        ))}
      </div>
      <div className="relative" style={{ height: TIER_H }}>
        {escala.base.map((f) => (
          <div
            key={f.chave}
            title={f.titulo}
            className="absolute top-0 flex h-full items-center justify-center overflow-hidden whitespace-nowrap border-l text-[10px] text-muted-foreground"
            style={{ left: f.x, width: f.largura }}
          >
            {f.rotulo}
          </div>
        ))}
      </div>
    </>
  );
}
