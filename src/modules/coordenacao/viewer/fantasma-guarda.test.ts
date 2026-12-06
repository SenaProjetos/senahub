import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guarda de regressão: `preserveOriginalMaterial` num `highlight` faz o worker do fragments gravar um material novo POR
 * ELEMENTO a cada chamada, numa lista do modelo que só cresce; passados 65.536 ele recusa com "Fragments: Memory
 * overflow!" (o relatório de conflitos de um modelo grande parava assim). O fantasma passa por `materialFantasma`
 * (engine.ts), sem ele.
 */

const RAIZ = path.resolve(__dirname, "../../..");

function arquivosDeCodigo(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const p = path.join(dir, nome);
    if (statSync(p).isDirectory()) return nome === "generated" ? [] : arquivosDeCodigo(p);
    if (p.endsWith(".test.ts") || p.endsWith(".test.tsx")) return [];
    return p.endsWith(".tsx") || p.endsWith(".ts") ? [p] : [];
  });
}

function semComentarios(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[^:])\/\/.*$/gm, "$1");
}

describe("highlight do fragments sem preserveOriginalMaterial", () => {
  it("nenhum código em src/ usa preserveOriginalMaterial", () => {
    const achados = arquivosDeCodigo(RAIZ).flatMap((arquivo) =>
      semComentarios(readFileSync(arquivo, "utf8"))
        .split("\n")
        .flatMap((linha, i) => (/\bpreserveOriginalMaterial\b/.test(linha) ? [`${path.relative(RAIZ, arquivo)}:${i + 1}`] : [])),
    );
    expect(achados).toEqual([]);
  });
});
