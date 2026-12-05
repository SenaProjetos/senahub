import { describe, expect, it } from "vitest";
import { criarCalendario } from "@/lib/calendario-trabalho";
import { lerParametros } from "./parametros";
import { detalheConcluidas, paresDeDisciplina, relatorioConcluidas, type LinhaComparacao } from "./motor-concluidas";
import { montarFatos } from "./fatos";
import { ensaio, entradaDoEnsaio, PERIODO, TODOS } from "./fixtures";

// Números do anexo A do plano, feitos à mão. Hoje dentro do período, para "Incluir em andamento" datar os parciais.
const HOJE = "2031-11-30";
const CAL = criarCalendario();
const params = (extra: Record<string, string | string[]> = {}) => lerParametros({ ...PERIODO, criterio: "concluidas", visao: "tabela", ...extra }, HOJE);
const porChave = (linhas: LinhaComparacao[]) => Object.fromEntries(linhas.map((l) => [l.chave, l]));

describe("relatorioConcluidas — por tarefa, comparando com a BL-00 (P7)", () => {
  const { base, nomes } = ensaio({ comparar: "original" });
  const r = relatorioConcluidas(base, params({ comparar: "original" }), nomes, HOJE, CAL);
  const t = porChave(r.linhas);

  it("só tarefas com todas as linhas concluídas no período; GEN e sem item nunca", () => {
    expect(Object.keys(t).sort()).toEqual(["d", "m"]);
  });

  it("modelagem: orçado, planejado, realizado e desvio pela soma", () => {
    expect(t.m).toMatchObject({ pares: 2, projetos: 2, parciais: 0, orcadoMin: 660, planejadoMin: 720, realizadoMin: 660, desvioMin: 0, semBase: 0 });
    expect(t.m.desvioPct).toBeCloseTo(0, 5);
  });

  it("atraso pelo maior atraso de cada projeto; horas por projeto; h/m² só com área", () => {
    expect(t.m.atraso).toEqual({ media: 3.5, mediana: 3.5, n: 2 });
    expect(t.m.horas).toEqual({ media: 330, mediana: 330, n: 2 });
    expect(t.m.hm2.n).toBe(1);
    expect(t.m.hm2.media).toBeCloseTo(0.03, 6);
    expect(t.m.hm2.semArea).toBe(1);
  });

  it("pranchas: estourou 100%", () => {
    expect(t.d).toMatchObject({ pares: 1, orcadoMin: 60, realizadoMin: 120 });
    expect(t.d.desvioPct).toBeCloseTo(100, 5);
    expect(t.d.atraso.media).toBe(4);
  });

  it("custo da tarefa inteira (todas as datas)", () => {
    expect(t.m.custoCent).toBe(48000);
    expect(t.d.custoCent).toBe(0);
  });
});

describe("relatorioConcluidas — linha de base atual e Ranking (P2)", () => {
  const { base, nomes } = ensaio({ comparar: "atual" });

  it("comparando com a atual, modelagem fica abaixo do orçado", () => {
    const t = porChave(relatorioConcluidas(base, params({ comparar: "atual" }), nomes, HOJE, CAL).linhas);
    expect(t.m).toMatchObject({ orcadoMin: 720, desvioMin: -60 });
    expect(t.m.desvioPct).toBeCloseTo(-8.3333, 3);
    expect(t.m.atraso).toEqual({ media: 2, mediana: 2, n: 2 });
  });

  it("ordem por atraso: pranchas antes de modelagem", () => {
    const r = relatorioConcluidas(base, params({ visao: "ranking", ordem: "atraso" }), nomes, HOJE, CAL);
    expect(r.linhas.map((l) => l.chave)).toEqual(["d", "m"]);
  });
});

describe("relatorioConcluidas — outras perguntas", () => {
  const { base, nomes } = ensaio({ comparar: "original" });

  it("incluir em andamento: o par aberto entra como parcial", () => {
    const t = porChave(relatorioConcluidas(base, params({ andamento: "1" }), nomes, HOJE, CAL).linhas);
    expect(t.d).toMatchObject({ pares: 2, parciais: 1, orcadoMin: 300, realizadoMin: 300 });
    expect(t.d.desvioPct).toBeCloseTo(0, 5);
    expect(t.d.atraso.n).toBe(1);
  });

  it("P7 por disciplina", () => {
    const t = porChave(relatorioConcluidas(base, params({ agrupar: "disciplina" }), nomes, HOJE, CAL).linhas);
    expect(t.est).toMatchObject({ orcadoMin: 720, planejadoMin: 840, realizadoMin: 780 });
    expect(t.est.desvioPct).toBeCloseTo(8.3333, 3);
  });

  it("P12: horas da disciplina por projeto, só onde a disciplina está toda concluída", () => {
    const t = porChave(relatorioConcluidas(base, params({ agrupar: "disciplina" }), nomes, HOJE, CAL).linhas);
    expect(t.est.disciplinaProjeto?.horas).toEqual({ media: 420, mediana: 420, n: 1 });
    expect(porChave(relatorioConcluidas(base, params({ agrupar: "fase" }), nomes, HOJE, CAL).linhas).bs.disciplinaProjeto).toBeNull();
  });

  it("P8: por tipo de empreendimento e por faixa de área", () => {
    const tipo = porChave(relatorioConcluidas(base, params({ agrupar: "tipoEmpreendimento", tarefa: "m" }), nomes, HOJE, CAL).linhas);
    expect(tipo.res.horas.media).toBe(360);
    expect(tipo.com.horas.media).toBe(300);
    const faixa = porChave(relatorioConcluidas(base, params({ agrupar: "faixaArea", tarefa: "m" }), nomes, HOJE, CAL).linhas);
    expect(faixa["150-500"].hm2.media).toBeCloseTo(0.03, 6);
  });

  it("P11: média da tarefa por mês de conclusão", () => {
    const t = porChave(relatorioConcluidas(base, params({ tarefa: "m" }), nomes, HOJE, CAL).linhas);
    expect(t.m.porPeriodo).toEqual({ "2031-10": { media: 330, mediana: 330, n: 2 } });
  });

  it("P13: cada profissional na mesma tarefa", () => {
    const t = porChave(relatorioConcluidas(base, params({ agrupar: "pessoa", tarefa: "m" }), nomes, HOJE, CAL).linhas);
    expect(t.ana.horas).toEqual({ media: 240, mediana: 240, n: 1 });
    expect(t.beto.horas).toEqual({ media: 210, mediana: 210, n: 2 });
  });

  it("filtro vazio", () => {
    const r = relatorioConcluidas(base, lerParametros({ de: "2030-01-01", ate: "2030-01-31", criterio: "concluidas" }, HOJE), nomes, HOJE, CAL);
    expect(r.linhas).toEqual([]);
  });

  it("sem permissão de datas: mesmos pares, sem atraso nem duração, detalhe sem datas", () => {
    const e = ensaio({ comparar: "original", alcance: { ...TODOS, datas: false } });
    const p = params({ agrupar: "disciplina" });
    const t = porChave(relatorioConcluidas(e.base, params(), e.nomes, HOJE, CAL).linhas);
    expect(t.m.pares).toBe(2);
    expect(t.m.atraso.n).toBe(0);
    expect(porChave(relatorioConcluidas(e.base, p, e.nomes, HOJE, CAL).linhas).est.disciplinaProjeto?.duracao.n).toBe(0);
    const d = detalheConcluidas(e.base, params(), e.nomes, HOJE, CAL, "m");
    expect(d.length).toBe(2);
    expect(d.every((x) => x.data === null && x.fimReal === null && x.fimBase === null && x.atrasoDias === null)).toBe(true);
  });
});

describe("paresDeDisciplina — duração em dias úteis (P12)", () => {
  const entrada = entradaDoEnsaio("original");
  const datas = (fim: string) =>
    entrada.linhas.map((l) =>
      l.id === "l6" ? { ...l, inicioReal: "2026-10-07", fimReal: "2026-10-30" } : l.id === "l7" ? { ...l, inicioReal: "2026-11-10", fimReal: fim } : l,
    );
  // O período vai até 10 anos: cada caso usa o ano do término que quer pôr dentro dele.
  const ano = lerParametros({ de: "2026-01-01", ate: "2026-12-31", criterio: "concluidas" }, "2026-12-01");
  const anoAbsurdo = lerParametros({ de: "9026-01-01", ate: "9026-12-31", criterio: "concluidas" }, "2026-12-01");
  const { nomes } = ensaio();

  it("do primeiro início real ao último término real, sem fins de semana e feriados", () => {
    const base = montarFatos({ ...entrada, linhas: datas("2026-11-19") }, TODOS, "socio");
    const cal = criarCalendario({ feriados: ["2026-10-12", "2026-11-02"] });
    const p2 = paresDeDisciplina(base, ano, nomes, "2026-12-01", cal).find((x) => x.projetoId === "p2");
    expect(p2?.duracaoDias).toBe(30);
    expect(p2?.realizadoMin).toBe(420);
  });

  it("fimReal absurdo vira nulo", () => {
    const base = montarFatos({ ...entrada, linhas: datas("9026-01-01") }, TODOS, "socio");
    const p2 = paresDeDisciplina(base, anoAbsurdo, nomes, "2026-12-01", CAL).find((x) => x.projetoId === "p2");
    expect(p2).toBeDefined();
    expect(p2?.duracaoDias).toBeNull();
    // Término 7 mil anos depois da linha de base: digitação errada, não atraso.
    // (antes: 2.554.553 dias). Fica o atraso das outras linhas da disciplina.
    expect(Math.abs(p2?.atrasoDias ?? 0)).toBeLessThanOrEqual(3653);
  });
});

describe("relatorioConcluidas — par com linhas em duas fases", () => {
  it("com filtro de fase, o par aparece na fase do filtro, nunca na outra", () => {
    const { base, nomes } = ensaio({ comparar: "original" });
    const t = porChave(relatorioConcluidas(base, params({ agrupar: "fase", fase: "ex" }), nomes, HOJE, CAL).linhas);
    expect(Object.keys(t)).toEqual(["ex"]);
    expect(t.ex.realizadoMin).toBe(360);
  });

  it("o grupo não depende da ordem em que as linhas chegam do banco", () => {
    const { base, nomes } = ensaio({ comparar: "original" });
    const invertida = { ...base, linhas: new Map([...base.linhas.entries()].reverse()) };
    const a = relatorioConcluidas(base, params({ agrupar: "fase" }), nomes, HOJE, CAL).linhas.map((l) => [l.chave, l.realizadoMin]);
    const b = relatorioConcluidas(invertida, params({ agrupar: "fase" }), nomes, HOJE, CAL).linhas.map((l) => [l.chave, l.realizadoMin]);
    expect(b).toEqual(a);
  });
});
