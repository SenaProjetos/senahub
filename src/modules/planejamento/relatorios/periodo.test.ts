import { describe, expect, it } from "vitest";
import { chaveDoPeriodo, periodosEntre, rotuloDoPeriodo } from "./periodo";

describe("chaveDoPeriodo", () => {
  it("semana começa na segunda", () => {
    expect(chaveDoPeriodo("2026-10-07", "semana")).toBe("2026-10-05");
    expect(chaveDoPeriodo("2026-10-05", "semana")).toBe("2026-10-05");
    expect(chaveDoPeriodo("2026-10-11", "semana")).toBe("2026-10-05");
  });

  it("semana que atravessa o ano é do ano da segunda", () => {
    expect(chaveDoPeriodo("2026-01-01", "semana")).toBe("2025-12-29");
  });

  it("mês, trimestre, semestre e ano", () => {
    expect(chaveDoPeriodo("2026-11-30", "mes")).toBe("2026-11");
    expect(chaveDoPeriodo("2026-10-01", "trimestre")).toBe("2026-T4");
    expect(chaveDoPeriodo("2026-03-31", "trimestre")).toBe("2026-T1");
    expect(chaveDoPeriodo("2026-06-30", "semestre")).toBe("2026-S1");
    expect(chaveDoPeriodo("2026-07-01", "semestre")).toBe("2026-S2");
    expect(chaveDoPeriodo("2026-12-31", "ano")).toBe("2026");
  });
});

describe("rotuloDoPeriodo", () => {
  it("rótulos em pt-BR", () => {
    expect(rotuloDoPeriodo("2026-10", "mes")).toBe("out/2026");
    expect(rotuloDoPeriodo("2026-T4", "trimestre")).toBe("4º tri/2026");
    expect(rotuloDoPeriodo("2026-S2", "semestre")).toBe("2º sem/2026");
    expect(rotuloDoPeriodo("2026", "ano")).toBe("2026");
    expect(rotuloDoPeriodo("2026-10-05", "semana")).toBe("05/10–11/10/2026");
  });
});

describe("periodosEntre", () => {
  it("lista todos os meses do intervalo, inclusive as pontas", () => {
    expect(periodosEntre("2026-10-15", "2027-01-10", "mes")).toEqual(["2026-10", "2026-11", "2026-12", "2027-01"]);
  });

  it("semanas do intervalo", () => {
    expect(periodosEntre("2026-10-07", "2026-10-20", "semana")).toEqual(["2026-10-05", "2026-10-12", "2026-10-19"]);
  });

  it("trimestres e anos", () => {
    expect(periodosEntre("2026-02-01", "2026-08-01", "trimestre")).toEqual(["2026-T1", "2026-T2", "2026-T3"]);
    expect(periodosEntre("2025-12-31", "2026-01-01", "ano")).toEqual(["2025", "2026"]);
  });

  it("intervalo invertido devolve vazio", () => {
    expect(periodosEntre("2026-12-01", "2026-01-01", "mes")).toEqual([]);
  });
});
