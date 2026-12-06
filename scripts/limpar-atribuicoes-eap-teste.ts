/**
 * Tira as PESSOAS das linhas da EAP dos projetos com código ANTERIOR a um limite (pedido do dono, 2026-12-01), em vez
 * de apagar a EAP: assim as EAPs de teste deixam de pesar no pool de recursos (conflito/carga) sem perder linhas,
 * cronograma, linhas de base, % nem datas reais.
 *
 * USO (simula primeiro — só lê e lista):
 *
 *   npm run eap:limpar-atribuicoes -- --antes-de=260046                          (simula)
 *   npm run eap:limpar-atribuicoes -- --antes-de=260046 --exceto=260010          (simula, tirando projetos)
 *   npm run eap:limpar-atribuicoes -- --antes-de=260046 --gravar                 (grava: uma transação por projeto)
 *
 * O QUE SAI: só as atribuições com PESSOA (`EapAtribuicao.userId` preenchido), de qualquer papel e a principal também.
 * O QUE FICA: perfis genéricos (sem pessoa) e etapas de Externo — não entram em conflito de pessoa —, as linhas, o
 * cronograma, a linha de base (com as horas e o custo congelados), o histórico, os cards e o responsável dos cards.
 *
 * Grava direto, sem reagendar: as datas e as horas das linhas ficam como estão até alguém mexer na EAP na tela (aí o
 * motor recalcula sem a pessoa). Cada projeto deixa um AuditLog `limpar-atribuicoes-eap-teste` com a lista do que saiu
 * (pessoa, linha, papel, horas), e `--gravar` também escreve um CSV em `logs/` para desfazer à mão se preciso.
 * Rodar de novo não acha mais nada. Rode fora do expediente.
 */
import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import { prisma } from "../src/lib/prisma";

const gravar = process.argv.includes("--gravar");
const arg = (nome: string) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.split("=")[1];

type Linha = {
  id: string;
  tarefaId: string;
  userId: string;
  papel: string;
  horasPrevistas: string;
  horasAutomaticas: boolean;
  principal: boolean;
  createdAt: Date;
};

/** Atribuições com pessoa das linhas do projeto (leituras planas, em sequência). */
async function atribuicoesComPessoa(db: typeof prisma | Parameters<Parameters<typeof prisma.$transaction>[0]>[0], projetoId: string) {
  const linhas = await db.eapTarefa.findMany({ where: { projetoId }, select: { id: true, idCorporativo: true, nome: true } });
  const ids = linhas.map((l) => l.id);
  const rows = ids.length
    ? await db.eapAtribuicao.findMany({
        where: { tarefaId: { in: ids }, userId: { not: null } },
        select: { id: true, tarefaId: true, userId: true, papel: true, horasPrevistas: true, horasAutomaticas: true, principal: true, createdAt: true },
      })
    : [];
  const perfis = ids.length ? await db.eapAtribuicao.count({ where: { tarefaId: { in: ids }, userId: null } }) : 0;
  const users = rows.length
    ? await db.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.userId!))] } }, select: { id: true, name: true } })
    : [];
  const nomeUser = new Map(users.map((u) => [u.id, u.name]));
  const nomeLinha = new Map(linhas.map((l) => [l.id, `${l.idCorporativo ?? ""} ${l.nome}`.trim()]));
  const atrib: Linha[] = rows.map((r) => ({ ...r, userId: r.userId!, horasPrevistas: String(r.horasPrevistas) }));
  return { atrib, perfis, nomeUser, nomeLinha };
}

const csv = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

async function main() {
  const limiteTxt = arg("antes-de");
  if (!limiteTxt || !/^\d{6}$/.test(limiteTxt)) {
    console.log("Informe o limite: --antes-de=260046 (código de 6 dígitos; o próprio limite fica de fora).");
    process.exitCode = 1;
    return;
  }
  const limite = Number(limiteTxt);
  const exceto = new Set((arg("exceto") ?? "").split(",").map((s) => s.trim()).filter(Boolean));

  const projetos = await prisma.projeto.findMany({ select: { id: true, codigo: true, nome: true, situacao: true }, orderBy: { codigo: "asc" } });
  const alvos = projetos.filter((p) => /^\d{6}$/.test(p.codigo) && Number(p.codigo) < limite && !exceto.has(p.codigo));
  const excetuados = projetos.filter((p) => exceto.has(p.codigo) && /^\d{6}$/.test(p.codigo) && Number(p.codigo) < limite);

  const carimbo = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 12);
  const linhasCsv: string[] = ["codigo;linha;pessoaId;pessoa;papel;horasPrevistas;horasAutomaticas;principal;atribuicaoId;tarefaId"];
  let comPessoa = 0;
  let totalAtrib = 0;
  let gravados = 0;

  for (const p of alvos) {
    const l = await atribuicoesComPessoa(prisma, p.id);
    if (l.atrib.length === 0) continue;
    comPessoa++;
    totalAtrib += l.atrib.length;
    const pessoas = new Set(l.atrib.map((a) => a.userId));
    const horas = l.atrib.reduce((s, a) => s + Number(a.horasPrevistas), 0);
    console.log(`\n${p.codigo} ${p.nome} [${p.situacao}]`);
    console.log(`  ${l.atrib.length} atribuição(ões) com pessoa em ${new Set(l.atrib.map((a) => a.tarefaId)).size} linha(s), ${pessoas.size} pessoa(s), ${Math.round(horas * 10) / 10} h previstas · ${l.perfis} de perfil ficam`);
    const porPessoa = new Map<string, { n: number; h: number }>();
    for (const a of l.atrib) {
      const x = porPessoa.get(a.userId) ?? { n: 0, h: 0 };
      x.n++;
      x.h += Number(a.horasPrevistas);
      porPessoa.set(a.userId, x);
    }
    for (const [uid, x] of porPessoa) console.log(`    - ${l.nomeUser.get(uid) ?? uid}: ${x.n} linha(s), ${Math.round(x.h * 10) / 10} h`);

    if (!gravar) continue;
    try {
      const r = await prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM projeto WHERE id = ${p.id} FOR UPDATE`;
          const agora = await atribuicoesComPessoa(tx, p.id);
          if (agora.atrib.length === 0) return null;
          const apagadas = await tx.eapAtribuicao.deleteMany({ where: { id: { in: agora.atrib.map((a) => a.id) } } });
          await tx.auditLog.create({
            data: {
              userId: null,
              modulo: "planejamento",
              acao: "limpar-atribuicoes-eap-teste",
              entidade: "Projeto",
              entidadeId: p.id,
              detalhe: {
                codigo: p.codigo,
                motivo: "EAP criada para teste: pessoas tiradas das linhas para não pesar no pool de recursos (script limpar-atribuicoes-eap-teste)",
                removidas: apagadas.count,
                perfisMantidos: agora.perfis,
                itens: agora.atrib.map((a) => ({
                  tarefaId: a.tarefaId,
                  linha: agora.nomeLinha.get(a.tarefaId) ?? null,
                  userId: a.userId,
                  papel: a.papel,
                  horasPrevistas: a.horasPrevistas,
                  horasAutomaticas: a.horasAutomaticas,
                  principal: a.principal,
                })),
              },
            },
          });
          return { apagadas: apagadas.count, itens: agora };
        },
        { timeout: 120_000 },
      );
      if (!r) {
        console.log("  nada a tirar (já limpo por outra execução)");
        continue;
      }
      gravados++;
      for (const a of r.itens.atrib) {
        linhasCsv.push(
          [p.codigo, r.itens.nomeLinha.get(a.tarefaId), a.userId, r.itens.nomeUser.get(a.userId), a.papel, a.horasPrevistas, a.horasAutomaticas, a.principal, a.id, a.tarefaId]
            .map(csv)
            .join(";"),
        );
      }
      console.log(`  GRAVADO: ${r.apagadas} atribuição(ões) com pessoa removida(s)`);
    } catch (e) {
      console.log(`  ERRO ao gravar ${p.codigo} —`, e instanceof Error ? e.message : e);
      process.exitCode = 1;
    }
  }

  if (gravar && linhasCsv.length > 1) {
    mkdirSync("logs", { recursive: true });
    const arquivo = `logs/atribuicoes-removidas-${carimbo}.csv`;
    writeFileSync(arquivo, linhasCsv.join("\n"), "utf8");
    console.log(`\nCSV com o que saiu: ${arquivo}`);
  }
  if (excetuados.length) {
    console.log(`\nDeixado(s) de fora por --exceto: ${excetuados.length}`);
    for (const x of excetuados) console.log(`  ${x.codigo} ${x.nome}`);
  }
  console.log(`\n${alvos.length} projeto(s) com código antes de ${limiteTxt}; ${comPessoa} com pessoa atribuída (${totalAtrib} atribuição(ões)).`);
  if (!gravar) console.log("Simulação: nada gravado. Rode com --gravar para aplicar.");
  else console.log(`Gravado: ${gravados} projeto(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
