import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guarda: o Zod não vai para o navegador (plano docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md).
 * O Zod 4 não sai no tree-shaking: um `import { z } from "zod"` alcançável a partir de um componente `"use client"`
 * leva a biblioteca inteira (94 KB gzip) para a página. Por isso schema (Zod) e regra que a tela usa ficam em arquivos
 * separados — `*-schema.ts`, `constantes.ts` etc.
 *
 * O grafo segue imports estáticos a partir de todo arquivo `"use client"`; para em arquivo `"use server"` (a tela só
 * recebe a referência da action) e ignora `import type` e `import()` (chunk à parte, carregado sob demanda — é o caminho
 * para quando o navegador precisa validar de verdade, como o rascunho do planejador). Não é prova: alias fora de `@/`
 * e `require` não são seguidos.
 */

const SRC = path.resolve(__dirname, "..");

/**
 * Arquivos com Zod que podem chegar ao navegador, por prefixo, com o motivo. Antes de pôr outro aqui, separe o schema
 * num arquivo irmão.
 */
const EXCECOES: { prefixo: string; motivo: string }[] = [
  {
    prefixo: "modules/ferramentas/",
    motivo: "os motores das calculadoras validam e completam a entrada com o Zod no navegador, a cada digitação",
  },
  { prefixo: "components/ferramentas/", motivo: "formulários das calculadoras, mesmo motivo" },
  { prefixo: "modules/estudos/", motivo: "o estudo de cargas roda o motor da calculadora corrente-demanda na tela" },
];

function arquivos(dir: string, saida: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const p = path.join(dir, nome);
    if (statSync(p).isDirectory()) {
      if (nome !== "generated") arquivos(p, saida);
    } else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) saida.push(p);
  }
  return saida;
}

/** `"use client"` / `"use server"` no topo, depois de comentários. */
export function diretivaDoArquivo(texto: string): "client" | "server" | null {
  let i = 0;
  for (;;) {
    while (i < texto.length && /[\s﻿]/.test(texto[i])) i++;
    if (texto.startsWith("//", i)) {
      i = texto.indexOf("\n", i);
      if (i < 0) return null;
      continue;
    }
    if (texto.startsWith("/*", i)) {
      i = texto.indexOf("*/", i) + 2;
      continue;
    }
    break;
  }
  const m = /^["']use (server|client)["']/.exec(texto.slice(i, i + 20));
  return m ? (m[1] as "client" | "server") : null;
}

/** Módulos que o arquivo importa em tempo de execução (sem `import type`, sem lista só de tipos, sem `import()`). */
export function importsDeExecucao(texto: string): string[] {
  const re = /(?:^|\n)\s*(?:import|export)\s+(type\s+)?([^;]*?)\s*from\s*["']([^"']+)["']|(?:^|\n)\s*import\s+["']([^"']+)["']/g;
  const saida: string[] = [];
  for (let m = re.exec(texto); m; m = re.exec(texto)) {
    if (m[1]) continue;
    const lista = m[2]?.trim() ?? "";
    if (/^\{[^}]*\}$/.test(lista)) {
      const nomes = lista.slice(1, -1).split(",").map((s) => s.trim()).filter(Boolean);
      if (nomes.length > 0 && nomes.every((n) => n.startsWith("type "))) continue;
    }
    saida.push(m[3] ?? m[4]);
  }
  return saida;
}

function resolver(de: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(de), spec);
  else return null;
  if (existsSync(base) && statSync(base).isFile()) return path.normalize(base);
  for (const ext of [".ts", ".tsx", "/index.ts", "/index.tsx"]) if (existsSync(base + ext)) return path.normalize(base + ext);
  return null;
}

type Info = { diretiva: "client" | "server" | null; locais: string[]; zod: boolean };
const cache = new Map<string, Info>();
function info(f: string): Info {
  let i = cache.get(f);
  if (!i) {
    const texto = readFileSync(f, "utf8");
    const specs = importsDeExecucao(texto);
    i = {
      diretiva: diretivaDoArquivo(texto),
      locais: specs.map((s) => resolver(f, s)).filter((r): r is string => r !== null),
      zod: specs.some((s) => s === "zod" || s.startsWith("zod/")),
    };
    cache.set(f, i);
  }
  return i;
}

const rel = (f: string) => path.relative(SRC, f).split(path.sep).join("/");
const excecao = (f: string) => EXCECOES.find((e) => rel(f).startsWith(e.prefixo));

/** Para cada arquivo com Zod alcançável do cliente: um caminho de exemplo (do componente até ele). */
function zodNoCliente(): Map<string, string[]> {
  const achados = new Map<string, string[]>();
  const visto = new Set<string>();
  const fila: { f: string; caminho: string[] }[] = arquivos(SRC)
    .filter((f) => info(f).diretiva === "client")
    .map((f) => ({ f, caminho: [rel(f)] }));
  for (const item of fila) visto.add(item.f);
  while (fila.length > 0) {
    const { f, caminho } = fila.shift()!;
    if (info(f).zod && !achados.has(f)) achados.set(f, caminho);
    for (const d of info(f).locais) {
      if (visto.has(d) || info(d).diretiva === "server") continue;
      visto.add(d);
      fila.push({ f: d, caminho: [...caminho, rel(d)] });
    }
  }
  return achados;
}

describe("Zod fora do navegador", () => {
  const achados = zodNoCliente();

  it("nenhum componente de cliente alcança o Zod, fora das exceções com motivo", () => {
    const proibidos = [...achados].filter(([f]) => !excecao(f)).map(([, caminho]) => caminho.join(" → "));
    expect(
      proibidos,
      "Separe o schema num arquivo irmão (*-schema.ts) ou carregue com import() — ver docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md",
    ).toEqual([]);
  });

  it("cada exceção ainda é usada (exceção morta sai da lista)", () => {
    for (const e of EXCECOES) expect([...achados.keys()].some((f) => rel(f).startsWith(e.prefixo)), e.prefixo).toBe(true);
  });

  it("lê diretiva e imports como o bundler", () => {
    expect(diretivaDoArquivo('// comentário\n/* bloco */\n"use server";\nexport {}')).toBe("server");
    expect(diretivaDoArquivo('const a = 1;\n"use client";')).toBeNull();
    expect(
      importsDeExecucao(
        [
          'import { z } from "zod";',
          'import type { A } from "./a";',
          'import { type B, type C } from "./b";',
          'import { type D, e } from "./d";',
          'export { f } from "./f";',
          'import "./efeito";',
          'const g = await import("./g");',
        ].join("\n"),
      ),
    ).toEqual(["zod", "./d", "./f", "./efeito"]);
  });
});
