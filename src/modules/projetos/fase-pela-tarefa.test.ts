import { describe, expect, it } from "vitest";
import {
  cardAberto,
  cardsAbertosPorResponsavel,
  colunaDeCancelamento,
  colunaIndicaInicio,
  faseQueATarefaInicia,
  linhaIndicaInicio,
  type FaseDaDisciplina,
} from "./fase-pela-tarefa";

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

describe("linhaIndicaInicio", () => {
  const atv = { tipoEap: "atv", ehResumo: false, status: "nin", progresso: 0, temInicioReal: false };
  it("atividade sem início real e a 0%: não", () => {
    expect(linhaIndicaInicio(atv)).toBe(false);
  });
  it("início real ou % acima de zero: sim", () => {
    expect(linhaIndicaInicio({ ...atv, temInicioReal: true })).toBe(true);
    expect(linhaIndicaInicio({ ...atv, progresso: 5 })).toBe(true);
    expect(linhaIndicaInicio({ ...atv, status: "con", progresso: 100, temInicioReal: true })).toBe(true);
  });
  it("agrupamento, marco, cancelada, suspensa e arquivada: não", () => {
    expect(linhaIndicaInicio({ ...atv, progresso: 50, ehResumo: true })).toBe(false);
    expect(linhaIndicaInicio({ ...atv, progresso: 100, tipoEap: "mrc" })).toBe(false);
    for (const status of ["can", "sus", "arq"]) expect(linhaIndicaInicio({ ...atv, progresso: 50, status })).toBe(false);
  });
});

describe("cardAberto", () => {
  it("concluído, cancelado ou arquivado não está aberto", () => {
    expect(cardAberto({ arquivada: false, coluna: { nome: "Em andamento", concluido: false } })).toBe(true);
    expect(cardAberto({ arquivada: false, coluna: { nome: "Concluído", concluido: true } })).toBe(false);
    expect(cardAberto({ arquivada: false, coluna: { nome: "Cancelada", concluido: false } })).toBe(false);
    expect(cardAberto({ arquivada: true, coluna: { nome: "A fazer", concluido: false } })).toBe(false);
  });
});

describe("cardsAbertosPorResponsavel", () => {
  const card = (id: string, etapaId: string | null, responsaveis: string[], aberto = true) => ({ id, titulo: id, etapaId, responsaveis, aberto });
  it("só cards abertos da fase aprovada, por responsável, sem o autor", () => {
    const r = cardsAbertosPorResponsavel({
      cards: [card("c1", "EX", ["ana", "bia"]), card("c2", "EX", ["ana"], false), card("c3", "BS", ["ana"]), card("c4", "EX", ["autor"])],
      etapasAprovadas: new Set(["EX"]),
      disciplinaAprovada: false,
      autorId: "autor",
    });
    expect([...r.keys()].sort()).toEqual(["ana", "bia"]);
    expect(r.get("ana")!.map((c) => c.id)).toEqual(["c1"]);
  });
  it("card sem fase só entra com a disciplina inteira aprovada", () => {
    const base = { cards: [card("m", null, ["ana"])], etapasAprovadas: new Set(["EX"]), autorId: null };
    expect(cardsAbertosPorResponsavel({ ...base, disciplinaAprovada: false }).size).toBe(0);
    expect(cardsAbertosPorResponsavel({ ...base, disciplinaAprovada: true }).get("ana")!.length).toBe(1);
  });
  it("disciplina inteira aprovada: card aberto de qualquer fase entra", () => {
    const r = cardsAbertosPorResponsavel({ cards: [card("c", "BS", ["ana"])], etapasAprovadas: new Set(), disciplinaAprovada: true, autorId: null });
    expect(r.get("ana")!.length).toBe(1);
  });
});
