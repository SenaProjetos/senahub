"use client";

import { useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { arquivosDoRelatorio, SITUACOES_DO_RELATORIO_PADRAO } from "@/modules/coordenacao/conflitos/resultados";
import { ROTULO_SITUACAO_PLURAL, SITUACOES, type Situacao } from "@/modules/coordenacao/conflitos/situacao";
import type { ConflitoTesteView, GrupoConflitoView } from "@/modules/coordenacao/conflitos/queries";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

const numero = new Intl.NumberFormat("pt-BR");
/** Acima disto avisa: cada conflito é uma imagem feita no navegador (minutos). */
const MUITOS_NO_RELATORIO = 150;

export type OpcoesRelatorio = { situacoes: Set<Situacao>; soMarcados: boolean; porResponsavel: boolean };

/**
 * Aba "Relatório" de um teste: quais situações entram (por padrão as em aberto), só os marcados ou não, e um arquivo por
 * responsável. Os grupos viram seções. Quem gera as imagens é o painel (precisa do 3D).
 */
export function RelatorioTeste({
  conflitos,
  grupos,
  marcados,
  gerando,
  onGerar,
}: {
  conflitos: ConflitoTesteView[];
  grupos: GrupoConflitoView[];
  marcados: ReadonlySet<string>;
  gerando: boolean;
  onGerar: (o: OpcoesRelatorio) => void;
}) {
  const [situacoes, setSituacoes] = useState<Set<Situacao>>(() => new Set(SITUACOES_DO_RELATORIO_PADRAO));
  const [soMarcados, setSoMarcados] = useState(false);
  const [porResponsavel, setPorResponsavel] = useState(false);
  const arquivos = useMemo(
    () => arquivosDoRelatorio(conflitos, grupos, { situacoes, marcados: soMarcados ? marcados : undefined, porResponsavel }),
    [conflitos, grupos, situacoes, soMarcados, marcados, porResponsavel],
  );
  const total = arquivos.reduce((s, a) => s + a.total, 0);

  return (
    <div className="space-y-3 text-xs">
      <fieldset className="space-y-1.5">
        <legend className="mb-1 font-medium">Situações que entram</legend>
        {SITUACOES.map((s) => (
          <label key={s} className="flex cursor-pointer items-center gap-2">
            <Checkbox
              checked={situacoes.has(s)}
              onCheckedChange={() =>
                setSituacoes((atual) => {
                  const n = new Set(atual);
                  if (n.has(s)) n.delete(s);
                  else n.add(s);
                  return n;
                })
              }
            />
            {ROTULO_SITUACAO_PLURAL[s]}
          </label>
        ))}
      </fieldset>
      <label className="flex cursor-pointer items-center gap-2">
        <Checkbox checked={soMarcados} disabled={marcados.size === 0} onCheckedChange={(v) => setSoMarcados(v === true)} />
        Só os marcados na lista ({numero.format(marcados.size)})
      </label>
      <label className="flex cursor-pointer items-start gap-2">
        <Checkbox className="mt-0.5" checked={porResponsavel} onCheckedChange={(v) => setPorResponsavel(v === true)} />
        <span>
          Um arquivo por responsável
          <span className="block text-muted-foreground">Cada disciplina recebe só os conflitos dela; os sem responsável vão num arquivo à parte.</span>
        </span>
      </label>
      <p className="text-muted-foreground">
        Cada conflito vira uma imagem (o resto do modelo translúcido, o item 1 em vermelho e o item 2 em azul) com o pavimento e
        a locação em planta; os grupos viram seções. Os modelos do teste precisam estar ligados.
        {total > MUITOS_NO_RELATORIO && ` ${numero.format(total)} imagens levam alguns minutos: deixe o SenaHub aberto até o fim.`}
      </p>
      <Button size="sm" className="gap-1" disabled={total === 0 || gerando} onClick={() => onGerar({ situacoes, soMarcados, porResponsavel })}>
        <FileText className="size-3.5" />
        {gerando
          ? "Gerando…"
          : arquivos.length > 1
            ? `Gerar ${arquivos.length} arquivos (${numero.format(total)} conflitos)`
            : `Gerar relatório (${numero.format(total)})`}
      </Button>
    </div>
  );
}
