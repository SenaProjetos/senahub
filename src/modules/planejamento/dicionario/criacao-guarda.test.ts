import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guarda (dicionário de tarefas, 2026-12-03): toda linha NOVA de atividade ou marco nasce com `GEN` (R6) e todo caminho
 * que copia linha leva o item da origem. Um caminho novo de `eapTarefa.create/createMany` que esqueça o campo deixaria
 * linhas "sem classificação" — e elas cairiam em "Horas sem tarefa" nos relatórios sem ninguém notar.
 *
 * Todo `eapTarefa.create(` / `createMany(` / `createManyAndReturn(` em `src/` precisa de um comentário `dicionario-ok:`
 * nas linhas logo acima, dizendo de onde vem o `tarefaDicionarioId` (ou por que não se aplica). Rede, não prova.
 */
const RAIZ = path.resolve(__dirname, "..", "..", "..");
const JANELA = 6;

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const p = path.join(dir, nome);
    if (statSync(p).isDirectory()) return nome === "generated" ? [] : arquivos(p);
    if (p.endsWith(".test.ts") || p.endsWith(".test.tsx")) return [];
    return p.endsWith(".ts") || p.endsWith(".tsx") ? [p] : [];
  });
}

describe("linha nova da EAP pensa no dicionário de tarefas", () => {
  it("toda eapTarefa.create/createMany tem o comentário dicionario-ok: logo acima", () => {
    const achados: string[] = [];
    let total = 0;
    for (const f of arquivos(RAIZ)) {
      const linhas = readFileSync(f, "utf8").split(/\r?\n/);
      linhas.forEach((l, i) => {
        if (!/eapTarefa\.create(Many|ManyAndReturn)?\(/.test(l)) return;
        total++;
        const acima = linhas.slice(Math.max(0, i - JANELA), i).join("\n");
        if (!acima.includes("dicionario-ok:")) achados.push(`${path.relative(RAIZ, f)}:${i + 1}`);
      });
    }
    expect(total).toBeGreaterThan(0);
    expect(achados).toEqual([]);
  });
});
