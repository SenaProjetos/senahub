"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { rotuloRevisao } from "@/lib/utils";
import { previaReemissao, reemitirRevisao } from "@/modules/uploads/ciclo/actions";
import type { PedidoCiclo } from "@/components/projetos/arquivos/ciclo-acao-dialog";

type Previa = {
  revisaoId: string;
  rotulo: string;
  problemas: string[];
  carimboIlegivel: boolean;
  trocas: { ext: string; novoNome: string; antigoNome: string }[];
  erro?: string;
};

/**
 * Reemissão de revisão publicada (spec 2026-12-22): os arquivos da revisão em andamento viram a versão seguinte
 * da publicada. A prévia vem do servidor (mesma regra do escritor); quem decide de novo é `reemitirRevisao`.
 */
export function ReemissaoDialog({ pedido, onFechar }: { pedido: PedidoCiclo; onFechar: () => void }) {
  const router = useRouter();
  const [pendente, start] = useTransition();
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [motivo, setMotivo] = useState("");
  const [semCarimbo, setSemCarimbo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const revisaoId = pedido.ciclo.revisaoId;

  useEffect(() => {
    if (!revisaoId) return;
    let vivo = true;
    void previaReemissao({ revisaoId })
      .then((r) => {
        if (!vivo) return;
        setPrevia(
          r.ok
            ? { revisaoId, ...r.data }
            : { revisaoId, rotulo: "", problemas: [], carimboIlegivel: false, trocas: [], erro: r.error },
        );
      })
      .catch(() => vivo && setPrevia({ revisaoId, rotulo: "", problemas: [], carimboIlegivel: false, trocas: [], erro: "Não foi possível conferir os arquivos agora." }));
    return () => {
      vivo = false;
    };
  }, [revisaoId]);

  const atual = previa?.revisaoId === revisaoId ? previa : null;
  const rotulo = atual?.rotulo || (pedido.ciclo.anterior ? rotuloRevisao(pedido.ciclo.anterior.numero) : "");
  // Por que o botão está desabilitado, em texto (o leitor de tela recebe pelo aria-describedby).
  const porQueNao = !atual
    ? null
    : atual.erro || atual.problemas.length > 0
      ? "Corrija o que está acima para reemitir."
      : atual.carimboIlegivel && !semCarimbo
        ? "Confirme a reemissão sem a conferência do carimbo."
        : !motivo.trim()
          ? "Informe o motivo para reemitir."
          : null;
  const bloqueia = !atual || porQueNao !== null;

  function executar() {
    if (!revisaoId) return;
    setErro(null);
    start(async () => {
      const r = await reemitirRevisao({ revisaoId, motivo, confirmarSemCarimbo: semCarimbo });
      if (!r.ok) {
        setErro(r.error);
        return;
      }
      toast.success(`${rotulo} reemitida (v${r.data.versao}).`);
      onFechar();
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && !pendente && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{rotulo ? `Reemitir como ${rotulo}` : "Reemitir revisão"}</DialogTitle>
          <DialogDescription>
            <span className="block truncate font-medium text-foreground/80" title={pedido.nome}>{pedido.nome}</span>
            Correção só de formatação: os arquivos desta revisão viram a versão seguinte da {rotulo} publicada, e esta
            revisão deixa de existir.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          {!atual && <p role="status" className="text-sm text-muted-foreground">Conferindo os arquivos e o carimbo…</p>}
          {atual && atual.trocas.length > 0 && (
            <ul className="space-y-1 rounded-md border px-3 py-2 text-sm">
              {atual.trocas.map((t) => (
                <li key={t.ext} className="flex min-w-0 items-center gap-2">
                  <span className="w-10 shrink-0 font-mono text-xs uppercase text-muted-foreground">{t.ext}</span>
                  <span className="truncate" title={t.novoNome}>{t.novoNome}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">substitui o atual</span>
                </li>
              ))}
            </ul>
          )}
          {atual && (atual.erro || atual.problemas.length > 0) && (
            <div role="alert" className="whitespace-pre-line rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {atual.erro ?? (atual.problemas.length === 1 ? atual.problemas[0] : `Corrija antes de reemitir:\n${atual.problemas.map((p) => `• ${p}`).join("\n")}`)}
            </div>
          )}
          {atual?.carimboIlegivel && atual.problemas.length === 0 && (
            <div className="space-y-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
              <p role="alert">O carimbo do PDF não pôde ser lido, então a revisão do carimbo não foi conferida.</p>
              <label className="flex items-start gap-2">
                <Checkbox checked={semCarimbo} disabled={pendente} onCheckedChange={(v) => setSemCarimbo(v === true)} />
                <span>Reemitir mesmo assim (fica registrado no histórico).</span>
              </label>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="reemissao-motivo">Motivo (obrigatório)</Label>
            <textarea
              id="reemissao-motivo"
              value={motivo}
              maxLength={500}
              disabled={pendente}
              onChange={(ev) => setMotivo(ev.target.value)}
              placeholder="Ex.: troca da logomarca do contratado no carimbo"
              className="min-h-20 w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Link público, portal e QR passam a servir os arquivos novos. Os anteriores ficam no histórico do documento.
          </p>
          {erro && (
            <p role="alert" className="whitespace-pre-line rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {erro}
            </p>
          )}
          {porQueNao && (
            <p id="reemissao-por-que-nao" className="text-xs text-muted-foreground">
              {porQueNao}
            </p>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={pendente}>Cancelar</Button>
          <Button onClick={executar} disabled={pendente || bloqueia} aria-describedby={porQueNao ? "reemissao-por-que-nao" : undefined}>
            {pendente ? "Aguarde…" : "Reemitir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
