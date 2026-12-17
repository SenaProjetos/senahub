"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Direcao } from "@/modules/ferramentas/calc/vento/tipos";
import { FRASE_ENVOLTORIA } from "@/modules/ferramentas/calc/vento/s1";
import { idCampo, textosDaEnvoltoria, type EstadoS1, type TipoS1 } from "@/modules/ferramentas/vento-tela";

export const ROTULO_TIPO_S1: Record<TipoS1, string> = {
  plano: "Plano ou pouco acidentado",
  talude: "Talude",
  morro: "Morro",
  vale: "Vale protegido",
  direto: "Valor direto",
  envoltoria: "Envoltória do terreno (do estudo)",
};

/** Tipos que a pessoa escolhe na tela: a envoltória só vem do estudo. */
const TIPOS_ESCOLHIVEIS = (Object.keys(ROTULO_TIPO_S1) as TipoS1[]).filter((t) => t !== "envoltoria");

const CAMPO = "h-8 rounded-sm font-mono tabular-nums";

/**
 * Campos do S1 (5.2) de uma direção, ou da pressão numa altura: o tipo de terreno e, no talude e no morro, a altura,
 * a inclinação e a posição do edifício; no valor direto, o S1. Reaproveitado pelo estudo de vento do projeto. Uma
 * envoltória (terreno em degraus, vinda do estudo) aparece só para leitura, com a opção de trocar de tipo.
 */
export function CamposS1({
  valor,
  onChange,
  alvo,
  rotulo,
}: {
  valor: EstadoS1;
  onChange: (s: EstadoS1) => void;
  alvo: Direcao | "pressao";
  /** Nome da direção para os rótulos de leitor de tela ("vento a 90°"). */
  rotulo: string;
}) {
  const set = (campo: keyof EstadoS1, v: string) => onChange({ ...valor, [campo]: v });
  const numero = (campo: "valor" | "dt" | "theta" | "distanciaAB" | "distanciaDeB", texto: string, dica?: string) => (
    <div className="min-w-0 space-y-1">
      <Label htmlFor={idCampo.s1(alvo, campo)} className="text-xs text-muted-foreground">
        {texto}
      </Label>
      <Input
        id={idCampo.s1(alvo, campo)}
        inputMode="decimal"
        value={valor[campo]}
        onChange={(e) => set(campo, e.target.value)}
        className={CAMPO}
        title={dica}
      />
    </div>
  );
  const terreno = valor.tipo === "talude" || valor.tipo === "morro";
  return (
    <div className="min-w-0 space-y-2">
      <Select items={ROTULO_TIPO_S1} value={valor.tipo} onValueChange={(v) => v && set("tipo", v)}>
        <SelectTrigger id={idCampo.s1(alvo, "tipo")} className="h-8 w-full rounded-sm" aria-label={`Terreno do S1, ${rotulo}`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(valor.tipo === "envoltoria" ? [...TIPOS_ESCOLHIVEIS, valor.tipo] : TIPOS_ESCOLHIVEIS).map((t) => (
            <SelectItem key={t} value={t}>
              {ROTULO_TIPO_S1[t]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {valor.tipo === "direto" && <div className="grid grid-cols-2 gap-2">{numero("valor", "S1")}</div>}
      {valor.tipo === "envoltoria" && (
        <div className="min-w-0 space-y-1 rounded-sm border bg-muted/40 p-2 text-xs">
          <p className="font-medium">{FRASE_ENVOLTORIA}:</p>
          <ol className="list-decimal space-y-0.5 pl-4 text-muted-foreground">
            {textosDaEnvoltoria(valor).map((t, i) => (
              <li key={i} className="break-words">
                {t}
              </li>
            ))}
          </ol>
          <p className="text-muted-foreground">Veio do perfil do terreno do estudo. Para mudar, escolha outro tipo de terreno.</p>
        </div>
      )}
      {terreno && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {numero("dt", "dt (m)", "Altura do talude ou do morro")}
          {numero("theta", "θ (°)", "Inclinação média da encosta")}
          {numero("distanciaAB", "A→B (m)", "Distância horizontal do pé (A) ao topo (B)")}
          {numero("distanciaDeB", "Posição (m)", "Distância do edifício a B: negativa antes do topo, positiva depois")}
        </div>
      )}
    </div>
  );
}
