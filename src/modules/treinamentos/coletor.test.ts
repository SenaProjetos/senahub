import { describe, expect, it } from "vitest";

import { criarColetor } from "./coletor";

describe("coletor do player", () => {
  it("marca cada bloco uma vez e retira em ordem", () => {
    const c = criarColetor();
    c.marcar(1);
    c.marcar(2);
    c.marcar(7);
    expect(c.temPendentes()).toBe(true);
    expect(c.retirar()).toEqual([0, 1]);
    expect(c.temPendentes()).toBe(false);
    c.marcar(3);
    expect(c.retirar()).toEqual([]);
  });

  it("retira no máximo o limite e deixa o resto na fila", () => {
    const c = criarColetor();
    for (let s = 0; s < 50; s += 5) c.marcar(s);
    expect(c.retirar(4)).toEqual([0, 1, 2, 3]);
    expect(c.temPendentes()).toBe(true);
    expect(c.retirar(100)).toEqual([4, 5, 6, 7, 8, 9]);
  });

  it("envio que falhou volta para a fila", () => {
    const c = criarColetor();
    c.marcar(6);
    const enviados = c.retirar();
    c.devolver(enviados);
    expect(c.retirar()).toEqual([1]);
  });

  it("bloco devolvido marcado de novo não duplica", () => {
    const c = criarColetor();
    c.marcar(0);
    c.devolver(c.retirar());
    c.marcar(0);
    expect(c.retirar()).toEqual([0]);
  });
});
