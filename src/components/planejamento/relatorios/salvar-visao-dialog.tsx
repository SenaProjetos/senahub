"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ParametrosRelatorio } from "@/modules/planejamento/relatorios/parametros";
import { criarVisaoAction, renomearVisaoAction } from "@/modules/planejamento/relatorios/visoes/actions";
import type { VisaoDTO } from "@/modules/planejamento/relatorios/visoes/queries";
import { NOME_VISAO_MAX } from "@/modules/planejamento/relatorios/visoes/regras";

export type ModoSalvarVisao = { tipo: "criar"; parametros: ParametrosRelatorio } | { tipo: "renomear"; visao: VisaoDTO };

/** Salvar a tela atual como visão (pessoal ou compartilhada) ou renomear uma visão sua. */
export function SalvarVisaoDialog({ modo, onFechar }: { modo: ModoSalvarVisao; onFechar: () => void }) {
  const router = useRouter();
  const [nome, setNome] = useState(modo.tipo === "renomear" ? modo.visao.nome : "");
  const [compartilhada, setCompartilhada] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r =
        modo.tipo === "criar"
          ? await criarVisaoAction({ nome, compartilhada, parametros: modo.parametros })
          : await renomearVisaoAction({ id: modo.visao.id, versao: modo.visao.versao, nome });
      if (!r.ok) return setErro(r.error);
      toast.success(modo.tipo === "criar" ? "Visão salva." : "Visão renomeada.");
      onFechar();
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={salvar}>
          <DialogHeader>
            <DialogTitle>{modo.tipo === "criar" ? "Salvar visão" : "Renomear visão"}</DialogTitle>
            <DialogDescription>
              {modo.tipo === "criar" ? "Guarda a visão, os filtros, o período e os gráficos que estão na tela." : "Só o nome muda; os filtros ficam como estão."}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="visao-nome">Nome</Label>
              <Input
                id="visao-nome"
                value={nome}
                autoFocus
                maxLength={NOME_VISAO_MAX}
                aria-invalid={erro ? true : undefined}
                aria-describedby={erro ? "visao-erro" : undefined}
                onChange={(e) => {
                  setNome(e.target.value);
                  setErro(null);
                }}
              />
              {erro && (
                <p id="visao-erro" role="alert" className="text-xs text-destructive">
                  {erro}
                </p>
              )}
            </div>
            {modo.tipo === "criar" && (
              <label className="flex items-start gap-2 text-sm">
                <Checkbox checked={compartilhada} onCheckedChange={(v) => setCompartilhada(v === true)} className="mt-0.5" />
                <span>
                  Compartilhar
                  <span className="block text-xs text-muted-foreground">Quem vê os relatórios passa a ver esta visão, cada um com o próprio alcance.</span>
                </span>
              </label>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pendente || nome.trim().length === 0}>
              {modo.tipo === "criar" ? "Salvar" : "Renomear"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
