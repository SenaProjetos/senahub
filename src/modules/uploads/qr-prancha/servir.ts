import "server-only";
import { prisma } from "@/lib/prisma";
import { existeArquivo, lerArquivo, salvarArquivo } from "@/lib/storage";
import { garantirCodigoQr, lerConfigQrPrancha } from "./dados";
import { carimbarPdf } from "./carimbar";
import { comPrazo, criarLimitador } from "./limite";
import { apagarCopiasQr } from "./limpeza";
import { caminhoDoCache, chaveDoCache, deveServirOriginal, motivoParaNaoCarimbar, urlDoQr } from "./servir-regras";

/**
 * O que servir no download de uma prancha (spec §6.4): a cópia com QR (do cache ou feita agora) ou o original.
 * O arquivo do upload NUNCA muda. Qualquer falha serve o original — um download nunca falha por causa do QR.
 */
export type ResultadoServir = { caminho: string; qr: "carimbado" | "sem_marcador" | "fora" | "erro" };

type Upload = { id: string; caminho: string; nomeArquivo: string };

/** Carimbos ao mesmo tempo no processo (rotas sem login) e prazo de cada um. */
const CARIMBOS_SIMULTANEOS = 1;
const PRAZO_CARIMBO_MS = 30_000;

/** Estado do processo em globalThis (tsx × webpack carregam este módulo separados). */
const g = globalThis as unknown as {
  __senahubQrEmAndamento?: Map<string, Promise<ResultadoServir>>;
  __senahubQrLimitar?: ReturnType<typeof criarLimitador>;
};
const emAndamento = (g.__senahubQrEmAndamento ??= new Map());
const limitar = (g.__senahubQrLimitar ??= criarLimitador(CARIMBOS_SIMULTANEOS));

/** `.erro` ao lado da cópia: PDF que não carimba (ilegível, protegido, lento) não é relido a cada pedido. */
const caminhoDoErro = (caminhoUpload: string, chave: string) => caminhoDoCache(caminhoUpload, chave, true).replace(/\.sem-marcador$/, ".erro");

/**
 * `forcar` = Testar de Configurações (ignora desligado/não liberada). `soCache` = devolve a cópia se ela já existe,
 * mas não carimba agora (o `.zip` usa depois de gastar o seu orçamento de tempo).
 */
export async function pdfParaServir(upload: Upload, opcoes?: { forcar?: boolean; soCache?: boolean }): Promise<ResultadoServir> {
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
    if (!revisao || deveServirOriginal({ motivo, forcar: opcoes?.forcar === true, tamanho: linha.tamanho })) return original;

    const appUrl = process.env.APP_URL;
    if (!appUrl) throw new Error("APP_URL não configurada: o QR não tem endereço.");

    const codigo = await garantirCodigoQr(revisao.documentoId);
    const chave = chaveDoCache({ uploadId: upload.id, codigo, numero: revisao.numero, marcador: config.marcador, tamanhoMm: config.tamanhoMm, appUrl });
    const comQr = caminhoDoCache(upload.caminho, chave, false);
    const semMarcador = caminhoDoCache(upload.caminho, chave, true);
    const comErro = caminhoDoErro(upload.caminho, chave);
    if (await existeArquivo(comQr)) return { caminho: comQr, qr: "carimbado" };
    if (await existeArquivo(semMarcador)) return { caminho: upload.caminho, qr: "sem_marcador" };
    if (await existeArquivo(comErro)) return { caminho: upload.caminho, qr: "erro" };
    if (opcoes?.soCache) return original;

    const pronto = emAndamento.get(chave);
    if (pronto) return await pronto;
    const trabalho = limitar(async (): Promise<ResultadoServir> => {
      // Outro pedido pode ter terminado enquanto este esperava a vez.
      if (await existeArquivo(comQr)) return { caminho: comQr, qr: "carimbado" };
      try {
        const bytes = new Uint8Array(await lerArquivo(upload.caminho));
        const url = urlDoQr(appUrl, codigo, revisao.numero);
        const r = await comPrazo(carimbarPdf(bytes, { url, marcador: config.marcador, tamanhoMm: config.tamanhoMm }), PRAZO_CARIMBO_MS);
        if (r.bytes) await salvarArquivo(comQr, Buffer.from(r.bytes));
        else await salvarArquivo(semMarcador, Buffer.alloc(0));
        await apagarCopiasQr(upload, chave);
        return r.bytes ? { caminho: comQr, qr: "carimbado" } : { caminho: upload.caminho, qr: "sem_marcador" };
      } catch (erro) {
        await salvarArquivo(comErro, Buffer.alloc(0)).catch(() => {});
        throw erro;
      }
    });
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

/** Orçamento de tempo do `.zip`: carimbar além disso passaria do limite de 100 s do túnel antes do 1º byte. */
const ORCAMENTO_ZIP_MS = 20_000;

/**
 * Para o `.zip`: troca o caminho de cada entrada pela cópia com QR, uma de cada vez. Passado o orçamento, só usa
 * cópia que já está em cache — o resto sai original (o próximo download pega a cópia feita depois).
 */
export async function caminhosParaServir<T extends { uploadId: string; caminho: string; nome: string }>(entradas: T[]): Promise<T[]> {
  const fim = Date.now() + ORCAMENTO_ZIP_MS;
  const saida: T[] = [];
  for (const e of entradas) {
    const r = await pdfParaServir({ id: e.uploadId, caminho: e.caminho, nomeArquivo: e.nome }, { soCache: Date.now() > fim });
    saida.push(r.caminho === e.caminho ? e : { ...e, caminho: r.caminho });
  }
  return saida;
}
