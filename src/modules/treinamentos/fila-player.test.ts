import { describe, expect, it } from "vitest";

import { criarFilaDoPlayer } from "./fila-player";

describe("fila do player", () => {
  it("guarda o pedido feito antes de o player ficar pronto e aplica o último", () => {
    const feitos: number[] = [];
    const fila = criarFilaDoPlayer((s) => feitos.push(s));
    fila.pedir(30);
    fila.pedir(60);
    expect(feitos).toEqual([]);
    fila.ficarPronto();
    expect(feitos).toEqual([60]);
  });

  it("depois de pronto aplica na hora", () => {
    const feitos: number[] = [];
    const fila = criarFilaDoPlayer((s) => feitos.push(s));
    fila.ficarPronto();
    expect(feitos).toEqual([]);
    fila.pedir(0);
    expect(feitos).toEqual([0]);
  });

  it("reiniciar volta a esperar e descarta o pendente", () => {
    const feitos: number[] = [];
    const fila = criarFilaDoPlayer((s) => feitos.push(s));
    fila.pedir(10);
    fila.reiniciar();
    fila.ficarPronto();
    expect(feitos).toEqual([]);
    fila.reiniciar();
    fila.pedir(20);
    expect(feitos).toEqual([]);
  });
});
