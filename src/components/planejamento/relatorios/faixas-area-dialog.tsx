"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { salvarFaixasAreaAction } from "@/modules/planejamento/relatorios/actions";
import { faixasDosLimites, rotuloDaFaixa, validarLimites } from "@/modules/planejamento/relatorios/faixas-area";

/** Limites das faixas de área do filtro (P8). Só as contas principais abrem — o servidor confere de novo. */
export function FaixasAreaDialog({ limites, onFechar }: { limites: readonly number[]; onFechar: () => void }) {
  const router = useRouter();
  const [valores, setValores] = useState<string[]>(limites.map(String));
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();

  const numeros = valores.map((v) => Number(v.replace(",", ".")));
  const problema = valores.some((v) => v.trim() === "") ? "Preencha todos os limites." : validarLimites(numeros);

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (problema) return setErro(problema);
    start(async () => {
      const r = await salvarFaixasAreaAction({ limites: numeros });
      if (!r.ok) return setErro(r.error);
      toast.success("Faixas de área salvas.");
      onFechar();
      router.refresh();
    });
  }

  const trocar = (i: number, v: string) => {
    setValores((xs) => xs.map((x, j) => (j === i ? v : x)));
    setErro(null);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={salvar}>
          <DialogHeader>
            <DialogTitle>Faixas de área</DialogTitle>
            <DialogDescription>Limites em m², em ordem crescente. Valem para o filtro “Faixa de área” de todos.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <ul className="space-y-2">
              {valores.map((v, i) => (
                <li key={i} className="flex items-center gap-2">
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={1}
                    value={v}
                    aria-label={`Limite ${i + 1} (m²)`}
                    onChange={(e) => trocar(i, e.target.value)}
                    className="w-40"
                  />
                  <span className="text-sm text-muted-foreground">m²</span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Remover o limite ${i + 1}`}
                    disabled={valores.length <= 1}
                    onClick={() => setValores((xs) => xs.filter((_, j) => j !== i))}
                  >
                    <X className="size-4" aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
            <Button type="button" size="sm" variant="outline" disabled={valores.length >= 10} onClick={() => setValores((xs) => [...xs, ""])}>
              <Plus className="size-3.5" aria-hidden /> Adicionar limite
            </Button>
            {!problema && <p className="text-xs text-muted-foreground">Faixas: {faixasDosLimites(numeros).map(rotuloDaFaixa).join(" · ")}</p>}
            {(erro ?? problema) && (
              <p role="alert" className="text-xs text-destructive">
                {erro ?? problema}
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pendente || problema !== null}>
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
