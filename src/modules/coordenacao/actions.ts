"use server";

import { revalidatePath } from "next/cache";
import { defineAction, ActionError } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";
import { notificarMuitos } from "@/lib/notificar";
import { enfileirarConversao, enfileirarConversaoDocumento } from "@/modules/coordenacao/service";
import { realinharModelo } from "@/modules/coordenacao/deslocamento";
import {
  criarApontamentoCoordenacaoNoTx,
  mudarStatusApontamentoNoTx,
  travarApontamentosDoProjetoNoTx,
  type StatusApontamento,
} from "@/modules/coordenacao/apontamento-service";
import { lerGeorrefUpload, gravarGeorrefUpload } from "@/modules/coordenacao/georreferenciamento";
import { parseModeloId } from "@/modules/coordenacao/modelo-ref";
import { ORIGEM_MODELO_FEDERADO } from "@/modules/documentos-cliente/origens";
import { rotuloItemApontamento } from "@/modules/coordenacao/helpers";
import { formatarCodigo } from "@/modules/projetos/numbering";
import { getSession, type SessionUser } from "@/lib/session";
import { can, podeAtuarEmDisciplinaAlheia } from "@/lib/permissions";
import { modelosCoordenacao, versoesConvertidasDoUpload } from "@/modules/coordenacao/queries";
import { veModelosDoProjeto } from "@/modules/coordenacao/acesso";
import { statusNaReimportacao } from "@/modules/coordenacao/bcf/status-reimportacao";
import {
  converterModeloSchema,
  modeloNaCompatibilizacaoSchema,
  realinharModeloSchema,
  criarApontamentoSchema,
  editarApontamentoSchema,
  idApontamentoSchema,
  enviarApontamentosSchema,
  criarVistaSchema,
  idVistaSchema,
  renomearVistaSchema,
  vistaNoPortalSchema,
  localizacaoSchema,
  importarTopicoBcfSchema,
  lerGeorrefSchema,
  gravarGeorrefSchema,
} from "@/modules/coordenacao/schemas";

/** Spec §7/§8: as versões do modelo federado só nascem da geração — nada de versão manual nem reconversão. */
const MOTIVO_FEDERADO_SO_PELA_GERACAO = "O modelo federado só muda pela geração na Compatibilização.";

const MOTIVO_LABEL: Record<string, string> = {
  nao_ifc: "O arquivo não é um modelo IFC.",
  upload_inexistente: "Arquivo não encontrado.",
  tentativas_esgotadas: "Conversão falhou várias vezes — verifique o arquivo IFC.",
};

/**
 * (Re)converte um modelo IFC para Fragments. Usado no backfill de IFCs antigos
 * (pré-feature) e para re-tentar conversões com erro. Força o reprocessamento
 * (zera o contador de tentativas). O trabalho pesado roda em job pg-boss.
 */
export const converterModelo = defineAction(
  {
    modulo: "coordenacao",
    recurso: "coordenacao",
    permissao: "gerir",
    acao: "converter-modelo",
    entidade: "ConversaoModelo",
    schema: converterModeloSchema,
    entidadeId: (_d, i) => i.modeloId,
  },
  async (input) => {
    const ref = parseModeloId(input.modeloId);
    let projetoId: string | null;
    let r: Awaited<ReturnType<typeof enfileirarConversao>>;
    if (ref.tipo === "documento") {
      const versao = await prisma.documentoVersao.findUnique({
        where: { id: ref.id },
        select: { documento: { select: { projetoId: true, origem: true, proposta: { select: { projetoId: true } } } } },
      });
      if (!versao) throw new ActionError("Arquivo não encontrado.");
      if (versao.documento.origem === ORIGEM_MODELO_FEDERADO) throw new ActionError(MOTIVO_FEDERADO_SO_PELA_GERACAO);
      projetoId = versao.documento.projetoId ?? versao.documento.proposta?.projetoId ?? null;
      r = await enfileirarConversaoDocumento(ref.id, { forcar: true });
    } else {
      const upload = await prisma.upload.findUnique({
        where: { id: ref.id },
        select: { disciplina: { select: { projetoId: true } } },
      });
      if (!upload) throw new ActionError("Arquivo não encontrado.");
      projetoId = upload.disciplina.projetoId;
      r = await enfileirarConversao(ref.id, { forcar: true });
    }

    if (!r.enfileirado && r.motivo !== "sem_worker" && r.motivo !== "em_andamento") {
      throw new ActionError(MOTIVO_LABEL[r.motivo] ?? "Não foi possível enfileirar a conversão.");
    }

    if (projetoId) revalidatePath(`/projetos/${projetoId}/coordenacao`);
    // `sem_worker`: a linha ficou em `fila` mas não há dev:server/prod rodando os jobs.
    return { enfileirado: r.enfileirado, semWorker: !r.enfileirado && r.motivo === "sem_worker" };
  },
);

/**
 * Tira um modelo da Compatibilização ou devolve. A decisão vale para a SÉRIE do arquivo (`serieDoModelo`):
 * a revisão nova do mesmo arquivo continua fora. Nada muda no arquivo, na conversão nem nos apontamentos.
 */
export const definirModeloNaCompatibilizacao = defineAction(
  {
    modulo: "coordenacao",
    recurso: "coordenacao",
    permissao: "gerir",
    acao: "modelo-na-compatibilizacao",
    entidade: "ModeloCoordenacaoOculto",
    schema: modeloNaCompatibilizacaoSchema,
    entidadeId: (_d, i) => i.modeloId,
  },
  async (input, { user }) => {
    if (!(await veModelosDoProjeto(user, input.projetoId))) {
      throw new ActionError("Você não participa deste projeto.");
    }
    const modelo = (await modelosCoordenacao(input.projetoId)).find((m) => m.uploadId === input.modeloId);
    if (!modelo) throw new ActionError("Este modelo não existe mais — ele pode ter sido excluído. Recarregue a página.");
    if (input.incluir) {
      await prisma.modeloCoordenacaoOculto.deleteMany({ where: { projetoId: input.projetoId, serie: modelo.serie } });
    } else {
      // Dois cliques ao mesmo tempo: o segundo encontra a linha e não faz nada.
      await prisma.modeloCoordenacaoOculto.createMany({
        data: [{ projetoId: input.projetoId, serie: modelo.serie, ocultadoPorId: user.id }],
        skipDuplicates: true,
      });
    }
    revalidarCoordenacao(input.projetoId);
    return { nomeArquivo: modelo.nomeArquivo, incluido: input.incluir };
  },
);

/**
 * Realinha (desloca e, opcionalmente, gira em planta) um IFC por um vetor (dx,dy,dz) em
 * metros e um ângulo em torno do centro do modelo, gerando uma NOVA versão
 * do arquivo com todos os placements deslocados — o original nunca é sobrescrito. O
 * trabalho pesado (web-ifc) roda em child process. Só responsáveis da disciplina (ou
 * perfil global) podem realinhar, mesmo bar do upload.
 */
export const realinharModeloIfc = defineAction(
  {
    modulo: "coordenacao",
    recurso: "coordenacao",
    permissao: "gerir",
    acao: "realinhar-ifc",
    entidade: "Upload",
    schema: realinharModeloSchema,
    entidadeId: (d) => (d as { uploadId: string }).uploadId,
  },
  async (input, { user }) => {
    const ref = parseModeloId(input.uploadId);
    if (ref.tipo === "documento") {
      const versao = await prisma.documentoVersao.findUnique({
        where: { id: ref.id },
        select: {
          nomeArquivo: true,
          documento: { select: { projetoId: true, origem: true, proposta: { select: { projetoId: true } } } },
        },
      });
      if (!versao) throw new ActionError("Arquivo não encontrado.");
      if (versao.documento.origem === ORIGEM_MODELO_FEDERADO) throw new ActionError(MOTIVO_FEDERADO_SO_PELA_GERACAO);
      if (!/\.ifc$/i.test(versao.nomeArquivo)) throw new ActionError("O arquivo não é um modelo IFC.");
      const projetoId = versao.documento.projetoId ?? versao.documento.proposta?.projetoId ?? null;
      if (!projetoId) throw new ActionError("Documento recebido sem projeto vinculado.");
      await exigirMembroOuGlobal(projetoId, user);
    } else {
      const upload = await prisma.upload.findUnique({
        where: { id: ref.id },
        select: { disciplinaId: true, nomeArquivo: true },
      });
      if (!upload) throw new ActionError("Arquivo não encontrado.");
      if (!/\.ifc$/i.test(upload.nomeArquivo)) throw new ActionError("O arquivo não é um modelo IFC.");
      await exigirResponsavelOuGlobal(upload.disciplinaId, user);
    }

    let r;
    try {
      r = await realinharModelo(
        {
          uploadId: input.uploadId,
          vetor: [input.dx, input.dy, input.dz],
          rotacaoGraus: input.rotacaoGraus,
          pivo: [input.pivoX, input.pivoY],
          autorId: user.id,
        },
      );
    } catch (e) {
      // A mensagem do orquestrador/child já é amigável (validação, header, sem raízes…).
      throw new ActionError(e instanceof Error ? e.message : "Falha ao realinhar o IFC.");
    }

    revalidarCoordenacao(r.projetoId);
    revalidatePath(`/projetos/${r.projetoId}/arquivos`);
    return r;
  },
);

/** Lê o georreferenciamento ATUAL (IfcMapConversion) de um upload — v1 = só disciplina, não recebidos. */
export const lerGeorreferenciamento = defineAction(
  {
    modulo: "coordenacao",
    recurso: "coordenacao",
    permissao: "ver",
    acao: "ler-georreferenciamento",
    entidade: "Upload",
    schema: lerGeorrefSchema,
    entidadeId: (d) => (d as { uploadId: string }).uploadId,
  },
  async (input) => {
    try {
      return await lerGeorrefUpload(input.uploadId);
    } catch (e) {
      throw new ActionError(e instanceof Error ? e.message : "Falha ao ler o georreferenciamento.");
    }
  },
);

/** Cria ou edita o IfcMapConversion — grava como NOVA VERSÃO do upload (v1 = só disciplina). */
export const gravarGeorreferenciamento = defineAction(
  {
    modulo: "coordenacao",
    recurso: "coordenacao",
    permissao: "gerir",
    acao: "gravar-georreferenciamento",
    entidade: "Upload",
    schema: gravarGeorrefSchema,
    entidadeId: (d) => (d as { uploadId: string }).uploadId,
  },
  async (input, { user }) => {
    const upload = await prisma.upload.findUnique({
      where: { id: input.uploadId },
      select: { disciplinaId: true, nomeArquivo: true },
    });
    if (!upload) throw new ActionError("Arquivo não encontrado.");
    if (!/\.ifc$/i.test(upload.nomeArquivo)) throw new ActionError("O arquivo não é um modelo IFC.");
    await exigirResponsavelOuGlobal(upload.disciplinaId, user);

    let r;
    try {
      r = await gravarGeorrefUpload({
        uploadId: input.uploadId,
        params: {
          crsName: input.crsName,
          eastings: input.eastings,
          northings: input.northings,
          orthogonalHeight: input.orthogonalHeight,
          rotacaoGraus: input.rotacaoGraus,
          escala: input.escala ?? null,
        },
        autorId: user.id,
      });
    } catch (e) {
      throw new ActionError(e instanceof Error ? e.message : "Falha ao gravar o georreferenciamento.");
    }

    revalidarCoordenacao(r.projetoId);
    revalidatePath(`/projetos/${r.projetoId}/arquivos`);
    return r;
  },
);

// ── Apontamentos de coordenação ─────────────────────────────────

/**
 * Exige que o usuário seja responsável da disciplina do apontamento, ou atue em disciplina alheia
 * (`projetos:atuar_disciplina_alheia` — era o papel admin/supervisor até 2026-09-15).
 */
async function exigirResponsavelOuGlobal(disciplinaId: string, user: SessionUser) {
  if (await podeAtuarEmDisciplinaAlheia(user)) return;
  const resp = await prisma.disciplinaResponsavel.findFirst({
    where: { disciplinaId, userId: user.id },
    select: { id: true },
  });
  if (!resp) throw new ActionError("Só um responsável da disciplina pode alterar este apontamento.");
}

/** Exige que o usuário seja membro do projeto (ou atue em disciplina alheia) — usado p/ IFC recebido, que não tem disciplina. */
async function exigirMembroOuGlobal(projetoId: string, user: SessionUser) {
  if (await podeAtuarEmDisciplinaAlheia(user)) return;
  const membro = await prisma.projetoMembro.findFirst({
    where: { projetoId, userId: user.id },
    select: { id: true },
  });
  if (!membro) throw new ActionError("Só membros do projeto (ou quem coordena as disciplinas) podem fazer isto.");
}

function revalidarCoordenacao(projetoId: string) {
  revalidatePath(`/projetos/${projetoId}/coordenacao`);
}

const baseGerir = { modulo: "coordenacao", recurso: "coordenacao", permissao: "gerir", entidade: "ApontamentoCoordenacao" } as const;
// Resolver/reabrir: qualquer um com acesso à maquete (coordenacao:ver) pode tentar; o
// vínculo fino (responsável da disciplina, ou perfil global) é checado no handler.
const baseVer = { modulo: "coordenacao", recurso: "coordenacao", permissao: "ver", entidade: "ApontamentoCoordenacao" } as const;

/**
 * Importa 1 tópico BCF como apontamento — dedup por `bcfGuid` (reimportar o mesmo
 * .bcfzip não duplica). O chamador (dialog de import) já resolveu qual modelo/
 * disciplina ancora o tópico (por guids, ou fallback escolhido pelo usuário).
 * O apontamento novo nasce no status do tópico; os comentários entram com o Guid do BCF, então
 * reimportar (o mesmo arquivo ou um mais novo) só acrescenta os que faltam. Num apontamento que já
 * existe vale a mudança mais recente (`statusNaReimportacao`): o status do arquivo só entra se o tópico
 * foi alterado lá depois da última mudança de status aqui.
 */
export const importarTopicoBcf = defineAction(
  { ...baseGerir, acao: "importar-topico-bcf", schema: importarTopicoBcfSchema, entidadeId: (d) => (d as { id: string }).id },
  async (input, { user }) => {
    const comentarios = (apontamentoId: string) =>
      input.comentarios.map((c) => ({
        apontamentoId,
        bcfGuid: c.guid,
        autorNome: c.autor || "Sem autor no BCF",
        texto: c.texto,
        data: c.data ? new Date(c.data) : new Date(),
      }));

    // A trava vem ANTES de procurar o tópico: duas importações do mesmo arquivo ao mesmo tempo (duplo clique, duas
    // abas) esperam uma pela outra, e a segunda acha o apontamento da primeira em vez de criar outro.
    const r = await prisma.$transaction(async (tx) => {
      await travarApontamentosDoProjetoNoTx(tx, input.projetoId);
      const existente = await tx.apontamentoCoordenacao.findFirst({
        where: { projetoId: input.projetoId, bcfGuid: input.bcfGuid },
        select: { id: true, numero: true, status: true, statusAlteradoEm: true, tarefaItemId: true },
      });
      if (existente) {
        const { count } = await tx.comentarioApontamentoCoordenacao.createMany({
          data: comentarios(existente.id),
          skipDuplicates: true,
        });
        const novo = statusNaReimportacao({
          local: existente.status,
          localEm: existente.statusAlteradoEm,
          bcf: input.status,
          bcfEm: input.alteradoEm,
        });
        // Condicionado ao status lido: se alguém mudou aqui nesse meio-tempo, a mudança dele é a mais recente.
        const mudou =
          novo !== null &&
          (await mudarStatusApontamentoNoTx(tx, {
            id: existente.id,
            de: existente.status,
            para: novo,
            porId: user.id,
            tarefaItemId: existente.tarefaItemId,
          }));
        return {
          id: existente.id,
          numero: existente.numero,
          duplicado: true,
          comentariosNovos: count,
          statusAtualizado: mudou ? novo : null,
        };
      }
      const a = await criarApontamentoCoordenacaoNoTx(tx, {
        projetoId: input.projetoId,
        disciplinaId: input.disciplinaId ?? null,
        uploadId: input.uploadId,
        titulo: input.titulo || "(Sem título)",
        texto: input.texto || "Importado de BCF.",
        guids: input.guids,
        camera: input.camera,
        autorId: user.id,
        bcfGuid: input.bcfGuid,
        status: input.status,
      });
      const { count } = await tx.comentarioApontamentoCoordenacao.createMany({
        data: comentarios(a.id),
        skipDuplicates: true,
      });
      return { id: a.id, numero: a.numero, duplicado: false, comentariosNovos: count, statusAtualizado: null };
    });
    if (!r.duplicado || r.comentariosNovos > 0 || r.statusAtualizado) revalidarCoordenacao(input.projetoId);
    if (r.statusAtualizado) revalidatePath("/tarefas");
    return r;
  },
);

/** Cria um apontamento 3D: elementos (GUIDs) + câmera capturados no viewer. Numeração por projeto. */
export const criarApontamentoCoordenacao = defineAction(
  { ...baseGerir, acao: "criar-apontamento", schema: criarApontamentoSchema, entidadeId: (d) => (d as { id: string }).id },
  async (input, { user }) => {
    const apontamento = await prisma.$transaction((tx) =>
      criarApontamentoCoordenacaoNoTx(tx, {
        projetoId: input.projetoId,
        disciplinaId: input.disciplinaId ?? null,
        uploadId: input.uploadId,
        titulo: input.titulo,
        texto: input.texto,
        guids: input.guids,
        camera: input.camera,
        autorId: user.id,
      }),
    );
    revalidarCoordenacao(input.projetoId);
    return { id: apontamento.id, numero: apontamento.numero };
  },
);

/** Edita título/texto (autor, enquanto aberto e sem tarefa). */
export const editarApontamentoCoordenacao = defineAction(
  { ...baseGerir, acao: "editar-apontamento", schema: editarApontamentoSchema, entidadeId: (_d, i) => i.id },
  async (input, { user }) => {
    const a = await prisma.apontamentoCoordenacao.findUnique({ where: { id: input.id } });
    if (!a) throw new ActionError("Apontamento não encontrado.");
    if (a.autorId !== user.id && !user.superUsuario) throw new ActionError("Só quem criou o apontamento (ou admin) pode editá-lo.");
    if (a.tarefaId) throw new ActionError("Apontamento já enviado como tarefa — não pode ser editado.");
    if (a.status !== "aberta") throw new ActionError("Só apontamentos abertos podem ser editados.");
    await prisma.apontamentoCoordenacao.update({
      where: { id: a.id },
      data: { titulo: input.titulo, texto: input.texto },
    });
    revalidarCoordenacao(a.projetoId);
    return { id: a.id };
  },
);

/** Exclui um apontamento (autor, enquanto aberto e sem tarefa). */
export const excluirApontamentoCoordenacao = defineAction(
  { ...baseGerir, acao: "excluir-apontamento", schema: idApontamentoSchema, entidadeId: (_d, i) => i.id },
  async (input, { user }) => {
    const a = await prisma.apontamentoCoordenacao.findUnique({ where: { id: input.id } });
    if (!a) throw new ActionError("Apontamento não encontrado.");
    if (a.autorId !== user.id && !user.superUsuario) throw new ActionError("Só quem criou o apontamento (ou admin) pode excluí-lo.");
    if (a.tarefaId) throw new ActionError("Apontamento já vinculado a uma tarefa — não pode ser excluído.");
    await prisma.apontamentoCoordenacao.delete({ where: { id: a.id } });
    revalidarCoordenacao(a.projetoId);
    return { id: a.id };
  },
);

/** Muda o status pelo escritor único; se outra pessoa mudou antes (o status lido já não vale), recusa. */
async function mudarStatusOuRecusar(
  a: { id: string; status: string; tarefaItemId: string | null },
  para: StatusApontamento,
  porId: string,
): Promise<void> {
  const ok = await prisma.$transaction((tx) =>
    mudarStatusApontamentoNoTx(tx, { id: a.id, de: a.status, para, porId, tarefaItemId: a.tarefaItemId }),
  );
  if (ok) return;
  // Dois cliques pedindo o mesmo status: o segundo acha o status já lá e não é erro.
  const agora = await prisma.apontamentoCoordenacao.findUnique({ where: { id: a.id }, select: { status: true } });
  if (agora?.status !== para) throw new ActionError("O status deste apontamento mudou enquanto você agia. Recarregue a página.");
}

/** Projetista/responsável marca o apontamento como resolvido; sincroniza o item de checklist. */
export const resolverApontamentoCoordenacao = defineAction(
  { ...baseVer, acao: "resolver-apontamento", schema: idApontamentoSchema, entidadeId: (_d, i) => i.id },
  async (input, { user }) => {
    const a = await prisma.apontamentoCoordenacao.findUnique({ where: { id: input.id } });
    if (!a) throw new ActionError("Apontamento não encontrado.");
    if (a.disciplinaId) await exigirResponsavelOuGlobal(a.disciplinaId, user);
    else await exigirMembroOuGlobal(a.projetoId, user); // IFC recebido: gate por membro do projeto
    if (a.status === "fechada" || a.status === "descartada") {
      throw new ActionError("Apontamento já encerrado.");
    }
    // Já resolvido: não regrava quem/quando (a data de status é a que a reimportação BCF compara).
    if (a.status === "resolvida") return { id: a.id };
    await mudarStatusOuRecusar(a, "resolvida", user.id);
    revalidarCoordenacao(a.projetoId);
    revalidatePath("/tarefas");
    return { id: a.id };
  },
);

/** Reabre um apontamento resolvido (volta a aberta); sincroniza o item de checklist. */
export const reabrirApontamentoCoordenacao = defineAction(
  { ...baseVer, acao: "reabrir-apontamento", schema: idApontamentoSchema, entidadeId: (_d, i) => i.id },
  async (input, { user }) => {
    const a = await prisma.apontamentoCoordenacao.findUnique({ where: { id: input.id } });
    if (!a) throw new ActionError("Apontamento não encontrado.");
    if (a.disciplinaId) await exigirResponsavelOuGlobal(a.disciplinaId, user);
    else await exigirMembroOuGlobal(a.projetoId, user); // IFC recebido: gate por membro do projeto
    if (a.status !== "resolvida") throw new ActionError("Só apontamentos resolvidos podem ser reabertos.");
    await mudarStatusOuRecusar(a, "aberta", user.id);
    revalidarCoordenacao(a.projetoId);
    revalidatePath("/tarefas");
    return { id: a.id };
  },
);

/** Encerra o apontamento (aceita a resolução). Marca o item de checklist concluído. */
export const fecharApontamentoCoordenacao = defineAction(
  { ...baseGerir, acao: "fechar-apontamento", schema: idApontamentoSchema, entidadeId: (_d, i) => i.id },
  async (input, { user }) => {
    const a = await prisma.apontamentoCoordenacao.findUnique({ where: { id: input.id } });
    if (!a) throw new ActionError("Apontamento não encontrado.");
    if (a.status === "fechada") return { id: a.id };
    await mudarStatusOuRecusar(a, "fechada", user.id);
    revalidarCoordenacao(a.projetoId);
    revalidatePath("/tarefas");
    return { id: a.id };
  },
);

/** Descarta o apontamento (não procede). Marca o item de checklist concluído (sai do trabalho ativo). */
export const descartarApontamentoCoordenacao = defineAction(
  { ...baseGerir, acao: "descartar-apontamento", schema: idApontamentoSchema, entidadeId: (_d, i) => i.id },
  async (input, { user }) => {
    const a = await prisma.apontamentoCoordenacao.findUnique({ where: { id: input.id } });
    if (!a) throw new ActionError("Apontamento não encontrado.");
    if (a.status === "descartada") return { id: a.id };
    await mudarStatusOuRecusar(a, "descartada", user.id);
    revalidarCoordenacao(a.projetoId);
    revalidatePath("/tarefas");
    return { id: a.id };
  },
);

/**
 * Fecha a rodada: agrupa os apontamentos abertos (sem tarefa) do projeto em UMA
 * tarefa, cada apontamento vira item de checklist, e notifica responsáveis das
 * disciplinas envolvidas. Espelha enviarApontamentos (pendencias), mas sem
 * "abrir revisão" — apontamento de coordenação não tem esse conceito.
 */
export const enviarApontamentosCoordenacao = defineAction(
  { ...baseGerir, acao: "enviar-apontamentos", entidade: "Tarefa", schema: enviarApontamentosSchema, entidadeId: (d) => (d as { tarefaId: string }).tarefaId },
  async (input, { user }) => {
    const projeto = await prisma.projeto.findUnique({
      where: { id: input.projetoId },
      select: { codigo: true, nome: true },
    });
    if (!projeto) throw new ActionError("Projeto não encontrado.");

    const apontamentos = await prisma.apontamentoCoordenacao.findMany({
      where: { projetoId: input.projetoId, status: "aberta", tarefaId: null },
      orderBy: { numero: "asc" },
    });
    if (apontamentos.length === 0) throw new ActionError("Nenhum apontamento novo para enviar.");

    const codigo = formatarCodigo(projeto.codigo);
    // Apontamentos de IFC recebido não têm disciplina (null) — ignorados na notificação por disciplina.
    const disciplinaIds = [...new Set(apontamentos.map((a) => a.disciplinaId).filter((x): x is string => !!x))];
    const responsaveisDisciplinas = await prisma.disciplinaResponsavel.findMany({
      where: { disciplinaId: { in: disciplinaIds } },
      select: { userId: true },
    });
    const responsaveisIds = input.responsaveisIds?.length
      ? input.responsaveisIds
      : [...new Set(responsaveisDisciplinas.map((r) => r.userId))];

    const statusEscolhido = input.statusId
      ? await prisma.tarefaStatus.findUnique({ where: { id: input.statusId }, select: { id: true, concluido: true } })
      : await prisma.tarefaStatus.findFirst({ where: { ativo: true }, orderBy: { ordem: "asc" }, select: { id: true, concluido: true } });
    if (!statusEscolhido) throw new ActionError("Nenhuma coluna de tarefas configurada.");

    const resumo = `${apontamentos.length} apontamento(s) de coordenação no projeto ${codigo}.`;
    const titulo = input.titulo?.trim() || `Compatibilização · ${codigo} — ${projeto.nome}`;
    const descricao = input.descricao?.trim() || resumo;

    const tarefaId = await prisma.$transaction(async (tx) => {
      const tarefa = await tx.tarefa.create({
        data: {
          titulo,
          descricao,
          statusId: statusEscolhido.id,
          concluidaEm: statusEscolhido.concluido ? new Date() : null,
          prazo: input.prazo ? new Date(input.prazo) : null,
          prioridade: input.prioridade || null,
          projetoId: input.projetoId,
          criadorId: user.id,
          responsaveis: { create: responsaveisIds.map((userId) => ({ userId })) },
          dependeDe: input.dependeDeIds?.length
            ? { create: input.dependeDeIds.map((dependeDeId) => ({ dependeDeId })) }
            : undefined,
        },
      });
      for (let i = 0; i < apontamentos.length; i++) {
        const a = apontamentos[i];
        const item = await tx.tarefaItem.create({
          data: { tarefaId: tarefa.id, descricao: rotuloItemApontamento(a), ordem: i },
        });
        await tx.apontamentoCoordenacao.update({
          where: { id: a.id },
          data: { tarefaId: tarefa.id, tarefaItemId: item.id },
        });
      }
      return tarefa.id;
    });

    const autoresIds = apontamentos.map((a) => a.autorId);
    const destinatarios = [...new Set([...responsaveisIds, ...autoresIds])].filter((id) => id !== user.id);
    if (destinatarios.length > 0) {
      await notificarMuitos(
        destinatarios,
        {
          titulo: "Apontamentos de compatibilização enviados",
          corpo: `${codigo}: ${apontamentos.length} apontamento(s) de coordenação viraram tarefa.`,
          href: "/tarefas",
          tag: `apontamentos-coordenacao-${input.projetoId}`,
        },
        { categoria: "coordenacao" },
      );
    }

    revalidarCoordenacao(input.projetoId);
    revalidatePath("/tarefas");
    return { tarefaId, total: apontamentos.length };
  },
);

// ── Vistas salvas (câmera + visibilidade + corte) ────────────────────────────
const baseVista = { modulo: "coordenacao", recurso: "coordenacao", entidade: "VistaCoordenacao" } as const;

/** Salva a câmera + modelos visíveis + corte atuais como uma vista nomeada, compartilhada no projeto. */
export const criarVistaCoordenacao = defineAction(
  { ...baseVista, permissao: "ver", acao: "criar-vista", schema: criarVistaSchema, entidadeId: (d) => (d as { id: string }).id },
  async (input, { user }) => {
    const vista = await prisma.vistaCoordenacao.create({
      data: {
        projetoId: input.projetoId,
        nome: input.nome,
        camera: input.camera,
        modelosVisiveis: input.modelosVisiveis,
        corte: input.corte ?? undefined,
        autorId: user.id,
      },
    });
    revalidarCoordenacao(input.projetoId);
    return { id: vista.id };
  },
);

/** Renomeia uma vista compartilhada (autor ou perfil global), preservando seu conteúdo. */
export const renomearVistaCoordenacao = defineAction(
  {
    ...baseVista,
    permissao: "ver",
    acao: "renomear-vista",
    schema: renomearVistaSchema,
    entidadeId: (_d, input) => input.id,
    capturarAntes: (input) =>
      prisma.vistaCoordenacao.findUnique({
        where: { id: input.id },
        select: { id: true, projetoId: true, nome: true, autorId: true },
      }),
  },
  async (input, { user }) => {
    const vista = await prisma.vistaCoordenacao.findUnique({
      where: { id: input.id },
      select: { projetoId: true, autorId: true },
    });
    if (!vista) throw new ActionError("Vista não encontrada.");
    if (vista.autorId !== user.id && !(await podeAtuarEmDisciplinaAlheia(user))) {
      throw new ActionError("Só quem criou a vista (ou quem coordena as disciplinas) pode renomeá-la.");
    }
    await prisma.vistaCoordenacao.update({
      where: { id: input.id },
      data: { nome: input.nome },
    });
    revalidarCoordenacao(vista.projetoId);
    return { id: input.id, nome: input.nome };
  },
);

/** Exclui uma vista salva (autor ou perfil global/gerir). */
export const excluirVistaCoordenacao = defineAction(
  { ...baseVista, permissao: "ver", acao: "excluir-vista", schema: idVistaSchema, entidadeId: (_d, i) => i.id },
  async (input, { user }) => {
    const vista = await prisma.vistaCoordenacao.findUnique({ where: { id: input.id } });
    if (!vista) throw new ActionError("Vista não encontrada.");
    if (vista.autorId !== user.id && !(await podeAtuarEmDisciplinaAlheia(user))) {
      throw new ActionError("Só quem criou a vista (ou quem coordena as disciplinas) pode excluí-la.");
    }
    await prisma.vistaCoordenacao.delete({ where: { id: input.id } });
    revalidarCoordenacao(vista.projetoId);
    return { id: input.id };
  },
);

/**
 * Põe ou tira uma vista do passeio do modelo 3D no portal do cliente (só a câmera vai). É o que o cliente vê, então é de
 * quem gerencia a coordenação e participa do projeto.
 */
export const definirVistaNoPortal = defineAction(
  {
    ...baseVista,
    permissao: "gerir",
    interno: true,
    acao: "vista-no-portal",
    schema: vistaNoPortalSchema,
    entidadeId: (_d, i) => i.id,
    capturarAntes: (input) =>
      prisma.vistaCoordenacao.findUnique({ where: { id: input.id }, select: { id: true, projetoId: true, noPortal: true } }),
  },
  async (input, { user }) => {
    const vista = await prisma.vistaCoordenacao.findUnique({ where: { id: input.id }, select: { projetoId: true, nome: true } });
    if (!vista) throw new ActionError("Vista não encontrada.");
    if (!(await veModelosDoProjeto(user, vista.projetoId))) throw new ActionError("Você não participa deste projeto.");
    await prisma.vistaCoordenacao.update({ where: { id: input.id }, data: { noPortal: input.noPortal } });
    revalidarCoordenacao(vista.projetoId);
    revalidatePath(`/portal/${vista.projetoId}/modelo`);
    return { id: input.id, nome: vista.nome, noPortal: input.noPortal };
  },
);

/** Grava onde fica o projeto (latitude, longitude e norte), para o sol na posição real no 3D. */
export const salvarLocalizacaoProjeto = defineAction(
  {
    modulo: "coordenacao",
    recurso: "coordenacao",
    permissao: "gerir",
    interno: true,
    acao: "localizacao-projeto",
    entidade: "LocalizacaoCoordenacao",
    schema: localizacaoSchema,
    entidadeId: (_d, i) => i.projetoId,
    capturarAntes: (input) => prisma.localizacaoCoordenacao.findUnique({ where: { projetoId: input.projetoId } }),
  },
  async (input, { user }) => {
    if (!(await veModelosDoProjeto(user, input.projetoId))) throw new ActionError("Você não participa deste projeto.");
    const dados = { latitude: input.latitude, longitude: input.longitude, norteGraus: input.norteGraus, atualizadoPorId: user.id };
    await prisma.localizacaoCoordenacao.upsert({
      where: { projetoId: input.projetoId },
      create: { projetoId: input.projetoId, ...dados },
      update: dados,
    });
    revalidarCoordenacao(input.projetoId);
    revalidatePath(`/portal/${input.projetoId}/modelo`);
    return { latitude: input.latitude, longitude: input.longitude, norteGraus: input.norteGraus };
  },
);

// ── Diff de versões (#4) — leitura sob demanda, mesmo padrão de buscarAgendaHoje ──

/** Versões convertidas do mesmo grupo (disciplina+pacote+nomeArquivo) — escolha "antiga"×"nova" no diff. */
export async function buscarVersoesConvertidas(uploadId: string) {
  const session = await getSession();
  if (!session || !(await can(session.user, "coordenacao", "ver"))) return [];
  return versoesConvertidasDoUpload(session.user, uploadId);
}
