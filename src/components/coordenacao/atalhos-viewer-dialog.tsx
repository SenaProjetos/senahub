"use client";

import { useEffect, useState } from "react";
import { ATALHOS_DO_VIEWER, CHAVE_ATALHOS_DE_UMA_TECLA, GESTOS_DO_VIEWER } from "@/modules/coordenacao/viewer/interacao";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Os atalhos de uma tecla estão desligados neste navegador? */
export function atalhosDeUmaTeclaDesligados(): boolean {
  try {
    return window.localStorage.getItem(CHAVE_ATALHOS_DE_UMA_TECLA) === "0";
  } catch {
    return false;
  }
}

/** Painel "?" do visualizador: o que o mouse e as teclas fazem, e o interruptor dos atalhos de uma tecla. */
export function AtalhosViewerDialog({ aberto, onAberto }: { aberto: boolean; onAberto: (aberto: boolean) => void }) {
  const [ligados, setLigados] = useState(true);
  useEffect(() => {
    if (aberto) setLigados(!atalhosDeUmaTeclaDesligados());
  }, [aberto]);
  const mudar = (v: boolean) => {
    setLigados(v);
    try {
      window.localStorage.setItem(CHAVE_ATALHOS_DE_UMA_TECLA, v ? "1" : "0");
    } catch {
      // Sem armazenamento, vale até fechar a tela.
    }
  };
  return (
    <Dialog open={aberto} onOpenChange={onAberto}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Atalhos do visualizador 3D</DialogTitle>
          <DialogDescription>Mouse e teclado. As teclas não valem dentro de campos de texto nem no modo andar.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <section>
            <h3 className="mb-1.5 text-sm font-medium">Mouse</h3>
            <dl className="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
              {GESTOS_DO_VIEWER.map((g) => (
                <div key={g.gesto} className="contents">
                  <dt className="text-muted-foreground">{g.gesto}</dt>
                  <dd>{g.acao}</dd>
                </div>
              ))}
            </dl>
          </section>
          <div className="flex items-center justify-between gap-3 rounded-md border p-2.5">
            <Label htmlFor="atalhos-uma-tecla" className="text-sm">
              Atalhos de uma tecla (I, H, F, Esc, ?)
            </Label>
            <Switch id="atalhos-uma-tecla" checked={ligados} onCheckedChange={mudar} />
          </div>
          <section>
            <h3 className="mb-1.5 text-sm font-medium">Teclado</h3>
            <dl className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
              {ATALHOS_DO_VIEWER.map((a) => (
                <div key={a.teclas} className="contents">
                  <dt>
                    <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">{a.teclas}</kbd>
                  </dt>
                  <dd>{a.acao}</dd>
                </div>
              ))}
            </dl>
          </section>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
