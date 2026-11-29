import type { ReactNode } from "react";
import type { AvisoDoCard, MudancaDoCard } from "@/modules/planejamento/card-eap/sincronizar";

/** O que a aprovação (ou a nova linha de base) grava nos cards: mesmo formato de `ResultadoDatasDosCards` (só tipos, sem server-only). */
export type DatasDosCardsDTO = { alterados: MudancaDoCard[]; avisos: AvisoDoCard[] };

const MAX_AVISOS = 5;

// "2026-11-27" → "27/11" (fatia o texto: sem Date, sem fuso)
const diaMes = (d: string | null): string => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "—");

export const temItensNosCards = (r: DatasDosCardsDTO | null | undefined): r is DatasDosCardsDTO =>
  !!r && (r.alterados.length > 0 || r.avisos.length > 0);

/** `Elétrico · BS: 27/11–04/12 → 27/11–05/12`; disciplina sem fase: `Estrutural: prazo 04/12 → 05/12`. */
export function linhaDaMudanca(m: MudancaDoCard): string {
  if (m.alvo === "disciplina") return `${m.rotulo}: prazo ${diaMes(m.antes.prazo)} → ${diaMes(m.depois.prazo)}`;
  const antes = m.antes.inicio || m.antes.prazo ? `${diaMes(m.antes.inicio)}–${diaMes(m.antes.prazo)}` : "—";
  return `${m.rotulo}: ${antes} → ${diaMes(m.depois.inicio)}–${diaMes(m.depois.prazo)}`;
}

/** Os avisos para o toast: até 5, depois `e mais X`. */
export function textoDosAvisos(avisos: AvisoDoCard[]): string[] {
  const linhas = avisos.slice(0, MAX_AVISOS).map((a) => a.texto);
  if (avisos.length > MAX_AVISOS) linhas.push(`e mais ${avisos.length - MAX_AVISOS}`);
  return linhas;
}

/** `description` do toast depois de gravar: `N card(s) atualizado(s)` (só com N > 0) + os avisos. */
export function descricaoDoResultado(r: DatasDosCardsDTO | null | undefined, extra?: string | null): ReactNode {
  const linhas: string[] = [];
  if (extra) linhas.push(extra);
  if (r && r.alterados.length > 0) linhas.push(`${r.alterados.length} card(s) atualizado(s).`);
  if (r) linhas.push(...textoDosAvisos(r.avisos));
  return linhas.length > 0 ? <span className="block whitespace-pre-line">{linhas.join("\n")}</span> : undefined;
}

/** Lista das datas que mudam nos cards e dos avisos. Sem nada a mostrar, não desenha. */
export function DatasDosCards({ resultado }: { resultado: DatasDosCardsDTO | null | undefined }) {
  if (!temItensNosCards(resultado)) return null;
  const { alterados, avisos } = resultado;
  return (
    <div className="space-y-1.5 rounded-sm border bg-muted/40 p-2.5 text-xs">
      <p className="font-medium">{alterados.length > 0 ? `Datas nos cards: ${alterados.length} fase(s) mudam` : "Avisos dos cards"}</p>
      {alterados.length > 0 && (
        <ul className="space-y-0.5 tabular-nums">
          {alterados.map((m) => (
            <li key={`${m.alvo}:${m.id}`}>{linhaDaMudanca(m)}</li>
          ))}
        </ul>
      )}
      {avisos.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-warning">
          {textoDosAvisos(avisos).map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
