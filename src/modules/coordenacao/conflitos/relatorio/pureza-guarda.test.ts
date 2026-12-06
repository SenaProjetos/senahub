import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Teste-guarda: o relatório, o BCF e o Excel dos conflitos são montados no navegador (a tela do 3D) e testados aqui;
 * nenhum arquivo desta pasta pode tocar o banco, a sessão, o Next nem o DOM.
 */
const PASTA = __dirname;
const PROIBIDO =
  /from\s+["'](@\/lib\/prisma|server-only|next(\/[^"']*)?|@\/generated\/prisma\/client|@\/lib\/session|@\/lib\/with-action|react|exceljs)["']|import\s+["']server-only["']|\b(document|window)\./;

describe("relatório de conflitos: módulos puros", () => {
  const arquivos = readdirSync(PASTA).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

  it("a pasta tem os módulos esperados", () => {
    expect(arquivos.length).toBeGreaterThanOrEqual(10);
  });

  for (const f of arquivos) {
    it(`${f} não importa banco, sessão, Next nem o DOM`, () => {
      expect(readFileSync(join(PASTA, f), "utf8")).not.toMatch(PROIBIDO);
    });
  }

  it("a expressão pega o que deve", () => {
    expect('import { prisma } from "@/lib/prisma";').toMatch(PROIBIDO);
    expect('import "server-only";').toMatch(PROIBIDO);
    expect("const a = document.createElement('a');").toMatch(PROIBIDO);
    expect('import ExcelJS from "exceljs";').toMatch(PROIBIDO);
    expect('import { strToU8 } from "fflate";').not.toMatch(PROIBIDO);
  });
});
