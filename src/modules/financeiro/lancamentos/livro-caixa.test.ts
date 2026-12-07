import { describe, expect, it } from "vitest";
import {
  agruparPorDia,
  deslocarReferencia,
  diaIso,
  diaNoLivro,
  entraNoSaldoCorrido,
  periodoDoModo,
  realizadoPorConta,
  saldoDoPeriodo,
  rotuloDoPeriodo,
  gruposDeAtencao,
  type ItemLivro,
  naAba,
  noPeriodoDaAba,
  rotuloSituacao,
  SEM_CONTA,
  semComprovante,
  situacaoNoLivro,
} from "./livro-caixa";

const HOJE = "2026-12-07";
const base: ItemLivro = {
  id: "1",
  tipo: "despesa",
  status: "previsto",
  conciliado: false,
  data: new Date("2026-12-01T00:00:00Z"),
  vencimento: null,
  dataConfirmacao: null,
  contaId: null,
  transferenciaId: null,
  acessorioDeId: null,
  anexos: 0,
};

describe("situação", () => {
  it("em aberto pelo vencimento, senão pela data", () => {
    expect(situacaoNoLivro({ ...base, vencimento: "2026-12-06" }, HOJE)).toBe("vencido");
    expect(situacaoNoLivro({ ...base, vencimento: "2026-12-07" }, HOJE)).toBe("hoje");
    expect(situacaoNoLivro({ ...base, vencimento: new Date("2026-12-20T00:00:00Z") }, HOJE)).toBe("a_vencer");
    expect(situacaoNoLivro(base, HOJE)).toBe("vencido");
  });
  it("realizado, conciliado, aguardando e cancelado", () => {
    expect(situacaoNoLivro({ ...base, status: "confirmado" }, HOJE)).toBe("realizado");
    expect(situacaoNoLivro({ ...base, status: "confirmado", conciliado: true }, HOJE)).toBe("conciliado");
    expect(situacaoNoLivro({ ...base, status: "aguardando_aprovacao" }, HOJE)).toBe("aguardando");
    expect(situacaoNoLivro({ ...base, status: "cancelado" }, HOJE)).toBe("cancelado");
  });
  it("rótulo pelo tipo", () => {
    expect(rotuloSituacao("vencido", "receita")).toBe("Atrasado");
    expect(rotuloSituacao("realizado", "receita")).toBe("Recebido");
    expect(rotuloSituacao("realizado", "despesa")).toBe("Pago");
  });
  it("diaIso aceita Date do banco e string", () => {
    expect(diaIso(new Date("2026-01-31T00:00:00Z"))).toBe("2026-01-31");
    expect(diaIso("2026-01-31T00:00:00.000Z")).toBe("2026-01-31");
    expect(diaIso(null)).toBeNull();
  });
});

describe("dia no livro e período", () => {
  it("pago pelo pagamento, em aberto pelo vencimento, cancelado pela data", () => {
    expect(diaNoLivro({ status: "confirmado", data: "2026-11-01", vencimento: "2026-11-10", dataConfirmacao: "2026-11-12" })).toBe("2026-11-12");
    expect(diaNoLivro({ status: "previsto", data: "2026-11-01", vencimento: "2026-11-10", dataConfirmacao: null })).toBe("2026-11-10");
    expect(diaNoLivro({ status: "previsto", data: "2026-11-01", vencimento: null, dataConfirmacao: null })).toBe("2026-11-01");
    expect(diaNoLivro({ status: "cancelado", data: "2026-11-01", vencimento: "2026-11-10", dataConfirmacao: null })).toBe("2026-11-01");
  });
  it("mês, trimestre, ano, personalizado e tudo", () => {
    const r = { ano: 2028, mes0: 1 };
    expect(periodoDoModo("mes", r, "", "")).toEqual({ inicio: "2028-02-01", fim: "2028-02-29" });
    expect(periodoDoModo("trimestre", { ano: 2026, mes0: 10 }, "", "")).toEqual({ inicio: "2026-10-01", fim: "2026-12-31" });
    expect(periodoDoModo("ano", r, "", "")).toEqual({ inicio: "2028-01-01", fim: "2028-12-31" });
    expect(periodoDoModo("custom", r, "2026-01-05", "")).toEqual({ inicio: "2026-01-05", fim: null });
    expect(periodoDoModo("todos", r, "", "")).toEqual({ inicio: null, fim: null });
  });
  it("rótulo e passo atravessam o ano", () => {
    expect(rotuloDoPeriodo("mes", { ano: 2026, mes0: 11 })).toBe("dezembro de 2026");
    expect(rotuloDoPeriodo("trimestre", { ano: 2026, mes0: 11 })).toBe("out a dez de 2026");
    expect(deslocarReferencia("mes", { ano: 2026, mes0: 11 }, 1)).toEqual({ ano: 2027, mes0: 0 });
    expect(deslocarReferencia("trimestre", { ano: 2026, mes0: 1 }, -1)).toEqual({ ano: 2025, mes0: 10 });
    expect(deslocarReferencia("todos", { ano: 2026, mes0: 1 }, -1)).toEqual({ ano: 2026, mes0: 1 });
  });
});

describe("abas e período", () => {
  it("Tudo esconde cancelado; Pagos inclui conciliados", () => {
    expect(naAba("cancelado", "todos")).toBe(false);
    expect(naAba("conciliado", "realizado")).toBe(true);
    expect(naAba("hoje", "vencido")).toBe(false);
  });
  it("vencido de antes do período continua na aba Vencidos", () => {
    expect(noPeriodoDaAba("2026-10-10", "vencido", "2026-12-01", "2026-12-31")).toBe(true);
    expect(noPeriodoDaAba("2026-10-10", "todos", "2026-12-01", "2026-12-31")).toBe(false);
    expect(noPeriodoDaAba("2027-01-02", "vencido", "2026-12-01", "2026-12-31")).toBe(false);
    expect(noPeriodoDaAba("2020-01-01", "todos", null, null)).toBe(true);
  });
});

describe("precisa de atenção", () => {
  it("vencida a pagar, atrasado a receber, hoje e aguardando", () => {
    expect(gruposDeAtencao({ ...base, vencimento: "2026-12-01" }, HOJE)).toEqual(["pagar_vencidas"]);
    expect(gruposDeAtencao({ ...base, tipo: "receita", vencimento: "2026-12-01" }, HOJE)).toEqual(["receber_atrasados"]);
    expect(gruposDeAtencao({ ...base, vencimento: HOJE }, HOJE)).toEqual(["vence_hoje"]);
    expect(gruposDeAtencao({ ...base, status: "aguardando_aprovacao" }, HOJE)).toEqual(["aguardando"]);
  });
  it("pago sem conta e sem comprovante", () => {
    const pago = { ...base, status: "confirmado", dataConfirmacao: "2026-12-05" };
    expect(gruposDeAtencao(pago, HOJE)).toEqual(["sem_conta", "sem_comprovante"]);
    expect(gruposDeAtencao({ ...pago, contaId: "c1", anexos: 1 }, HOJE)).toEqual([]);
  });
  it("sem comprovante só despesa paga nos últimos 30 dias, fora transferência e acessório", () => {
    const pago = { ...base, status: "confirmado", contaId: "c1" };
    expect(semComprovante({ ...pago, dataConfirmacao: "2026-11-07" }, HOJE)).toBe(true);
    expect(semComprovante({ ...pago, dataConfirmacao: "2026-11-06" }, HOJE)).toBe(false);
    expect(semComprovante({ ...pago, dataConfirmacao: "2026-12-01", tipo: "receita" }, HOJE)).toBe(false);
    expect(semComprovante({ ...pago, dataConfirmacao: "2026-12-01", transferenciaId: "t" }, HOJE)).toBe(false);
    expect(semComprovante({ ...pago, dataConfirmacao: "2026-12-01", acessorioDeId: "a" }, HOJE)).toBe(false);
  });
});

describe("saldo corrido", () => {
  const contas = new Set(["c1", SEM_CONTA]);
  it("pago só com conta marcada; pago sem conta nunca", () => {
    expect(entraNoSaldoCorrido({ status: "confirmado", contaId: "c1" }, contas)).toBe(true);
    expect(entraNoSaldoCorrido({ status: "confirmado", contaId: "c2" }, contas)).toBe(false);
    expect(entraNoSaldoCorrido({ status: "confirmado", contaId: null }, contas)).toBe(false);
  });
  it("em aberto sem conta entra com Sem conta marcado; cancelado nunca", () => {
    expect(entraNoSaldoCorrido({ status: "previsto", contaId: null }, contas)).toBe(true);
    expect(entraNoSaldoCorrido({ status: "previsto", contaId: null }, new Set(["c1"]))).toBe(false);
    expect(entraNoSaldoCorrido({ status: "cancelado", contaId: "c1" }, contas)).toBe(false);
  });
  it("agrupa por dia na ordem", () => {
    const g = agruparPorDia(["2026-12-01", "2026-12-01", "2026-12-03"], (x) => x);
    expect(g.map((x) => [x.dia, x.itens.length])).toEqual([
      ["2026-12-01", 2],
      ["2026-12-03", 1],
    ]);
  });
});

describe("saldo do período (centavos)", () => {
  const contas = [
    { id: "c1", saldoInicialCentavos: 100_00, saldoInicialEm: "2026-12-01" },
    { id: "c2", saldoInicialCentavos: 50_00, saldoInicialEm: null },
  ];
  const marcadas = new Set(["c1", "c2", SEM_CONTA]);
  const mov = (o: Partial<Parameters<typeof saldoDoPeriodo>[0][number]>) => ({ status: "confirmado", contaId: "c1", dia: "2026-12-05", centavos: 0, pagoEm: "2026-12-05", ...o });

  it("fecha: inicial + entradas − saídas = final, com o saldo de cada dia", () => {
    const r = saldoDoPeriodo(
      [mov({ centavos: 30_00 }), mov({ dia: "2026-12-10", centavos: -20_00, status: "previsto", pagoEm: null }), mov({ dia: "2026-11-20", contaId: "c2", centavos: 10_00, pagoEm: "2026-11-20" })],
      contas, marcadas, "2026-12-01", "2026-12-31",
    );
    expect(r).toMatchObject({ inicial: 160_00, entradas: 30_00, saidas: 20_00, final: 170_00 });
    const fimDoDia = r.saldoNoFimDoDia();
    expect([fimDoDia("2026-12-04"), fimDoDia("2026-12-05"), fimDoDia("2026-12-31")]).toEqual([160_00, 190_00, 170_00]);
  });
  it("pago antes do saldo inicial da conta não soma de novo (M8)", () => {
    const r = saldoDoPeriodo([mov({ dia: "2026-11-30", pagoEm: "2026-11-30", centavos: 99_00 })], contas, marcadas, "2026-12-01", null);
    expect(r.inicial).toBe(150_00);
  });
  it("transferência entre duas contas marcadas não muda o saldo", () => {
    const r = saldoDoPeriodo([mov({ centavos: -40_00 }), mov({ contaId: "c2", centavos: 40_00 })], contas, marcadas, null, null);
    expect(r.final).toBe(150_00);
    expect(r.entradas - r.saidas).toBe(0);
  });
  it("pago sem conta nunca entra; em aberto sem conta só com Sem conta marcado; fora do fim não entra", () => {
    const itens = [mov({ contaId: null, centavos: -5_00 }), mov({ contaId: null, status: "previsto", pagoEm: null, centavos: -7_00 }), mov({ dia: "2027-01-02", centavos: 1_00 })];
    expect(saldoDoPeriodo(itens, contas, marcadas, null, "2026-12-31").final).toBe(143_00);
    expect(saldoDoPeriodo(itens, contas, new Set(["c1", "c2"]), null, "2026-12-31").final).toBe(150_00);
  });
  it("realizado por conta: só o pago, respeitando o saldo inicial", () => {
    const r = realizadoPorConta([mov({ centavos: 10_00 }), mov({ status: "previsto", centavos: 99_00 }), mov({ pagoEm: "2026-11-01", centavos: 5_00 })], contas);
    expect(r.get("c1")).toBe(110_00);
    expect(r.get("c2")).toBe(50_00);
  });
});
