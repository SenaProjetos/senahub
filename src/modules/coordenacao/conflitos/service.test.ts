import { describe, expect, it } from "vitest";
import { achadosDaExecucao } from "./service";

const item = (a: string, b: string, ua: number, ub: number, p: number) => ({
  a,
  b,
  ua,
  ub,
  na: -1,
  nb: -1,
  ca: -1,
  cb: -1,
  pav: -1,
  p,
  caixa: false,
});

const modelos = [
  { serie: "s:ele", uploadId: "up-ele" },
  { serie: "s:est", uploadId: "up-est" },
];

describe("achadosDaExecucao", () => {
  it("o mesmo par em sentidos diferentes (modelos diferentes) tem a mesma chave, em qualquer execução", () => {
    const ida = achadosDaExecucao({ nomes: [], modelos, itens: [item("g-ele", "g-est", 0, 1, 0.02)] });
    const volta = achadosDaExecucao({ nomes: [], modelos, itens: [item("g-est", "g-ele", 1, 0, 0.02)] });
    expect(ida[0].chave).toBe(volta[0].chave);
    // Os lados ficam como vieram: o item 1 continua sendo o da Seleção A daquela execução.
    expect(ida[0].uploadIdA).toBe("up-ele");
    expect(volta[0].uploadIdA).toBe("up-est");
  });

  it("par repetido na mesma execução fica uma vez, com a maior penetração", () => {
    const r = achadosDaExecucao({
      nomes: [],
      modelos,
      itens: [item("g-ele", "g-est", 0, 1, 0.01), item("g-est", "g-ele", 1, 0, 0.05)],
    });
    expect(r).toHaveLength(1);
    expect(r[0].profundidade).toBe(0.05);
  });
});
