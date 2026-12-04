import "server-only";

import { prisma } from "@/lib/prisma";

/**
 * Memória das escolhas de tarefa do dicionário (`ConfigSistema` `planejamento.dicionario.memoria`): `chaveDaMemoria(nome,
 * disciplina)` → código. Alimentada pela importação do MS Project e pela classificação assistida; faz a próxima sugestão
 * sair "lembrado". Só mescla — nunca apaga uma resposta antiga sem outra no lugar.
 */
const CHAVE = "planejamento.dicionario.memoria";

export async function lerMemoria(): Promise<Record<string, string>> {
  const c = await prisma.configSistema.findUnique({ where: { chave: CHAVE }, select: { valor: true } });
  const v = c?.valor;
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string"));
}

export async function lembrar(pares: readonly { chave: string; codigo: string }[]): Promise<void> {
  if (pares.length === 0) return;
  await prisma.$transaction(async (tx) => {
    // Trava a linha da memória: duas confirmações ao mesmo tempo não perdem uma à outra.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${CHAVE}))`;
    const c = await tx.configSistema.findUnique({ where: { chave: CHAVE }, select: { valor: true } });
    const atual = c?.valor && typeof c.valor === "object" && !Array.isArray(c.valor) ? (c.valor as Record<string, string>) : {};
    const valor = { ...atual, ...Object.fromEntries(pares.map((p) => [p.chave, p.codigo])) };
    await tx.configSistema.upsert({ where: { chave: CHAVE }, create: { chave: CHAVE, valor }, update: { valor } });
  });
}
