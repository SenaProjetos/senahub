/**
 * Passa para MAIÚSCULAS o nome dos itens do dicionário de tarefas que já estão no banco (decisão do dono, 2026-12-04: o
 * nome padrão é gravado em maiúsculas). Vale para bancos onde a carga rodou antes da mudança e para itens criados na tela
 * antes dela. Usa o mesmo caminho da tela (`editarItemNoBanco`), então as linhas da EAP classificadas com o item e os
 * cards delas também mudam de nome. O `GEN` e os sistemas não mudam. Sem `--gravar` só lista.
 *
 * Uso: npm run dicionario:maiusculas [-- --gravar]
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { editarItemNoBanco } from "../src/modules/planejamento/dicionario/service";
import { ID_GEN, nomeDoItem } from "../src/modules/planejamento/dicionario/regras";

async function main() {
  const gravar = process.argv.includes("--gravar");
  const itens = await prisma.tarefaDicionario.findMany({
    where: { id: { not: ID_GEN } },
    select: { id: true, codigo: true, nome: true, versao: true, tipoAtividadeId: true, sistemaId: true, maeId: true },
    orderBy: { codigo: "asc" },
  });
  const mudar = itens.filter((i) => i.nome !== nomeDoItem(i.nome));
  console.log(`${itens.length} item(ns) no dicionário (sem o GEN); ${mudar.length} com nome fora de maiúsculas.`);
  if (mudar.length === 0) return;
  for (const i of mudar) console.log(`  ${i.codigo}  “${i.nome}” → “${nomeDoItem(i.nome)}”`);
  if (!gravar) {
    console.log("\nNada gravado. Rode com -- --gravar para aplicar.");
    return;
  }
  // Os cards das linhas renomeadas são sincronizados em nome de um superusuário (o autor que a tela registraria).
  const autor = await prisma.user.findFirst({ where: { superUsuario: true }, select: { id: true }, orderBy: { createdAt: "asc" } });
  if (!autor) throw new Error("Nenhum superusuário no banco para registrar a sincronização dos cards.");
  let linhas = 0;
  for (const i of mudar) {
    if (!i.tipoAtividadeId) {
      console.log(`  pulado ${i.codigo}: sem tipo de atividade (corrija na tela).`);
      continue;
    }
    const r = await editarItemNoBanco(
      { id: i.id, versao: i.versao, nome: i.nome, tipoAtividadeId: i.tipoAtividadeId, sistemaId: i.sistemaId, maeId: i.maeId },
      autor.id,
    );
    linhas += r.linhasRenomeadas;
  }
  console.log(`\nGravado: ${mudar.length} item(ns); ${linhas} linha(s) da EAP renomeada(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
