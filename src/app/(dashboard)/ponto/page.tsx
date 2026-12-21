import type { Metadata } from "next";
import { requireInterno } from "@/lib/session";
import { can } from "@/lib/permissions";
import { estadoDoDia, projetosDoUsuario, espelhoMes, ajustesPendentesCiencia } from "@/modules/ponto/queries";
import { apontamentoAtual } from "@/modules/ponto/apontamento";
import { sugestaoParaPonto } from "@/modules/ponto/tarefa-ponto-service";
import { rateioMesGestor } from "@/modules/rh/rateio/queries";
import { podeVerCusto } from "@/lib/custo-visivel";

import { disciplinasEscreviveisNoProjeto, type DisciplinaEscrevivel } from "@/modules/projetos/diario/queries";
import { PontoView } from "@/components/ponto/ponto-view";
import { PontoSubnav } from "@/components/ponto/ponto-subnav";
import { usaApontamento as registraPorApontamento } from "@/lib/contratacao";

export const metadata: Metadata = { title: "Ponto" };

export default async function PontoPage() {
  // Ponto é autoatendimento de todos os internos (cliente fora).
  const user = await requireInterno();

  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth() + 1;
  const usaApontamento = registraPorApontamento(user.contratacao);

  const [estadoDia, projetos, espelho, pendencias, podeRatear, apontamento] = await Promise.all([
    estadoDoDia(user.id),
    projetosDoUsuario(user.id),
    espelhoMes(user.id, ano, mes),
    ajustesPendentesCiencia(user.id),
    can(user, "ponto", "rateio"),
    usaApontamento ? apontamentoAtual(user.id) : Promise.resolve(null),
  ]);

  // Ver o rateio é `ponto:rateio`; fechar é gestão de RH (`rh:gerir`, o gate da ação).
  const rateio = podeRatear ? { ...(await rateioMesGestor(ano, mes, await podeVerCusto(user))), podeFechar: user.gereRh } : null;
  // Parado, o ponto abre no projeto e na atividade de hoje (reunião de 08/10/2026, decisão 1).
  const parado = usaApontamento ? !apontamento?.aberto : estadoDia.estado === "fora";
  const sugestao = parado ? await sugestaoParaPonto(user.id, new Set(projetos.map((p) => p.id))) : null;

  // Atalho "registrar no diário" — um lookup por projeto distinto que aparece
  // em alguma abertura de bloco na timeline de hoje (é sempre o próprio ponto).
  const diarioPorProjeto: Record<string, DisciplinaEscrevivel[]> = {};
  const projetoIds = new Set<string>();
  for (const item of estadoDia.timeline) {
    if ((item.kind === "entrada" || item.kind === "fim_descanso" || item.kind === "troca") && item.projetoId) {
      projetoIds.add(item.projetoId);
    }
  }
  const entradasDiario = await Promise.all(
    [...projetoIds].map(async (pid) => [pid, await disciplinasEscreviveisNoProjeto(user, pid)] as const),
  );
  for (const [pid, discs] of entradasDiario) if (discs.length > 0) diarioPorProjeto[pid] = discs;

  return (
    <div className="space-y-4">
      <PontoView
        subnav={<PontoSubnav mostrarAjustes={user.gereRh} />}
        estadoDia={estadoDia}
        projetos={projetos}
        espelho={espelho}
        rateio={rateio}
        ano={ano}
        mes={mes}
        pendencias={pendencias}
        diarioPorProjeto={diarioPorProjeto}
        controlaJornada={espelho.controlaJornada}
        usaApontamento={usaApontamento}
        apontamento={apontamento}
        sugestao={sugestao}
      />
    </div>
  );
}
