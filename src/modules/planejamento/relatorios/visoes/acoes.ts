/**
 * Ações de uma visão salva (ADR-0002) — descritor puro. O que a pessoa não pode fazer com a visão não entra na lista.
 */
import { FolderOpen, Pencil, RefreshCw, Share2, Trash2, UserRound } from "lucide-react";
import type { AcaoItem } from "@/components/ui/acoes";
import { motivoParaAlterarVisao, type QuemAltera, type VisaoDona } from "./regras";

export const ACAO_ABRIR = "abrir";
export const ACAO_RENOMEAR = "renomear";
export const ACAO_ATUALIZAR = "atualizar";
export const ACAO_COMPARTILHAR = "compartilhar";
export const ACAO_EXCLUIR = "excluir";

export const MOTIVO_FORMATO_ANTIGO = "Esta visão foi salva num formato que não vale mais. Exclua e salve de novo.";

/** `formatoAntigo` = os parâmetros gravados não valem mais: a visão não abre, só se exclui. */
export function itensDaVisao(v: VisaoDona & { formatoAntigo?: boolean }, u: QuemAltera): AcaoItem[] {
  const pode = (op: Parameters<typeof motivoParaAlterarVisao>[2]) => motivoParaAlterarVisao(v, u, op) === null;
  const itens: AcaoItem[] = [
    { tipo: "acao", id: ACAO_ABRIR, rotulo: "Abrir", icone: FolderOpen, desabilitado: v.formatoAntigo ? MOTIVO_FORMATO_ANTIGO : undefined },
  ];
  if (pode("renomear")) itens.push({ tipo: "acao", id: ACAO_RENOMEAR, rotulo: "Renomear", icone: Pencil });
  if (pode("atualizar"))
    itens.push({ tipo: "acao", id: ACAO_ATUALIZAR, rotulo: "Atualizar com a tela atual", icone: RefreshCw, dica: "Grava os filtros e a visão que estão na tela agora." });
  if (pode("compartilhar"))
    itens.push(
      v.compartilhada
        ? { tipo: "acao", id: ACAO_COMPARTILHAR, rotulo: "Tornar pessoal", icone: UserRound }
        : { tipo: "acao", id: ACAO_COMPARTILHAR, rotulo: "Compartilhar", icone: Share2, dica: "Quem vê os relatórios passa a ver esta visão." },
    );
  if (pode("excluir"))
    itens.push({
      tipo: "acao",
      id: ACAO_EXCLUIR,
      rotulo: "Excluir",
      icone: Trash2,
      variant: "destructive",
      confirmar: { titulo: "Excluir a visão?", descricao: v.compartilhada ? "Ela some da lista de todos." : undefined, rotuloConfirmar: "Excluir" },
    });
  return itens;
}
