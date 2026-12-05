import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Teste-guarda: os motores dos relatórios rodam igual no servidor, nos testes e (os gráficos) no navegador, e não
 * podem tocar o banco, a sessão nem o Next. Só `queries.ts`, `*-service.ts` e `actions.ts` fazem I/O. Tipos de enum de
 * `@/generated/prisma/enums` são permitidos.
 */
const PASTA = __dirname;
const PROIBIDO =
  /from\s+["'](@\/lib\/prisma|server-only|next(\/[^"']*)?|@\/generated\/prisma\/client|@\/lib\/session|@\/lib\/with-action)["']|import\s+["']server-only["']/;

/** Arquivo novo puro entra aqui junto com ele (visoes/regras, visoes/acoes e graficos/geometria nas suas tasks). */
const PUROS = [
  "tipos.ts",
  "estatistica.ts",
  "periodo.ts",
  "parametros.ts",
  "alcance.ts",
  "custo-hora.ts",
  "fatos.ts",
  "dimensoes.ts",
  "faixas-area.ts",
  "visoes/regras.ts",
  "visoes/acoes.ts",
  "motor-horas.ts",
  "motor-concluidas.ts",
  "dto.ts",
  "planilha.ts",
  "painel.ts",
  "acesso.ts",
  "tela.ts",
  // A geometria dos gráficos mora junto dos componentes, mas é pura do mesmo jeito.
  "../../../components/planejamento/relatorios/graficos/geometria.ts",
];

describe("relatórios por tarefa: motores puros", () => {
  for (const f of PUROS) {
    it(`${f} não importa banco, sessão nem Next`, () => {
      expect(readFileSync(join(PASTA, f), "utf8")).not.toMatch(PROIBIDO);
    });
  }

  it("a expressão pega o que deve", () => {
    expect('import { prisma } from "@/lib/prisma";').toMatch(PROIBIDO);
    expect('import "server-only";').toMatch(PROIBIDO);
    expect('import { redirect } from "next/navigation";').toMatch(PROIBIDO);
    expect('import type { X } from "@/generated/prisma/client";').toMatch(PROIBIDO);
    expect('import { StatusEap } from "@/generated/prisma/enums";').not.toMatch(PROIBIDO);
  });
});
