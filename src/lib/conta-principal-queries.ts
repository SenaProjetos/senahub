import "server-only";
import { prisma } from "@/lib/prisma";

/** Ids das contas principais ativas (superusuário ou sócio ativo), internas — destinatários dos pedidos do dicionário. */
export async function idsDasContasPrincipais(): Promise<string[]> {
  const users = await prisma.user.findMany({
    where: { ativo: true, tipo: "interno", OR: [{ superUsuario: true }, { socio: { ativo: true } }] },
    select: { id: true },
  });
  return users.map((u) => u.id);
}
