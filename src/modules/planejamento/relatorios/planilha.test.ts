import { describe, expect, it } from "vitest";
import { criarCalendario } from "@/lib/calendario-trabalho";
import { nomesParaDTO, type RelatorioDaTela } from "./dto";
import { ensaio, PERIODO, TODOS } from "./fixtures";
import { relatorioConcluidas } from "./motor-concluidas";
import { relatorioHoras } from "./motor-horas";
import { lerParametros, type ParametrosRelatorio } from "./parametros";
import { planilhaDosDados } from "./planilha";
import type { Alcance } from "./tipos";

const HOJE = "2031-11-30";
const params = (extra: Record<string, string | string[]> = {}) => lerParametros({ ...PERIODO, ...extra }, HOJE);

function dados(p: ParametrosRelatorio, alcance: Alcance = TODOS): RelatorioDaTela {
  const { base, nomes } = ensaio({ comparar: "original", alcance });
  return {
    alcance,
    horas: relatorioHoras(base, p, nomes),
    concluidas: relatorioConcluidas(base, p, nomes, HOJE, criarCalendario()),
    painel: null,
    nomes: nomesParaDTO(nomes, base),
  };
}

describe("planilhaDosDados — critério horas", () => {
  const p = params({ visao: "tabela" });
  const pl = planilhaDosDados(dados(p), p);

  it("cabeçalho igual à tabela, com um período por coluna", () => {
    expect(pl.cabecalho).toEqual(["Tarefa", "Projetos", "Realizado (h)", "% do total", "Custo (R$)", "Sem custo (h)", "out/2031", "nov/2031"]);
  });

  it("horas com 2 casas, reais do custo, linhas fixas no fim e total", () => {
    expect(pl.linhas[0]).toEqual(["MODELAGEM SUPERESTRUTURA", 2, 11, 52.38, 480, 0, 11, null]);
    const rotulos = pl.linhas.map((l) => l[0]);
    expect(rotulos.slice(-3)).toEqual(["Fora do dicionário (GEN)", "Horas sem tarefa", "Total"]);
    expect(pl.linhas.at(-2)?.[2]).toBe(2.5);
    expect(pl.linhas.at(-1)?.slice(0, 4)).toEqual(["Total", null, 21, 100]);
  });

  it("linha de filtros no topo", () => {
    expect(pl.titulo).toContain("01/10/2031 a 30/11/2031");
    expect(pl.titulo).toContain("Critério: horas trabalhadas no período");
    expect(pl.titulo).toContain("Agrupar por: Tarefa");
  });

  it("filtro de projeto aparece pelo nome", () => {
    const q = params({ projeto: "p1" });
    expect(planilhaDosDados(dados(q), q).titulo).toContain("Projeto: P1 · Projeto 1");
  });

  it("sem permissão de custo, sem colunas de reais", () => {
    const sem = { ...TODOS, custo: false };
    const x = planilhaDosDados(dados(p, sem), p);
    expect(x.cabecalho).not.toContain("Custo (R$)");
    expect(x.cabecalho).not.toContain("Sem custo (h)");
  });

  it("vazio: uma linha dizendo", () => {
    const q = lerParametros({ de: "2030-01-01", ate: "2030-01-31" }, HOJE);
    expect(planilhaDosDados(dados(q), q).linhas).toEqual([["Nenhuma hora no filtro"]]);
  });
});

describe("planilhaDosDados — critério concluídas", () => {
  const p = params({ visao: "tabela", criterio: "concluidas", comparar: "original" });
  const pl = planilhaDosDados(dados(p), p);

  it("colunas da comparação e a linha de base no topo", () => {
    expect(pl.cabecalho.slice(0, 7)).toEqual(["Tarefa", "Projetos", "Orçado (h)", "Planejado (h)", "Realizado (h)", "Desvio (h)", "Desvio (%)"]);
    expect(pl.titulo).toContain("Comparar com: linha de base original (BL-00)");
  });

  it("modelagem com os números da tela", () => {
    const m = pl.linhas.find((l) => l[0] === "MODELAGEM SUPERESTRUTURA");
    expect(m?.slice(0, 7)).toEqual(["MODELAGEM SUPERESTRUTURA", 2, 11, 12, 11, 0, 0]);
  });
});
