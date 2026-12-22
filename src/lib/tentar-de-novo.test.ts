import { describe, expect, it, vi } from "vitest";
import { tentarDeNovo } from "./tentar-de-novo";

const semEspera = () => Promise.resolve();

describe("tentarDeNovo", () => {
  it("devolve o resultado da primeira tentativa que dá certo", async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce("ok");
    await expect(tentarDeNovo(fn, { tentativas: 3, esperaMs: 10, esperar: semEspera })).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("não tenta de novo quando a primeira dá certo", async () => {
    const fn = vi.fn().mockResolvedValue(1);
    await tentarDeNovo(fn, { tentativas: 5, esperaMs: 10, esperar: semEspera });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("esgotadas as tentativas, lança o erro da última", async () => {
    let n = 0;
    const fn = vi.fn(async () => {
      n += 1;
      throw new Error(`falha ${n}`);
    });
    await expect(tentarDeNovo(fn, { tentativas: 3, esperaMs: 10, esperar: semEspera })).rejects.toThrow("falha 3");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("espera entre as tentativas e avisa cada falha (nunca depois da última)", async () => {
    const esperas: number[] = [];
    const falhas: number[] = [];
    const fn = vi.fn().mockRejectedValue(new Error("x"));
    await expect(
      tentarDeNovo(fn, {
        tentativas: 3,
        esperaMs: 250,
        esperar: async (ms) => {
          esperas.push(ms);
        },
        aoFalhar: (_erro, tentativa) => {
          falhas.push(tentativa);
        },
      }),
    ).rejects.toThrow("x");
    expect(esperas).toEqual([250, 250]);
    expect(falhas).toEqual([1, 2]);
  });

  it("passa o número da tentativa à função", async () => {
    const vistas: number[] = [];
    await tentarDeNovo(
      async (t) => {
        vistas.push(t);
        if (t < 2) throw new Error("ainda não");
        return t;
      },
      { tentativas: 4, esperaMs: 0, esperar: semEspera },
    );
    expect(vistas).toEqual([1, 2]);
  });
});
