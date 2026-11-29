import { describe, expect, it } from "vitest";
import {
  MOTIVO_DATAS_DO_CRONOGRAMA,
  MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA,
  MOTIVO_PRAZO_DO_CRONOGRAMA,
  alvosNaBase,
  emExecucao,
  faixaDoParNaBase,
  motivoDatasTravadas,
} from "./trava";

describe("motivoDatasTravadas", () => {
  it("trava só aprovado + na base + em execução", () => {
    expect(motivoDatasTravadas({ aprovado: true, naBase: true, status: "aguardando", alvo: "etapa" })).toBe(MOTIVO_DATAS_DO_CRONOGRAMA);
    expect(motivoDatasTravadas({ aprovado: true, naBase: true, status: "em_andamento", alvo: "disciplina" })).toBe(MOTIVO_PRAZO_DO_CRONOGRAMA);
    expect(motivoDatasTravadas({ aprovado: false, naBase: true, status: "aguardando", alvo: "etapa" })).toBeNull();
    expect(motivoDatasTravadas({ aprovado: true, naBase: false, status: "aguardando", alvo: "etapa" })).toBeNull();
    for (const s of ["em_revisao", "entregue", "aprovado"] as const) {
      expect(motivoDatasTravadas({ aprovado: true, naBase: true, status: s, alvo: "etapa" })).toBeNull();
    }
  });
});

describe("emExecucao", () => {
  it("só aguardando e em andamento", () => {
    expect(emExecucao("aguardando")).toBe(true);
    expect(emExecucao("em_andamento")).toBe(true);
    expect(emExecucao("em_revisao")).toBe(false);
    expect(emExecucao("entregue")).toBe(false);
    expect(emExecucao("aprovado")).toBe(false);
  });
});

describe("frases", () => {
  it("são as frases fixas", () => {
    expect(MOTIVO_DATAS_DO_CRONOGRAMA).toBe("As datas desta fase vêm do cronograma aprovado. Altere na EAP do projeto.");
    expect(MOTIVO_PRAZO_DO_CRONOGRAMA).toBe("O prazo desta disciplina vem do cronograma aprovado. Altere na EAP do projeto.");
    expect(MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA).toBe("Esta fase está no cronograma aprovado. Tire a linha dela da EAP numa revisão antes de excluir a fase.");
  });
});

describe("alvosNaBase", () => {
  it("ignora linha fora da base e usa a árvore efetiva", () => {
    const r = alvosNaBase([
      { id: "F", parentId: null, disciplinaId: null, etapaId: "BS", naBase: true },
      { id: "E", parentId: "F", disciplinaId: "ele", etapaId: null, naBase: true },
      { id: "N", parentId: "F", disciplinaId: "inc", etapaId: null, naBase: false },
    ]);
    expect([...r.pares]).toEqual(["ele:BS"]);
    expect([...r.disciplinas]).toEqual(["ele"]);
  });

  it("disciplina sem fase entra só em disciplinas; fase sem disciplina não gera par", () => {
    const r = alvosNaBase([
      { id: "A", parentId: null, disciplinaId: "est", etapaId: null, naBase: true },
      { id: "B", parentId: null, disciplinaId: null, etapaId: "EP", naBase: true },
    ]);
    expect([...r.pares]).toEqual([]);
    expect([...r.disciplinas]).toEqual(["est"]);
  });
});

describe("faixaDoParNaBase", () => {
  const l = (id: string, parentId: string | null, disciplinaId: string | null, etapaId: string | null, inicioBase: string | null, fimBase: string | null) => ({
    id,
    parentId,
    disciplinaId,
    etapaId,
    inicioBase,
    fimBase,
  });

  it("menor início e maior término das linhas do par na base, pela árvore efetiva", () => {
    const linhas = [
      l("F", null, null, "BS", "2026-11-27", "2026-12-10"),
      l("E1", "F", "ele", null, "2026-11-30", "2026-12-04"),
      l("E2", "F", "ele", null, "2026-11-27", "2026-12-10"),
      l("I", "F", "inc", null, "2026-11-27", "2026-12-01"),
      l("N", "F", "ele", null, null, null), // criada depois da linha de base: não conta
    ];
    expect(faixaDoParNaBase(linhas, { disciplinaId: "ele", etapaId: "BS" })).toEqual({ inicio: "2026-11-27", prazo: "2026-12-10" });
    expect(faixaDoParNaBase(linhas, { disciplinaId: "inc", etapaId: "BS" })).toEqual({ inicio: "2026-11-27", prazo: "2026-12-01" });
  });

  it("par sem linha na base = null; linha sem início guardado usa o término", () => {
    const linhas = [l("A", null, "ele", "EX", null, "2026-12-16"), l("B", null, "ele", "AP", null, null)];
    expect(faixaDoParNaBase(linhas, { disciplinaId: "ele", etapaId: "EX" })).toEqual({ inicio: "2026-12-16", prazo: "2026-12-16" });
    expect(faixaDoParNaBase(linhas, { disciplinaId: "ele", etapaId: "AP" })).toBeNull();
    expect(faixaDoParNaBase(linhas, { disciplinaId: "inc", etapaId: "EX" })).toBeNull();
  });
});
