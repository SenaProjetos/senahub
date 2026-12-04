/**
 * Carga inicial do dicionário de tarefas (spec 2026-12-03-dicionario-tarefas-design.md §5.10): cria os sistemas novos e
 * os itens que faltam. Idempotente; nunca altera item existente. Sem `--gravar` só mostra o que faria.
 *
 * Uso: npm run dicionario:carregar [-- --gravar]
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { carregarDicionario, textoDoRelatorio } from "../src/modules/planejamento/dicionario/carga-service";

async function main() {
  const gravar = process.argv.includes("--gravar");
  const r = await carregarDicionario(prisma, { gravar });
  console.log(textoDoRelatorio(r, gravar));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
