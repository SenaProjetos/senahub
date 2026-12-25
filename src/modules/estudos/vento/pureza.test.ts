import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Teste-guarda: pareamento, contorno, fixture e o terreno puro (folhas, perfil) rodam no script (child process), nos
 * testes e podem chegar ao editor do estudo no navegador. Não tocam banco, sessão, Next, `node:` nem Zod (o Zod não
 * sai do bundle do cliente).
 */
const PASTA = __dirname;
const PUROS = [
  "geometria-ifc.ts",
  "contorno-planta.ts",
  "fixture-predio.ts",
  "terreno/folhas.ts",
  "terreno/perfil.ts",
  "entrada-do-estudo.ts",
  "modelos-ifc.ts",
  "vista-3d.ts",
  // O estudo do galpão: o editor importa estes no navegador.
  "../vento-galpao/entrada-do-estudo.ts",
  "../vento-galpao/constantes.ts",
  "../vento-galpao/lista.ts",
  // O estudo da cobertura isolada: o editor importa estes no navegador.
  "../vento-cobertura-isolada/entrada-do-estudo.ts",
  "../vento-cobertura-isolada/constantes.ts",
  // O estudo do arco: o editor importa estes no navegador.
  "../vento-arco/entrada-do-estudo.ts",
  "../vento-arco/constantes.ts",
];
const PROIBIDO =
  /from\s+["'](@\/lib\/prisma|server-only|zod|next\/[^"']*|@\/generated\/prisma[^"']*|@\/lib\/session|@\/lib\/with-action|node:[^"']*)["']|import\s+["']server-only["']/;

describe("geometria do vento: arquivos puros", () => {
  for (const f of PUROS) {
    it(`${f} não importa banco, sessão, Next, node: nem Zod`, () => {
      expect(readFileSync(join(PASTA, f), "utf8")).not.toMatch(PROIBIDO);
    });
  }
});
