import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { podeObservarCanal } from "@/modules/chat/acesso";
import { moderadorChat } from "@/modules/chat/moderador";
import { responderAnexoChat } from "@/modules/chat/anexo-resposta";

/** Serve o anexo de uma mensagem. Requer ser membro do canal ou poder observá-lo (`podeObservarCanal`). */
export async function GET(req: Request, { params }: { params: Promise<{ mensagemId: string }> }) {
  const session = await getSession();
  if (!session) return new Response("Não autenticado", { status: 401 });
  const { mensagemId } = await params;

  const msg = await prisma.mensagem.findUnique({
    where: { id: mensagemId },
    select: { canalId: true, anexoPath: true, anexoNome: true, anexoMime: true, canal: { select: { tipo: true } } },
  });
  if (!msg || !msg.anexoPath) return new Response("Não encontrado", { status: 404 });

  if (!podeObservarCanal(await moderadorChat(session.user), msg.canal.tipo)) {
    const membro = await prisma.canalMembro.findUnique({
      where: { canalId_userId: { canalId: msg.canalId, userId: session.user.id } },
    });
    if (!membro) return new Response("Sem acesso", { status: 403 });
  }
  return responderAnexoChat(req, { path: msg.anexoPath, nome: msg.anexoNome, mime: msg.anexoMime });
}
