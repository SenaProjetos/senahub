import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({ upload: { findUnique: vi.fn() } }));
vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import { ActionError } from "@/lib/action-error";

import { MOTIVO_LEITURA_IFC, TEMPO_LIMITE_MS, extrairGeometria, type SpawnExtracao } from "./extracao";

const saida = (stdout: string, code: number | null = 0, stderr = "") => ({ code, stdout, stderr });

beforeEach(() => {
  vi.resetAllMocks();
  prismaMock.upload.findUnique.mockResolvedValue({ caminho: "p1/EST/modelo.ifc", nomeArquivo: "modelo.ifc" });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function erroDe(p: Promise<unknown>): Promise<unknown> {
  try {
    await p;
  } catch (e) {
    return e;
  }
  throw new Error("esperava falhar");
}

describe("extrairGeometria", () => {
  it('{"ok":false,"erro":"X"} vira ActionError("X")', async () => {
    const spawn: SpawnExtracao = vi.fn(async () => saida('{"ok":false,"erro":"X"}\n', 1));
    const e = await erroDe(extrairGeometria("u1", spawn));
    expect(e).toBeInstanceOf(ActionError);
    expect((e as Error).message).toBe("X");
  });

  it("saída sem JSON vira a frase genérica", async () => {
    const spawn: SpawnExtracao = vi.fn(async () => saida("Aborted()\nqualquer coisa", 1, "RuntimeError: unreachable"));
    const e = await erroDe(extrairGeometria("u1", spawn));
    expect(e).toBeInstanceOf(ActionError);
    expect((e as Error).message).toBe("Não foi possível ler o modelo IFC.");
    expect(MOTIVO_LEITURA_IFC).toBe("Não foi possível ler o modelo IFC.");
  });

  it("processo que não sobe (spawn rejeita) vira a frase genérica", async () => {
    const spawn: SpawnExtracao = vi.fn(async () => {
      throw new Error("ENOENT");
    });
    const e = await erroDe(extrairGeometria("u1", spawn));
    expect(e).toBeInstanceOf(ActionError);
    expect((e as Error).message).toBe(MOTIVO_LEITURA_IFC);
  });

  it("tempo esgotado (10 min) aborta o processo e vira a frase genérica", async () => {
    vi.useFakeTimers();
    let sinal: AbortSignal | undefined;
    const spawn: SpawnExtracao = vi.fn((_args: string[], s: AbortSignal) => {
      sinal = s;
      return new Promise<never>(() => {});
    });
    const p = erroDe(extrairGeometria("u1", spawn));
    await vi.advanceTimersByTimeAsync(TEMPO_LIMITE_MS - 1);
    expect(sinal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const e = await p;
    expect(TEMPO_LIMITE_MS).toBe(10 * 60 * 1000);
    expect(sinal?.aborted).toBe(true);
    expect(e).toBeInstanceOf(ActionError);
    expect((e as Error).message).toBe(MOTIVO_LEITURA_IFC);
  });

  it("sucesso: lê a última linha JSON com ok, passa o caminho do upload e põe o uploadId", async () => {
    const geometria = {
      predios: [
        {
          globalId: "b1",
          nome: "Edifício",
          topo: 9,
          pavimentos: [{ globalId: "s1", nome: "Térreo", cota: 0, contorno: [], zMin: 0, zMax: 3, avisos: [] }],
        },
      ],
    };
    const spawn = vi.fn<SpawnExtracao>(async () =>
      saida(`aviso do web-ifc\n{"progresso":50}\n${JSON.stringify({ ok: true, geometria })}\n`),
    );
    const g = await extrairGeometria("u1", spawn);
    expect(g).toEqual({ uploadId: "u1", predios: geometria.predios });
    expect(spawn.mock.calls[0][0]).toEqual(["p1/EST/modelo.ifc"]);
  });

  it("ok:true com código de saída ≠ 0 ou sem prédios é falha", async () => {
    const e1 = await erroDe(extrairGeometria("u1", async () => saida('{"ok":true,"geometria":{"predios":[]}}', 1)));
    expect((e1 as Error).message).toBe(MOTIVO_LEITURA_IFC);
    const e2 = await erroDe(extrairGeometria("u1", async () => saida('{"ok":true,"geometria":{}}', 0)));
    expect((e2 as Error).message).toBe(MOTIVO_LEITURA_IFC);
  });

  it("upload inexistente ou que não é IFC: recusa sem abrir processo", async () => {
    const spawn = vi.fn<SpawnExtracao>();
    prismaMock.upload.findUnique.mockResolvedValueOnce(null);
    expect(((await erroDe(extrairGeometria("u1", spawn))) as Error).message).toBe("Arquivo não encontrado.");
    prismaMock.upload.findUnique.mockResolvedValueOnce({ caminho: "a/planta.pdf", nomeArquivo: "planta.pdf" });
    expect(((await erroDe(extrairGeometria("u1", spawn))) as Error).message).toBe("O arquivo não é um modelo IFC.");
    expect(spawn).not.toHaveBeenCalled();
  });
});
