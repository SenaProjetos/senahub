import type { Metadata } from "next";
import { requireInterno } from "@/lib/session";
import { can } from "@/lib/permissions";
import { controlaJornada } from "@/modules/ponto/jornada";
import { espelhoDetalhado, equipeAgora, projetosDoUsuario } from "@/modules/ponto/queries";
import { usuariosParaEscala } from "@/modules/rh/escalas/queries";
import { disciplinasEscreviveisNoProjeto, type DisciplinaEscrevivel } from "@/modules/projetos/diario/queries";
import { EspelhoView } from "@/components/ponto/espelho-view";
import { PontoSubnav } from "@/components/ponto/ponto-subnav";
import { pedidosDoMes } from "@/modules/ponto/pedido-ajuste/queries";

export const metadata: Metadata = { title: "Espelho de ponto" };

export default async function EspelhoPontoPage({
  searchParams,
}: {
  searchParams: Promise<{ u?: string; a?: string; m?: string }>;
}) {
  const user = await requireInterno();

  const sp = await searchParams;
  const hoje = new Date();
  const ano = Number(sp.a) || hoje.getFullYear();
  const mes = Number(sp.m) || hoje.getMonth() + 1;

  const [podeVerEquipe, podeAjustar] = await Promise.all([
    can(user, "ponto", "espelho_equipe"),
    can(user, "ponto", "ajustar"),
  ]);
  // Só quem pode ver a equipe escolhe outro usuário; os demais veem só o próprio.
  const targetId = podeVerEquipe && sp.u ? sp.u : user.id;
  const souEuMesmo = targetId === user.id;

  const [detalhe, usuarios, equipe, projetos, pedidos] = await Promise.all([
    espelhoDetalhado(targetId, ano, mes),
    podeVerEquipe ? usuariosParaEscala() : Promise.resolve(null),
    podeVerEquipe ? equipeAgora() : Promise.resolve(null),
    projetosDoUsuario(targetId),
    pedidosDoMes(targetId, ano, mes),
  ]);

  // Pode editar: o próprio ponto (só quem tem jornada — a ação recusa os demais) ou o de terceiro com `ajustar`.
  const podeEditar = souEuMesmo ? controlaJornada(user) : podeAjustar;

  // Atalho "registrar no diário" (só no PRÓPRIO espelho — a entrada seria
  // atribuída a quem está logado, então não faz sentido ao olhar terceiro).
  // Um lookup por projeto distinto que apareceu em alguma abertura de bloco no mês.
  const diarioPorProjeto: Record<string, DisciplinaEscrevivel[]> = {};
  if (souEuMesmo) {
    const projetoIds = new Set<string>();
    for (const dia of detalhe.dias) {
      for (const b of dia.batidas) {
        if ((b.tipo === "entrada" || b.tipo === "fim_descanso") && b.projetoId) projetoIds.add(b.projetoId);
      }
    }
    const entradas = await Promise.all(
      [...projetoIds].map(async (pid) => [pid, await disciplinasEscreviveisNoProjeto(user, pid)] as const),
    );
    for (const [pid, discs] of entradas) if (discs.length > 0) diarioPorProjeto[pid] = discs;
  }

  return (
    <div className="space-y-4">
      <EspelhoView
        subnav={<PontoSubnav mostrarAjustes={user.gereRh} />}
        detalhe={detalhe}
        ano={ano}
        mes={mes}
        usuarios={usuarios ? usuarios.map((u) => ({ id: u.id, name: u.name })) : null}
        usuarioSelecionadoId={targetId}
        equipe={equipe}
        souEuMesmo={souEuMesmo}
        projetos={projetos}
        podeEditar={podeEditar}
        diarioPorProjeto={diarioPorProjeto}
        pedidosPorDia={Object.fromEntries(pedidos)}
        podeValidar={user.gereRh}
      />
    </div>
  );
}
