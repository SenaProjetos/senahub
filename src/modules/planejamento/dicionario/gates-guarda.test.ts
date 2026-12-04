import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guarda das barreiras do dicionário de tarefas. As actions de gestão (sem `permissao:` no catálogo) só têm UMA barreira:
 * `ehContaPrincipal` no handler (R17). As de quem monta a EAP (`permissao: "gerir"`) precisam do escopo de dados do
 * projeto (`noEscopoDoProjeto`). Tirar qualquer um passaria em todos os outros testes — os smokes chamam os serviços direto.
 */
const DIR = __dirname;

function actionsDe(arquivo: string): { nome: string; corpo: string }[] {
  const txt = readFileSync(path.join(DIR, arquivo), "utf8");
  const partes = txt.split(/export const (\w+) = defineAction\(/).slice(1);
  const out: { nome: string; corpo: string }[] = [];
  for (let i = 0; i < partes.length; i += 2) out.push({ nome: partes[i], corpo: partes[i + 1] });
  return out;
}

export function barreirasFaltando(arquivos: string[], ler: (a: string) => { nome: string; corpo: string }[] = actionsDe): string[] {
  const faltando: string[] = [];
  for (const a of arquivos) {
    for (const { nome, corpo } of ler(a)) {
      const deGerir = /permissao:\s*"gerir"/.test(corpo);
      if (deGerir && !corpo.includes("noEscopoDoProjeto(")) faltando.push(`${a}:${nome} sem noEscopoDoProjeto`);
      if (!deGerir && !corpo.includes("ehContaPrincipal(") && !corpo.includes("exigirContaPrincipal(")) faltando.push(`${a}:${nome} sem conta principal`);
    }
  }
  return faltando;
}

describe("barreiras das actions do dicionário", () => {
  const arquivos = readdirSync(DIR).filter((f) => /actions\.ts$/.test(f));

  it("toda action de gestão confere a conta principal; toda de quem monta a EAP confere o escopo do projeto", () => {
    expect(arquivos.length).toBeGreaterThan(0);
    expect(barreirasFaltando(arquivos)).toEqual([]);
  });

  it("a guarda acusa a action sem barreira", () => {
    const falsa = () => [
      { nome: "semConta", corpo: `{ modulo: "planejamento", interno: true }, async (i, ctx) => { await fazer(i); }` },
      { nome: "semEscopo", corpo: `{ recurso: "planejamento", permissao: "gerir" }, async (i, ctx) => { await fazer(i); }` },
    ];
    expect(barreirasFaltando(["x.ts"], falsa)).toEqual(["x.ts:semConta sem conta principal", "x.ts:semEscopo sem noEscopoDoProjeto"]);
  });
});
