import { CalendarClock, CircleCheck, CircleX } from "lucide-react";

import type { AcaoItem } from "@/components/ui/acoes";
import { MOTIVO_DIA_MUDOU } from "./regras";

/**
 * Menu de uma linha da tela "Ajustes a validar" (ADR-0002) — **puro**, sem React e sem I/O. O mesmo
 * array alimenta o menu de contexto, o `...` e a barra de seleção.
 */

export type LinhaParaMenu = {
  status: string;
  /** Frase de `motivoParaNaoDecidirPedido` para quem está vendo (`null` = pode decidir). */
  bloqueio: string | null;
  /** O dia mudou desde o pedido (calculado ao vivo). */
  desatualizado: boolean;
  hrefEspelho: string;
};

export const ACAO_LOTE_APROVAR = "lote-aprovar";

export function itensDoPedidoAjuste(l: LinhaParaMenu): AcaoItem[] {
  const verEspelho: AcaoItem = { tipo: "link", id: "ver-espelho", rotulo: "Ver espelho do mês", icone: CalendarClock, href: l.hrefEspelho };
  if (l.status !== "aguardando") return [verEspelho];
  return [
    {
      tipo: "acao",
      id: "aprovar",
      rotulo: "Aprovar",
      icone: CircleCheck,
      desabilitado: l.bloqueio ?? (l.desatualizado ? MOTIVO_DIA_MUDOU : undefined),
    },
    { tipo: "acao", id: "recusar", rotulo: "Recusar…", icone: CircleX, desabilitado: l.bloqueio ?? undefined },
    verEspelho,
  ];
}

/** Lote: só aprovar (recusar pede um motivo por pedido). */
export function itensDeLoteAjustes(): AcaoItem[] {
  return [{ tipo: "acao", id: ACAO_LOTE_APROVAR, rotulo: "Aprovar selecionados", icone: CircleCheck }];
}
