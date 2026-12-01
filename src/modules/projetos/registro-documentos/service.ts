import "server-only";
import { prisma } from "@/lib/prisma";
import type { SubjectAutorizacao } from "@/lib/permissions";
import type { EscopoDeDados } from "@/lib/roles";
import { podeVerTodasDisciplinas } from "@/modules/arquivos/acesso";
import { listarDocumentosAgrupados } from "@/modules/uploads/documentos-agrupados";
import { montarRegistro, type ExtrasDoRegistro, type LinhaRegistro } from "./montar";

/** Teto de documentos lidos — um projeto real tem centenas; acima disso a planilha avisa. */
export const LIMITE_REGISTRO = 5000;

/**
 * Lê o Registro de documentos de um projeto que a pessoa já enxerga (`projetoVisivel` é da rota).
 * A listagem é a MESMA da aba Arquivos, com a mesma muralha por disciplina: quem não vê todas recebe só
 * as linhas das disciplinas de que é responsável. Só lê; nada é gravado.
 */
export async function carregarRegistroDocumentos(
  user: SubjectAutorizacao & EscopoDeDados & { id: string },
  projetoId: string,
): Promise<{ linhas: LinhaRegistro[]; foraDoTeto: number }> {
  const veTodas = await podeVerTodasDisciplinas(user);
  const pagina = await listarDocumentosAgrupados({
    projetoIds: [projetoId],
    userId: user.id,
    veTodas,
    ehGlobal: false,
    podeEnviarCap: false,
    podeEditarMetadados: false,
    podeAlterarStatus: false,
    filtros: {},
    skip: 0,
    take: LIMITE_REGISTRO,
    sort: "nome",
    dir: "asc",
  });

  const docIds = pagina.linhas.map((l) => l.id);
  const revIds = pagina.linhas.flatMap((l) => (l.ciclo.participa && l.ciclo.revisaoId ? [l.ciclo.revisaoId] : []));
  const extras = await lerExtras(docIds, revIds);
  return {
    linhas: montarRegistro(pagina.linhas, extras),
    foraDoTeto: Math.max(0, pagina.total - pagina.linhas.length),
  };
}

async function lerExtras(docIds: string[], revIds: string[]): Promise<ExtrasDoRegistro> {
  if (docIds.length === 0) return { eventos: [], controles: [], revisoes: [], aprovacoes: [] };
  const [eventos, controles, revisoes, itens] = await Promise.all([
    revIds.length === 0
      ? []
      : prisma.documentoEvento.findMany({
          where: { revisaoId: { in: revIds }, tipo: "estado" },
          select: { revisaoId: true, detalhe: true, createdAt: true },
        }),
    prisma.controleRevisao.findMany({
      where: { removidoEm: null, revisao: { documentoId: { in: docIds } } },
      select: {
        revisaoId: true,
        tipo: true,
        motivo: true,
        aplicadoEm: true,
        revisao: { select: { numero: true, documentoId: true } },
      },
    }),
    revIds.length === 0
      ? []
      : prisma.documentoRevisao.findMany({
          where: { id: { in: revIds } },
          select: { id: true, estado: true, estadoEm: true },
        }),
    prisma.aprovacaoEntregaItem.findMany({
      where: { documentoId: { in: docIds }, aprovacao: { status: { not: "cancelado" } } },
      select: {
        documentoId: true,
        revisaoRotulo: true,
        aprovacao: {
          select: {
            status: true,
            enviadoEm: true,
            respostas: { where: { anuladaEm: null }, select: { resposta: true, respondidoEm: true }, take: 1 },
          },
        },
      },
    }),
  ]);

  return {
    eventos: eventos.flatMap((e) => {
      const para = paraDoDetalhe(e.detalhe);
      return e.revisaoId && para ? [{ revisaoId: e.revisaoId, para, em: e.createdAt }] : [];
    }),
    controles: controles.map((c) => ({
      documentoId: c.revisao.documentoId,
      revisaoId: c.revisaoId,
      numero: c.revisao.numero,
      tipo: c.tipo,
      motivo: c.motivo,
      aplicadoEm: c.aplicadoEm,
    })),
    revisoes,
    aprovacoes: itens.flatMap((i) => {
      if (!i.documentoId || i.aprovacao.status === "cancelado") return [];
      const resposta = i.aprovacao.respostas[0] ?? null;
      return [
        {
          documentoId: i.documentoId,
          revisaoRotulo: i.revisaoRotulo,
          status: i.aprovacao.status,
          enviadoEm: i.aprovacao.enviadoEm,
          resposta: resposta?.resposta ?? null,
          respondidoEm: resposta?.respondidoEm ?? null,
        },
      ];
    }),
  };
}

/** `DocumentoEvento.detalhe` é JSON livre: só aceita `{ para: string }`. */
function paraDoDetalhe(detalhe: unknown): string | null {
  if (!detalhe || typeof detalhe !== "object" || Array.isArray(detalhe)) return null;
  const para = (detalhe as Record<string, unknown>).para;
  return typeof para === "string" ? para : null;
}
