"use client";

import { Fragment } from "react";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CHAVE_SEM_TAREFA, ROTULO_GEN, ROTULO_MOTIVO, ROTULO_SEM_TAREFA } from "@/modules/planejamento/relatorios/dimensoes";
import type { LinhaComparacao } from "@/modules/planejamento/relatorios/motor-concluidas";
import type { LinhaHoras, ResultadoHoras } from "@/modules/planejamento/relatorios/motor-horas";
import type { ParametrosRelatorio } from "@/modules/planejamento/relatorios/parametros";
import { rotuloDoPeriodo } from "@/modules/planejamento/relatorios/periodo";
import type { DadosDaTela } from "@/modules/planejamento/relatorios/dto";
import { DIMENSOES_DO_ITEM, MOTIVOS_SEM_TAREFA, type Resumo } from "@/modules/planejamento/relatorios/tipos";
import type { AlvoDetalhe } from "./detalhe-dialog";
import type { Mudanca } from "./filtros-relatorio";
import { comSinal, custo, dias, hm2, horas, pct } from "./formato";
import { SemResultado } from "./sem-resultado";

const resumo = (r: Resumo, f: (v: number) => string) =>
  r.n === 0 ? "—" : `${f(r.media as number)} / ${f(r.mediana as number)}`;

/** Média em cima, mediana embaixo: lado a lado, as colunas de resumo empurravam a tabela para fora da tela a 1366. */
function Resumida({ r, f }: { r: Resumo; f: (v: number) => string }) {
  if (r.n === 0) return <>—</>;
  return (
    <>
      {f(r.media as number)}
      <span className="block text-xs text-muted-foreground">med. {f(r.mediana as number)}</span>
    </>
  );
}

function BotaoGrupo({ rotulo, inativo, onClick }: { rotulo: string; inativo?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="max-w-60 truncate text-left font-medium hover:underline" title={`Ver o que compõe: ${rotulo}`}>
      {rotulo}
      {inativo && <span className="ml-1 text-xs font-normal text-muted-foreground">(inativa)</span>}
      <span className="sr-only"> — ver o que compõe</span>
    </button>
  );
}

export function TabelaDimensao({
  p,
  dados,
  porPeriodo,
  ir,
  onDetalhe,
}: {
  p: ParametrosRelatorio;
  dados: DadosDaTela;
  porPeriodo: boolean;
  ir: (m: Mudanca) => void;
  onDetalhe: (alvo: AlvoDetalhe) => void;
}) {
  return p.criterio === "concluidas" || p.visao === "ranking" ? (
    <TabelaConcluidas p={p} dados={dados} porPeriodo={porPeriodo} ir={ir} onDetalhe={onDetalhe} />
  ) : (
    <TabelaHoras p={p} r={dados.horas} comCusto={dados.alcance.custo} porPeriodo={porPeriodo} ir={ir} onDetalhe={onDetalhe} />
  );
}

function TabelaHoras({
  p,
  r,
  comCusto,
  porPeriodo,
  ir,
  onDetalhe,
}: {
  p: ParametrosRelatorio;
  r: ResultadoHoras;
  comCusto: boolean;
  ir: (m: Mudanca) => void;
  porPeriodo: boolean;
  onDetalhe: (alvo: AlvoDetalhe) => void;
}) {
  const doItem = DIMENSOES_DO_ITEM.includes(p.agrupar);
  const revCor = p.agrupar === "disciplina";
  const periodos = porPeriodo ? r.periodos : [];
  const abrir = (chave: string, rotulo: string) => onDetalhe({ chave, rotulo, criterio: "horas" });

  if (r.totalMin === 0) return <SemResultado p={p} criterio="horas" ir={ir} titulo="Nenhuma hora no período e nos filtros escolhidos." />;

  const linha = (l: LinhaHoras, fixa = false) => (
    <TableRow key={l.chave} className={fixa ? "bg-muted/40" : undefined}>
      <TableCell>
        <BotaoGrupo rotulo={l.rotulo} inativo={l.inativo} onClick={() => abrir(l.chave, l.rotulo)} />
      </TableCell>
      <TableCell className="text-right tabular-nums">{l.chave === CHAVE_SEM_TAREFA ? "—" : l.projetos}</TableCell>
      <TableCell className="text-right tabular-nums">{horas(l.minutos)}</TableCell>
      <TableCell className="text-right tabular-nums">{pct(l.pct)}</TableCell>
      {revCor && <TableCell className="text-right tabular-nums">{pct(l.pctRevCor)}</TableCell>}
      {comCusto && (
        <TableCell className="text-right tabular-nums">
          {custo(l.custoCent)}
          {l.estimado && <span className="ml-1 text-xs text-muted-foreground">estimado</span>}
        </TableCell>
      )}
      {comCusto && <TableCell className="text-right tabular-nums text-muted-foreground">{l.minSemCusto > 0 ? `+ ${horas(l.minSemCusto)}` : "—"}</TableCell>}
      {periodos.map((k) => (
        <TableCell key={k} className="text-right tabular-nums">
          {l.porPeriodo[k] ? horas(l.porPeriodo[k]) : "—"}
        </TableCell>
      ))}
    </TableRow>
  );

  const semTarefaComoLinha: LinhaHoras | null =
    doItem && r.semTarefa.minutos > 0
      ? {
          chave: CHAVE_SEM_TAREFA,
          rotulo: ROTULO_SEM_TAREFA,
          inativo: false,
          projetos: 0,
          minutos: r.semTarefa.minutos,
          pct: r.semTarefa.pct,
          custoCent: null,
          estimado: false,
          minSemCusto: 0,
          minRevCor: 0,
          pctRevCor: null,
          porPeriodo: {},
        }
      : null;

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-sm border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Grupo</TableHead>
              <TableHead className="text-right">Projetos</TableHead>
              <TableHead className="text-right">Realizado</TableHead>
              <TableHead className="text-right">% do total</TableHead>
              {revCor && <TableHead className="text-right" title="Horas de Revisão e Correção ÷ horas da disciplina">% Rev+Cor</TableHead>}
              {comCusto && <TableHead className="text-right">Custo</TableHead>}
              {comCusto && <TableHead className="text-right">Sem custo</TableHead>}
              {periodos.map((k) => (
                <TableHead key={k} className="text-right whitespace-nowrap">
                  {rotuloDoPeriodo(k, p.unidade)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {r.linhas.map((l) => linha(l))}
            {r.gen && linha({ ...r.gen, rotulo: ROTULO_GEN }, true)}
            {semTarefaComoLinha && linha(semTarefaComoLinha, true)}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell />
              <TableCell className="text-right tabular-nums">{horas(r.totalMin)}</TableCell>
              <TableCell className="text-right tabular-nums">100%</TableCell>
              {revCor && <TableCell />}
              {comCusto && <TableCell />}
              {comCusto && <TableCell />}
              {periodos.map((k) => (
                <TableCell key={k} />
              ))}
            </TableRow>
          </TableFooter>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        {!doItem && r.semTarefa.minutos > 0 && (
          <button type="button" className="mr-2 underline-offset-4 hover:underline" onClick={() => abrir(CHAVE_SEM_TAREFA, ROTULO_SEM_TAREFA)}>
            Horas sem tarefa: {horas(r.semTarefa.minutos)} ({pct(r.semTarefa.pct)}), já dentro dos grupos acima.
          </button>
        )}
        {r.semTarefa.minutos > 0 &&
          MOTIVOS_SEM_TAREFA.filter((m) => r.semTarefa.porMotivo[m] > 0)
            .map((m) => `${ROTULO_MOTIVO[m]}: ${horas(r.semTarefa.porMotivo[m])}`)
            .join(" · ")}
      </p>
    </div>
  );
}

function TabelaConcluidas({
  p,
  dados,
  porPeriodo,
  ir,
  onDetalhe,
}: {
  p: ParametrosRelatorio;
  dados: DadosDaTela;
  porPeriodo: boolean;
  ir: (m: Mudanca) => void;
  onDetalhe: (alvo: AlvoDetalhe) => void;
}) {
  const linhas = dados.concluidas.linhas;
  const comCusto = dados.alcance.custo;
  const comDatas = dados.alcance.datas;
  const pessoa = p.agrupar === "pessoa";
  const disc = p.agrupar === "disciplina";
  const abrir = (l: LinhaComparacao) => onDetalhe({ chave: l.chave, rotulo: l.rotulo, criterio: "concluidas" });

  if (linhas.length === 0) return <SemResultado p={p} criterio="concluidas" ir={ir} titulo="Nenhuma tarefa concluída no período e nos filtros escolhidos." />;

  const colunas = 6 + (pessoa ? 0 : 3) + (comDatas ? 1 : 0) + (disc ? 2 : 0) + (comCusto ? 1 : 0);

  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">
        {comDatas ? "Atraso (dias corridos), horas" : "Horas"} por projeto, h/m²{disc ? ", horas da disciplina e duração" : ""}: média, com a mediana embaixo. h/m² deixa de fora
        projetos sem área.
      </p>
      <div className="overflow-x-auto rounded-sm border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Grupo</TableHead>
              <TableHead className="text-right">Projetos</TableHead>
              {!pessoa && <TableHead className="text-right">Orçado</TableHead>}
              {!pessoa && <TableHead className="text-right">Planejado</TableHead>}
              <TableHead className="text-right">Realizado</TableHead>
              {!pessoa && <TableHead className="text-right">Desvio</TableHead>}
              {comDatas && <TableHead className="text-right" title="Média / mediana, em dias corridos">Atraso</TableHead>}
              <TableHead className="w-24 text-right whitespace-normal" title="Média / mediana por projeto">Horas por projeto</TableHead>
              <TableHead className="text-right" title="Média / mediana; projetos sem área ficam de fora">h/m²</TableHead>
              {disc && <TableHead className="w-24 text-right whitespace-normal" title="Disciplina inteira concluída: média / mediana por projeto">Horas da disciplina</TableHead>}
              {disc && <TableHead className="text-right" title="Dias úteis do 1º início real ao último término real">Duração</TableHead>}
              {comCusto && <TableHead className="text-right">Custo</TableHead>}
              <TableHead className="text-right">n</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {linhas.map((l) => (
              <Fragment key={l.chave}>
                <TableRow>
                  <TableCell>
                    <BotaoGrupo rotulo={l.rotulo} inativo={l.inativo} onClick={() => abrir(l)} />
                    {l.parciais > 0 && (
                      <Badge variant="outline" className="mt-1 flex w-fit">
                        {l.parciais} parcial{l.parciais > 1 ? "is" : ""}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{l.projetos}</TableCell>
                  {!pessoa && <TableCell className="text-right tabular-nums">{horas(l.orcadoMin)}</TableCell>}
                  {!pessoa && <TableCell className="text-right tabular-nums">{horas(l.planejadoMin)}</TableCell>}
                  <TableCell className="text-right tabular-nums">{horas(l.realizadoMin)}</TableCell>
                  {!pessoa && (
                    <TableCell className="text-right tabular-nums">
                      {comSinal(l.desvioMin, horas)}
                      <span className="block text-xs text-muted-foreground">{comSinal(l.desvioPct, pct)}</span>
                      {l.semBase > 0 && <span className="block text-xs whitespace-normal text-muted-foreground">{l.semBase} sem linha de base</span>}
                    </TableCell>
                  )}
                  {comDatas && <TableCell className="text-right tabular-nums"><Resumida r={l.atraso} f={dias} /></TableCell>}
                  <TableCell className="text-right tabular-nums"><Resumida r={l.horas} f={horas} /></TableCell>
                  <TableCell className="text-right tabular-nums">
                    <Resumida r={l.hm2} f={hm2} />
                    {l.hm2.semArea > 0 && <span className="block text-xs text-muted-foreground">{l.hm2.semArea} sem área</span>}
                  </TableCell>
                  {disc && <TableCell className="text-right tabular-nums">{l.disciplinaProjeto ? <Resumida r={l.disciplinaProjeto.horas} f={horas} /> : "—"}</TableCell>}
                  {disc && <TableCell className="text-right tabular-nums">{l.disciplinaProjeto && comDatas ? <Resumida r={l.disciplinaProjeto.duracao} f={dias} /> : "—"}</TableCell>}
                  {comCusto && <TableCell className="text-right tabular-nums">{custo(l.custoCent)}</TableCell>}
                  <TableCell className="text-right tabular-nums">{l.pares}</TableCell>
                </TableRow>
                {porPeriodo &&
                  Object.entries(l.porPeriodo)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([k, r]) => (
                      <TableRow key={`${l.chave}|${k}`} className="text-muted-foreground">
                        <TableCell className="pl-8 text-xs">{rotuloDoPeriodo(k, p.unidade)}</TableCell>
                        <TableCell colSpan={colunas - 2} className="text-right text-xs tabular-nums">
                          Horas por projeto: {resumo(r, horas)}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">{r.n}</TableCell>
                      </TableRow>
                    ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
