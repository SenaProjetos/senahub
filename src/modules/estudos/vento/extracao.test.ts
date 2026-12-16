import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({ upload: { findUnique: vi.fn() } }));
vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import { ActionError } from "@/lib/action-error";

import {
  MOTIVO_LEITURA_IFC,
  TEMPO_LIMITE_MS,
  comandoParaEncerrarArvore,
  extrairGeometria,
  type SaidaExtracao,
  type SpawnExtracao,
} from "./extracao";

const saida = (stdout: string, code: number | null = 0, stderr = ""): SaidaExtracao => ({ code, stdout, stderr });
/** Spawn falso que termina com `s` (ou rejeita, se `s` é um Error). */
const spawnQue =
  (s: SaidaExtracao | Error, pid = 1): SpawnExtracao =>
  () => ({ pid, saida: s instanceof Error ? Promise.reject(s) : Promise.resolve(s) });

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
    const e = await erroDe(extrairGeometria("u1", spawnQue(saida('{"ok":false,"erro":"X"}\n', 1))));
    expect(e).toBeInstanceOf(ActionError);
    expect((e as Error).message).toBe("X");
  });

  it("saída sem JSON vira a frase genérica", async () => {
    const e = await erroDe(extrairGeometria("u1", spawnQue(saida("Aborted()\nqualquer coisa", 1, "RuntimeError"))));
    expect(e).toBeInstanceOf(ActionError);
    expect((e as Error).message).toBe("Não foi possível ler o modelo IFC.");
    expect(MOTIVO_LEITURA_IFC).toBe("Não foi possível ler o modelo IFC.");
  });

  it("processo que não sobe (saída rejeita ou spawn lança) vira a frase genérica", async () => {
    const e1 = await erroDe(extrairGeometria("u1", spawnQue(new Error("ENOENT"))));
    expect(e1).toBeInstanceOf(ActionError);
    expect((e1 as Error).message).toBe(MOTIVO_LEITURA_IFC);
    const e2 = await erroDe(
      extrairGeometria("u1", () => {
        throw new Error("EPERM");
      }),
    );
    expect((e2 as Error).message).toBe(MOTIVO_LEITURA_IFC);
  });

  it("tempo esgotado (10 min) mata a árvore do processo pelo pid e vira a frase genérica", async () => {
    vi.useFakeTimers();
    const encerrar = vi.fn();
    const spawn: SpawnExtracao = () => ({ pid: 4321, saida: new Promise<never>(() => {}) });
    const p = erroDe(extrairGeometria("u1", spawn, { encerrar }));
    await vi.advanceTimersByTimeAsync(TEMPO_LIMITE_MS - 1);
    expect(encerrar).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    const e = await p;
    expect(TEMPO_LIMITE_MS).toBe(10 * 60 * 1000);
    expect(encerrar).toHaveBeenCalledExactlyOnceWith(4321);
    expect(e).toBeInstanceOf(ActionError);
    expect((e as Error).message).toBe(MOTIVO_LEITURA_IFC);
  });

  it("tempo-limite pode ser outro (teste) e a saída tardia do processo morto não vira rejeição solta", async () => {
    vi.useFakeTimers();
    const encerrar = vi.fn();
    let rejeitar!: (e: Error) => void;
    const spawn: SpawnExtracao = () => ({ pid: 7, saida: new Promise<never>((_, rej) => (rejeitar = rej)) });
    const p = erroDe(extrairGeometria("u1", spawn, { encerrar, tempoLimiteMs: 500 }));
    await vi.advanceTimersByTimeAsync(500);
    expect(((await p) as Error).message).toBe(MOTIVO_LEITURA_IFC);
    expect(encerrar).toHaveBeenCalledWith(7);
    rejeitar(new Error("morto"));
    await vi.advanceTimersByTimeAsync(0);
  });

  it("sucesso: lê a última linha JSON com ok, passa o caminho do upload e põe o uploadId", async () => {
    const geometria = {
      predios: [
        {
          globalId: "b1",
          nome: "Edifício",
          topo: 9,
          pavimentos: [
            { globalId: "s1", nome: "Térreo", cota: 0, contorno: [], zMin: 0, zMax: 3, avisosCota: [], avisosContorno: [] },
          ],
        },
      ],
    };
    const spawn = vi.fn<SpawnExtracao>(() => ({
      pid: 1,
      saida: Promise.resolve(saida(`aviso do web-ifc\n{"progresso":50}\n${JSON.stringify({ ok: true, geometria })}\n`)),
    }));
    const encerrar = vi.fn();
    const g = await extrairGeometria("u1", spawn, { encerrar });
    expect(g).toEqual({ uploadId: "u1", predios: geometria.predios });
    expect(spawn.mock.calls[0][0]).toEqual(["p1/EST/modelo.ifc"]);
    expect(encerrar).not.toHaveBeenCalled();
  });

  it("ok:true com código de saída ≠ 0 ou sem prédios é falha", async () => {
    const e1 = await erroDe(extrairGeometria("u1", spawnQue(saida('{"ok":true,"geometria":{"predios":[]}}', 1))));
    expect((e1 as Error).message).toBe(MOTIVO_LEITURA_IFC);
    const e2 = await erroDe(extrairGeometria("u1", spawnQue(saida('{"ok":true,"geometria":{}}', 0))));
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

describe("comandoParaEncerrarArvore", () => {
  it("Windows: taskkill da árvore inteira, forçado, sem shell", () => {
    expect(comandoParaEncerrarArvore(1234, "win32")).toEqual({
      comando: "taskkill",
      args: ["/PID", "1234", "/T", "/F"],
    });
  });

  it("fora do Windows: nenhum comando (sinal ao processo, que o tsx repassa)", () => {
    expect(comandoParaEncerrarArvore(1234, "linux")).toBeNull();
    expect(comandoParaEncerrarArvore(1234, "darwin")).toBeNull();
  });
});
