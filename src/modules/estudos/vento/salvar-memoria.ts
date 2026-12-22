import "server-only";

import { randomBytes } from "node:crypto";

import { ActionError } from "@/lib/action-error";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";
import { removerArquivo, salvarArquivo } from "@/lib/storage";
import { empresaParaTimbrado } from "@/modules/configuracoes/empresa/queries";
import { abrirFaixaDoCabecalho, cabecalhoPdfDoTimbrado } from "@/modules/estudos/cargas-demanda/relatorio/timbrado";
import { MemoriaBloqueadaError, slugCalculo } from "@/modules/ferramentas/export-util";
import { renderMemoriaHtml } from "@/modules/ferramentas/memoria/render-html";
import { htmlParaPdf } from "@/modules/ferramentas/memoria/render-pdf";
import type { MemoriaDoc } from "@/modules/ferramentas/memoria/types";

import { TIPO_ESTUDO_VENTO } from "../acesso";
import { memoriaDoEstudoVento } from "../memoria";
import { exigirAcesso, MOTIVO_ESTUDO_INEXISTENTE } from "../service";
import { tipoDaLinha } from "../tipos";
import { MOTIVO_PENDENCIAS_NA_MEMORIA } from "./entrada-do-estudo";

export const CATEGORIA_MEMORIA = "Memórias de cálculo";
export const MOTIVO_PDF_INDISPONIVEL = "Não foi possível gerar o PDF neste servidor. Avise a equipe de TI.";
export const MOTIVO_CONTEUDO_ILEGIVEL = "O conteúdo gravado deste estudo não pôde ser lido. Abra o estudo e salve-o de novo.";
const MOTIVO_NAO_E_VENTO = "Este estudo não é de vento.";

/** Nome do documento no Geral do projeto. */
export const nomeDoDocumentoDaMemoria = (nomeDoEstudo: string) => `Memória de vento — ${nomeDoEstudo}`;

/**
 * "Salvar nos arquivos do projeto": gera o PDF da memória do estudo de vento (a mesma da exportação, só com zero
 * pendências) e grava um `Documento` novo no Geral do projeto (`origem: "interno"`, categoria "Memórias de cálculo",
 * versão 1 com o PDF). Cada chamada é um documento novo. Escrita com as permissões do Estudos (`exigirAcesso` de
 * escrita); o PDF que não chegou ao banco é apagado do disco.
 */
export async function salvarMemoriaVentoNosArquivos(
  user: SessionUser,
  estudoId: string,
): Promise<{ documentoId: string; projetoId: string }> {
  const estudo = await prisma.estudoProjeto.findUnique({
    where: { id: estudoId },
    select: { projetoId: true, tipo: true, nome: true, projeto: { select: { clienteId: true } } },
  });
  if (!estudo) throw new ActionError(MOTIVO_ESTUDO_INEXISTENTE);
  if (tipoDaLinha(estudo.tipo) !== TIPO_ESTUDO_VENTO) throw new ActionError(MOTIVO_NAO_E_VENTO);
  await exigirAcesso(user, estudo.projetoId, true, TIPO_ESTUDO_VENTO);

  let memoria;
  try {
    memoria = await memoriaDoEstudoVento(user, estudoId);
  } catch (e) {
    if (e instanceof MemoriaBloqueadaError) throw new ActionError(MOTIVO_PENDENCIAS_NA_MEMORIA);
    throw e;
  }
  if (!memoria) throw new ActionError(MOTIVO_CONTEUDO_ILEGIVEL);

  return gravarMemoriaNosArquivos(
    user,
    { projetoId: estudo.projetoId, nome: estudo.nome, clienteId: estudo.projeto.clienteId },
    memoria.doc,
    "Gerada pelo estudo de vento (NBR 6123:2023) do projeto.",
  );
}

/**
 * Gera o PDF da memória (com o timbrado da exportação) e grava o `Documento` "Memória de vento — <estudo>" no Geral do
 * projeto. Comum aos estudos da família vento: quem chama já conferiu o acesso de escrita e as pendências. O PDF que não
 * chegou ao banco é apagado do disco.
 */
export async function gravarMemoriaNosArquivos(
  user: SessionUser,
  estudo: { projetoId: string; nome: string; clienteId: string },
  memoria: MemoriaDoc,
  descricao: string,
): Promise<{ documentoId: string; projetoId: string }> {
  // Mesmo timbrado da exportação (Configurações → Empresa); sem ele preenchido, sai sem cabeçalho.
  const empresa = await empresaParaTimbrado();
  const pdf = await htmlParaPdf(abrirFaixaDoCabecalho(renderMemoriaHtml(memoria), empresa), {
    headerTemplate: cabecalhoPdfDoTimbrado(empresa) ?? undefined,
  });
  if (!pdf) throw new ActionError(MOTIVO_PDF_INDISPONIVEL);

  const salvo = await salvarArquivo(`documentos/${estudo.clienteId}/${randomBytes(12).toString("hex")}.pdf`, pdf);
  try {
    const doc = await prisma.documento.create({
      data: {
        clienteId: estudo.clienteId,
        projetoId: estudo.projetoId,
        origem: "interno",
        canal: "interno",
        nome: nomeDoDocumentoDaMemoria(estudo.nome),
        categoria: CATEGORIA_MEMORIA,
        descricao,
        autorId: user.id,
        versoes: {
          create: {
            numero: 1,
            caminho: salvo.caminho,
            nomeArquivo: `memoria-vento-${slugCalculo(estudo.nome)}.pdf`,
            mime: "application/pdf",
            tamanho: salvo.tamanho,
            hashSha256: salvo.hashSha256,
            autorId: user.id,
          },
        },
      },
      select: { id: true },
    });
    return { documentoId: doc.id, projetoId: estudo.projetoId };
  } catch (erro) {
    await removerArquivo(salvo.caminho).catch(() => undefined);
    throw erro;
  }
}
