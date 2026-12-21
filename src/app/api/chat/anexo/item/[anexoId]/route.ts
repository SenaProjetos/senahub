import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { podeObservarCanal } from "@/modules/chat/acesso";
import { moderadorChat } from "@/modules/chat/moderador";
import { responderAnexoChat } from "@/modules/chat/anexo-resposta";

/** Serve um anexo (múltiplos por mensagem) da tabela MensagemAnexo. Requer ser membro do canal ou poder observá-lo (`podeObservarCanal`). */
export async function GET(req: Request, { params }: { params: Promise<{ anexoId: string }> }) {
  const session = await getSession();
  if (!session) return new Response("Não autenticado", { status: 401 });
  const { anexoId } = await params;

  const anexo = await prisma.mensagemAnexo.findUnique({
    where: { id: anexoId },
    select: { path: true, nome: true, mime: true, mensagem: { select: { canalId: true, canal: { select: { tipo: true } } } } },
  });
  if (!anexo) return new Response("Não encontrado", { status: 404 });

  if (!podeObservarCanal(await moderadorChat(session.user), anexo.mensagem.canal.tipo)) {
    const membro = await prisma.canalMembro.findUnique({
      where: { canalId_userId: { canalId: anexo.mensagem.canalId, userId: session.user.id } },
    });
    if (!membro) return new Response("Sem acesso", { status: 403 });
  }
  return responderAnexoChat(req, { path: anexo.path, nome: anexo.nome, mime: anexo.mime });
}
