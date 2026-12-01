"use client";

import { useTransition } from "react";
import Link from "next/link";
import { BarChart3, PlayCircle, Search, Settings2 } from "lucide-react";

import { cn } from "@/lib/utils";

import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SETORES_GUIA } from "@/lib/guias";
import { useSetParams } from "@/lib/use-set-param";
import type { CartaoVideo as Cartao } from "@/modules/treinamentos/queries";

import { CartaoVideo, GRADE_VIDEOS, type ProgressoDoVideo } from "./cartao-video";

const TODAS = "__todas";

export function TreinamentosView({
  videos,
  setoresComVideo,
  disciplinas,
  filtros,
  podeGerir,
  temAlcance,
  progresso,
  algumPublicado,
}: {
  videos: Cartao[];
  setoresComVideo: string[];
  disciplinas: { id: string; nome: string }[];
  filtros: { setor: string | null; disciplina: string | null; q: string };
  podeGerir: boolean;
  /** Admin, RH ou líder: vê o Engajamento (E2). */
  temAlcance: boolean;
  progresso: Record<string, ProgressoDoVideo>;
  algumPublicado: boolean;
}) {
  const setParamsDireto = useSetParams();
  // Filtro trocado: a lista atual esmaece até a nova chegar.
  const [pendente, startTransition] = useTransition();
  const setParams = (u: Record<string, string | null>) => startTransition(() => setParamsDireto(u));
  const comFiltro = !!(filtros.setor || filtros.disciplina || filtros.q);
  const grupos = SETORES_GUIA.map((s) => ({ ...s, itens: videos.filter((v) => v.setor === s.chave) })).filter((g) => g.itens.length > 0);

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Treinamentos"
        descricao="Vídeos curtos que mostram, na prática, como usar cada parte do SenaHub."
        acoes={
          podeGerir || temAlcance ? (
            <>
              {temAlcance && (
                <Button size="sm" variant="outline" render={<Link href="/guias/treinamentos/engajamento" />}>
                  <BarChart3 className="size-4" aria-hidden /> Engajamento
                </Button>
              )}
              {podeGerir && (
                <Button size="sm" variant="outline" render={<Link href="/guias/treinamentos/gerenciar" />}>
                  <Settings2 className="size-4" aria-hidden /> Gerenciar
                </Button>
              )}
            </>
          ) : undefined
        }
      />

      {algumPublicado && (
        <div className="space-y-3">
          <form
            // `key`: voltar/avançar no navegador muda a busca da URL e o campo acompanha.
            key={filtros.q}
            role="search"
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
              setParams({ q: q || null });
            }}
          >
            <div className="relative min-w-0 flex-1 basis-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input name="q" defaultValue={filtros.q} placeholder="Buscar por título, descrição ou capítulo" aria-label="Buscar treinamentos" className="pl-8" />
            </div>
            {disciplinas.length > 0 && (
              <Select value={filtros.disciplina ?? TODAS} onValueChange={(v) => setParams({ disciplina: !v || v === TODAS ? null : v })}>
                <SelectTrigger className="w-full sm:w-56" aria-label="Disciplina">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODAS}>Todas as disciplinas</SelectItem>
                  {disciplinas.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button type="submit" size="sm" variant="secondary">
              Buscar
            </Button>
          </form>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Setor">
            <Button size="sm" variant={!filtros.setor ? "secondary" : "ghost"} aria-pressed={!filtros.setor} onClick={() => setParams({ setor: null })}>
              Todos
            </Button>
            {SETORES_GUIA.filter((s) => setoresComVideo.includes(s.chave)).map((s) => (
              <Button
                key={s.chave}
                size="sm"
                variant={filtros.setor === s.chave ? "secondary" : "ghost"}
                aria-pressed={filtros.setor === s.chave}
                onClick={() => setParams({ setor: s.chave })}
              >
                {s.titulo}
              </Button>
            ))}
          </div>
        </div>
      )}

      {videos.length === 0 ? (
        comFiltro ? (
          <EmptyState
            icon={Search}
            title="Nenhum vídeo encontrado com esses filtros."
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setParams({ setor: null, disciplina: null, q: null });
                }}
              >
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={PlayCircle}
            title="Ainda não há treinamentos publicados."
            description={podeGerir ? "Cadastre o primeiro vídeo em Gerenciar." : "Quando a equipe publicar um vídeo, ele aparece aqui."}
            action={
              podeGerir ? (
                <Button size="sm" render={<Link href="/guias/treinamentos/gerenciar" />}>
                  <Settings2 className="size-4" aria-hidden /> Gerenciar
                </Button>
              ) : undefined
            }
          />
        )
      ) : (
        grupos.map((g) => (
          <section key={g.chave} className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <g.icone className="size-4 text-muted-foreground" aria-hidden /> {g.titulo}
            </h3>
            <div className={cn(GRADE_VIDEOS, pendente && "opacity-60 transition-opacity")} aria-busy={pendente}>
              {g.itens.map((v) => (
                <CartaoVideo key={v.id} v={v} progresso={progresso[v.id]} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
