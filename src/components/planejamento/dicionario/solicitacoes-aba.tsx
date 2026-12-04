"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CLASSE_TEXTAREA } from "@/components/atas/motivo-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { LinhaComMenu } from "@/components/ui/linha-com-menu";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AcaoItemAcao } from "@/components/ui/acoes";
import { formatarData } from "@/lib/utils";
import { ACAO_ATENDER, itensDeSolicitacao } from "@/modules/planejamento/dicionario/acoes";
import type { ItemDaLista, SolicitacaoDaLista } from "@/modules/planejamento/dicionario/queries";
import { atenderSolicitacaoDicionario, recusarSolicitacaoDicionario } from "@/modules/planejamento/dicionario/solicitacao-actions";
import { ItemDicionarioDialog, type CatalogosDoFormulario } from "./item-dicionario-dialog";

/** Fila de pedidos de item novo (só contas principais): atender cria a tarefa; recusar pede resposta a quem pediu. */
export function SolicitacoesAba({
  solicitacoes,
  itens,
  catalogos,
}: {
  solicitacoes: SolicitacaoDaLista[];
  itens: ItemDaLista[];
  catalogos: CatalogosDoFormulario;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [atendendo, setAtendendo] = useState<SolicitacaoDaLista | null>(null);
  const [recusando, setRecusando] = useState<SolicitacaoDaLista | null>(null);
  const [resposta, setResposta] = useState("");

  function aoAcao(s: SolicitacaoDaLista, a: AcaoItemAcao) {
    if (a.id === ACAO_ATENDER) setAtendendo(s);
    else {
      setResposta("");
      setRecusando(s);
    }
  }

  function recusar() {
    if (!recusando) return;
    start(async () => {
      const r = await recusarSolicitacaoDicionario({ solicitacaoId: recusando.id, resposta });
      if (r.ok) {
        toast.success("Pedido recusado.");
        setRecusando(null);
        router.refresh();
      } else toast.error(r.error);
    });
  }

  if (solicitacoes.length === 0) {
    return <EmptyState icon={Inbox} title="Nenhum pedido aberto" description="Os pedidos de tarefa nova feitos na EAP aparecem aqui." />;
  }

  return (
    <>
      <ul className="divide-y rounded-md border px-3">
        {solicitacoes.map((s) => {
          const acoes = itensDeSolicitacao({ status: "aberta" }, { podeGerir: true });
          return (
            <LinhaComMenu key={s.id} itens={acoes} onSelect={(a) => aoAcao(s, a)} render={<li className="group flex flex-wrap items-start gap-3 py-3" />}>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-sm font-medium">{s.nomeSugerido}</p>
                <p className="text-xs text-muted-foreground">
                  {s.solicitante} · {formatarData(s.criadoEm)}
                  {s.disciplinaNome ? ` · ${s.disciplinaNome}` : ""}
                  {s.projeto ? ` · ${s.projeto}` : ""}
                  {s.linha ? ` · linha “${s.linha}”` : ""}
                </p>
                {s.observacao && <p className="text-xs">{s.observacao}</p>}
              </div>
              <BotaoAcoes itens={acoes} onSelect={(a) => aoAcao(s, a)} rotulo={`Ações do pedido ${s.nomeSugerido}`} />
            </LinhaComMenu>
          );
        })}
      </ul>

      {atendendo && (
        <ItemDicionarioDialog
          tituloCriar={`Atender: ${atendendo.nomeSugerido}`}
          inicial={{ nome: atendendo.nomeSugerido, disciplinaCatalogoId: atendendo.disciplinaCatalogoId }}
          itens={itens}
          catalogos={catalogos}
          salvarComo={(item) => atenderSolicitacaoDicionario({ solicitacaoId: atendendo.id, item })}
          onFechar={() => setAtendendo(null)}
          onSalvo={() => {
            setAtendendo(null);
            router.refresh();
          }}
        />
      )}

      <Dialog open={!!recusando} onOpenChange={(o) => !o && setRecusando(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Recusar “{recusando?.nomeSugerido}”</DialogTitle>
            <DialogDescription>A resposta vai para quem pediu. Diga qual tarefa usar no lugar, se houver.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="dic-resposta">Resposta</Label>
            <textarea id="dic-resposta" rows={3} className={CLASSE_TEXTAREA} value={resposta} onChange={(e) => setResposta(e.target.value)} maxLength={500} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRecusando(null)} disabled={pending}>Cancelar</Button>
            <Button onClick={recusar} disabled={pending || resposta.trim().length < 3}>{pending ? "Enviando…" : "Recusar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
