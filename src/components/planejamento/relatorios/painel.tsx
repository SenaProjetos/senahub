"use client";

import { KpiCard } from "@/components/ui/kpi-card";
import { ROTULO_DIMENSAO } from "@/modules/planejamento/relatorios/dimensoes";
import type { ItemPainel, PainelDados } from "@/modules/planejamento/relatorios/painel";
import { CARTOES, DIMENSOES, TOPS, type ParametrosRelatorio, type TipoGrafico } from "@/modules/planejamento/relatorios/parametros";
import type { Alcance, Dimensao } from "@/modules/planejamento/relatorios/tipos";
import type { AlvoDetalhe } from "./detalhe-dialog";
import type { Mudanca } from "./filtros-relatorio";
import { comSinal, custo, horas, pct } from "./formato";
import { BarrasAgrupadas } from "./graficos/barras-agrupadas";
import { BarrasHorizontais } from "./graficos/barras-horizontais";
import { CartaoGrafico } from "./graficos/cartao-grafico";
import { cortarTop } from "./graficos/geometria";
import { Linha } from "./graficos/linha";
import { Rosca } from "./graficos/rosca";
import type { DadoGrafico } from "./graficos/tipos";
import { SemResultado } from "./sem-resultado";

const MARCA_HORAS = "Horas trabalhadas no período";
const MARCA_CONCLUIDAS = "Tarefas concluídas no período";
const OPCOES_DIMENSAO = DIMENSOES.map((d) => [d, ROTULO_DIMENSAO[d]] as const);

const paraDados = (itens: ItemPainel[]): DadoGrafico[] => itens.map((i) => ({ chave: i.chave, rotulo: i.rotulo, valor: i.valor, valor2: i.valor2, marca: i.marca }));

/** Rosca com até 4 fatias + "Outros" (cores em ordem fixa); barras com o top escolhido. */
function distribuicao(itens: ItemPainel[], tipo: TipoGrafico, top: number): DadoGrafico[] {
  const n = tipo === "rosca" ? 4 : top;
  const { itens: topo, outros } = cortarTop(itens, n, (i) => i.valor);
  const r = paraDados(topo);
  if (outros > 0) r.push({ chave: "__outros", rotulo: "Outros", valor: outros });
  return r;
}

export function Painel({
  p,
  dados,
  alcance,
  ir,
  onDetalhe,
}: {
  p: ParametrosRelatorio;
  dados: PainelDados;
  alcance: Alcance;
  ir: (m: Mudanca) => void;
  onDetalhe: (alvo: AlvoDetalhe) => void;
}) {
  const k = dados.kpis;
  const tipoRosca = p.graficos[CARTOES.rosca] === "barras" ? "barras" : "rosca";
  const tipoSerie = p.graficos[CARTOES.serie] === "barras" ? "barras" : "linha";
  const agrupamento = (cartao: string, valor: Dimensao) => ({
    valor,
    opcoes: OPCOES_DIMENSAO,
    rotulo: "Agrupar por",
    onChange: (v: string) => ir({ agrupamentos: { ...p.agrupamentos, [cartao]: v as Dimensao } }),
  });
  const top = { valor: p.top as number, opcoes: TOPS.map((t) => [t as number, `${t} primeiros`] as const), rotulo: "Quantos", onChange: (v: number) => ir({ top: v as ParametrosRelatorio["top"] }) };
  const abrirHoras = (dim: Dimensao, itens: { chave: string; rotulo: string }[]) => (chave: string) => {
    if (chave === "__outros") return;
    onDetalhe({ chave, rotulo: itens.find((i) => i.chave === chave)?.rotulo ?? chave, criterio: "horas", agrupar: dim });
  };

  const dadosRosca = distribuicao(dados.distribuicao.itens, tipoRosca, p.top);
  const dadosTop = cortarTop(dados.top.itens, p.top, (i) => i.valor).itens;
  const dadosSerie: DadoGrafico[] = dados.serie.pontos.map((pt) => ({
    chave: pt.periodo,
    rotulo: pt.rotulo,
    valor: pt.media,
    dica: `${pt.rotulo}: média ${horas(pt.media)}, mediana ${horas(pt.mediana)}, ${pt.n} projeto${pt.n === 1 ? "" : "s"}`,
  }));
  const formatoH = (v: number) => horas(v);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        <KpiCard label="Realizado" valor={horas(k.realizadoMin)} detalhe={MARCA_HORAS} variante="compacta" />
        <KpiCard label="Horas sem tarefa" valor={pct(k.semTarefaPct)} detalhe={MARCA_HORAS} variante="compacta" />
        <KpiCard label="Orçado" valor={horas(k.orcadoMin)} detalhe={MARCA_CONCLUIDAS} variante="compacta" />
        <KpiCard label="Desvio" valor={comSinal(k.desvioPct, pct)} detalhe={MARCA_CONCLUIDAS} variante="compacta" />
        {alcance.custo && <KpiCard label="Custo" valor={custo(k.custoCent)} detalhe={k.estimado ? `${MARCA_HORAS} · inclui estimado` : MARCA_HORAS} variante="compacta" />}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <CartaoGrafico
          titulo={`Horas por ${ROTULO_DIMENSAO[dados.distribuicao.dimensao].toLowerCase()}`}
          subtitulo={MARCA_HORAS}
          nomeArquivo="horas-por-grupo"
          agrupamento={agrupamento(CARTOES.rosca, dados.distribuicao.dimensao)}
          tipo={{ valor: tipoRosca, permitidos: ["rosca", "barras"], onChange: (v) => ir({ graficos: { ...p.graficos, [CARTOES.rosca]: v } }) }}
          top={tipoRosca === "barras" ? top : undefined}
        >
          <Vazio vazio={dadosRosca.length === 0} p={p} ir={ir}>
            {tipoRosca === "rosca" ? (
              <Rosca dados={dadosRosca} formato={formatoH} descricao="Distribuição das horas do período" aoClicar={abrirHoras(dados.distribuicao.dimensao, dadosRosca)} />
            ) : (
              <BarrasHorizontais dados={dadosRosca} formato={formatoH} descricao="Distribuição das horas do período" aoClicar={abrirHoras(dados.distribuicao.dimensao, dadosRosca)} />
            )}
          </Vazio>
        </CartaoGrafico>

        <CartaoGrafico
          titulo={`${ROTULO_DIMENSAO[dados.top.dimensao]}: quem mais consome horas`}
          subtitulo={MARCA_HORAS}
          nomeArquivo="mais-consomem-horas"
          agrupamento={agrupamento(CARTOES.top, dados.top.dimensao)}
          top={top}
        >
          <Vazio vazio={dadosTop.length === 0} p={p} ir={ir}>
            <BarrasHorizontais dados={paraDados(dadosTop)} formato={formatoH} descricao="Quem mais consome horas no período" aoClicar={abrirHoras(dados.top.dimensao, dadosTop)} />
          </Vazio>
        </CartaoGrafico>

        <CartaoGrafico
          titulo={`Orçado × realizado por ${ROTULO_DIMENSAO[dados.comparacao.dimensao].toLowerCase()}`}
          subtitulo={MARCA_CONCLUIDAS}
          nomeArquivo="orcado-realizado"
          agrupamento={agrupamento(CARTOES.comparacao, dados.comparacao.dimensao)}
        >
          <Vazio vazio={dados.comparacao.itens.length === 0} p={p} ir={ir} concluidas texto="Nenhuma tarefa concluída no período.">
            <BarrasAgrupadas
              dados={paraDados(cortarTop(dados.comparacao.itens, p.top, (i) => i.valor2 ?? 0).itens)}
              formato={formatoH}
              series={["Orçado", "Realizado"]}
              descricao="Horas orçadas e realizadas das tarefas concluídas"
              aoClicar={(chave) =>
                onDetalhe({
                  chave,
                  rotulo: dados.comparacao.itens.find((i) => i.chave === chave)?.rotulo ?? chave,
                  criterio: "concluidas",
                  agrupar: dados.comparacao.dimensao,
                })
              }
            />
          </Vazio>
        </CartaoGrafico>

        <CartaoGrafico
          titulo={dados.serie.tarefa ? `Horas médias: ${dados.serie.tarefa.rotulo}` : "Horas médias de uma tarefa"}
          subtitulo={`${MARCA_CONCLUIDAS} · média por projeto em cada período`}
          nomeArquivo="horas-medias-tarefa"
          agrupamento={
            dados.serie.opcoes.length > 0
              ? {
                  valor: dados.serie.tarefa?.id ?? "",
                  opcoes: dados.serie.opcoes.map((o) => [o.id, o.rotulo] as const),
                  rotulo: "Tarefa",
                  onChange: (v) => ir({ serie: v }),
                }
              : undefined
          }
          tipo={{ valor: tipoSerie, permitidos: ["linha", "barras"], onChange: (v) => ir({ graficos: { ...p.graficos, [CARTOES.serie]: v } }) }}
        >
          <Vazio vazio={dadosSerie.length === 0} p={p} ir={ir} concluidas texto="A tarefa não tem conclusões no período.">
            {tipoSerie === "linha" ? (
              <Linha dados={dadosSerie} formato={formatoH} unidade={60} descricao="Horas médias da tarefa por período de conclusão" />
            ) : (
              <BarrasHorizontais dados={dadosSerie} formato={formatoH} descricao="Horas médias da tarefa por período de conclusão" />
            )}
          </Vazio>
        </CartaoGrafico>
      </div>
    </div>
  );
}

function Vazio({
  vazio,
  p,
  ir,
  concluidas = false,
  texto = "Nenhuma hora no período e nos filtros escolhidos.",
  children,
}: {
  vazio: boolean;
  p: ParametrosRelatorio;
  ir: (m: Mudanca) => void;
  concluidas?: boolean;
  texto?: string;
  children: React.ReactNode;
}) {
  return vazio ? <SemResultado p={p} criterio={concluidas ? "concluidas" : "horas"} ir={ir} titulo={texto} compacto /> : <>{children}</>;
}
