import { describe, expect, it } from "vitest";
import { comPrazo, criarLimitador } from "./limite";

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("criarLimitador", () => {
  it("nunca roda mais que N ao mesmo tempo, e roda todos", async () => {
    const limitar = criarLimitador(2);
    let ativos = 0;
    let pico = 0;
    const tarefa = async () => {
      ativos++;
      pico = Math.max(pico, ativos);
      await esperar(10);
      ativos--;
      return 1;
    };
    const r = await Promise.all(Array.from({ length: 6 }, () => limitar(tarefa)));
    expect(r).toEqual([1, 1, 1, 1, 1, 1]);
    expect(pico).toBe(2);
  });

  it("erro numa tarefa libera a vaga", async () => {
    const limitar = criarLimitador(1);
    await expect(limitar(async () => { throw new Error("x"); })).rejects.toThrow("x");
    expect(await limitar(async () => 2)).toBe(2);
  });
});

describe("comPrazo", () => {
  it("devolve o resultado dentro do prazo e lança depois dele", async () => {
    expect(await comPrazo(Promise.resolve(3), 50)).toBe(3);
    await expect(comPrazo(esperar(100), 10)).rejects.toThrow("tempo esgotado");
  });
});
