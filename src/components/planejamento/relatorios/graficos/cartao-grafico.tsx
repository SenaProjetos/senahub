"use client";

import { useRef, type ReactNode } from "react";
import { ImageDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { exportarPng } from "./exportar-png";

type Escolha<T extends string | number> = { valor: T; opcoes: readonly (readonly [T, string])[]; onChange: (v: T) => void; rotulo: string };

const ROTULO_TIPO = { barras: "Barras", rosca: "Rosca", linha: "Linha" } as const;

function Seletor<T extends string | number>({ e }: { e: Escolha<T> }) {
  const atual = e.opcoes.find(([v]) => v === e.valor)?.[1] ?? String(e.valor);
  return (
    <Select
      value={String(e.valor)}
      onValueChange={(v) => {
        const achado = e.opcoes.find(([o]) => String(o) === v);
        if (achado && achado[0] !== e.valor) e.onChange(achado[0]);
      }}
    >
      <SelectTrigger className="h-7 min-w-24 text-xs" aria-label={`${e.rotulo}: ${atual}`}>
        <SelectValue>{atual}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {e.opcoes.map(([v, r]) => (
          <SelectItem key={String(v)} value={String(v)}>
            {r}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Moldura de um gráfico do Painel: título, os controles que o dado permite (agrupamento, tipo, top, ordem) e "Imagem".
 * O estado dos controles é de quem chama (vai para o endereço).
 */
export function CartaoGrafico({
  titulo,
  subtitulo,
  nomeArquivo,
  agrupamento,
  tipo,
  top,
  ordem,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  nomeArquivo: string;
  agrupamento?: Escolha<string>;
  tipo?: { valor: "barras" | "rosca" | "linha"; permitidos: readonly ("barras" | "rosca" | "linha")[]; onChange: (v: "barras" | "rosca" | "linha") => void };
  top?: Escolha<number>;
  ordem?: Escolha<string>;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const baixar = async () => {
    const svg = ref.current?.querySelector<SVGSVGElement>("svg[data-grafico]");
    if (!svg) return;
    try {
      await exportarPng(svg, nomeArquivo);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar a imagem do gráfico.");
    }
  };

  return (
    <section data-cartao-grafico className="min-w-0 space-y-2 rounded-sm border bg-card p-3">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{titulo}</h3>
          {subtitulo && <p className="text-xs text-muted-foreground">{subtitulo}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {agrupamento && <Seletor e={agrupamento} />}
          {tipo && tipo.permitidos.length > 1 && (
            <Seletor e={{ valor: tipo.valor, opcoes: tipo.permitidos.map((t) => [t, ROTULO_TIPO[t]] as const), onChange: tipo.onChange, rotulo: "Tipo de gráfico" }} />
          )}
          {top && <Seletor e={top} />}
          {ordem && <Seletor e={ordem} />}
          <Button size="sm" variant="ghost" className="h-7 px-2" onClick={baixar} aria-label={`Baixar imagem: ${titulo}`}>
            <ImageDown className="size-3.5" aria-hidden /> Imagem
          </Button>
        </div>
      </header>
      {/* No celular o gráfico guarda uma largura legível e rola dentro do cartão, sem alargar a página. */}
      <div ref={ref} className="overflow-x-auto [&_svg[data-grafico]]:min-w-[480px]">
        {children}
      </div>
    </section>
  );
}
