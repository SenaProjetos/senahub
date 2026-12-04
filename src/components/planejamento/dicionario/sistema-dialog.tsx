"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { criarSistemaDicionario, editarSistemaDicionario } from "@/modules/planejamento/dicionario/actions";
import type { SistemaDaLista } from "@/modules/planejamento/dicionario/queries";

/** Criar ou renomear um sistema (R15). A sigla não muda depois de criada; sistema não se apaga, desativa. */
export function SistemaDialog({ sistema, onFechar, onSalvo }: { sistema?: SistemaDaLista; onFechar: () => void; onSalvo: () => void }) {
  const [pending, start] = useTransition();
  const [sigla, setSigla] = useState(sistema?.sigla ?? "");
  const [nome, setNome] = useState(sistema?.nome ?? "");
  const siglaOk = /^[A-Z0-9]{2,4}$/.test(sigla);

  function salvar() {
    start(async () => {
      const r = sistema
        ? await editarSistemaDicionario({ id: sistema.id, nome: nome.trim(), ativo: sistema.ativo })
        : await criarSistemaDicionario({ sigla, nome: nome.trim() });
      if (r.ok) {
        toast.success(sistema ? "Sistema atualizado." : "Sistema criado.");
        onSalvo();
      } else toast.error(r.error);
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{sistema ? `Editar sistema ${sistema.sigla}` : "Novo sistema"}</DialogTitle>
          <DialogDescription>A sigla não muda depois de criada.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-28 space-y-1.5">
            <Label htmlFor="sis-sigla">Sigla</Label>
            <Input
              id="sis-sigla"
              value={sigla}
              disabled={!!sistema}
              maxLength={4}
              className="font-mono uppercase"
              aria-invalid={(sigla !== "" && !siglaOk) || undefined}
              onChange={(e) => setSigla(e.target.value.toUpperCase())}
            />
          </div>
          <div className="min-w-48 flex-1 space-y-1.5">
            <Label htmlFor="sis-nome">Nome</Label>
            <Input id="sis-nome" value={nome} autoFocus onChange={(e) => setNome(e.target.value)} maxLength={80} />
          </div>
        </div>
        {sigla !== "" && !siglaOk && <p className="text-xs text-destructive">Sigla com 2 a 4 letras ou números.</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={pending}>Cancelar</Button>
          <Button onClick={salvar} disabled={pending || !siglaOk || nome.trim().length < 2}>{pending ? "Salvando…" : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
