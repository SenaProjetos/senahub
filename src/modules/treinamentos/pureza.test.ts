import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Teste-guarda: estas regras rodam também no navegador (o player e a tela de gestão importam) e não podem tocar o
 * banco, a sessão nem o Next. Só `queries.ts`, `service.ts` e `actions.ts` leem ou gravam.
 */
const PASTA = __dirname;
const PUROS = ["youtube.ts", "capitulos.ts", "setor.ts", "busca.ts", "acoes.ts", "formulario.ts", "fila-player.ts", "blocos.ts", "coletor.ts", "engajamento.ts", "restricao.ts"];
const PROIBIDO =
  /from\s+["'](@\/lib\/prisma|server-only|next\/[^"']*|@\/generated\/prisma[^"']*|@\/lib\/session|@\/lib\/with-action|node:[^"']*)["']|import\s+["']server-only["']/;

describe("regras dos treinamentos são puras", () => {
  for (const f of PUROS) {
    it(`${f} não importa banco, sessão, Next nem node:`, () => {
      expect(readFileSync(join(PASTA, f), "utf8")).not.toMatch(PROIBIDO);
    });
  }
});
