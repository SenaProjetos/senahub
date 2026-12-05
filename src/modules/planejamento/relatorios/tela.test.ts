import { describe, expect, it } from "vitest";
import { criarCalendario } from "@/lib/calendario-trabalho";
import { ensaio, PERIODO } from "./fixtures";
import { lerParametros } from "./parametros";
import { paraOCliente, relatorioParaTela } from "./tela";

const HOJE = "2031-11-30";
const CAL = criarCalendario();
const params = (extra: Record<string, string | string[]> = {}) => lerParametros({ ...PERIODO, ...extra }, HOJE);

describe("relatorioParaTela — só o critério em uso é calculado", () => {
  it("critério de horas: concluídas vazio", () => {
    const { base, nomes } = ensaio();
    const r = relatorioParaTela(base, params(), nomes, HOJE, CAL);
    expect(r.horas.totalMin).toBeGreaterThan(0);
    expect(r.concluidas.linhas).toEqual([]);
  });

  it("critério de concluídas (e Ranking): horas vazio", () => {
    const { base, nomes } = ensaio();
    for (const p of [params({ criterio: "concluidas" }), params({ visao: "ranking" })]) {
      const r = relatorioParaTela(base, p, nomes, HOJE, CAL);
      expect(r.concluidas.linhas.length).toBeGreaterThan(0);
      expect(r.horas.totalMin).toBe(0);
      expect(r.horas.linhas).toEqual([]);
    }
  });
});

describe("paraOCliente — os nomes (só do Excel) não vão ao navegador", () => {
  it("tira `nomes` e mantém o resto", () => {
    const { base, nomes } = ensaio();
    const r = relatorioParaTela(base, params(), nomes, HOJE, CAL);
    const c = paraOCliente(r);
    expect("nomes" in c).toBe(false);
    expect(c.horas).toBe(r.horas);
  });
});
