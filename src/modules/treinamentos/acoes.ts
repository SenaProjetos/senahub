import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Eye, EyeOff, Pencil, PlayCircle, Trash2, ExternalLink } from "lucide-react";

import type { AcaoItem } from "@/components/ui/acoes";

import { linkNoYoutube } from "./youtube";

/**
 * Ações de um vídeo na tela de gestão — **puras** (ADR-0002). O mesmo array alimenta o menu de contexto, o `...` e a
 * barra de seleção. Só aparece para quem gerencia, então não recebe permissão; o que o ESTADO impede vem desabilitado
 * com a mesma frase do `ActionError` do serviço.
 */
export type VideoParaAcoes = {
  id: string;
  youtubeId: string;
  publicado: boolean;
  arquivado: boolean;
  primeiroDoSetor: boolean;
  ultimoDoSetor: boolean;
  /** Já tem engajamento registrado (E2): não sai de vez nem troca de link. */
  temVisualizacao: boolean;
};

export const ACAO_EDITAR = "editar-video";
export const ACAO_PUBLICAR = "publicar-video";
export const ACAO_DESPUBLICAR = "despublicar-video";
export const ACAO_SUBIR = "subir-video";
export const ACAO_DESCER = "descer-video";
export const ACAO_ARQUIVAR = "arquivar-video";
export const ACAO_DESARQUIVAR = "desarquivar-video";
export const ACAO_EXCLUIR = "excluir-video";

export const MOTIVO_JA_PRIMEIRO = "O vídeo já é o primeiro do setor.";
export const MOTIVO_JA_ULTIMO = "O vídeo já é o último do setor.";
export const MOTIVO_EXCLUIR_SO_ARQUIVADO = "Arquive o vídeo antes de excluí-lo.";
export const MOTIVO_ARQUIVADO_NAO_PUBLICA = "Desarquive o vídeo antes de publicá-lo.";
export const MOTIVO_EXCLUIR_COM_VISUALIZACAO = "Este vídeo já tem visualizações. Arquive em vez de excluir.";
export const MOTIVO_LINK_COM_VISUALIZACAO = "Este vídeo já tem visualizações. Para trocar o vídeo, arquive este e cadastre outro.";

export const hrefDoVideo = (id: string) => `/guias/treinamentos/${id}`;

/** `ordenavel`: falso nas abas filtradas (a ordem inclui vídeos escondidos, e mover pareceria não fazer nada). */
export function itensDoVideo(v: VideoParaAcoes, { ordenavel = true }: { ordenavel?: boolean } = {}): AcaoItem[] {
  const editar: AcaoItem = { tipo: "acao", id: ACAO_EDITAR, rotulo: "Editar", icone: Pencil };
  const youtube: AcaoItem = { tipo: "link", id: "abrir-youtube", rotulo: "Abrir no YouTube", icone: ExternalLink, href: linkNoYoutube(v.youtubeId), novaAba: true };
  const excluir: AcaoItem = {
    tipo: "acao",
    id: ACAO_EXCLUIR,
    rotulo: "Excluir de vez",
    icone: Trash2,
    variant: "destructive",
    desabilitado: !v.arquivado ? MOTIVO_EXCLUIR_SO_ARQUIVADO : v.temVisualizacao ? MOTIVO_EXCLUIR_COM_VISUALIZACAO : undefined,
    confirmar: { titulo: "Excluir este vídeo?", descricao: "Ele sai do catálogo. O vídeo no YouTube não muda.", rotuloConfirmar: "Excluir" },
  };

  if (v.arquivado) {
    return [
      editar,
      youtube,
      { tipo: "separador", id: "sep-arquivo" },
      { tipo: "acao", id: ACAO_DESARQUIVAR, rotulo: "Desarquivar", icone: ArchiveRestore, dica: "Volta como rascunho." },
      excluir,
    ];
  }

  return [
    editar,
    { tipo: "link", id: "assistir-video", rotulo: "Assistir", icone: PlayCircle, href: hrefDoVideo(v.id) },
    youtube,
    { tipo: "separador", id: "sep-publicacao" },
    v.publicado
      ? { tipo: "acao", id: ACAO_DESPUBLICAR, rotulo: "Voltar para rascunho", icone: EyeOff, dica: "A equipe deixa de ver o vídeo." }
      : { tipo: "acao", id: ACAO_PUBLICAR, rotulo: "Publicar", icone: Eye, dica: "A equipe passa a ver o vídeo." },
    ...(ordenavel
      ? ([
          { tipo: "acao", id: ACAO_SUBIR, rotulo: "Mover para cima", icone: ArrowUp, desabilitado: v.primeiroDoSetor ? MOTIVO_JA_PRIMEIRO : undefined },
          { tipo: "acao", id: ACAO_DESCER, rotulo: "Mover para baixo", icone: ArrowDown, desabilitado: v.ultimoDoSetor ? MOTIVO_JA_ULTIMO : undefined },
        ] satisfies AcaoItem[])
      : []),
    { tipo: "separador", id: "sep-arquivo" },
    { tipo: "acao", id: ACAO_ARQUIVAR, rotulo: "Arquivar", icone: Archive, dica: "Some de todas as telas da equipe." },
    excluir,
  ];
}

/** Barra de seleção da gestão. */
export function itensDoLote(): AcaoItem[] {
  return [
    { tipo: "acao", id: ACAO_PUBLICAR, rotulo: "Publicar", icone: Eye },
    { tipo: "acao", id: ACAO_ARQUIVAR, rotulo: "Arquivar", icone: Archive },
  ];
}
