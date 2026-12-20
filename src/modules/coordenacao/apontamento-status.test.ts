import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { camposDoStatus } from "@/modules/coordenacao/apontamento-service";

const agora = new Date("2026-12-15T12:00:00Z");

describe("camposDoStatus", () => {
  it("reabrir limpa resolução e encerramento", () => {
    expect(camposDoStatus("aberta", "u", agora)).toEqual({ resolvidoPorId: null, resolvidoEm: null, fechadoPorId: null, fechadoEm: null });
  });
  it("resolver marca quem e quando, e tira o encerramento", () => {
    expect(camposDoStatus("resolvida", "u", agora)).toEqual({ resolvidoPorId: "u", resolvidoEm: agora, fechadoPorId: null, fechadoEm: null });
  });
  it("fechar e descartar marcam o encerramento e mantêm a resolução", () => {
    expect(camposDoStatus("fechada", "u", agora)).toEqual({ fechadoPorId: "u", fechadoEm: agora });
    expect(camposDoStatus("descartada", "u", agora)).toEqual({ fechadoPorId: "u", fechadoEm: agora });
  });
});

/**
 * Guarda: o status de um apontamento 3D só muda por `mudarStatusApontamentoNoTx`, que grava `statusAlteradoEm` — a
 * reimportação BCF decide "qual é mais recente" por ele. Um update solto com `status` deixaria a data velha.
 */
const RAIZ = path.resolve(__dirname, "..", "..");
const PERMITIDO = path.join("modules", "coordenacao", "apontamento-service.ts");

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const p = path.join(dir, nome);
    if (statSync(p).isDirectory()) return nome === "generated" ? [] : arquivos(p);
    if (p.endsWith(".test.ts") || p.endsWith(".test.tsx")) return [];
    return p.endsWith(".ts") || p.endsWith(".tsx") ? [p] : [];
  });
}

describe("status de ApontamentoCoordenacao só pelo serviço", () => {
  it("nenhum outro arquivo grava status de apontamento 3D", () => {
    const re = /apontamentoCoordenacao\.(update|updateMany|updateManyAndReturn|upsert)\s*\(/g;
    const achados: string[] = [];
    for (const f of arquivos(RAIZ)) {
      if (f.endsWith(PERMITIDO)) continue;
      const src = readFileSync(f, "utf8");
      for (const m of src.matchAll(re)) {
        const trecho = src.slice(m.index, m.index + 400);
        const fim = trecho.indexOf("});");
        if (/\bstatus\s*:/.test(fim === -1 ? trecho : trecho.slice(0, fim))) {
          achados.push(`${path.relative(RAIZ, f)}:${src.slice(0, m.index).split("\n").length}`);
        }
      }
    }
    expect(achados).toEqual([]);
  });
});
