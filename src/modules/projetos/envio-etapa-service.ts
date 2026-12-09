import "server-only";

import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { notificarMuitos } from "@/lib/notificar";
import { formatarCodigo } from "@/modules/projetos/numbering";
import { coordenadoresDoProjeto } from "./coordenacao-queries";
import { disciplinaUsaPastas } from "./estrutura-tipo";
import { avisarSeDisciplinaEntregue, recalcularStatusDisciplina, travarDisciplina } from "./status-pelas-fases-service";
import { MOTIVO_NAO_RESPONSAVEL, STATUS_AO_DESFAZER, motivoParaDesfazerEnvio, motivoParaEnviar, type FaseParaSinalizar } from "./envio-etapa";

/**
 * "Enviei os documentos desta etapa para análise" — o lado com I/O de `envio-etapa.ts`.
 *
 * Escrita condicionada ao status lido (`updateMany`): dois cliques, ou a coordenação aprovando no
 * mesmo instante, não passam um por cima do outro. Avisa a coordenação do projeto
 * (`coordenadoresDoProjeto`: perfil Coordenador que enxerga o projeto) e os responsáveis da disciplina, categoria `aprovacao_disciplina`.
 * `notificar` entra como parâmetro para o smoke rodar sem disparar notificação.
 */
const MOTIVO_MUDOU = "A etapa mudou enquanto você olhava. Recarregue a página e tente de novo.";

async function lerEtapa(etapaId: string) {
  const e = await prisma.disciplinaEtapa.findUnique({
    where: { id: etapaId },
    select: {
      id: true,
      status: true,
      disciplinaId: true,
      etapa: { select: { nome: true } },
      disciplina: {
        select: {
          disciplinaTextoLegado: true,
          projetoId: true,
          projeto: { select: { codigo: true } },
          responsaveis: { select: { userId: true } },
        },
      },
    },
  });
  if (!e) throw new ActionError("Etapa não encontrada.");
  return e;
}

async function destinatarios(projetoId: string, responsaveis: readonly string[], autorId: string) {
  const coord = await coordenadoresDoProjeto(projetoId);
  // Quem enviou (ou desfez) não é avisado do que ele mesmo fez.
  return [...new Set([...responsaveis, ...coord])].filter((id) => id !== autorId);
}

type Opcoes = { etapaId: string; userId: string; notificar?: typeof notificarMuitos };

export async function enviarEtapaParaAnalise({ etapaId, userId, notificar = notificarMuitos }: Opcoes) {
  const e = await lerEtapa(etapaId);
  const responsaveis = e.disciplina.responsaveis.map((r) => r.userId);
  if (!responsaveis.includes(userId)) throw new ActionError(MOTIVO_NAO_RESPONSAVEL);
  const motivo = motivoParaEnviar(e.status);
  if (motivo) throw new ActionError(motivo);

  // A fase e o status da disciplina (que vem das fases, spec 2026-11-13) confirmam juntos.
  const recalculo = await prisma.$transaction(async (tx) => {
    await travarDisciplina(tx, e.disciplinaId);
    const r = await tx.disciplinaEtapa.updateMany({
      where: { id: etapaId, status: e.status },
      data: { status: "entregue", entregueEm: new Date() },
    });
    if (r.count !== 1) throw new ActionError(MOTIVO_MUDOU);
    return recalcularStatusDisciplina(tx, e.disciplinaId, { autorId: userId, motivo: `fase ${e.etapa.nome} enviada para análise` });
  });
  await avisarSeDisciplinaEntregue(recalculo, e.disciplinaId, { autorId: userId, notificar });

  const nome = `${e.disciplina.disciplinaTextoLegado} · ${e.etapa.nome}`;
  await notificar(
    await destinatarios(e.disciplina.projetoId, responsaveis, userId),
    {
      titulo: `Etapa enviada para análise: ${nome}`,
      corpo: `${formatarCodigo(e.disciplina.projeto.codigo)} — o projetista sinalizou que enviou todos os documentos desta etapa.`,
      href: `/projetos/${e.disciplina.projetoId}`,
      tag: `etapa-enviada-${etapaId}`,
    },
    { categoria: "aprovacao_disciplina" },
  );
  return { projetoId: e.disciplina.projetoId, statusAnterior: e.status };
}

export async function desfazerEnvioEtapa({ etapaId, userId, notificar = notificarMuitos }: Opcoes) {
  const e = await lerEtapa(etapaId);
  const responsaveis = e.disciplina.responsaveis.map((r) => r.userId);
  if (!responsaveis.includes(userId)) throw new ActionError(MOTIVO_NAO_RESPONSAVEL);
  const motivo = motivoParaDesfazerEnvio(e.status);
  if (motivo) throw new ActionError(motivo);

  await prisma.$transaction(async (tx) => {
    await travarDisciplina(tx, e.disciplinaId);
    const r = await tx.disciplinaEtapa.updateMany({
      where: { id: etapaId, status: "entregue" },
      data: { status: STATUS_AO_DESFAZER, entregueEm: null },
    });
    if (r.count !== 1) throw new ActionError(MOTIVO_MUDOU);
    await recalcularStatusDisciplina(tx, e.disciplinaId, { autorId: userId, motivo: `envio da fase ${e.etapa.nome} desfeito` });
  });

  const nome = `${e.disciplina.disciplinaTextoLegado} · ${e.etapa.nome}`;
  await notificar(
    await destinatarios(e.disciplina.projetoId, responsaveis, userId),
    {
      titulo: `Envio desfeito: ${nome}`,
      corpo: `${formatarCodigo(e.disciplina.projeto.codigo)} — o projetista desfez o envio desta etapa para análise.`,
      href: `/projetos/${e.disciplina.projetoId}`,
      tag: `etapa-enviada-${etapaId}`,
    },
    { categoria: "aprovacao_disciplina" },
  );
  return { projetoId: e.disciplina.projetoId };
}


/**
 * Depois de enviar arquivos de entrega, o diálogo pergunta "Marcar a fase X como enviada para análise?" (pedido do dono,
 * 2026-12-09). Só pergunta, nunca marca: o envio pode estar pela metade. Devolve as fases dos documentos enviados (pacote
 * A/B, com fase; documento sem fase só vale na disciplina de UMA fase) em que quem enviou é responsável da disciplina e
 * o envio ainda vale (`motivoParaEnviar`). Fluxo de pastas fica de fora — lá o status não vem das fases.
 */
export async function fasesParaSinalizarEnvio(p: { documentoIds: readonly string[]; userId: string }): Promise<FaseParaSinalizar[]> {
  if (p.documentoIds.length === 0) return [];
  const docs = await prisma.documentoDisciplina.findMany({
    where: {
      id: { in: [...p.documentoIds] },
      // Leitura aninhada: o filtro de versão atual não vale aqui, então `substituidoPorId: null` vai explícito.
      uploads: { some: { excluidoEm: null, substituidoPorId: null, pacote: { in: ["A", "B"] } } },
      disciplina: { responsaveis: { some: { userId: p.userId } } },
    },
    select: { disciplinaId: true, faseId: true },
  });
  const porDisciplina = new Map<string, Set<string | null>>();
  for (const d of docs) porDisciplina.set(d.disciplinaId, (porDisciplina.get(d.disciplinaId) ?? new Set()).add(d.faseId));

  const out: FaseParaSinalizar[] = [];
  for (const [disciplinaId, faseIds] of porDisciplina) {
    const pastas = await prisma.pastaProjeto.findMany({ where: { disciplinaId }, select: { origem: true } });
    if (disciplinaUsaPastas(pastas)) continue;
    const fases = await prisma.disciplinaEtapa.findMany({
      where: { disciplinaId },
      orderBy: { ordem: "asc" },
      select: {
        id: true,
        etapaId: true,
        status: true,
        etapa: { select: { sigla: true, nome: true } },
        disciplina: { select: { disciplinaTextoLegado: true } },
      },
    });
    const daFase = (f: (typeof fases)[number]) => faseIds.has(f.etapaId) || (faseIds.has(null) && fases.length === 1);
    for (const f of fases) {
      if (!daFase(f) || motivoParaEnviar(f.status)) continue;
      out.push({ id: f.id, sigla: f.etapa.sigla, nome: f.etapa.nome, disciplina: f.disciplina.disciplinaTextoLegado });
    }
  }
  return out;
}
