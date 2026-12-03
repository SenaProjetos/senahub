"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { NotebookPen } from "lucide-react";
import { criarEntradaCoordenacao } from "@/modules/projetos/diario/actions";
import { diaDeSaoPaulo } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * "Registrar no diário" da anotação: grava uma entrada no diário da COORDENAÇÃO ligada à atividade. O texto nasce da
 * anotação, mas é outra coisa: editar aqui não muda a anotação, e a anotação segue viva depois.
 */
export function RegistrarDiarioDialog({
  projetoId,
  linha,
  textoInicial,
  open,
  onOpenChange,
  onRegistrado,
}: {
  projetoId: string;
  linha: { id: string; nome: string };
  textoInicial: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRegistrado?: () => void;
}) {
  const [pending, start] = useTransition();
  const hoje = diaDeSaoPaulo();
  const [texto, setTexto] = useState(textoInicial);
  const [data, setData] = useState(hoje);
  // Reabrir o diálogo recomeça do texto da anotação e de hoje.
  const [aberto, setAberto] = useState(open);
  if (open !== aberto) {
    setAberto(open);
    if (open) {
      setTexto(textoInicial);
      setData(hoje);
    }
  }

  function registrar() {
    if (!texto.trim() || !data) return;
    start(async () => {
      const r = await criarEntradaCoordenacao({ projetoId, data, texto: texto.trim(), eapTarefaId: linha.id });
      if (r.ok) {
        toast.success("Registrado no diário da coordenação.");
        onOpenChange(false);
        // A action revalida o Planejamento (com `eapTarefaId`); a lista "No diário" recarrega pela seção.
        onRegistrado?.();
      } else toast.error(r.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar no diário</DialogTitle>
          <DialogDescription>Entra no diário da coordenação, ligado a &ldquo;{linha.nome}&rdquo;.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="diario-linha-data">Data</Label>
            <Input id="diario-linha-data" type="date" className="w-auto" value={data} max={hoje} onChange={(e) => setData(e.target.value)} disabled={pending} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="diario-linha-texto">Texto</Label>
            <textarea
              id="diario-linha-texto"
              rows={6}
              className="w-full resize-y rounded-sm border bg-background px-2 py-1.5 text-sm outline-none focus:border-primary focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              maxLength={5000}
              disabled={pending}
            />
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button onClick={registrar} disabled={pending || !texto.trim() || !data}>
            <NotebookPen className="size-3.5" /> {pending ? "Registrando…" : "Registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
