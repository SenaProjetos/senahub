import "server-only";
import { prisma } from "@/lib/prisma";
import { existeArquivo, lerArquivo, listarArquivos, removerArquivo, salvarArquivo } from "@/lib/storage";
import { garantirCodigoQr, lerConfigQrPrancha } from "./dados";
import { carimbarPdf } from "./carimbar";
import { caminhoDoCache, chaveDoCache, motivoParaNaoCarimbar, urlDoQr } from "./servir-regras";

/**
 * O que servir no download de uma prancha (spec §6.4): a cópia com QR (do cache ou feita agora) ou o original.
 * O arquivo do upload NUNCA muda. Qualquer falha serve o original — um download nunca falha por causa do QR.
 */
export type ResultadoServir = { caminho: string; qr: "carimbado" | "sem_marcador" | "fora" | "erro" };

type Upload = { id: string; caminho: string; nomeArquivo: string };

/** Dois pedidos da mesma cópia no mesmo processo esperam o mesmo trabalho (globalThis: tsx × webpack). */
const g = globalThis as unknown as { __senahubQrEmAndamento?: Map<string, Promise<ResultadoServir>> };
const emAndamento = (g.__senahubQrEmAndamento ??= new Map());

export async function pdfParaServir(upload: Upload, opcoes?: { forcar?: boolean }): Promise<ResultadoServir> {
  const original: ResultadoServir = { caminho: upload.caminho, qr: "fora" };
  try {
    const config = await lerConfigQrPrancha();
    const linha = await prisma.upload.findUnique({
      where: { id: upload.id },
      select: { revisaoId: true, substituidoPorId: true, tamanho: true },
    });
    if (!linha) return original;
    const revisao = linha.revisaoId
      ? await prisma.documentoRevisao.findUnique({ where: { id: linha.revisaoId }, select: { numero: true, documentoId: true } })
      : null;
    const documento = revisao
      ? await prisma.documentoDisciplina.findUnique({ where: { id: revisao.documentoId }, select: { revisaoLiberadaObraId: true } })
      : null;

    const motivo = motivoParaNaoCarimbar({
      ativo: config.ativo,
      nomeArquivo: upload.nomeArquivo,
      tamanho: linha.tamanho,
      revisaoId: linha.revisaoId,
      revisaoLiberadaObraId: documento?.revisaoLiberadaObraId ?? null,
      substituido: linha.substituidoPorId !== null,
    });
    // O Testar da Configuração ignora "desligado" e "não liberada"; arquivo que não é PDF ou grande demais, nunca.
    const valeMotivo = opcoes?.forcar ? motivo === "nao_pdf" || motivo === "grande" : motivo !== null;
    if (valeMotivo || !revisao) return original;

    const appUrl = process.env.APP_URL;
    if (!appUrl) throw new Error("APP_URL não configurada: o QR não tem endereço.");

    const codigo = await garantirCodigoQr(revisao.documentoId);
    const chave = chaveDoCache({ uploadId: upload.id, codigo, numero: revisao.numero, marcador: config.marcador, tamanhoMm: config.tamanhoMm });
    const pronto = emAndamento.get(chave);
    if (pronto) return await pronto;

    const trabalho = (async (): Promise<ResultadoServir> => {
      const comQr = caminhoDoCache(upload.caminho, chave, false);
      const semMarcador = caminhoDoCache(upload.caminho, chave, true);
      if (await existeArquivo(comQr)) return { caminho: comQr, qr: "carimbado" };
      if (await existeArquivo(semMarcador)) return { caminho: upload.caminho, qr: "sem_marcador" };

      const bytes = new Uint8Array(await lerArquivo(upload.caminho));
      const r = await carimbarPdf(bytes, { url: urlDoQr(appUrl, codigo, revisao.numero), marcador: config.marcador, tamanhoMm: config.tamanhoMm });
      if (r.bytes) await salvarArquivo(comQr, Buffer.from(r.bytes));
      else await salvarArquivo(semMarcador, Buffer.alloc(0));
      await apagarCopiasVelhas(upload, chave);
      return r.bytes ? { caminho: comQr, qr: "carimbado" } : { caminho: upload.caminho, qr: "sem_marcador" };
    })();
    emAndamento.set(chave, trabalho);
    try {
      return await trabalho;
    } finally {
      emAndamento.delete(chave);
    }
  } catch (erro) {
    console.error(`[qr-prancha] upload ${upload.id} servido sem QR:`, erro);
    return { caminho: upload.caminho, qr: "erro" };
  }
}

/** Cópias do mesmo upload feitas com outra configuração/código/revisão: nunca mais servidas. */
async function apagarCopiasVelhas(upload: Upload, chaveAtual: string): Promise<void> {
  try {
    const pasta = caminhoDoCache(upload.caminho, "x", false).replace(/\/x\.pdf$/, "");
    for (const a of await listarArquivos(pasta)) {
      const nome = a.caminho.slice(a.caminho.lastIndexOf("/") + 1);
      if (nome.startsWith(`${upload.id}-`) && !nome.startsWith(`${chaveAtual}.`)) await removerArquivo(a.caminho);
    }
  } catch {
    /* limpeza é melhor esforço */
  }
}

/** Para o `.zip`: troca o caminho de cada entrada pela cópia com QR, uma de cada vez (o pdf-lib pesa na memória). */
export async function caminhosParaServir<T extends { uploadId: string; caminho: string; nome: string }>(entradas: T[]): Promise<T[]> {
  const saida: T[] = [];
  for (const e of entradas) {
    const r = await pdfParaServir({ id: e.uploadId, caminho: e.caminho, nomeArquivo: e.nome });
    saida.push(r.caminho === e.caminho ? e : { ...e, caminho: r.caminho });
  }
  return saida;
}
