import { NextResponse } from "next/server";
import { contentDisposition } from "@/modules/projetos/arquivos/link-publico-regras";
import { uploadsDoLinkParaZip } from "@/modules/projetos/arquivos/link-publico";
import { uploadsComBloqueioDeDownload } from "@/modules/uploads/ciclo/service";
import { prisma } from "@/lib/prisma";
import { resolverCaminho, separarPorExistencia } from "@/lib/storage";
import { zipEmStream } from "@/lib/zip-stream";
import { logAudit, getClientIp } from "@/lib/audit";
import { registrarAcessoUploads } from "@/modules/uploads/historico/service";
import { caminhosParaServir } from "@/modules/uploads/qr-prancha/servir";

/**
 * Download público (.zip) dos arquivos de um link somente-leitura. Sem parâmetro empacota tudo
 * que o link libera; `disciplinaId`, `fase` e `ext` recortam uma pasta da árvore que o cliente
 * vê (disciplina → fase → formato), e `situacao` a pasta do cliente num link com "Compartilhado" e
 * "Liberado para obra". Espelha o streaming de `/api/uploads/disciplina/[id]/zip`.
 *
 * Os três parâmetros só RECORTAM o que o token já libera — quem resolve o alcance continua
 * sendo `uploadsDoLinkParaZip`, que aplica a whitelist e o recorte antes de montar as pastas.
 */
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const sp = new URL(req.url).searchParams;
  const disciplinaId = sp.get("disciplinaId") ?? undefined;
  const fase = sp.get("fase") ?? undefined;
  const ext = sp.get("ext") ?? undefined;
  const situacao = sp.get("situacao") ?? undefined;

  const pacote = await uploadsDoLinkParaZip(token, { disciplinaId, fase, ext, situacao });
  if (!pacote) return NextResponse.json({ error: "Arquivos indisponíveis." }, { status: 404 });
  // Ciclo documental: revisão com bloqueio de download fica fora do pacote (I7).
  const bloqueados = await uploadsComBloqueioDeDownload(prisma, pacote.entradas.map((e) => e.uploadId));
  const liberadas = pacote.entradas.filter((e) => !bloqueados.has(e.uploadId));
  if (liberadas.length === 0) return NextResponse.json({ error: "Arquivos indisponíveis." }, { status: 404 });
  // Só entra (e só é registrado como baixado) o que está no disco; o que sumiu fica de fora e no log.
  const { presentes: entradas, ausentes } = await separarPorExistencia(liberadas);
  const foraDoPacote = ausentes.map((e) => e.uploadId);
  if (foraDoPacote.length > 0) {
    console.warn(`[zip] ${foraDoPacote.length} arquivo(s) fora do pacote (ausentes no disco):`, foraDoPacote);
  }
  if (entradas.length === 0) return NextResponse.json({ error: "Arquivos indisponíveis no disco." }, { status: 410 });

  // Auditoria e histórico só quando o pacote termina de sair: um download cancelado não conta como baixado.
  // O IP é lido agora, ainda dentro da requisição.
  const ip = await getClientIp();
  const detalhe = { linkId: pacote.linkId, disciplinaId, fase, ext, situacao, ...(foraDoPacote.length > 0 ? { foraDoPacote } : {}) };
  // `entradas` já passou por `separarPorExistencia` (e por `resolverCaminho`).
  // Prancha liberada para obra entra com o QR do carimbo (cópia em cache; o original nunca muda).
  const servidas = await caminhosParaServir(entradas);
  const stream = zipEmStream(
    servidas.map((e) => ({ caminho: resolverCaminho(e.caminho), nome: e.nome })),
    {
      aoFim: (fim) => {
        // Sem await: os serviços nunca rejeitam (engolem e logam), e o servidor é um processo longo.
        void logAudit({
          modulo: "uploads",
          acao: "download-link-publico-zip",
          resultado: fim === "completo" ? "sucesso" : "falha",
          entidade: "Projeto",
          detalhe: fim === "completo" ? detalhe : { ...detalhe, interrompido: true },
          ip,
        });
        if (fim !== "completo") return;
        void registrarAcessoUploads({
          uploadIds: entradas.map((e) => e.uploadId),
          tipo: "download",
          origem: "link_publico",
          userId: null,
          linkId: pacote.linkId,
          via: "zip",
        });
      },
    },
  );

  // O nome do arquivo acompanha a pasta pedida, senão três downloads diferentes chegam na
  // pasta de Downloads do cliente com o mesmo nome.
  const sufixo = [
    situacao === "compartilhado" ? "compartilhado" : situacao === "liberado_obra" ? "obra" : null,
    disciplinaId ? "disciplina" : null,
    fase ? "fase" : null,
    ext ? ext.replace("__outros__", "outros") : null,
  ]
    .filter(Boolean)
    .join("-");
  const nome = `${pacote.codigo}_arquivos${sufixo ? `_${sufixo}` : ""}.zip`;
  return new NextResponse(stream, {
    headers: {
      "Content-Type": "application/zip",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": contentDisposition("attachment", nome),
    },
  });
}
