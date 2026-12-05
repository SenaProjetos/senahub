import { describe, expect, it } from "vitest";
import { custoDaSessao, tabelaDeCustoHora } from "./custo-hora";

// Anexo A do plano: Beto em out/2031 tem duas linhas de rateio (120 min R$ 80 e 300 min R$ 200) → R$ 40/h;
// Ana 240 min R$ 200 → R$ 50/h; Caio (PJ) não tem rateio. Out/2031 fechado, nov/2031 aberto.
const tabela = tabelaDeCustoHora(
  [
    { userId: "beto", ano: 2031, mes: 10, minutos: 120, custoCent: 8000 },
    { userId: "beto", ano: 2031, mes: 10, minutos: 300, custoCent: 20000 },
    { userId: "ana", ano: 2031, mes: 10, minutos: 240, custoCent: 20000 },
    { userId: "zero", ano: 2031, mes: 10, minutos: 600, custoCent: 0 },
  ],
  [{ ano: 2031, mes: 10 }],
);

describe("custoDaSessao", () => {
  it("mês fechado: média ponderada das linhas da pessoa no mês", () => {
    expect(custoDaSessao(tabela, "beto", "2031-10-07", 60)).toEqual({ custoCent: 4000, estimado: false });
    expect(custoDaSessao(tabela, "ana", "2031-10-05", 240)).toEqual({ custoCent: 20000, estimado: false });
  });

  it("mês aberto: custo do último mês fechado da pessoa, marcado estimado", () => {
    expect(custoDaSessao(tabela, "beto", "2031-11-04", 60)).toEqual({ custoCent: 4000, estimado: true });
    expect(custoDaSessao(tabela, "ana", "2031-11-06", 30)).toEqual({ custoCent: 2500, estimado: true });
  });

  it("pessoa sem rateio (PJ) fica sem custo", () => {
    expect(custoDaSessao(tabela, "caio", "2031-10-10", 60)).toEqual({ custoCent: null, estimado: false });
    expect(custoDaSessao(tabela, "caio", "2031-11-10", 60)).toEqual({ custoCent: null, estimado: false });
  });

  it("custo zero no mês fechado é sem custo, não R$ 0", () => {
    expect(custoDaSessao(tabela, "zero", "2031-10-10", 60)).toEqual({ custoCent: null, estimado: false });
    expect(custoDaSessao(tabela, "zero", "2031-11-10", 60)).toEqual({ custoCent: null, estimado: false });
  });

  it("antes do primeiro mês fechado não há custo para estimar", () => {
    expect(custoDaSessao(tabela, "beto", "2031-09-30", 60)).toEqual({ custoCent: null, estimado: false });
  });

  it("mês fechado depois: a sessão de dez usa nov se nov fechar, senão out", () => {
    const t = tabelaDeCustoHora(
      [
        { userId: "beto", ano: 2031, mes: 10, minutos: 60, custoCent: 4000 },
        { userId: "beto", ano: 2031, mes: 11, minutos: 60, custoCent: 6000 },
      ],
      [{ ano: 2031, mes: 10 }, { ano: 2031, mes: 11 }],
    );
    expect(custoDaSessao(t, "beto", "2031-12-01", 60)).toEqual({ custoCent: 6000, estimado: true });
  });
});
