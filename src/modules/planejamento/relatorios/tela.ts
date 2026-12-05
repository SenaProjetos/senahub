/**
 * O relatório que a página e o Excel recebem: só o critério em uso é calculado (o outro volta vazio) e o Painel só na
 * visão Painel. `paraOCliente` tira os nomes, que só o Excel usa. PURO.
 */
import type { Calendario } from "@/lib/calendario-trabalho";
import { nomesParaDTO, type DadosDaTela, type RelatorioDaTela } from "./dto";
import { relatorioConcluidas } from "./motor-concluidas";
import { relatorioHoras, type ResultadoHoras } from "./motor-horas";
import { montarPainel } from "./painel";
import { criterioEfetivo, type ParametrosRelatorio } from "./parametros";
import { periodosEntre } from "./periodo";
import { MOTIVOS_SEM_TAREFA, type BaseRelatorio, type Nomes } from "./tipos";

function horasVazio(p: ParametrosRelatorio): ResultadoHoras {
  return {
    linhas: [],
    gen: null,
    semTarefa: { minutos: 0, pct: null, porMotivo: Object.fromEntries(MOTIVOS_SEM_TAREFA.map((m) => [m, 0])) as ResultadoHoras["semTarefa"]["porMotivo"] },
    totalMin: 0,
    periodos: periodosEntre(p.de, p.ate, p.unidade),
  };
}

export function relatorioParaTela(base: BaseRelatorio, p: ParametrosRelatorio, nomes: Nomes, hoje: string, cal: Calendario): RelatorioDaTela {
  const concluidasEmUso = criterioEfetivo(p) === "concluidas";
  return {
    alcance: base.alcance,
    horas: concluidasEmUso ? horasVazio(p) : relatorioHoras(base, p, nomes),
    concluidas: concluidasEmUso ? relatorioConcluidas(base, p, nomes, hoje, cal) : { linhas: [], periodos: [] },
    painel: p.visao === "painel" ? montarPainel(base, p, nomes, hoje, cal) : null,
    nomes: nomesParaDTO(nomes, base),
  };
}

export function paraOCliente(r: RelatorioDaTela): DadosDaTela {
  return { alcance: r.alcance, horas: r.horas, concluidas: r.concluidas, painel: r.painel };
}
