"use client";

import { useId } from "react";
import { TriangleAlert, X } from "lucide-react";
import { catalogoSemSecao, separarTermos, tirarDisciplina } from "@/modules/inputs/secao-disciplina";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const MAXIMO = 10;

/** A que disciplinas a seção pertence, escolhidas no catálogo. Sem nenhuma, a seção aparece em todos os projetos. */
export function DisciplinasDaSecao({
  termos,
  catalogo,
  onMudar,
}: {
  termos: string[] | undefined;
  catalogo: readonly string[];
  onMudar: (termos: string[] | undefined) => void;
}) {
  const id = useId();
  const atuais = termos ?? [];
  const { disciplinas, outros } = separarTermos(atuais, catalogo);
  const disponiveis = catalogoSemSecao(atuais, catalogo);
  const mudar = (lista: string[]) => {
    onMudar(lista.length > 0 ? lista : undefined);
    // O botão some junto com o item: o foco volta ao seletor.
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">
        Só aparece se o projeto tiver a disciplina (opcional)
      </Label>
      <Select
        value={null}
        onValueChange={(v: string | null) => v && onMudar([...atuais, v])}
        disabled={disponiveis.length === 0 || atuais.length >= MAXIMO}
      >
        <SelectTrigger id={id} className="w-full" aria-describedby={`${id}-estado`}>
          <SelectValue placeholder="Adicionar disciplina…" />
        </SelectTrigger>
        <SelectContent>
          {disponiveis.map((nome) => (
            <SelectItem key={nome} value={nome}>
              {nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div id={`${id}-estado`} className="space-y-1.5">
        {atuais.length === 0 && <p className="text-xs text-muted-foreground">Sem disciplina: aparece em todos os projetos.</p>}
        {disciplinas.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {disciplinas.map((nome) => (
              <li key={nome}>
                <Badge variant="secondary" className="h-auto gap-1 py-0.5">
                  {nome}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Tirar a disciplina ${nome}`}
                    onClick={() => mudar(tirarDisciplina(atuais, nome, catalogo))}
                  >
                    <X className="size-3" />
                  </Button>
                </Badge>
              </li>
            ))}
          </ul>
        )}
        {outros.length > 0 && (
          <div className="space-y-1">
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              {disciplinas.length === 0 && <TriangleAlert className="size-3 shrink-0 text-warning-text" aria-hidden />}
              {disciplinas.length === 0
                ? "Nada no catálogo corresponde. A seção só aparece se o nome de uma disciplina do projeto contiver:"
                : "Também aceita disciplina com estes termos no nome:"}
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {outros.map((termo) => (
                <li key={termo}>
                  <Badge variant="outline" className="h-auto gap-1 py-0.5">
                    {termo}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Tirar o termo ${termo}`}
                      onClick={() => mudar(atuais.filter((t) => t !== termo))}
                    >
                      <X className="size-3" />
                    </Button>
                  </Badge>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
