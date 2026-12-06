import { NextResponse } from "next/server";
import { abreNoNavegador, contentDisposition, contentTypeDoDownload } from "@/modules/projetos/arquivos/link-publico-regras";
import { arquivoParaStream } from "@/lib/storage";
import { logAudit, getClientIp } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { registrarAcessoUploads } from "@/modules/uploads/historico/service";
import { dadosDaPaginaQr } from "@/modules/uploads/qr-prancha/pagina-queries";
import { pdfParaServir } from "@/modules/uploads/qr-prancha/servir";

/**
 * PDF vigente da prancha, aberto pela página do QR (sem login, spec §6.5). Sempre a revisão liberada para obra
 * AGORA — nunca a da URL — com as mesmas recusas da página. Sai com QR, para quem repassar levar junto.
 */
export async function GET(req: Request, ctx: { params: Promise<{ codigo: string }> }) {
  const codigo = (await ctx.params).codigo.toUpperCase();
  const d = await dadosDaPaginaQr(codigo, 0, { sem3d: true });
  // Quem chega aqui por um botão da página (que já some nesses casos) caiu numa corrida: volta a uma página, nunca JSON.
  // Base pública (APP_URL): atrás do túnel, `req.url` pode trazer o host interno.
  const recusar = () => NextResponse.redirect(new URL(`/q/${encodeURIComponent(codigo)}/indisponivel`, process.env.APP_URL ?? req.url), 303);
  if (d.tipo === "indisponivel" || d.tipo === "nao_liberada" || d.bloqueada) return recusar();
  const upload = await prisma.upload.findUnique({
    where: { id: d.uploadId },
    select: { id: true, nomeArquivo: true, caminho: true, mimeType: true },
  });
  if (!upload) return recusar();

  const servir = await pdfParaServir(upload);
  let arquivo: Awaited<ReturnType<typeof arquivoParaStream>>;
  try {
    arquivo = await arquivoParaStream(servir.caminho);
  } catch {
    return recusar();
  }

  await logAudit({
    modulo: "uploads",
    acao: "download-qr-prancha",
    resultado: "sucesso",
    entidade: "Upload",
    entidadeId: upload.id,
    detalhe: { codigo, qr: servir.qr },
    ip: await getClientIp(),
  });
  const inline = abreNoNavegador(upload.nomeArquivo, new URL(req.url).searchParams.get("disposition") === "inline");
  await registrarAcessoUploads({
    uploadIds: [upload.id],
    tipo: inline ? "visualizacao" : "download",
    origem: "qr_prancha",
    userId: null,
    linkId: null,
  });
  const headers = new Headers({
    "Content-Length": String(arquivo.tamanho),
    "Content-Type": contentTypeDoDownload(upload.mimeType, inline),
    "Content-Disposition": contentDisposition(inline ? "inline" : "attachment", upload.nomeArquivo),
    "X-Content-Type-Options": "nosniff",
    // A revisão vigente muda: nada de cópia guardada no navegador ou no túnel.
    "Cache-Control": "no-store",
  });
  return new NextResponse(arquivo.abrir(), { headers });
}
