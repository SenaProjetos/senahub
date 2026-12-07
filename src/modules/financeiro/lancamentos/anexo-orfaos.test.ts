import { mkdirSync, mkdtempSync, existsSync, utimesSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const usados = new Set<string>();
vi.mock("@/lib/prisma", () => ({
  prisma: {
    lancamentoAnexo: {
      findMany: async ({ where }: { where: { caminho: { in: string[] } } }) => where.caminho.in.filter((c) => usados.has(c)).map((caminho) => ({ caminho })),
      findFirst: async ({ where }: { where: { caminho: string } }) => (usados.has(where.caminho) ? { id: "x" } : null),
    },
  },
}));

const base = mkdtempSync(path.join(tmpdir(), "anexos-"));
const hex = (n: number) => String(n).padStart(24, "0");

function arquivo(rel: string, idadeHoras: number) {
  const abs = path.join(base, rel);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, "x");
  const t = (Date.now() - idadeHoras * 3_600_000) / 1000;
  utimesSync(abs, t, t);
  return abs;
}

describe("limpeza de anexos órfãos", () => {
  let limpar: (agora?: number) => Promise<number>;
  beforeAll(async () => {
    process.env.STORAGE_BASE_PATH = base;
    vi.resetModules();
    ({ limparAnexosOrfaos: limpar } = await import("./anexo-orfaos"));
  });
  afterAll(() => rmSync(base, { recursive: true, force: true }));

  it("apaga só o órfão velho com nome da rota; o ligado, o novo e o de outro formato ficam", async () => {
    const orfao = arquivo(`financeiro/lancamentos/${hex(1)}.pdf`, 30);
    const ligado = arquivo(`financeiro/lancamentos/${hex(2)}.pdf`, 30);
    usados.add(`financeiro/lancamentos/${hex(2)}.pdf`);
    const recente = arquivo(`financeiro/lancamentos/${hex(3)}.png`, 2);
    const antigoOutroNome = arquivo("financeiro/lancamentos/Contrato.PDF", 300);
    const producao = arquivo(`financeiro/folha-projetistas/comprovantes/${hex(4)}.pdf`, 48);

    expect(await limpar()).toBe(2);
    expect(existsSync(orfao)).toBe(false);
    expect(existsSync(producao)).toBe(false);
    expect(existsSync(ligado)).toBe(true);
    expect(existsSync(recente)).toBe(true);
    expect(existsSync(antigoOutroNome)).toBe(true);
  });
});
