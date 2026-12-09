import "server-only";

import { permissoesEfetivas } from "@/lib/permissao-efetiva";
import type { SessionUser } from "@/lib/session";

import { podeGerirTreinamentos } from "./queries";
import type { Leitor } from "./restricao";

/**
 * O leitor dos treinamentos (spec 2026-12-01-treinamentos-restricao-design.md): `"tudo"` para quem gere (vê todo vídeo,
 * com selo), senão o conjunto das permissões EFETIVAS da pessoa (superusuário → ajuste vigente, inclusive negando →
 * perfil). Duas leituras, a mesma do menu; calcule uma vez por requisição e passe às consultas.
 */
export async function chavesDoLeitor(user: SessionUser): Promise<Leitor> {
  if (await podeGerirTreinamentos(user)) return "tudo";
  return new Set(
    await permissoesEfetivas({
      id: user.id,
      ativo: user.ativo,
      superUsuario: user.superUsuario,
      perfilId: user.perfilId,
      tipo: user.tipo === "interno" ? "interno" : "externo",
    }),
  );
}
