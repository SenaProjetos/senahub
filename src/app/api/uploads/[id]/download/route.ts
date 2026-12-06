import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { acessoGlobal } from "@/lib/roles";
import { podeVerTodasDisciplinas, podeBaixarArquivo } from "@/modules/arquivos/acesso";
import { lerArquivo } from "@/lib/storage";
import { logAudit, getClientIp } from "@/lib/audit";
import { registrarAcessoUploads } from "@/modules/uploads/historico/service";
import { motivoBloqueioDosUploads, uploadsLiberadosParaObra } from "@/modules/uploads/ciclo/service";
import { restritoALiberadoObra } from "@/modules/uploads/ciclo/acesso";
import { can } from "@/lib/permissions";
import { pdfParaServir, type ResultadoServir } from "@/modules/uploads/qr-prancha/servir";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const user = session.user;
  const { id } = await ctx.params;

  const upload = await prisma.upload.findUnique({
    where: { id },
    include: {
      disciplina: {
        select: {
          projetoId: true,
          responsaveis: { select: { userId: true } },
          projeto: { select: { membros: { select: { userId: true } } } },
        },
      },
    },
  });
  if (!upload) return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });
  // Lixeira: findUnique não passa pelo filtro global — não sirva arquivo na lixeira.
  if (upload.excluidoEm) return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });

  const ehGlobal = acessoGlobal(user);
  const ehRespDesta = upload.disciplina.responsaveis.some((r) => r.userId === user.id);
  const ehMembro = upload.disciplina.projeto.membros.some((m) => m.userId === user.id);
  // Participa do projeto = membro OU responsável de QUALQUER disciplina dele.
  let ehRespProjeto = false;
  if (!ehGlobal && !ehMembro) {
    ehRespProjeto =
      (await prisma.disciplina.count({
        where: { projetoId: upload.disciplina.projetoId, responsaveis: { some: { userId: user.id } } },
      })) > 0;
  }
  const participaProjeto = ehMembro || ehRespProjeto;

  // Muralha por disciplina (recurso `arquivos`): responsável DESTA disciplina sempre baixa;
  // os demais precisam de `arquivos:ver_todas_disciplinas` E participar do projeto. Externos
  // (projetista_pj/freelancer) sem essa ação só acessam as próprias disciplinas.
  const veTodas = await podeVerTodasDisciplinas(user);
  const podeVerEstaDisc = ehGlobal || ehRespDesta || (veTodas && participaProjeto);
  if (!podeVerEstaDisc) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }
  // Capability de download (separada da visibilidade). Global/admin passam direto.
  if (!ehGlobal && !(await podeBaixarArquivo(user))) {
    return NextResponse.json({ error: "Sem permissão para baixar arquivos." }, { status: 403 });
  }
  // Ciclo documental: bloqueio de download vale para todos (I7) — quem pode, remove o bloqueio; e quem
  // só enxerga o liberado para obra (I9) não baixa revisão que não está liberada.
  const bloqueio = await motivoBloqueioDosUploads(prisma, [upload.id], "download");
  if (bloqueio) return NextResponse.json({ error: bloqueio }, { status: 403 });
  if ((await restritoALiberadoObra(user)) && !(await uploadsLiberadosParaObra(prisma, [upload.id])).has(upload.id)) {
    return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });
  }

  // "Baixar com QR" (menu da prancha) e o Testar de Configurações → QR na prancha (`teste=1`, que ignora
  // "desligado" e "não liberada" — só para quem gere as configurações). Sem `qr=1`, sempre o original.
  const sp = new URL(req.url).searchParams;
  let servir: ResultadoServir | null = null;
  if (sp.get("qr") === "1") {
    const forcar = sp.get("teste") === "1" && (await can(user, "configuracoes", "gerir"));
    servir = await pdfParaServir(upload, { forcar });
  }

  let conteudo: Buffer;
  try {
    conteudo = await lerArquivo(servir?.caminho ?? upload.caminho);
  } catch {
    return NextResponse.json({ error: "Arquivo indisponível no disco." }, { status: 410 });
  }

  // Visualizador online (pdf.js) precisa do PDF servido inline, não como anexo.
  const inline = sp.get("disposition") === "inline";

  await logAudit({
    userId: user.id,
    modulo: "uploads",
    acao: "download-arquivo",
    resultado: "sucesso",
    entidade: "Upload",
    entidadeId: upload.id,
    ip: await getClientIp(),
  });
  // `inline` é o PdfViewer abrindo o arquivo — para o histórico é visualização, não download.
  await registrarAcessoUploads({
    uploadIds: [upload.id],
    tipo: inline ? "visualizacao" : "download",
    origem: "interno",
    userId: user.id,
  });
  const disposition = inline ? "inline" : "attachment";

  return new NextResponse(new Uint8Array(conteudo), {
    headers: {
      "Content-Type": upload.mimeType || "application/octet-stream",
      "Content-Disposition": `${disposition}; filename="${encodeURIComponent(upload.nomeArquivo)}"`,
      ...(servir ? { "X-Qr-Prancha": servir.qr } : {}),
    },
  });
}
