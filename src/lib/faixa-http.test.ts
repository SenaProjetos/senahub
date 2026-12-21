import { describe, expect, it } from "vitest";
import { lerFaixaHttp } from "./faixa-http";

describe("lerFaixaHttp", () => {
  it("sem cabeçalho, malformado ou várias faixas = arquivo inteiro", () => {
    expect(lerFaixaHttp(null, 100)).toBeNull();
    expect(lerFaixaHttp("bytes=-", 100)).toBeNull();
    expect(lerFaixaHttp("items=0-5", 100)).toBeNull();
    expect(lerFaixaHttp("bytes=0-5,10-20", 100)).toBeNull();
  });

  it("início aberto (o que o <video> pede primeiro)", () => {
    expect(lerFaixaHttp("bytes=0-", 100)).toEqual({ inicio: 0, fim: 99 });
    expect(lerFaixaHttp("bytes=40-", 100)).toEqual({ inicio: 40, fim: 99 });
  });

  it("fim além do arquivo é limitado ao último byte", () => {
    expect(lerFaixaHttp("bytes=10-500", 100)).toEqual({ inicio: 10, fim: 99 });
  });

  it("sufixo = últimos N bytes", () => {
    expect(lerFaixaHttp("bytes=-30", 100)).toEqual({ inicio: 70, fim: 99 });
    expect(lerFaixaHttp("bytes=-300", 100)).toEqual({ inicio: 0, fim: 99 });
  });

  it("faixa que não cabe = fora (416)", () => {
    expect(lerFaixaHttp("bytes=100-", 100)).toBe("fora");
    expect(lerFaixaHttp("bytes=50-10", 100)).toBe("fora");
    expect(lerFaixaHttp("bytes=-0", 100)).toBe("fora");
    expect(lerFaixaHttp("bytes=0-", 0)).toBe("fora");
  });
});
