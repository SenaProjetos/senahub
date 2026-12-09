"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Plus, Video } from "lucide-react";
import { toast } from "sonner";

import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import type { AcaoItemAcao } from "@/components/ui/acoes";
import { AcoesMenuItens, BotaoAcoes } from "@/components/ui/acoes-menu";
import { BarraSelecao } from "@/components/ui/barra-selecao";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { useLote } from "@/components/ui/use-lote";
import { useSelecao } from "@/components/ui/use-selecao";
import { useSetParams } from "@/lib/use-set-param";
import { cn, formatarDataHora } from "@/lib/utils";
import { SETORES_GUIA } from "@/lib/guias";
import {
  ACAO_ARQUIVAR,
  ACAO_DESARQUIVAR,
  ACAO_DESCER,
  ACAO_DESPUBLICAR,
  ACAO_EDITAR,
  ACAO_EXCLUIR,
  ACAO_PUBLICAR,
  ACAO_SUBIR,
  itensDoLote,
  itensDoVideo,
} from "@/modules/treinamentos/acoes";
import {
  arquivarVideoAction,
  desarquivarVideoAction,
  despublicarVideoAction,
  excluirVideoAction,
  moverVideoAction,
  publicarVideoAction,
} from "@/modules/treinamentos/actions";
import { formatarTempo } from "@/modules/treinamentos/capitulos";
import type { LinhaGestao } from "@/modules/treinamentos/queries";
import { avisoPermissaoInexistente } from "@/modules/treinamentos/restricao";
import { tituloDoSetor } from "@/modules/treinamentos/setor";
import { urlDaMiniatura } from "@/modules/treinamentos/youtube";

import { SeloRestrito } from "./selo-restrito";
import { VideoDialog } from "./video-dialog";

type Situacao = "rascunho" | "publicado" | "arquivado";

const ABAS: { valor: Situacao | null; rotulo: string }[] = [
  { valor: null, rotulo: "Em uso" },
  { valor: "rascunho", rotulo: "Rascunhos" },
  { valor: "publicado", rotulo: "Publicados" },
  { valor: "arquivado", rotulo: "Arquivados" },
];

const VAZIO: Record<Situacao | "uso", { titulo: string; descricao: string }> = {
  uso: { titulo: "Nenhum vídeo por aqui.", descricao: "Cole o link de um vídeo não listado do YouTube para começar." },
  rascunho: { titulo: "Nenhum rascunho.", descricao: "Vídeo novo nasce como rascunho até você publicar." },
  publicado: { titulo: "Nenhum vídeo publicado.", descricao: "Publique um rascunho para a equipe ver." },
  arquivado: { titulo: "Nenhum vídeo arquivado.", descricao: "Vídeos arquivados somem para a equipe e ficam aqui." },
};

function BadgeSituacao({ v }: { v: LinhaGestao }) {
  if (v.arquivado) return <StatusBadge tone="neutral">Arquivado</StatusBadge>;
  return v.publicado ? <StatusBadge tone="success">Publicado</StatusBadge> : <StatusBadge tone="warning">Rascunho</StatusBadge>;
}

export function GestaoTreinamentosView({
  videos,
  disciplinas,
  situacao,
}: {
  videos: LinhaGestao[];
  disciplinas: { id: string; nome: string }[];
  situacao: Situacao | null;
}) {
  const setParams = useSetParams();
  const confirm = useConfirm();
  const selecao = useSelecao();
  const lote = useLote();
  const [, startTransition] = useTransition();
  const [dialogo, setDialogo] = useState<{ video: LinhaGestao | null } | null>(null);

  const porId = useMemo(() => new Map(videos.map((v) => [v.id, v])), [videos]);
  const selecionados = useMemo(() => videos.filter((v) => selecao.marcado(v.id)), [videos, selecao]);
  const grupos = useMemo(
    () =>
      SETORES_GUIA.map((s) => ({ setor: s.chave, titulo: s.titulo, itens: videos.filter((v) => v.setor === s.chave) })).filter(
        (g) => g.itens.length > 0,
      ),
    [videos],
  );

  function rodar(p: Promise<{ ok: boolean; error?: string }>, sucesso: string) {
    startTransition(async () => {
      const r = await p.catch(() => ({ ok: false, error: "Não foi possível concluir. Confira a conexão e tente de novo." }));
      if (r.ok) {
        // A action revalida /guias: a página volta renderizada na própria resposta, sem router.refresh().
        toast.success(sucesso);
      } else toast.error(r.error);
    });
  }

  async function aoEscolher(v: LinhaGestao, item: AcaoItemAcao) {
    if (item.confirmar) {
      const ok = await confirm({
        title: item.confirmar.titulo,
        description: item.confirmar.descricao,
        confirmLabel: item.confirmar.rotuloConfirmar,
        variant: item.variant === "destructive" ? "destructive" : "default",
      });
      if (!ok) return;
    }
    switch (item.id) {
      case ACAO_EDITAR:
        setDialogo({ video: v });
        return;
      case ACAO_PUBLICAR:
        return rodar(publicarVideoAction({ id: v.id }), "Vídeo publicado.");
      case ACAO_DESPUBLICAR:
        return rodar(despublicarVideoAction({ id: v.id }), "Vídeo voltou para rascunho.");
      case ACAO_SUBIR:
        return rodar(moverVideoAction({ id: v.id, direcao: "subir" }), "Ordem atualizada.");
      case ACAO_DESCER:
        return rodar(moverVideoAction({ id: v.id, direcao: "descer" }), "Ordem atualizada.");
      case ACAO_ARQUIVAR:
        return rodar(arquivarVideoAction({ id: v.id }), "Vídeo arquivado.");
      case ACAO_DESARQUIVAR:
        return rodar(desarquivarVideoAction({ id: v.id }), "Vídeo desarquivado como rascunho.");
      case ACAO_EXCLUIR:
        return rodar(excluirVideoAction({ id: v.id }), "Vídeo excluído do catálogo.");
    }
  }

  async function aoEscolherLote(item: AcaoItemAcao) {
    const ids = selecionados.map((v) => v.id);
    const rotulo = (id: string) => porId.get(id)?.titulo ?? id;
    if (item.id === ACAO_PUBLICAR) {
      await lote.executar({
        ids,
        acao: (id) => publicarVideoAction({ id }),
        substantivo: ["vídeo", "vídeos"],
        verbo: ["publicado", "publicados"],
        rotulo,
        aoConcluir: selecao.limpar,
      });
    } else if (item.id === ACAO_ARQUIVAR) {
      await lote.executar({
        ids,
        acao: (id) => arquivarVideoAction({ id }),
        substantivo: ["vídeo", "vídeos"],
        verbo: ["arquivado", "arquivados"],
        rotulo,
        confirmar: { titulo: (n) => `Arquivar ${n} ${n === 1 ? "vídeo" : "vídeos"}?`, descricao: "Eles somem de todas as telas da equipe.", rotuloConfirmar: "Arquivar" },
        aoConcluir: selecao.limpar,
      });
    }
  }

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Gerenciar treinamentos"
        descricao="Cadastre, publique e ordene os vídeos de treinamento da equipe."
        trilha={[{ label: "Treinamentos", href: "/guias/treinamentos" }, { label: "Gerenciar" }]}
        acoes={
          <Button size="sm" onClick={() => setDialogo({ video: null })}>
            <Plus className="size-4" aria-hidden /> Novo vídeo
          </Button>
        }
      />

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Situação">
        {ABAS.map((a) => (
          <Button
            key={a.rotulo}
            size="sm"
            aria-pressed={situacao === a.valor}
            variant={situacao === a.valor ? "secondary" : "ghost"}
            onClick={() => setParams({ situacao: a.valor })}
          >
            {a.rotulo}
          </Button>
        ))}
      </div>

      {videos.length === 0 ? (
        <EmptyState
          icon={Video}
          title={VAZIO[situacao ?? "uso"].titulo}
          description={VAZIO[situacao ?? "uso"].descricao}
          action={
            situacao === "arquivado" ? undefined : (
              <Button size="sm" onClick={() => setDialogo({ video: null })}>
                <Plus className="size-4" aria-hidden /> Novo vídeo
              </Button>
            )
          }
        />
      ) : (
        grupos.map((g) => (
          <section key={g.setor} className="overflow-hidden rounded-lg border">
            <h3 className="border-b bg-muted/40 px-3 py-2 text-sm font-semibold">{g.titulo}</h3>
            <ul className="divide-y">
              {g.itens.map((v) => (
                <LinhaVideo
                  key={v.id}
                  v={v}
                  ordenavel={situacao === null}
                  marcado={selecao.marcado(v.id)}
                  emLote={selecionados.length > 1}
                  onAlternar={() => selecao.alternar(v.id)}
                  onAbrirMenu={() => selecao.aoAbrirMenu(v.id)}
                  onEscolher={(item) => void (item.id.startsWith("lote:") ? aoEscolherLote({ ...item, id: item.id.slice(5) }) : aoEscolher(v, item))}
                />
              ))}
            </ul>
          </section>
        ))
      )}

      <BarraSelecao
        total={selecionados.length}
        itens={itensDoLote()}
        onSelect={(item) => void aoEscolherLote(item)}
        onLimpar={selecao.limpar}
        substantivo={["vídeo", "vídeos"]}
        progresso={lote.progresso}
      />
      {lote.portal}

      {dialogo && (
        // `key`: trocar de "Novo vídeo" para o já cadastrado monta o formulário do zero, com os dados dele.
        <VideoDialog
          key={dialogo.video?.id ?? "novo"}
          video={dialogo.video}
          disciplinas={disciplinas}
          onFechar={() => setDialogo(null)}
          onEditarExistente={(id) => {
            const existente = porId.get(id);
            setDialogo(existente ? { video: existente } : null);
            if (!existente) toast.info("O vídeo já cadastrado está em outra aba (talvez em Arquivados).");
          }}
        />
      )}
    </div>
  );
}

/** Linha no nível do módulo: definida dentro do pai ela remontaria a cada render e fecharia o menu aberto. */
function LinhaVideo({
  v,
  ordenavel,
  marcado,
  emLote,
  onAlternar,
  onAbrirMenu,
  onEscolher,
}: {
  v: LinhaGestao;
  ordenavel: boolean;
  marcado: boolean;
  emLote: boolean;
  onAlternar(): void;
  onAbrirMenu(): void;
  onEscolher(item: AcaoItemAcao): void;
}) {
  const itens =
    emLote && marcado ? itensDoLote().map((i) => (i.tipo === "acao" ? { ...i, id: `lote:${i.id}` } : i)) : itensDoVideo(v, { ordenavel });
  return (
    <ContextMenu onOpenChange={(aberto) => aberto && onAbrirMenu()}>
      <ContextMenuTrigger
        render={<li className={cn("flex flex-wrap items-center gap-3 px-3 py-2", "data-[marcada=true]:bg-accent/40 data-[popup-open]:bg-muted/50")} data-marcada={marcado} />}
      >
        <Checkbox checked={marcado} onCheckedChange={onAlternar} aria-label={`Selecionar ${v.titulo}`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={urlDaMiniatura(v.youtubeId)} alt="" width={96} height={54} loading="lazy" className="aspect-video w-24 shrink-0 rounded-sm object-cover" />
        <div className="min-w-0 flex-1 basis-48">
          {v.arquivado ? (
            // Arquivado não tem página de assistir (404): sem link.
            <p className="truncate text-sm font-medium">{v.titulo}</p>
          ) : (
            <Link href={`/guias/treinamentos/${v.id}`} className="block truncate text-sm font-medium hover:underline">
              {v.titulo}
            </Link>
          )}
          <p className="truncate text-xs text-muted-foreground">
            {[tituloDoSetor(v.setor), v.disciplina?.nome, v.duracaoSeg ? formatarTempo(v.duracaoSeg) : null, `atualizado em ${formatarDataHora(v.atualizadoEm)}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {v.foraDoCatalogo.map((chave) => (
            <p key={chave} className="text-xs font-medium text-destructive-text">
              {avisoPermissaoInexistente(chave)}
            </p>
          ))}
        </div>
        {v.permissoes.length > 0 ? (
          <SeloRestrito permissoes={v.permissoes} contagem />
        ) : (
          <span className="text-xs text-muted-foreground" title="Quem vê: todo colaborador">
            Todos<span className="sr-only"> os colaboradores veem</span>
          </span>
        )}
        <BadgeSituacao v={v} />
        <BotaoAcoes itens={itens} onSelect={onEscolher} rotulo={`Ações do vídeo ${v.titulo}`} className="size-8" />
      </ContextMenuTrigger>
      <ContextMenuContent>
        <AcoesMenuItens itens={itens} onSelect={onEscolher} />
      </ContextMenuContent>
    </ContextMenu>
  );
}
