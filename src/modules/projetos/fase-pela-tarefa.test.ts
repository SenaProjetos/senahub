import { describe, expect, it } from "vitest";
import { colunaDeCancelamento, colunaIndicaInicio, faseQueATarefaInicia, type FaseDaDisciplina } from "./fase-pela-tarefa";

const col = (id: string, nome: string, concluido = false) => ({ id, nome, concluido });

describe("colunaIndicaInicio", () => {
  it("primeira coluna (A fazer) não indica início", () => {
    expect(colunaIndicaInicio(col("a", "A fazer"), "a")).toBe(false);
  });
  it("Em andamento e Em revisão indicam início", () => {
    expect(colunaIndicaInicio(col("b", "Em andamento"), "a")).toBe(true);
    expect(colunaIndicaInicio(col("c", "Em revisão"), "a")).toBe(true);
  });
  it("concluída indica início, mesmo sendo a primeira coluna", () => {
    expect(colunaIndicaInicio(col("d", "Concluído", true), "a")).toBe(true);
    expect(colunaIndicaInicio(col("a", "Feito", true), "a")).toBe(true);
  });
  it("cancelada não indica início", () => {
    expect(colunaIndicaInicio(col("e", "Cancelada"), "a")).toBe(false);
    expect(colunaIndicaInicio(col("e", "  CANCELADO "), "a")).toBe(false);
  });
  it("sem primeira coluna conhecida, só concluída indica início", () => {
    expect(colunaIndicaInicio(col("b", "Em andamento"), null)).toBe(false);
  });
});

describe("colunaDeCancelamento", () => {
  it("reconhece pelo nome, sem acento nem caixa", () => {
    expect(colunaDeCancelamento("Cancelada")).toBe(true);
    expect(colunaDeCancelamento("Em andamento")).toBe(false);
  });
});

describe("faseQueATarefaInicia", () => {
  const ex: FaseDaDisciplina = { id: "f-ex", etapaId: "EX", status: "aguardando" };
  const bs: FaseDaDisciplina = { id: "f-bs", etapaId: "BS", status: "aguardando" };

  it("fase da linha da EAP aguardando começa", () => {
    expect(faseQueATarefaInicia({ etapaId: "EX", fases: [bs, ex] })).toEqual(ex);
  });
  it("fase já andando, entregue, em revisão ou aprovada não muda", () => {
    for (const status of ["em_andamento", "entregue", "em_revisao", "aprovado"] as const) {
      expect(faseQueATarefaInicia({ etapaId: "EX", fases: [{ ...ex, status }] })).toBeNull();
    }
  });
  it("fase da linha que a disciplina não tem: nada", () => {
    expect(faseQueATarefaInicia({ etapaId: "AP", fases: [bs, ex] })).toBeNull();
  });
  it("card sem fase e disciplina com uma fase: começa essa", () => {
    expect(faseQueATarefaInicia({ etapaId: null, fases: [ex] })).toEqual(ex);
  });
  it("card sem fase e disciplina com várias fases: não adivinha", () => {
    expect(faseQueATarefaInicia({ etapaId: null, fases: [bs, ex] })).toBeNull();
  });
  it("disciplina sem fase: nada", () => {
    expect(faseQueATarefaInicia({ etapaId: null, fases: [] })).toBeNull();
  });
});
