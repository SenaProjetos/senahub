"use client";

import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ROTULO_DIMENSAO } from "@/modules/planejamento/relatorios/dimensoes";
import type { LinhaComparacao } from "@/modules/planejamento/relatorios/motor-concluidas";
import type { ParametrosRelatorio } from "@/modules/planejamento/relatorios/parametros";
import type { Alcance } from "@/modules/planejamento/relatorios/tipos";
import type { AlvoDetalhe } from "./detalhe-dialog";
import type { Mudanca } from "./filtros-relatorio";
import { comSinal, dias, horas, pct } from "./formato";
import { BarrasHorizontais } from "./graficos/barras-horizontais";
import { CartaoGrafico } from "./graficos/cartao-grafico";
import { SemResultado } from "./sem-resultado";

const estouraHoras = (l: LinhaComparacao) => (l.desvioPct ?? 0) > 0;
const atrasa = (l: LinhaComparacao, alcance: Alcance) => alcance.datas && (l.atraso.media ?? 0) > 0;

/**
 * "Tarefas que mais estouram" (P2): desvio de horas em barra, atraso e nº de projetos ao lado. A barra é o desvio de
 * horas, então só ela acende no tom de alerta quando passa do orçado; o atraso tem selo próprio na tabela.
 */
export function RankingEstouros({
  p,
  linhas,
  alcance,
  ir,
  onDetalhe,
}: {
  p: ParametrosRelatorio;
  linhas: LinhaComparacao[];
  alcance: Alcance;
  ir: (m: Mudanca) => void;
  onDetalhe: (alvo: AlvoDetalhe) => void;
}) {
  const topo = linhas.slice(0, p.top);
  if (topo.length === 0) return <SemResultado p={p} criterio="concluidas" ir={ir} titulo="Nenhuma tarefa concluída no período e nos filtros escolhidos." />;
  const porChave = new Map(topo.map((l) => [l.chave, l]));
  const abrir = (chave: string) => onDetalhe({ chave, rotulo: porChave.get(chave)?.rotulo ?? chave, criterio: "concluidas" });

  return (
    <div className="space-y-3">
      <CartaoGrafico titulo={`${ROTULO_DIMENSAO[p.agrupar]}: quem mais estoura`} subtitulo="Desvio de horas (%) · tarefas concluídas no período" nomeArquivo="ranking-de-estouros">
        <BarrasHorizontais
          dados={topo.map((l) => ({
            chave: l.chave,
            rotulo: l.rotulo,
            valor: l.desvioPct ?? 0,
            marca: l.parciais > 0 ? "parcial" : undefined,
            dica: `${l.rotulo}: desvio ${comSinal(l.desvioPct, pct)}${alcance.datas ? `, atraso médio ${dias(l.atraso.media)}` : ""}, ${l.projetos} projeto${l.projetos === 1 ? "" : "s"}`,
          }))}
          formato={(v) => comSinal(v, pct)}
          descricao="Desvio de horas das tarefas concluídas no período"
          alerta={(chave) => {
            const l = porChave.get(chave);
            return l ? estouraHoras(l) : false;
          }}
          aoClicar={abrir}
        />
      </CartaoGrafico>

      <div className="overflow-x-auto rounded-sm border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{ROTULO_DIMENSAO[p.agrupar]}</TableHead>
              <TableHead className="text-right">Desvio</TableHead>
              {alcance.datas && <TableHead className="text-right">Atraso médio / mediano</TableHead>}
              <TableHead className="text-right">Projetos</TableHead>
              <TableHead className="text-right">Realizado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {topo.map((l) => (
              <TableRow key={l.chave}>
                <TableCell>
                  <button type="button" className="max-w-72 truncate text-left font-medium hover:underline" onClick={() => abrir(l.chave)}>
                    {l.rotulo}
                  </button>
                  {estouraHoras(l) && (
                    <Badge variant="destructive" className="ml-2">
                      estoura horas
                    </Badge>
                  )}
                  {atrasa(l, alcance) && (
                    <Badge variant="destructive" className="ml-2">
                      atrasa
                    </Badge>
                  )}
                  {l.parciais > 0 && (
                    <Badge variant="outline" className="ml-2">
                      parcial
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {comSinal(l.desvioPct, pct)}
                  {l.semBase > 0 && <span className="block text-xs text-muted-foreground">{l.semBase} sem linha de base</span>}
                </TableCell>
                {alcance.datas && (
                  <TableCell className="text-right tabular-nums">
                    {l.atraso.n === 0 ? "—" : `${comSinal(l.atraso.media, dias)} / ${comSinal(l.atraso.mediana, dias)}`}
                  </TableCell>
                )}
                <TableCell className="text-right tabular-nums">{l.projetos}</TableCell>
                <TableCell className="text-right tabular-nums">{horas(l.realizadoMin)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
