import { describe, expect, it } from "vitest";
import { numeroDaRevisaoAtual, revisaoNaLixeira } from "./historico-revisoes";

const rev = (numero: number, ...excluidos: boolean[]) => ({ numero, arquivos: excluidos.map((excluido) => ({ excluido })) });

describe("histórico de revisões", () => {
  it("atual é a maior revisão com arquivo fora da lixeira", () => {
    expect(numeroDaRevisaoAtual([rev(2, true, true), rev(1, false, false)])).toBe(1);
    expect(numeroDaRevisaoAtual([rev(2, true, false), rev(1, false)])).toBe(2);
  });

  it("todas na lixeira: nenhuma atual", () => {
    expect(numeroDaRevisaoAtual([rev(2, true), rev(1, true)])).toBeNull();
  });

  it("na lixeira só quando TODOS os arquivos estão lá; revisão vazia não conta", () => {
    expect(revisaoNaLixeira(rev(1, true, true))).toBe(true);
    expect(revisaoNaLixeira(rev(1, true, false))).toBe(false);
    expect(revisaoNaLixeira(rev(1))).toBe(false);
  });
});
