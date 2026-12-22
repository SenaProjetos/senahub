"use client";

import Link from "next/link";
import { agruparPorAssunto } from "@/modules/ferramentas/galeria";
import { ferramentaVisivel, porDisciplina, situacaoValidacao, type FerramentaMeta } from "@/modules/ferramentas/registry";
import type { Disciplina } from "@/modules/ferramentas/types";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Zap, Wrench } from "lucide-react";

// Catálogo (com ícones-componente) é resolvido no cliente — não pode cruzar o boundary RSC.
export function GaleriaView({ podeVerEmValidacao }: { podeVerEmValidacao: boolean }) {
  const todos = porDisciplina();
  const grupos = {} as typeof todos;
  for (const d of Object.keys(todos) as Disciplina[]) {
    const visiveis = todos[d].filter((f) => ferramentaVisivel(f, podeVerEmValidacao));
    if (visiveis.length > 0) grupos[d] = visiveis;
  }
  const disciplinas = Object.keys(grupos) as Disciplina[];

  if (disciplinas.length === 0) {
    return (
      <div className="p-6 space-y-8">
        <CabecalhoPagina titulo="Ferramentas de Engenharia" />
        <p className="text-center text-muted-foreground text-sm">
          Nenhuma ferramenta liberada ainda. As calculadoras novas aparecem aqui depois da validação do engenheiro.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8">
      <CabecalhoPagina
        titulo="Ferramentas de Engenharia"
        descricao="Calculadoras rápidas e ferramentas de dimensionamento para projetos."
      />

      {disciplinas.map((disciplina) => (
        <section key={disciplina}>
          <h2 className="text-base font-medium mb-3 text-muted-foreground uppercase tracking-wider text-xs">
            {disciplina}
          </h2>
          {/* Dentro da disciplina: a lista solta e, depois, um bloco por assunto (ex.: Vento), com subtítulo. */}
          <div className="space-y-5">
            {agruparPorAssunto(grupos[disciplina] ?? []).map((bloco) => (
              <div key={bloco.assunto ?? ""} className="space-y-2">
                {bloco.assunto && <h3 className="text-sm font-semibold">{bloco.assunto}</h3>}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {bloco.ferramentas.map((f) => (
                    <CartaoFerramenta key={f.key} f={f} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function CartaoFerramenta({ f }: { f: FerramentaMeta }) {
  const Icon = f.icon;
  return (
    <Link href={`/ferramentas/${f.key}`}>
      <Card className="h-full hover:border-primary/60 transition-colors cursor-pointer">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="rounded-md bg-primary/10 p-1.5">
                <Icon aria-hidden className="h-4 w-4 text-primary" />
              </div>
              <CardTitle className="text-sm leading-tight">{f.nome}</CardTitle>
            </div>
            {f.tipo === "rapida" ? (
              <Zap aria-label="Ferramenta rápida" role="img" className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" />
            ) : (
              <Wrench aria-label="Ferramenta completa" role="img" className="h-3.5 w-3.5 text-info shrink-0 mt-0.5" />
            )}
          </div>
        </CardHeader>
        <CardContent>
          <CardDescription className="text-xs leading-relaxed">{f.descricao}</CardDescription>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {f.norma && (
              <Badge variant="outline" className="text-xs">
                {f.norma}
              </Badge>
            )}
            {f.soEstudo && (
              <Badge variant="outline" className="text-xs">
                Estudo do projeto
              </Badge>
            )}
            {situacaoValidacao(f) === "em_validacao" && (
              <Badge variant="outline" className="text-xs border-warning text-warning-text">
                Em validação
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
