import { describe, expect, it } from "vitest";
import { lerParametros } from "./parametros";
import { relatorioHoras, detalheHoras, type LinhaHoras } from "./motor-horas";
import { ensaio, PERIODO } from "./fixtures";
import { DIMENSOES_DO_ITEM, type Alcance, type Dimensao } from "./tipos";

// Números do anexo A do plano, feitos à mão.
const HOJE = "2031-12-15";
const params = (extra: Record<string, string | string[]> = {}) => lerParametros({ ...PERIODO, ...extra }, HOJE);
const porChave = (linhas: LinhaHoras[]) => Object.fromEntries(linhas.map((l) => [l.chave, l]));
const minutosPorRotulo = (linhas: LinhaHoras[]) => Object.fromEntries(linhas.map((l) => [l.rotulo, l.minutos]));

describe("relatorioHoras — agrupar por tarefa (P1)", () => {
  const { base, nomes } = ensaio();
  const r = relatorioHoras(base, params(), nomes);
  const t = porChave(r.linhas);

  it("variantes somam na mãe; GEN e sem tarefa ficam fora das linhas", () => {
    expect(r.linhas.map((l) => [l.chave, l.minutos])).toEqual([
      ["m", 660],
      ["d", 300],
      ["r", 90],
    ]);
    expect(r.gen?.minutos).toBe(60);
    expect(r.semTarefa.minutos).toBe(150);
    expect(r.semTarefa.porMotivo).toEqual({ sem_card: 30, card_manual: 0, linha_sem_codigo: 60, reuniao: 60 });
    expect(r.totalMin).toBe(1260);
  });

  it("percentuais e número de projetos", () => {
    expect(r.semTarefa.pct).toBeCloseTo(11.9048, 3);
    expect(t.m.pct).toBeCloseTo(52.381, 3);
    expect(t.m.projetos).toBe(2);
    expect(t.r.projetos).toBe(1);
    expect(t.m.rotulo).toBe("MODELAGEM SUPERESTRUTURA");
  });

  it("custo: real no mês fechado, estimado no aberto, sem custo à parte", () => {
    expect(t.m).toMatchObject({ custoCent: 48000, estimado: false, minSemCusto: 0 });
    expect(t.d).toMatchObject({ custoCent: 15000, estimado: true, minSemCusto: 120 });
    expect(t.r).toMatchObject({ custoCent: 6000, estimado: true });
    expect(r.gen).toMatchObject({ custoCent: 4000, estimado: true });
  });

  it("por mês", () => {
    expect(r.periodos).toEqual(["2031-10", "2031-11"]);
    expect(t.m.porPeriodo).toEqual({ "2031-10": 660 });
    expect(t.d.porPeriodo).toEqual({ "2031-11": 300 });
  });
});

describe("relatorioHoras — outras dimensões", () => {
  const { base, nomes } = ensaio();

  it("P3: por fase, com 'Sem fase' para fechar o total", () => {
    const r = relatorioHoras(base, params({ agrupar: "fase" }), nomes);
    expect(minutosPorRotulo(r.linhas)).toEqual({ "Básico": 660, Executivo: 510, "Sem fase": 90 });
    expect(r.gen).toBeNull();
    expect(r.semTarefa.minutos).toBe(150);
  });

  it("por projeto e por pessoa", () => {
    expect(minutosPorRotulo(relatorioHoras(base, params({ agrupar: "projeto" }), nomes).linhas)).toEqual({ "P1 · Projeto 1": 780, "P2 · Projeto 2": 480 });
    expect(minutosPorRotulo(relatorioHoras(base, params({ agrupar: "pessoa" }), nomes).linhas)).toEqual({ Ana: 510, Beto: 570, Caio: 180 });
  });

  it("agrupar pessoa com so_eu: a própria linha e 'Outras pessoas'", () => {
    const soEu: Alcance = { projetos: "escopo", pessoas: "so_eu", custo: false, datas: true };
    const e = ensaio({ alcance: soEu, viewerId: "caio" });
    const r = relatorioHoras(e.base, params({ agrupar: "pessoa" }), e.nomes);
    expect(minutosPorRotulo(r.linhas)).toEqual({ Caio: 180, "Outras pessoas": 1080 });
    // "Outras pessoas" fica sempre por último, mesmo com mais horas que a própria linha.
    expect(r.linhas.map((l) => l.rotulo)).toEqual(["Caio", "Outras pessoas"]);
    expect(r.linhas.every((l) => l.custoCent === null)).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/ana|beto|Ana|Beto/);
  });

  it("P4: Estrutura por fase", () => {
    const r = relatorioHoras(base, params({ agrupar: "fase", disciplina: "est" }), nomes);
    expect(minutosPorRotulo(r.linhas)).toEqual({ "Básico": 660, Executivo: 510, "Sem fase": 30 });
    expect(r.totalMin).toBe(1200);
  });

  it("P5: Estrutura, Executivo, P1 — tarefas que compõem o número", () => {
    const r = relatorioHoras(base, params({ disciplina: "est", fase: "ex", projeto: "p1" }), nomes);
    expect(r.linhas.map((l) => [l.chave, l.minutos])).toEqual([
      ["d", 180],
      ["m", 120],
      ["r", 90],
    ]);
    expect(r.gen?.minutos).toBe(60);
    expect(r.semTarefa.minutos).toBe(60);
    expect(r.totalMin).toBe(510);
  });

  it("P6: uma tarefa por fase", () => {
    const r = relatorioHoras(base, params({ tarefa: "d", agrupar: "fase" }), nomes);
    expect(minutosPorRotulo(r.linhas)).toEqual({ Executivo: 180, "Básico": 120 });
  });

  it("P9: % de Revisão e Correção por disciplina", () => {
    const r = relatorioHoras(base, params({ agrupar: "disciplina" }), nomes);
    const d = porChave(r.linhas);
    expect(d.est.minutos).toBe(1200);
    expect(d.est.minRevCor).toBe(90);
    expect(d.est.pctRevCor).toBeCloseTo(7.5, 5);
    expect(d.__sem).toMatchObject({ rotulo: "Sem disciplina", minutos: 60 });
  });

  it("sistema e tipo de atividade são dimensões do item", () => {
    const sis = relatorioHoras(base, params({ agrupar: "sistema" }), nomes);
    expect(minutosPorRotulo(sis.linhas)).toEqual({ Superestrutura: 960, "Sem sistema": 90 });
    const tip = relatorioHoras(base, params({ agrupar: "tipoAtividade" }), nomes);
    expect(minutosPorRotulo(tip.linhas)).toEqual({ Modelagem: 660, "Documentação": 300, "Revisão": 90 });
  });

  it("faixa de área: projeto sem área vai para 'Sem área'", () => {
    const r = relatorioHoras(base, params({ agrupar: "faixaArea" }), nomes);
    expect(minutosPorRotulo(r.linhas)).toEqual({ "150–500 m²": 780, "Sem área": 480 });
  });

  it("total fecha com o ponto em todo agrupamento", () => {
    const todas: Dimensao[] = ["tarefa", "disciplina", "fase", "projeto", "cliente", "tipoEmpreendimento", "sistema", "tipoAtividade", "pessoa", "faixaArea"];
    for (const agrupar of todas) {
      const r = relatorioHoras(base, params({ agrupar }), nomes);
      const extra = DIMENSOES_DO_ITEM.includes(agrupar) ? (r.gen?.minutos ?? 0) + r.semTarefa.minutos : 0;
      expect(r.linhas.reduce((s, l) => s + l.minutos, 0) + extra, agrupar).toBe(1260);
    }
  });

  it("ordem por custo", () => {
    const r = relatorioHoras(base, params({ ordem: "custo" }), nomes);
    expect(r.linhas.map((l) => l.chave)).toEqual(["m", "d", "r"]);
  });

  it("filtro vazio: nada, sem NaN", () => {
    const r = relatorioHoras(base, lerParametros({ de: "2030-01-01", ate: "2030-01-31" }, HOJE), nomes);
    expect(r.totalMin).toBe(0);
    expect(r.linhas).toEqual([]);
    expect(r.gen).toBeNull();
    expect(r.semTarefa.pct).toBeNull();
    expect(JSON.stringify(r)).not.toMatch(/NaN/);
  });
});

describe("detalheHoras", () => {
  const { base, nomes } = ensaio();

  it("as linhas que compõem a tarefa", () => {
    const d = detalheHoras(base, params(), nomes, "m");
    expect(d.map((x) => [x.projetoId, x.linhaId, x.minutos])).toEqual([
      ["p2", "l6", 300],
      ["p1", "l1", 240],
      ["p1", "l2", 120],
    ]);
  });

  it("as horas sem tarefa, por motivo", () => {
    const d = detalheHoras(base, params(), nomes, "__sem_tarefa");
    expect(d.map((x) => [x.rotulo, x.minutos])).toEqual([
      ["L5 · Linha sem classificação", 60],
      ["Reunião do projeto", 60],
      ["Sem card escolhido", 30],
    ]);
  });
});
