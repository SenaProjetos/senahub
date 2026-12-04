"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CLASSE_TEXTAREA } from "@/components/atas/motivo-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { solicitarItemDicionario } from "@/modules/planejamento/dicionario/solicitacao-actions";

/**
 * "Não achei: solicitar item novo" (R6/R17). A linha fica em GEN; quando uma conta principal atende, a tarefa nova é
 * aplicada nela se ela ainda estiver em GEN.
 */
export function SolicitarItemDialog({
  linha,
  projetoId,
  disciplinaCatalogoId,
  onFechar,
}: {
  linha: { id: string; nome: string };
  projetoId: string;
  disciplinaCatalogoId: string | null;
  onFechar: () => void;
}) {
  const [pending, start] = useTransition();
  const [nome, setNome] = useState(linha.nome);
  const [observacao, setObservacao] = useState("");

  function enviar() {
    start(async () => {
      const r = await solicitarItemDicionario({
        nomeSugerido: nome.trim(),
        disciplinaCatalogoId,
        observacao: observacao.trim() || null,
        projetoId,
        eapTarefaId: linha.id,
      });
      if (r.ok) {
        toast.success("Pedido enviado às contas principais.");
        onFechar();
      } else toast.error(r.error);
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pedir tarefa nova no dicionário</DialogTitle>
          <DialogDescription>A linha fica em GEN até o pedido ser atendido.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="pedido-nome">Nome da tarefa</Label>
            <Input id="pedido-nome" value={nome} autoFocus onChange={(e) => setNome(e.target.value)} maxLength={150} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pedido-obs">Observação (opcional)</Label>
            <textarea id="pedido-obs" rows={3} className={CLASSE_TEXTAREA} value={observacao} onChange={(e) => setObservacao(e.target.value)} maxLength={500} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={pending}>Cancelar</Button>
          <Button onClick={enviar} disabled={pending || nome.trim().length < 3}>{pending ? "Enviando…" : "Enviar pedido"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
