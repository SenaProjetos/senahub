import { describe, expect, it } from "vitest";
import { criarCalendario } from "@/lib/calendario-trabalho";
import {
  MOTIVO_CARD_MUDOU,
  MOTIVO_ESCOLHA_VAZIA,
  MOTIVO_JA_GERADA,
  agrupamentosDeFase,
  avisoDaFase,
  chaveDaEscolha,
  coberturaDaEap,
  fimDaLinhaUnica,
  motivoParaNaoGerar,
  opcoesDosCards,
  planejarEapPelasFases,
  resumoDaEscolha,
  type DisciplinaParaGerar,
  type FaseDoCard,
  type LinhaDaEap,
} from "./pelas-fases";

const cal = criarCalendario();

const fase = (etapaId: string, ordemFase: number, inicio: string | null, prazo: string | null): FaseDoCard => ({
  etapaId,
  sigla: etapaId,
  nomeFase: etapaId === "BS" ? "Projeto Básico" : "Projeto Executivo",
  ordemFase,
  inicio,
  prazo,
});

const ele: DisciplinaParaGerar = {
  disciplinaId: "ele",
  nome: "Elétrico",
  ordem: 0,
  prazo: null,
  fases: [fase("BS", 1, "2026-11-27", "2026-12-04"), fase("EX", 2, "2026-12-09", "2026-12-16")],
};
const inc: DisciplinaParaGerar = {
  disciplinaId: "inc",
  nome: "Incêndio",
  ordem: 1,
  prazo: null,
  fases: [fase("BS", 1, "2026-11-27", "2026-12-01"), fase("EX", 2, "2026-12-02", "2026-12-04")],
};

const base = { agrupamentos: [], ancora: "2026-11-27", prazoProjeto: null, cal } as const;

describe("planejarEapPelasFases", () => {
  it("caso do print: 2 agrupamentos e 4 linhas com duração e restrição do card", () => {
    const r = planejarEapPelasFases({
      ...base,
      disciplinas: [ele, inc],
      escolhas: [
        { disciplinaId: "ele", etapaId: "BS" },
        { disciplinaId: "ele", etapaId: "EX" },
        { disciplinaId: "inc", etapaId: "BS" },
        { disciplinaId: "inc", etapaId: "EX" },
      ],
    });
    expect(r.filter((l) => l.tipoEap === "fas").map((l) => l.etapaId)).toEqual(["BS", "EX"]);
    expect(r.filter((l) => l.tipoEap === "fas")[0]).toMatchObject({ chave: "fas:BS", nome: "Projeto Básico", pai: null, disciplinaId: null });
    expect(r.filter((l) => l.tipoEap === "atv")).toHaveLength(4);
    expect(r.find((l) => l.chave === "atv:ele:BS")).toMatchObject({
      pai: { chave: "fas:BS" },
      duracaoDias: 6,
      restricaoInicio: "2026-11-27",
      disciplinaId: "ele",
      etapaId: "BS",
      tipoEap: "atv",
    });
    expect(r.find((l) => l.chave === "atv:ele:EX")).toMatchObject({ duracaoDias: 6, restricaoInicio: "2026-12-09", pai: { chave: "fas:EX" } });
    expect(r.find((l) => l.chave === "atv:inc:BS")).toMatchObject({ duracaoDias: 3, restricaoInicio: "2026-11-27" });
    expect(r.find((l) => l.chave === "atv:inc:EX")).toMatchObject({ duracaoDias: 3, restricaoInicio: "2026-12-02" });
  });

  it("ordena: grupo da fase seguido das suas linhas por ordem da disciplina, fases por ordemFase", () => {
    const r = planejarEapPelasFases({
      ...base,
      // disciplinas invertidas de propósito
      disciplinas: [inc, ele],
      escolhas: [
        { disciplinaId: "inc", etapaId: "EX" },
        { disciplinaId: "ele", etapaId: "EX" },
        { disciplinaId: "inc", etapaId: "BS" },
        { disciplinaId: "ele", etapaId: "BS" },
      ],
    });
    expect(r.map((l) => l.chave)).toEqual([
      "fas:BS",
      "atv:ele:BS",
      "atv:inc:BS",
      "fas:EX",
      "atv:ele:EX",
      "atv:inc:EX",
    ]);
  });

  it("reaproveita agrupamento existente da fase", () => {
    const r = planejarEapPelasFases({
      ...base,
      agrupamentos: [{ id: "g1", etapaId: "BS" }],
      disciplinas: [ele],
      escolhas: [
        { disciplinaId: "ele", etapaId: "BS" },
        { disciplinaId: "ele", etapaId: "EX" },
      ],
    });
    expect(r.find((l) => l.chave === "fas:BS")).toBeUndefined();
    expect(r.find((l) => l.chave === "fas:EX")).toBeDefined();
    expect(r.find((l) => l.chave === "atv:ele:BS")?.pai).toEqual({ idExistente: "g1" });
    expect(r.find((l) => l.chave === "atv:ele:EX")?.pai).toEqual({ chave: "fas:EX" });
  });

  it("fase sem prazo dura 1; sem início não tem restrição; prazo antes do início dura 1", () => {
    const d: DisciplinaParaGerar = {
      disciplinaId: "d",
      nome: "D",
      ordem: 0,
      prazo: null,
      fases: [fase("BS", 1, "2026-11-30", null), fase("EX", 2, null, "2026-12-10"), fase("AP", 3, "2026-12-10", "2026-12-01")],
    };
    const r = planejarEapPelasFases({
      ...base,
      disciplinas: [d],
      escolhas: [
        { disciplinaId: "d", etapaId: "BS" },
        { disciplinaId: "d", etapaId: "EX" },
        { disciplinaId: "d", etapaId: "AP" },
      ],
    });
    expect(r.find((l) => l.chave === "atv:d:BS")).toMatchObject({ duracaoDias: 1, restricaoInicio: "2026-11-30" });
    expect(r.find((l) => l.chave === "atv:d:EX")).toMatchObject({ duracaoDias: 1, restricaoInicio: null });
    expect(r.find((l) => l.chave === "atv:d:AP")).toMatchObject({ duracaoDias: 1, restricaoInicio: "2026-12-10" });
  });

  it("disciplina sem fase vira linha única na raiz, depois das fases", () => {
    const sem: DisciplinaParaGerar = { disciplinaId: "sem", nome: "Topografia", ordem: 0, prazo: "2026-12-04", fases: [] };
    const r = planejarEapPelasFases({
      ...base,
      disciplinas: [sem, ele],
      escolhas: [
        { disciplinaId: "sem", etapaId: null },
        { disciplinaId: "ele", etapaId: "BS" },
      ],
    });
    expect(r.map((l) => l.chave)).toEqual(["fas:BS", "atv:ele:BS", "atv:sem:unica"]);
    expect(r[2]).toMatchObject({
      pai: null,
      tipoEap: "atv",
      nome: "Topografia",
      disciplinaId: "sem",
      etapaId: null,
      restricaoInicio: null,
      duracaoDias: 6,
    });
  });

  it("linha única sem prazo usa o do projeto, senão âncora + 14 dias corridos", () => {
    const sem: DisciplinaParaGerar = { disciplinaId: "sem", nome: "Topografia", ordem: 0, prazo: null, fases: [] };
    const escolhas = [{ disciplinaId: "sem", etapaId: null }];
    const comProjeto = planejarEapPelasFases({ ...base, disciplinas: [sem], escolhas, prazoProjeto: "2026-12-04" });
    expect(comProjeto[0].duracaoDias).toBe(6);
    // 27/11 + 14 = 11/12: 27, 30, 1, 2, 3, 4, 7, 8, 9, 10, 11
    const semNada = planejarEapPelasFases({ ...base, disciplinas: [sem], escolhas });
    expect(semNada[0].duracaoDias).toBe(11);
  });

  it("ignora escolha cuja fase não é da disciplina e etapaId nulo em disciplina com fases", () => {
    const r = planejarEapPelasFases({
      ...base,
      disciplinas: [ele],
      escolhas: [
        { disciplinaId: "ele", etapaId: "ZZ" },
        { disciplinaId: "ele", etapaId: null },
        { disciplinaId: "outra", etapaId: "BS" },
      ],
    });
    expect(r).toEqual([]);
  });
});

describe("avisoDaFase", () => {
  const f = (inicio: string | null, prazo: string | null) => fase("BS", 1, inicio, prazo);

  it("sem as duas datas", () => {
    expect(avisoDaFase(f(null, "2026-12-04"), "2026-11-27", cal)).toBe("sem datas no card");
    expect(avisoDaFase(f("2026-12-01", null), "2026-11-27", cal)).toBe("sem datas no card");
  });
  it("início antes da âncora", () => {
    expect(avisoDaFase(f("2026-11-20", "2026-12-04"), "2026-11-27", cal)).toBe("começa 20/11 no card; o cronograma começa 27/11");
  });
  it("início em dia sem expediente (sábado)", () => {
    expect(avisoDaFase(f("2026-11-28", "2026-12-04"), "2026-11-27", cal)).toBe(
      "começa 28/11 no card, dia sem expediente: a linha começa no próximo dia útil",
    );
  });
  it("tudo certo", () => {
    expect(avisoDaFase(f("2026-11-30", "2026-12-04"), "2026-11-27", cal)).toBeNull();
  });
});

describe("fimDaLinhaUnica (regra P-36)", () => {
  it("prazo da disciplina depois da âncora vence", () => {
    expect(fimDaLinhaUnica("2026-12-10", "2026-11-27", "2027-01-01")).toBe("2026-12-10");
  });
  it("prazo vencido ou ausente cai no prazo do projeto", () => {
    expect(fimDaLinhaUnica("2026-11-20", "2026-11-27", "2027-01-01")).toBe("2027-01-01");
    expect(fimDaLinhaUnica(null, "2026-11-27", "2027-01-01")).toBe("2027-01-01");
  });
  it("sem nada aproveitável: âncora + 14 dias corridos", () => {
    expect(fimDaLinhaUnica(null, "2026-11-27", null)).toBe("2026-12-11");
    expect(fimDaLinhaUnica("2026-11-27", "2026-11-27", "2026-11-01")).toBe("2026-12-11");
    expect(fimDaLinhaUnica(null, "2026-12-25", null)).toBe("2027-01-08");
  });
});

const linha = (id: string, parentId: string | null, tipoEap: string, disciplinaId: string | null, etapaId: string | null): LinhaDaEap => ({
  id,
  parentId,
  tipoEap,
  disciplinaId,
  etapaId,
});
const hid: DisciplinaParaGerar = { disciplinaId: "hid", nome: "Hidráulico", ordem: 2, prazo: "2026-12-20", fases: [] };

describe("agrupamentosDeFase", () => {
  it("só raiz, fas, sem disciplina e com fase; o primeiro da fase vale", () => {
    const r = agrupamentosDeFase([
      linha("g1", null, "fas", null, "BS"),
      linha("g2", null, "fas", null, "BS"),
      linha("g3", "g1", "fas", null, "EX"),
      linha("g4", null, "fas", "ele", "EX"),
      linha("g5", null, "atv", null, "EX"),
      linha("g6", null, "fas", null, null),
    ]);
    expect(r).toEqual([{ id: "g1", etapaId: "BS" }]);
  });
});

describe("coberturaDaEap (árvore efetiva)", () => {
  it("linha dentro do agrupamento de fase cobre o par; tarefa dentro da disciplina herda", () => {
    const r = coberturaDaEap([
      linha("g", null, "fas", null, "BS"),
      linha("e", "g", "atv", "ele", null),
      linha("d", null, "atv", "inc", null),
      linha("t", "d", "atv", null, "EX"),
    ]);
    expect([...r.pares].sort()).toEqual(["ele:BS", "inc:EX"]);
    expect([...r.disciplinas].sort()).toEqual(["ele", "inc"]);
  });
});

describe("opcoesDosCards", () => {
  it("lista só as fases sem linha, marca o agrupamento existente, linha única só sem linha nenhuma", () => {
    const r = opcoesDosCards({
      disciplinas: [inc, ele, hid, { ...hid, disciplinaId: "est", nome: "Estrutural", ordem: 3 }],
      linhas: [linha("g", null, "fas", null, "BS"), linha("e", "g", "atv", "ele", null), linha("x", null, "atv", "est", null)],
      ancora: "2026-11-27",
      cal,
    });
    expect(r.map((o) => o.disciplinaId)).toEqual(["ele", "inc", "hid"]);
    expect(r[0].fases.map((f) => [f.etapaId, f.agrupamentoExiste])).toEqual([["EX", false]]);
    expect(r[1].fases.map((f) => [f.etapaId, f.agrupamentoExiste])).toEqual([
      ["BS", true],
      ["EX", false],
    ]);
    expect(r[2]).toMatchObject({ linhaUnica: true, fases: [] });
  });
  it("aviso da fase vem de avisoDaFase; disciplina com tudo gerado fica fora", () => {
    const semData = { ...ele, fases: [fase("BS", 1, null, null)] };
    const r = opcoesDosCards({ disciplinas: [semData], linhas: [], ancora: "2026-11-27", cal });
    expect(r[0].fases[0].aviso).toBe("sem datas no card");
    expect(opcoesDosCards({ disciplinas: [semData], linhas: [linha("a", null, "atv", "ele", "BS")], ancora: "2026-11-27", cal })).toEqual([]);
  });
});

describe("motivoParaNaoGerar", () => {
  const discs = [ele, hid];
  it("vazio, par já gerado, linha única já gerada", () => {
    expect(motivoParaNaoGerar([], discs, [])).toBe(MOTIVO_ESCOLHA_VAZIA);
    expect(motivoParaNaoGerar([{ disciplinaId: "ele", etapaId: "BS" }], discs, [])).toBeNull();
    const geradas = [linha("g", null, "fas", null, "BS"), linha("e", "g", "atv", "ele", null)];
    expect(motivoParaNaoGerar([{ disciplinaId: "ele", etapaId: "BS" }], discs, geradas)).toBe(MOTIVO_JA_GERADA);
    expect(motivoParaNaoGerar([{ disciplinaId: "ele", etapaId: "EX" }], discs, geradas)).toBeNull();
    expect(motivoParaNaoGerar([{ disciplinaId: "hid", etapaId: null }], discs, [linha("h", null, "atv", "hid", null)])).toBe(MOTIVO_JA_GERADA);
  });
  it("fase que saiu do card, disciplina que ganhou fase ou sumiu", () => {
    expect(motivoParaNaoGerar([{ disciplinaId: "ele", etapaId: "AP" }], discs, [])).toBe(MOTIVO_CARD_MUDOU);
    expect(motivoParaNaoGerar([{ disciplinaId: "ele", etapaId: null }], discs, [])).toBe(MOTIVO_CARD_MUDOU);
    expect(motivoParaNaoGerar([{ disciplinaId: "zzz", etapaId: "BS" }], discs, [])).toBe(MOTIVO_CARD_MUDOU);
  });
});

describe("resumoDaEscolha", () => {
  it("conta cada agrupamento novo uma vez e as linhas marcadas", () => {
    const opcoes = opcoesDosCards({ disciplinas: [ele, inc, hid], linhas: [], ancora: "2026-11-27", cal });
    const tudo = resumoDaEscolha(opcoes, () => true);
    expect(tudo).toMatchObject({ agrupamentos: 2, linhas: 5 });
    expect(tudo.escolhas).toContainEqual({ disciplinaId: "hid", etapaId: null });
    const semEx = resumoDaEscolha(opcoes, (k) => !k.endsWith("|EX") && k !== chaveDaEscolha("hid", null));
    expect(semEx).toMatchObject({ agrupamentos: 1, linhas: 2 });
  });
  it("fase cujo agrupamento já existe não conta agrupamento", () => {
    const opcoes = opcoesDosCards({ disciplinas: [inc], linhas: [linha("g", null, "fas", null, "BS")], ancora: "2026-11-27", cal });
    expect(resumoDaEscolha(opcoes, (k) => k.endsWith("|BS"))).toMatchObject({ agrupamentos: 0, linhas: 1 });
  });
});
