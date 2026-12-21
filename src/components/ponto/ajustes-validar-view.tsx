"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CircleCheck, CircleX, Inbox } from "lucide-react";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import type { PedidoAjusteLinha } from "@/modules/ponto/pedido-ajuste/queries";
import { ACAO_LOTE_APROVAR, itensDeLoteAjustes, itensDoPedidoAjuste } from "@/modules/ponto/pedido-ajuste/acoes";
import { aprovarPedidoAjustePonto, recusarPedidoAjustePonto } from "@/modules/ponto/actions";
import { formatarDataHora } from "@/lib/utils";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import type { AcaoItem, AcaoItemAcao } from "@/components/ui/acoes";
import { AcoesMenuItens, BotaoAcoes } from "@/components/ui/acoes-menu";
import { BarraSelecao } from "@/components/ui/barra-selecao";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import { DicaMenuContexto } from "@/components/ui/dica-menu-contexto";
import { useLote } from "@/components/ui/use-lote";
import { useSelecao } from "@/components/ui/use-selecao";
import { acimaDoTeto, motivoAcimaDoTeto } from "@/lib/lote";
import { cn } from "@/lib/utils";

function dataBr(diaISO: string): string {
  const [a, m, d] = diaISO.split("-");
  const dia = new Date(`${diaISO}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "short", timeZone: "UTC" });
  return `${dia} ${d}/${m}/${a}`;
}

const ROTULO_DECIDIDO: Record<string, { texto: string; tom: "success" | "danger" | "neutral" }> = {
  aprovado: { texto: "Aprovado", tom: "success" },
  aprovado_automatico: { texto: "Aprovado automaticamente", tom: "success" },
  recusado: { texto: "Recusado", tom: "danger" },
  desatualizado: { texto: "Não aplicado (dia mudou)", tom: "neutral" },
};

/**
 * Fila "Ajustes a validar" (RH). Cada linha mostra o dia antes e depois e o motivo; Aprovar aplica,
 * Recusar pede um motivo que volta ao colaborador. Lote só aprova.
 */
export function AjustesValidarView({
  linhas,
  filtro,
  subnav,
}: {
  linhas: PedidoAjusteLinha[];
  filtro: "aguardando" | "decididos";
  subnav: React.ReactNode;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [recusando, setRecusando] = useState<PedidoAjusteLinha | null>(null);
  const [motivo, setMotivo] = useState("");
  const selecao = useSelecao();
  const lote = useLote();

  const selecionados = useMemo(() => linhas.filter((l) => selecao.marcado(l.id)), [linhas, selecao]);
  const emLote = selecionados.length > 1;
  const itensDoLote: AcaoItem[] = itensDeLoteAjustes().map((i) =>
    i.tipo === "acao" && acimaDoTeto(selecionados.length) ? { ...i, desabilitado: motivoAcimaDoTeto(selecionados.length) } : i,
  );

  function aprovar(l: PedidoAjusteLinha) {
    void (async () => {
      const ok = await confirm({
        title: "Aprovar ajuste?",
        description: `O ponto de ${l.nome} em ${dataBr(l.diaISO)} passa a ser ${l.depois}.`,
        confirmLabel: "Aprovar",
      });
      if (!ok) return;
      start(async () => {
        const r = await aprovarPedidoAjustePonto({ pedidoId: l.id });
        if (r.ok) toast.success("Ajuste aprovado e aplicado.");
        else toast.error(r.error);
        router.refresh();
      });
    })();
  }

  function confirmarRecusa() {
    if (!recusando) return;
    start(async () => {
      const r = await recusarPedidoAjustePonto({ pedidoId: recusando.id, motivo });
      if (r.ok) {
        toast.success("Ajuste recusado — o colaborador foi avisado.");
        setRecusando(null);
        setMotivo("");
        router.refresh();
      } else toast.error(r.error);
    });
  }

  async function executarLote(item: AcaoItemAcao) {
    if (item.id !== ACAO_LOTE_APROVAR || selecionados.length === 0) return;
    if (acimaDoTeto(selecionados.length)) {
      toast.error(motivoAcimaDoTeto(selecionados.length));
      return;
    }
    const nomes = new Map(selecionados.map((s) => [s.id, `${s.nome} · ${dataBr(s.diaISO)}`]));
    await lote.executar({
      ids: selecionados.map((s) => s.id),
      acao: (id) => aprovarPedidoAjustePonto({ pedidoId: id }),
      substantivo: ["ajuste", "ajustes"],
      verbo: ["aprovado", "aprovados"],
      rotulo: (id) => nomes.get(id) ?? id,
      confirmar: {
        titulo: (n) => `Aprovar ${n} ${n === 1 ? "ajuste" : "ajustes"}?`,
        descricao: "Cada ajuste é aplicado no ponto do colaborador. Os que estiverem desatualizados não são aplicados.",
        rotuloConfirmar: "Aprovar",
      },
      aoConcluir: () => {
        selecao.limpar();
        router.refresh();
      },
    });
  }

  function menuDa(l: PedidoAjusteLinha) {
    const proprios = itensDoPedidoAjuste(l);
    return {
      itens: emLote && selecao.marcado(l.id) ? itensDoLote : proprios,
      onSelect: (item: AcaoItemAcao) => {
        if (item.id.startsWith("lote-")) void executarLote(item);
        else if (item.id === "aprovar") aprovar(l);
        else if (item.id === "recusar") {
          setMotivo("");
          setRecusando(l);
        }
      },
      aoAbrir: (aberto: boolean) => {
        if (aberto) selecao.aoAbrirMenu(l.id);
      },
    };
  }

  const aguardando = filtro === "aguardando";

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Ajustes a validar"
        descricao="Ajustes que os colaboradores pediram no próprio ponto: só valem depois da validação do RH."
      />
      {subnav}

      <div className="flex flex-wrap gap-1">
        {(["aguardando", "decididos"] as const).map((f) => (
          <Link
            key={f}
            href={f === "aguardando" ? "/ponto/ajustes" : "/ponto/ajustes?ver=decididos"}
            aria-current={filtro === f ? "page" : undefined}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm",
              filtro === f ? "border-primary bg-primary/10 font-medium" : "text-muted-foreground hover:bg-accent",
            )}
          >
            {f === "aguardando" ? "Aguardando" : "Decididos (30 dias)"}
          </Link>
        ))}
      </div>

      {linhas.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={aguardando ? "Nenhum ajuste aguardando validação" : "Nenhum ajuste decidido nos últimos 30 dias"}
          description={
            aguardando
              ? "Quando um colaborador pedir ajuste no próprio ponto, o pedido aparece aqui. Sem decisão em 7 dias, ele é aprovado sozinho."
              : undefined
          }
        />
      ) : (
        <>
          {aguardando && <DicaMenuContexto />}
          <ul className="divide-y rounded-lg border bg-card">
            {linhas.map((l) => {
              const menu = menuDa(l);
              const marcado = selecao.marcado(l.id);
              const decidido = ROTULO_DECIDIDO[l.status];
              const conteudo = (
                <>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {aguardando && (
                      <Checkbox
                        className="shrink-0"
                        checked={marcado}
                        onCheckedChange={() => selecao.alternar(l.id)}
                        aria-label={`Selecionar o ajuste de ${l.nome}`}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-medium">{l.nome}</span>
                        <span className="text-sm capitalize text-muted-foreground">{dataBr(l.diaISO)}</span>
                        {l.desatualizado && <StatusBadge tone="neutral">Desatualizado</StatusBadge>}
                        {decidido && <StatusBadge tone={decidido.tom}>{decidido.texto}</StatusBadge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Pedido em {formatarDataHora(l.criadoEm)}
                        {aguardando &&
                          (l.diasParaAprovarSozinho > 0
                            ? ` · aprova sozinho em ${l.diasParaAprovarSozinho} ${l.diasParaAprovarSozinho === 1 ? "dia" : "dias"}`
                            : " · aprova sozinho na próxima rodada")}
                        {l.decididoEm && ` · decidido em ${formatarDataHora(l.decididoEm)}`}
                        {l.decididoPor && ` por ${l.decididoPor}`}
                      </p>
                    </div>
                    {aguardando && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 shrink-0 gap-1"
                          disabled={pending || !!l.bloqueio}
                          title={l.bloqueio ?? undefined}
                          onClick={() => {
                            setMotivo("");
                            setRecusando(l);
                          }}
                        >
                          <CircleX className="size-3.5" /> Recusar
                        </Button>
                        <Button
                          size="sm"
                          className="h-7 shrink-0 gap-1"
                          disabled={pending || !!l.bloqueio || l.desatualizado}
                          title={l.bloqueio ?? (l.desatualizado ? "O dia mudou depois do pedido." : undefined)}
                          onClick={() => aprovar(l)}
                        >
                          <CircleCheck className="size-3.5" /> Aprovar
                        </Button>
                      </>
                    )}
                    <BotaoAcoes
                      itens={menu.itens}
                      onSelect={menu.onSelect}
                      rotulo={`Ações do ajuste de ${l.nome}`}
                      className="size-7"
                    />
                  </div>
                  <div className="grid gap-1 rounded-sm bg-muted/40 px-2 py-1.5 text-xs sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <div className="min-w-0">
                      <span className="font-medium text-foreground">Antes:</span>{" "}
                      <span className="font-mono">{l.antes}</span>
                      <p className="break-words text-muted-foreground">{l.batidasAntes}</p>
                    </div>
                    <div className="min-w-0">
                      <span className="font-medium text-foreground">Pedido:</span>{" "}
                      <span className="font-mono">{l.depois}</span>
                      <p className="break-words text-muted-foreground">{l.batidasDepois}</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Motivo:</span> {l.justificativa}
                  </p>
                  {l.motivoRecusa && (
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">Resposta do RH:</span> {l.motivoRecusa}
                    </p>
                  )}
                  {l.bloqueio && aguardando && <Badge variant="outline">{l.bloqueio}</Badge>}
                </>
              );
              const classe = "space-y-1.5 px-3 py-2.5 data-[marcada=true]:bg-accent/40 data-[popup-open]:bg-muted/50";
              return (
                <ContextMenu key={l.id} onOpenChange={menu.aoAbrir}>
                  <ContextMenuTrigger render={<li className={classe} data-marcada={marcado} />}>{conteudo}</ContextMenuTrigger>
                  <ContextMenuContent>
                    <AcoesMenuItens itens={menu.itens} onSelect={menu.onSelect} />
                  </ContextMenuContent>
                </ContextMenu>
              );
            })}
          </ul>
        </>
      )}

      <BarraSelecao
        total={selecionados.length}
        itens={itensDoLote}
        onSelect={(item) => void executarLote(item)}
        onLimpar={selecao.limpar}
        substantivo={["ajuste", "ajustes"]}
        progresso={lote.progresso}
      />
      {lote.portal}

      <Dialog open={recusando !== null} onOpenChange={(o) => !o && setRecusando(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Recusar ajuste</DialogTitle>
            <DialogDescription>
              O ponto de {recusando?.nome} em {recusando ? dataBr(recusando.diaISO) : ""} continua como está. O motivo
              abaixo vai para o colaborador.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="motivo-recusa-ajuste">Motivo</Label>
              <textarea
                id="motivo-recusa-ajuste"
                rows={3}
                maxLength={1000}
                className="w-full resize-y rounded-sm border bg-background px-2 py-1.5 text-sm outline-none focus:border-primary"
                placeholder="Ex.: pelas câmeras, a volta do almoço foi às 13:40."
                aria-describedby="motivo-recusa-ajuste-dica"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
              <p id="motivo-recusa-ajuste-dica" className="text-xs text-muted-foreground">
                Mínimo de 5 caracteres.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRecusando(null)}>
              Cancelar
            </Button>
            <Button disabled={pending || motivo.trim().length < 5} onClick={confirmarRecusa}>
              {pending ? "Salvando…" : "Recusar ajuste"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
