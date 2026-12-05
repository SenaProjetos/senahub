"use client";

import { useEffect, useId, useState } from "react";
import { Mountain } from "lucide-react";
import type { ViewerEngine } from "@/modules/coordenacao/viewer/engine";
import {
  chaveDoSolo,
  cotaDigitada,
  lerSoloGuardado,
  SOLO_PADRAO,
  type SoloDoViewer,
} from "@/modules/coordenacao/viewer/solo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";

function formatarCota(cota: number): string {
  return cota.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 });
}

/**
 * Solo do visualizador: um terreno no nível escolhido (0,00 do IFC por padrão), para ver o que fica exposto e o que fica
 * enterrado num modelo "solto no vazio". A escolha é de quem olha e fica guardada neste navegador, por projeto.
 */
export function ControleSolo({
  engine,
  projetoId,
  variante = "icone",
}: {
  engine: ViewerEngine | null;
  projetoId: string;
  /** "icone" = botão quadrado da barra da Compatibilização; "texto" = botão do portal. */
  variante?: "icone" | "texto";
}) {
  const id = useId();
  const [solo, setSolo] = useState<SoloDoViewer>(SOLO_PADRAO);
  const [texto, setTexto] = useState(formatarCota(0));
  const [carregado, setCarregado] = useState(false);

  // O guardado neste navegador (só no cliente).
  useEffect(() => {
    let guardado = SOLO_PADRAO;
    try {
      guardado = lerSoloGuardado(window.localStorage.getItem(chaveDoSolo(projetoId)));
    } catch {
      // Sem armazenamento, começa desligado.
    }
    setSolo(guardado);
    setTexto(formatarCota(guardado.cota));
    setCarregado(true);
  }, [projetoId]);

  useEffect(() => {
    if (!engine || !carregado) return;
    engine.definirSolo(solo.ligado ? solo.cota : null);
  }, [engine, solo, carregado]);

  function mudar(novo: SoloDoViewer) {
    setSolo(novo);
    try {
      window.localStorage.setItem(chaveDoSolo(projetoId), JSON.stringify(novo));
    } catch {
      // Sem armazenamento a escolha vale só até fechar a tela.
    }
  }

  const cota = cotaDigitada(texto);
  const aplicarTexto = () => {
    if (cota === null) return setTexto(formatarCota(solo.cota));
    if (cota !== solo.cota) mudar({ ...solo, cota });
    setTexto(formatarCota(cota));
  };
  const rotulo = solo.ligado ? `Solo: ligado no nível ${formatarCota(solo.cota)}` : "Solo";

  return (
    <Popover>
      <PopoverTrigger
        render={
          variante === "icone" ? (
            <Button variant={solo.ligado ? "default" : "secondary"} size="icon" aria-label={rotulo} title={rotulo} />
          ) : (
            <Button size="sm" variant={solo.ligado ? "default" : "outline"} aria-label={rotulo} />
          )
        }
      >
        <Mountain className="size-4" />
        {variante === "texto" && <span className="hidden sm:inline">Solo</span>}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 space-y-3">
        <p className="text-sm font-medium">Solo</p>
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={`${id}-ligado`}>Mostrar o solo</Label>
          <Switch id={`${id}-ligado`} checked={solo.ligado} onCheckedChange={(v) => mudar({ ...solo, ligado: v })} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-cota`}>Nível do solo (m)</Label>
          <div className="flex gap-1.5">
            <Input
              id={`${id}-cota`}
              inputMode="decimal"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onBlur={aplicarTexto}
              onKeyDown={(e) => {
                if (e.key === "Enter") aplicarTexto();
              }}
              aria-invalid={cota === null}
              aria-describedby={`${id}-dica`}
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                mudar({ ...solo, cota: 0 });
                setTexto(formatarCota(0));
              }}
            >
              0,00
            </Button>
          </div>
          <p id={`${id}-dica`} className="text-xs text-muted-foreground">
            Cota do IFC (0,00 = nível de referência do projeto). Acima do solo é o que fica exposto; para ver o que fica
            enterrado, gire a câmera por baixo.
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
