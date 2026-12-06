import {
  CheckCheck,
  Eye,
  FolderInput,
  FolderMinus,
  FolderPlus,
  MapPin,
  MessageSquare,
  Play,
  Trash2,
  UserRound,
} from "lucide-react";

import { limparSeparadores, type AcaoItem } from "@/components/ui/acoes";
import { ROTULO_SITUACAO, SITUACOES_MANUAIS, type Situacao } from "@/modules/coordenacao/conflitos/situacao";

/**
 * Ações de um conflito de teste salvo e da seleção de conflitos (ADR-0002) — puro. O mesmo array alimenta o menu de
 * contexto da linha, o `...` e a barra da seleção. Quem não gere a coordenação só foca e vê; o gate real é da action.
 */

export const ACAO_FOCAR = "focar";
export const ACAO_APONTAR = "apontar";
export const ACAO_COMENTAR = "comentar";
export const ACAO_NOVO_GRUPO = "novo-grupo";
export const ACAO_TIRAR_DO_GRUPO = "tirar-do-grupo";
export const PREFIXO_SITUACAO = "situacao:";
export const PREFIXO_GRUPO = "grupo:";
export const PREFIXO_RESPONSAVEL = "responsavel:";
export const RESPONSAVEL_NENHUM = "responsavel:nenhum";

export const MOTIVO_OCUPADO = "Aguarde: a mudança anterior ainda está sendo gravada.";
export const MOTIVO_JA_NA_SITUACAO = "Já está nesta situação.";
export const MOTIVO_APONTAR_VARIOS = "Escolha um conflito só para virar apontamento.";
export const MOTIVO_MODELO_DESCARREGADO = "Ligue em Disciplinas os dois modelos deste conflito.";

type Opcoes = {
  podeGerir: boolean;
  ocupado: boolean;
  grupos: readonly { id: string; nome: string }[];
  responsaveis: readonly { id: string; nome: string }[];
  /** Os dois modelos do conflito estão carregados (só para um conflito). */
  carregado?: boolean;
};

/** Ações sobre os conflitos escolhidos (um, pelo menu da linha, ou vários, pela barra). */
export function itensDosConflitos(
  conflitos: readonly { situacao: Situacao; grupoId: string | null }[],
  o: Opcoes,
): AcaoItem[] {
  const um = conflitos.length === 1;
  const ocupado = o.ocupado ? MOTIVO_OCUPADO : undefined;
  const itens: AcaoItem[] = [];
  if (um) {
    itens.push({
      tipo: "acao",
      id: ACAO_FOCAR,
      rotulo: "Focar no 3D",
      icone: Eye,
      desabilitado: o.carregado === false ? MOTIVO_MODELO_DESCARREGADO : undefined,
    });
  }
  if (!o.podeGerir) return itens;
  if (itens.length > 0) itens.push({ tipo: "separador", id: "sep-situacao" });
  for (const s of SITUACOES_MANUAIS) {
    const todosJa = conflitos.length > 0 && conflitos.every((c) => c.situacao === s);
    itens.push({
      tipo: "acao",
      id: PREFIXO_SITUACAO + s,
      rotulo: `Marcar como ${ROTULO_SITUACAO[s]}`,
      icone: CheckCheck,
      desabilitado: ocupado ?? (todosJa ? MOTIVO_JA_NA_SITUACAO : undefined),
    });
  }
  itens.push({ tipo: "separador", id: "sep-grupo" });
  itens.push({ tipo: "acao", id: ACAO_NOVO_GRUPO, rotulo: "Novo grupo com estes…", icone: FolderPlus, desabilitado: ocupado });
  if (o.grupos.length > 0) {
    itens.push({
      tipo: "sub",
      id: "mover-grupo",
      rotulo: "Mover para o grupo",
      icone: FolderInput,
      itens: o.grupos.map((g) => ({
        tipo: "acao" as const,
        id: PREFIXO_GRUPO + g.id,
        rotulo: g.nome,
        desabilitado: ocupado ?? (conflitos.every((c) => c.grupoId === g.id) ? "Já estão neste grupo." : undefined),
      })),
    });
  }
  if (conflitos.some((c) => c.grupoId)) {
    itens.push({ tipo: "acao", id: ACAO_TIRAR_DO_GRUPO, rotulo: "Tirar do grupo", icone: FolderMinus, desabilitado: ocupado });
  }
  if (o.responsaveis.length > 0) {
    itens.push({
      tipo: "sub",
      id: "responsavel",
      rotulo: "Responsável",
      icone: UserRound,
      itens: [
        ...o.responsaveis.map((r) => ({
          tipo: "acao" as const,
          id: PREFIXO_RESPONSAVEL + r.id,
          rotulo: r.nome,
          desabilitado: ocupado,
        })),
        { tipo: "separador" as const, id: "sep-sem-responsavel" },
        { tipo: "acao" as const, id: RESPONSAVEL_NENHUM, rotulo: "Sem responsável", desabilitado: ocupado },
      ],
    });
  }
  if (um) {
    itens.push({ tipo: "separador", id: "sep-um" });
    itens.push({ tipo: "acao", id: ACAO_COMENTAR, rotulo: "Comentário…", icone: MessageSquare, desabilitado: ocupado });
    itens.push({
      tipo: "acao",
      id: ACAO_APONTAR,
      rotulo: "Virar apontamento",
      icone: MapPin,
      desabilitado: ocupado ?? (o.carregado === false ? MOTIVO_MODELO_DESCARREGADO : undefined),
    });
  }
  return limparSeparadores(itens);
}

export const ACAO_RENOMEAR_GRUPO = "renomear-grupo";
export const ACAO_EXCLUIR_GRUPO = "excluir-grupo";
export const ACAO_SELECIONAR_GRUPO = "selecionar-grupo";

/** Ações de uma linha de grupo. Excluir o grupo solta os conflitos (eles continuam no teste). */
export function itensDoGrupo(o: { podeGerir: boolean; ocupado: boolean; vazio: boolean }): AcaoItem[] {
  const itens: AcaoItem[] = [];
  if (!o.vazio) itens.push({ tipo: "acao", id: ACAO_SELECIONAR_GRUPO, rotulo: "Selecionar os conflitos do grupo" });
  if (!o.podeGerir) return itens;
  const ocupado = o.ocupado ? MOTIVO_OCUPADO : undefined;
  itens.push({ tipo: "acao", id: ACAO_RENOMEAR_GRUPO, rotulo: "Renomear e comentar…", desabilitado: ocupado });
  itens.push({
    tipo: "acao",
    id: ACAO_EXCLUIR_GRUPO,
    rotulo: "Excluir o grupo",
    variant: "destructive",
    desabilitado: ocupado,
    confirmar: {
      titulo: "Excluir o grupo?",
      descricao: "Os conflitos do grupo continuam no teste, soltos.",
      rotuloConfirmar: "Excluir grupo",
    },
  });
  return itens;
}

export const ACAO_RODAR_TESTE = "rodar-teste";
export const ACAO_EXCLUIR_TESTE = "excluir-teste";

/** Ações de um teste na lista de testes. Rodar com mudança não salva na regra fica para o editor. */
export function itensDoTeste(o: { podeGerir: boolean; ocupado: boolean; motivoRodar?: string }): AcaoItem[] {
  if (!o.podeGerir) return [];
  const ocupado = o.ocupado ? MOTIVO_OCUPADO : undefined;
  return [
    { tipo: "acao", id: ACAO_RODAR_TESTE, rotulo: "Rodar o teste", icone: Play, desabilitado: ocupado ?? o.motivoRodar },
    { tipo: "separador", id: "sep-excluir" },
    {
      tipo: "acao",
      id: ACAO_EXCLUIR_TESTE,
      rotulo: "Excluir o teste",
      icone: Trash2,
      variant: "destructive",
      desabilitado: ocupado,
      confirmar: {
        titulo: "Excluir o teste?",
        descricao: "A regra, os conflitos, as situações, os grupos e os comentários deste teste saem juntos.",
        rotuloConfirmar: "Excluir teste",
      },
    },
  ];
}
