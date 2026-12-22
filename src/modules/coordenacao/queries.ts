import "server-only";

import { prisma } from "@/lib/prisma";
import { refDocumento, serieDoModelo } from "@/modules/coordenacao/modelo-ref";
import type { SessionUser } from "@/lib/session";
import { escopoProjeto } from "@/modules/projetos/queries";
import { ORIGENS_FORA_DOS_MODELOS } from "@/modules/documentos-cliente/origens";
import type { CameraDaVista } from "@/modules/coordenacao/viewer/vistas";

/** Rótulo do "grupo" onde os IFCs recebidos do cliente aparecem no painel. */
export const GRUPO_RECEBIDOS = "Recebido do cliente";

export type ModeloCoordenacao = {
  /** Origem: `upload` (IFC de disciplina) ou `documento` (IFC recebido do cliente). */
  tipo: "upload" | "documento";
  /** Vazio para recebidos (não têm disciplina). */
  disciplinaId: string;
  disciplinaNome: string;
  /** Chave do modelo: uploadId cru (disciplina) ou `d:<documentoVersaoId>` (recebido). */
  uploadId: string;
  nomeArquivo: string;
  versao: number;
  tamanho: number;
  enviadoEm: Date;
  /** Série do arquivo (`serieDoModelo`) — chave de quem a coordenação tira da Compatibilização. */
  serie: string;
  /** Tirado da Compatibilização: fora do painel de disciplinas, do realinhamento, do diff e do federado. */
  oculto: boolean;
  conversao: {
    status: string;
    progresso: number | null;
    caminhoFrag: string | null;
    tamanhoFrag: number | null;
    erro: string | null;
    concluidoEm: Date | null;
  } | null;
};

/**
 * Federação derivada (não persistida): para cada disciplina do projeto, a última
 * versão de cada arquivo .ifc enviado, com o estado da conversão para Fragments.
 * O acesso ao projeto (escopo) é validado pela página antes de chamar. Os que a coordenação tirou
 * da Compatibilização vêm com `oculto: true` — cada leitor decide se os mostra.
 */
export async function modelosCoordenacao(projetoId: string): Promise<ModeloCoordenacao[]> {
  const ocultos = new Set(
    (await prisma.modeloCoordenacaoOculto.findMany({ where: { projetoId }, select: { serie: true } })).map((o) => o.serie),
  );
  const uploads = await prisma.upload.findMany({
    where: {
      disciplina: { projetoId },
      nomeArquivo: { endsWith: ".ifc", mode: "insensitive" },
    },
    orderBy: [{ versao: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      nomeArquivo: true,
      versao: true,
      tamanho: true,
      createdAt: true,
      disciplina: { select: { id: true, disciplinaTextoLegado: true } },
      conversao: {
        select: {
          status: true,
          progresso: true,
          caminhoFrag: true,
          tamanhoFrag: true,
          erro: true,
          concluidoEm: true,
        },
      },
    },
  });

  // Última versão por (disciplina, nomeArquivo) — mesmo agrupamento do versionamento de uploads.
  const vistos = new Set<string>();
  const modelos: ModeloCoordenacao[] = [];
  for (const u of uploads) {
    const chave = `${u.disciplina.id}::${u.nomeArquivo.toLowerCase()}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const serie = serieDoModelo({ tipo: "upload", disciplinaId: u.disciplina.id, nomeArquivo: u.nomeArquivo });
    modelos.push({
      tipo: "upload",
      disciplinaId: u.disciplina.id,
      disciplinaNome: u.disciplina.disciplinaTextoLegado,
      uploadId: u.id,
      nomeArquivo: u.nomeArquivo,
      versao: u.versao,
      tamanho: u.tamanho,
      enviadoEm: u.createdAt,
      serie,
      oculto: ocultos.has(serie),
      conversao: u.conversao,
    });
  }

  // IFCs recebidos do cliente (repositório Documento, origem != interno) ancorados ao
  // projeto ou à sua proposta. Cada Documento entra com a versão MAIS RECENTE.
  modelos.push(...(await recebidosIfc(projetoId, ocultos)));

  return modelos.sort(
    (a, b) =>
      a.disciplinaNome.localeCompare(b.disciplinaNome, "pt-BR") ||
      a.nomeArquivo.localeCompare(b.nomeArquivo, "pt-BR"),
  );
}

/**
 * IFCs recebidos do cliente (Documento com origem fora de `ORIGENS_FORA_DOS_MODELOS`) do projeto/proposta, com a
 * versão mais recente e o estado da conversão para Fragments. Cada um vira um
 * ModeloCoordenacao com chave `d:<versaoId>` e sem disciplina.
 */
async function recebidosIfc(projetoId: string, ocultos: Set<string>): Promise<ModeloCoordenacao[]> {
  const proposta = await prisma.proposta.findUnique({ where: { projetoId }, select: { id: true } });
  const ancoras = [{ projetoId }, ...(proposta ? [{ propostaId: proposta.id }] : [])];
  const docs = await prisma.documento.findMany({
    where: { origem: { notIn: [...ORIGENS_FORA_DOS_MODELOS] }, OR: ancoras },
    select: {
      id: true,
      versoes: {
        orderBy: { numero: "desc" },
        take: 1,
        select: {
          id: true,
          numero: true,
          nomeArquivo: true,
          tamanho: true,
          createdAt: true,
          conversao: {
            select: {
              status: true,
              progresso: true,
              caminhoFrag: true,
              tamanhoFrag: true,
              erro: true,
              concluidoEm: true,
            },
          },
        },
      },
    },
  });

  const modelos: ModeloCoordenacao[] = [];
  for (const d of docs) {
    const v = d.versoes[0];
    if (!v || !/\.ifc$/i.test(v.nomeArquivo)) continue;
    const serie = serieDoModelo({ tipo: "documento", documentoId: d.id });
    modelos.push({
      tipo: "documento",
      disciplinaId: "",
      disciplinaNome: GRUPO_RECEBIDOS,
      uploadId: refDocumento(v.id),
      nomeArquivo: v.nomeArquivo,
      versao: v.numero,
      tamanho: v.tamanho,
      enviadoEm: v.createdAt,
      serie,
      oculto: ocultos.has(serie),
      conversao: v.conversao,
    });
  }
  return modelos;
}

export type ApontamentoView = {
  id: string;
  numero: number;
  /** Null quando o apontamento é sobre um IFC recebido do cliente (sem disciplina). */
  disciplinaId: string | null;
  disciplinaNome: string;
  uploadId: string;
  titulo: string;
  texto: string;
  guids: string[];
  camera: { position: [number, number, number]; target: [number, number, number] };
  /** Referencial da câmera: "cena" (equipe) ou "modelo" (pedido do cliente) — `cameraDoApontamentoNaCena`. */
  referencial: string;
  snapshotPath: string | null;
  status: string;
  autorId: string;
  autor: string;
  autorImage: string | null;
  tarefaId: string | null;
  createdAt: string;
  /** Comentários (hoje só os vindos de BCF), do mais antigo ao mais novo. */
  comentarios: { id: string; autor: string; data: string; texto: string }[];
};

/**
 * Apontamentos 3D de um projeto (todas as disciplinas), ordenados por número.
 * `disciplinaId`/`autorId` são denormalizados (sem FK, como Pendencia) — os
 * nomes são resolvidos aqui em lote, não via `include`.
 */
export async function apontamentosDoProjeto(projetoId: string): Promise<ApontamentoView[]> {
  const rows = await prisma.apontamentoCoordenacao.findMany({
    where: { projetoId },
    orderBy: { numero: "asc" },
  });
  const autorIds = [...new Set(rows.map((r) => r.autorId))];
  const disciplinaIds = [...new Set(rows.map((r) => r.disciplinaId).filter((x): x is string => !!x))];
  const [users, disciplinas] = await Promise.all([
    autorIds.length
      ? prisma.user.findMany({ where: { id: { in: autorIds } }, select: { id: true, name: true, image: true } })
      : Promise.resolve([]),
    disciplinaIds.length
      ? prisma.disciplina.findMany({ where: { id: { in: disciplinaIds } }, select: { id: true, disciplinaTextoLegado: true } })
      : Promise.resolve([]),
  ]);
  const comentarios = rows.length
    ? await prisma.comentarioApontamentoCoordenacao.findMany({
        where: { apontamentoId: { in: rows.map((r) => r.id) } },
        orderBy: [{ data: "asc" }, { createdAt: "asc" }],
        select: { id: true, apontamentoId: true, autorNome: true, data: true, texto: true },
      })
    : [];
  const comentariosPorApontamento = new Map<string, ApontamentoView["comentarios"]>();
  for (const c of comentarios) {
    const lista = comentariosPorApontamento.get(c.apontamentoId) ?? [];
    lista.push({ id: c.id, autor: c.autorNome, data: c.data.toISOString(), texto: c.texto });
    comentariosPorApontamento.set(c.apontamentoId, lista);
  }
  const nome = new Map(users.map((u) => [u.id, u.name]));
  const imagemAutor = new Map(users.map((u) => [u.id, u.image]));
  const nomeDisciplina = new Map(disciplinas.map((d) => [d.id, d.disciplinaTextoLegado]));
  return rows.map((r) => ({
    id: r.id,
    numero: r.numero,
    disciplinaId: r.disciplinaId,
    disciplinaNome: r.disciplinaId ? (nomeDisciplina.get(r.disciplinaId) ?? "—") : GRUPO_RECEBIDOS,
    uploadId: r.uploadId,
    titulo: r.titulo,
    texto: r.texto,
    guids: Array.isArray(r.guids) ? (r.guids as string[]) : [],
    camera: r.camera as ApontamentoView["camera"],
    referencial: r.referencial,
    snapshotPath: r.snapshotPath,
    status: r.status,
    autorId: r.autorId,
    autor: nome.get(r.autorId) ?? "—",
    autorImage: imagemAutor.get(r.autorId) ?? null,
    tarefaId: r.tarefaId,
    createdAt: r.createdAt.toISOString(),
    comentarios: comentariosPorApontamento.get(r.id) ?? [],
  }));
}

/**
 * Para um conjunto de TarefaItem, resolve o deep-link do apontamento de
 * coordenação vinculado (via `tarefaItemId`). Usado para pôr um atalho "ver no
 * 3D" em cada item de checklist de tarefas geradas por apontamentos.
 */
export async function hrefsApontamentoPorItem(itemIds: string[]): Promise<Map<string, string>> {
  if (itemIds.length === 0) return new Map();
  const rows = await prisma.apontamentoCoordenacao.findMany({
    where: { tarefaItemId: { in: itemIds } },
    select: { tarefaItemId: true, projetoId: true, numero: true },
  });
  const m = new Map<string, string>();
  for (const r of rows) {
    if (r.tarefaItemId) m.set(r.tarefaItemId, `/projetos/${r.projetoId}/coordenacao?apontamento=${r.numero}`);
  }
  return m;
}

// ── Dashboard de coordenação ─────────────────────────────────
// Agregação pura fica em dashboard.ts; aqui só a I/O (busca + resolve nomes de
// disciplina em lote, mesmo padrão de apontamentosDoProjeto).

export async function dashboardApontamentos(
  projetoId: string,
): Promise<{ createdAt: string; resolvidoEm: string | null; fechadoEm: string | null; status: string; disciplinaNome: string }[]> {
  const rows = await prisma.apontamentoCoordenacao.findMany({
    where: { projetoId },
    select: { createdAt: true, resolvidoEm: true, fechadoEm: true, status: true, disciplinaId: true },
  });
  const disciplinaIds = [...new Set(rows.map((r) => r.disciplinaId).filter((x): x is string => !!x))];
  const disciplinas = disciplinaIds.length
    ? await prisma.disciplina.findMany({ where: { id: { in: disciplinaIds } }, select: { id: true, disciplinaTextoLegado: true } })
    : [];
  const nomeDisciplina = new Map(disciplinas.map((d) => [d.id, d.disciplinaTextoLegado]));
  return rows.map((r) => ({
    createdAt: r.createdAt.toISOString(),
    resolvidoEm: r.resolvidoEm?.toISOString() ?? null,
    fechadoEm: r.fechadoEm?.toISOString() ?? null,
    status: r.status,
    disciplinaNome: r.disciplinaId ? (nomeDisciplina.get(r.disciplinaId) ?? "—") : GRUPO_RECEBIDOS,
  }));
}

// ── Vistas salvas ─────────────────────────────────────────────
// Shapes de câmera/corte espelham CameraApontamento/CorteConfig do viewer/engine.ts,
// mas NÃO importam de lá — engine.ts é client-only (three/@thatopen/fragments).

export type VistaView = {
  id: string;
  nome: string;
  camera: CameraDaVista;
  modelosVisiveis: string[];
  corte: { eixo: "x" | "y" | "z"; posicao: number; invertido: boolean } | null;
  /** Aparece no passeio do modelo 3D do portal do cliente. */
  noPortal: boolean;
  autorId: string;
  autor: string;
  autorImage: string | null;
  createdAt: string;
};

export type LocalizacaoDoProjeto = { latitude: number; longitude: number; norteGraus: number };

/** Onde fica o projeto (insolação no 3D); null = ninguém informou ainda. */
export async function localizacaoDoProjeto(projetoId: string): Promise<LocalizacaoDoProjeto | null> {
  const l = await prisma.localizacaoCoordenacao.findUnique({
    where: { projetoId },
    select: { latitude: true, longitude: true, norteGraus: true },
  });
  return l ?? null;
}

/** Endereço do projeto (texto livre do cadastro), para abrir a busca por endereço do mapa já preenchida. */
export async function enderecoDoProjeto(projetoId: string): Promise<string | null> {
  const p = await prisma.projeto.findUnique({ where: { id: projetoId }, select: { endereco: true } });
  return p?.endereco?.trim() || null;
}

/** Vistas salvas de um projeto (câmera + modelos visíveis + corte), mais recentes primeiro. */
export async function vistasDoProjeto(projetoId: string): Promise<VistaView[]> {
  const rows = await prisma.vistaCoordenacao.findMany({
    where: { projetoId },
    orderBy: { createdAt: "desc" },
  });
  const autorIds = [...new Set(rows.map((r) => r.autorId))];
  const users = autorIds.length
    ? await prisma.user.findMany({ where: { id: { in: autorIds } }, select: { id: true, name: true, image: true } })
    : [];
  const nome = new Map(users.map((u) => [u.id, u.name]));
  const imagemAutor = new Map(users.map((u) => [u.id, u.image]));
  return rows.map((r) => ({
    id: r.id,
    nome: r.nome,
    camera: r.camera as VistaView["camera"],
    modelosVisiveis: r.modelosVisiveis as string[],
    corte: (r.corte as VistaView["corte"]) ?? null,
    noPortal: r.noPortal,
    autorId: r.autorId,
    autor: nome.get(r.autorId) ?? "—",
    autorImage: imagemAutor.get(r.autorId) ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

// ── Diff de versões (#4) ─────────────────────────────────────
// v1 = só uploads de disciplina (o grupo é disciplinaId+pacote+nomeArquivo, mesmo
// agrupamento do realinhar); recebidos do cliente ficam de fora por ora.

export type VersaoConvertida = { uploadId: string; versao: number; createdAt: string };

/** Versões CONVERTIDAS (.frag pronto) do mesmo grupo de um upload — escolha de "antiga"×"nova" no diff. */
export async function versoesConvertidasDoUpload(user: SessionUser, uploadId: string): Promise<VersaoConvertida[]> {
  const upload = await prisma.upload.findFirst({
    where: { id: uploadId, disciplina: { projeto: escopoProjeto(user) } },
    select: { disciplinaId: true, pacote: true, nomeArquivo: true },
  });
  if (!upload) return [];
  const rows = await prisma.upload.findMany({
    where: {
      disciplinaId: upload.disciplinaId,
      pacote: upload.pacote,
      nomeArquivo: upload.nomeArquivo,
      conversao: { status: "concluido" },
    },
    orderBy: { versao: "desc" },
    select: { id: true, versao: true, createdAt: true },
  });
  return rows.map((r) => ({ uploadId: r.id, versao: r.versao, createdAt: r.createdAt.toISOString() }));
}
