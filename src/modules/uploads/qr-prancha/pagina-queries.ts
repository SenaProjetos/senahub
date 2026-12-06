import "server-only";
import { prisma } from "@/lib/prisma";
import { alcanceDaObra, alcanceDoPortal } from "@/modules/projetos/arquivos/link-publico-regras";
import { uploadLiberadoNoAlcance } from "@/modules/projetos/arquivos/link-publico";
import { motivoBloqueioDosUploads } from "@/modules/uploads/ciclo/service";
import { resolverDocumentoCanonico } from "@/modules/uploads/queries";
import { modelosDoAlcance } from "@/modules/portal/modelo3d/queries";
import { lerConfigQrPrancha } from "./dados";
import { estadoDaPaginaQr, type EstadoQr } from "./pagina";

export type DadosPaginaQr = EstadoQr & { projetoId?: string; tem3d?: boolean };

const INDISPONIVEL: DadosPaginaQr = { tipo: "indisponivel" };

/**
 * Dados da página pública do QR (spec §6.5). Leituras planas, uma por model. O PDF entregue é o da revisão
 * liberada para obra AGORA, pelo mesmo recorte da conta de obra (`alcanceDaObra` + `uploadLiberadoNoAlcance`).
 */
export async function dadosDaPaginaQr(codigo: string, numeroUrl: number, opcoes?: { sem3d?: boolean }): Promise<DadosPaginaQr> {
  const config = await lerConfigQrPrancha();
  if (!config.ativo) return INDISPONIVEL;
  const qr = await prisma.qrPrancha.findUnique({ where: { codigo }, select: { documentoId: true } });
  if (!qr) return INDISPONIVEL;

  const canonicoId = await resolverDocumentoCanonico(qr.documentoId);
  const documento = await prisma.documentoDisciplina.findUnique({
    where: { id: canonicoId },
    select: { nomeArquivo: true, titulo: true, disciplinaId: true, revisaoLiberadaObraId: true },
  });
  if (!documento) return INDISPONIVEL;
  const disciplina = await prisma.disciplina.findUnique({ where: { id: documento.disciplinaId }, select: { projetoId: true } });
  const projeto = disciplina
    ? await prisma.projeto.findUnique({ where: { id: disciplina.projetoId }, select: { id: true, codigo: true, nome: true, clienteId: true } })
    : null;
  if (!projeto) return INDISPONIVEL;
  const cliente = await prisma.cliente.findUnique({ where: { id: projeto.clienteId }, select: { ativo: true } });

  const liberada = await revisaoLiberada(projeto, documento.revisaoLiberadaObraId);
  const bloqueada = liberada ? (await motivoBloqueioDosUploads(prisma, [liberada.uploadId], "download")) !== null : false;

  const estado = estadoDaPaginaQr({
    ativo: true,
    achou: true,
    clienteAtivo: cliente?.ativo ?? false,
    absorvido: canonicoId !== qr.documentoId,
    numeroUrl,
    liberada,
    bloqueada,
    projeto: { codigo: projeto.codigo, nome: projeto.nome },
    prancha: { codigo: documento.nomeArquivo.replace(/\.[^.]+$/, ""), titulo: documento.titulo },
  });
  if (estado.tipo === "indisponivel") return estado;
  // A rota do arquivo não mostra o link do 3D: não paga a consulta dos modelos.
  const tem3d = opcoes?.sem3d ? false : (await modelosDoAlcance(projeto.id, alcanceDoPortal(projeto), { incluirRecebidos: false })).length > 0;
  return { ...estado, projetoId: projeto.id, tem3d };
}

async function revisaoLiberada(
  projeto: { id: string; codigo: string; nome: string },
  revisaoId: string | null,
): Promise<{ numero: number; liberadaEm: Date; uploadId: string } | null> {
  if (!revisaoId) return null;
  const revisao = await prisma.documentoRevisao.findUnique({ where: { id: revisaoId }, select: { numero: true } });
  const controle = await prisma.controleRevisao.findFirst({
    where: { revisaoId, tipo: "liberado_obra", removidoEm: null },
    select: { aplicadoEm: true },
  });
  if (!revisao || !controle) return null;
  const pdfs = await prisma.upload.findMany({
    where: { revisaoId, excluidoEm: null, nomeArquivo: { endsWith: ".pdf", mode: "insensitive" } },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  const alcance = alcanceDaObra(projeto);
  for (const p of pdfs) {
    if (await uploadLiberadoNoAlcance(alcance, p.id)) return { numero: revisao.numero, liberadaEm: controle.aplicadoEm, uploadId: p.id };
  }
  return null;
}
