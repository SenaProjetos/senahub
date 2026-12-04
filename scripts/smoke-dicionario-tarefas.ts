/**
 * Smoke do dicionário de tarefas (spec docs/superpowers/specs/2026-12-03-dicionario-tarefas-design.md) contra o banco de
 * dev. Monta o que precisa, confere e apaga o que criou.
 *
 *   1. Carga: idempotente (duas rodadas, a segunda não cria nada); GEN existe com o id fixo.
 *
 * Uso: npm run smoke:dicionario-tarefas
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { carregarDicionario } from "../src/modules/planejamento/dicionario/carga-service";
import { CODIGO_GEN, ID_GEN } from "../src/modules/planejamento/dicionario/regras";

let falhas = 0;
function check(nome: string, ok: boolean, detalhe?: unknown) {
  if (ok) console.log(`  ok  ${nome}`);
  else {
    falhas++;
    console.log(`FALHA  ${nome}${detalhe !== undefined ? ` → ${JSON.stringify(detalhe)}` : ""}`);
  }
}

export async function erroDe(f: () => Promise<unknown>): Promise<string | null> {
  try {
    await f();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

async function carga() {
  console.log("1. Carga inicial");
  await carregarDicionario(prisma, { gravar: true });
  const antes = await prisma.tarefaDicionario.count();
  const r = await carregarDicionario(prisma, { gravar: true });
  check("a segunda rodada não cria nada", r.itensCriados.length === 0 && r.sistemasCriados.length === 0, r);
  check("a contagem não muda", (await prisma.tarefaDicionario.count()) === antes);
  const gen = await prisma.tarefaDicionario.findUnique({ where: { id: ID_GEN } });
  check("GEN existe com o id fixo", gen?.codigo === CODIGO_GEN && gen.ativo, gen);
}

async function main() {
  await carga();
  console.log(falhas === 0 ? "\nTudo certo." : `\n${falhas} falha(s).`);
  if (falhas > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
