import { describe, expect, it } from "vitest";
import { compararEfetivo, criterioEfetivo, lerParametros, mudancaDeVisao, paraBusca, saidasDoVazio } from "./parametros";
import { parametrosSchema } from "./parametros-schema";

const HOJE = "2026-12-04";

/** Lê uma query string como a página recebe `searchParams` (chave repetida = array). */
function busca(qs: string): Record<string, string | string[]> {
  const sp = new URLSearchParams(qs);
  const r: Record<string, string | string[]> = {};
  for (const k of new Set(sp.keys())) {
    const v = sp.getAll(k);
    r[k] = v.length > 1 ? v : v[0];
  }
  return r;
}

describe("lerParametros", () => {
  it("sem nada no endereço: últimos 12 meses, por mês, agrupado por tarefa", () => {
    const p = lerParametros({}, HOJE);
    expect(p.de).toBe("2026-01-01");
    expect(p.ate).toBe("2026-12-04");
    expect(p.unidade).toBe("mes");
    expect(p.agrupar).toBe("tarefa");
    expect(p.visao).toBe("painel");
    expect(p.top).toBe(10);
    expect(p.ordem).toBe("horas");
    expect(p.criterio).toBe("horas");
    expect(p.comparar).toBeNull();
    expect(p.incluirAndamento).toBe(false);
    expect(p.filtros.projeto).toEqual([]);
  });

  it("valores inválidos caem no padrão", () => {
    const p = lerParametros({ top: "999", unidade: "dia", agrupar: "x", de: "31/12/2026", visao: "graficos", ordem: "z" }, HOJE);
    expect(p.top).toBe(10);
    expect(p.unidade).toBe("mes");
    expect(p.agrupar).toBe("tarefa");
    expect(p.de).toBe("2026-01-01");
    expect(p.visao).toBe("painel");
    expect(p.ordem).toBe("horas");
  });

  it("data inexistente cai no padrão", () => {
    expect(lerParametros({ ate: "2026-02-31" }, HOJE).ate).toBe(HOJE);
  });

  it("mês 13, mês 0 e dia 32 caem no padrão, sem lançar", () => {
    expect(lerParametros({ de: "2026-13-01" }, HOJE).de).toBe("2026-01-01");
    expect(lerParametros({ de: "2026-00-10" }, HOJE).de).toBe("2026-01-01");
    expect(lerParametros({ ate: "2026-12-32" }, HOJE).ate).toBe(HOJE);
  });

  it("período de mais de 10 anos: o início sobe para 10 anos antes do fim", () => {
    const p = lerParametros({ de: "0202-01-01", ate: "2026-11-30", unidade: "semana" }, HOJE);
    expect(p.de).toBe("2016-12-01");
    expect(p.ate).toBe("2026-11-30");
  });

  it("de depois de ate: troca os dois", () => {
    const p = lerParametros({ de: "2026-11-30", ate: "2026-10-01" }, HOJE);
    expect([p.de, p.ate]).toEqual(["2026-10-01", "2026-11-30"]);
  });

  it("filtro com um valor só vira lista", () => {
    expect(lerParametros({ projeto: "p1" }, HOJE).filtros.projeto).toEqual(["p1"]);
  });

  it("incluirAndamento só com '1'", () => {
    expect(lerParametros({ andamento: "1" }, HOJE).incluirAndamento).toBe(true);
    expect(lerParametros({ andamento: "sim" }, HOJE).incluirAndamento).toBe(false);
  });
});

describe("paraBusca", () => {
  it("o padrão não ocupa o endereço", () => {
    expect(paraBusca(lerParametros({}, HOJE), HOJE)).toBe("");
  });

  it("ida e volta com filtros múltiplos e gráficos", () => {
    const p = lerParametros(
      {
        visao: "tabela",
        de: "2026-10-01",
        ate: "2026-11-30",
        unidade: "trimestre",
        agrupar: "fase",
        criterio: "concluidas",
        comparar: "atual",
        andamento: "1",
        top: "5",
        ordem: "atraso",
        projeto: ["p1", "p2"],
        disciplina: "d1",
        g_rosca: "barras",
      },
      HOJE,
    );
    expect(lerParametros(busca(paraBusca(p, HOJE)), HOJE)).toEqual(p);
  });
});

describe("efetivos", () => {
  it("comparar: ranking usa a atual, as outras visões a BL-00, explícito vence", () => {
    expect(compararEfetivo(lerParametros({ visao: "ranking" }, HOJE))).toBe("atual");
    expect(compararEfetivo(lerParametros({ visao: "tabela" }, HOJE))).toBe("original");
    expect(compararEfetivo(lerParametros({ visao: "tabela", comparar: "atual" }, HOJE))).toBe("atual");
  });

  it("ranking é sempre por tarefas concluídas", () => {
    expect(criterioEfetivo(lerParametros({ visao: "ranking", criterio: "horas" }, HOJE))).toBe("concluidas");
    expect(criterioEfetivo(lerParametros({ visao: "tabela", criterio: "concluidas" }, HOJE))).toBe("concluidas");
  });
});

describe("agrupamento por cartão e tarefa da série (Painel)", () => {
  it("a_<cartão> guarda a dimensão; valor inválido some", () => {
    const p = lerParametros({ a_rosca: "fase", a_top: "x", serie: "item1" }, HOJE);
    expect(p.agrupamentos).toEqual({ rosca: "fase" });
    expect(p.serie).toBe("item1");
    expect(lerParametros({}, HOJE)).toMatchObject({ agrupamentos: {}, serie: null });
  });

  it("ida e volta pelo endereço", () => {
    const p = lerParametros({ a_rosca: "pessoa", serie: "m" }, HOJE);
    expect(lerParametros(busca(paraBusca(p, HOJE)), HOJE)).toEqual(p);
  });

  it("visão salva antiga (sem os campos novos) ainda valida", () => {
    const antigo: Partial<ReturnType<typeof lerParametros>> = { ...lerParametros({}, HOJE) };
    delete antigo.agrupamentos;
    delete antigo.serie;
    expect(parametrosSchema.parse(antigo)).toMatchObject({ agrupamentos: {}, serie: null });
  });
});

describe("parametrosSchema — dias", () => {
  const base = lerParametros({}, HOJE);
  it("recusa dia inexistente, início depois do fim e período acima de 10 anos", () => {
    expect(parametrosSchema.safeParse({ ...base, de: "2026-13-45" }).success).toBe(false);
    expect(parametrosSchema.safeParse({ ...base, de: "2026-12-01", ate: "2026-11-01" }).success).toBe(false);
    expect(parametrosSchema.safeParse({ ...base, de: "0202-01-01" }).success).toBe(false);
    expect(parametrosSchema.safeParse(base).success).toBe(true);
  });
});

describe("mudancaDeVisao", () => {
  it("entrar no Ranking agrupa por tarefa e ordena por atraso", () => {
    expect(mudancaDeVisao(lerParametros({}, HOJE), "ranking")).toEqual({ visao: "ranking", agrupar: "tarefa", ordem: "atraso" });
  });

  it("sair do Ranking no critério de horas volta a ordem para horas (atraso e desvio não existem nele)", () => {
    const ranking = lerParametros({ visao: "ranking", ordem: "atraso" }, HOJE);
    expect(mudancaDeVisao(ranking, "tabela")).toEqual({ visao: "tabela", ordem: "horas" });
    expect(mudancaDeVisao({ ...ranking, ordem: "desvio" }, "painel")).toEqual({ visao: "painel", ordem: "horas" });
  });

  it("no critério de concluídas, ou com ordem de horas/custo, a ordem fica", () => {
    expect(mudancaDeVisao(lerParametros({ visao: "ranking", ordem: "atraso", criterio: "concluidas" }, HOJE), "tabela")).toEqual({ visao: "tabela" });
    expect(mudancaDeVisao(lerParametros({ visao: "ranking", ordem: "custo" }, HOJE), "tabela")).toEqual({ visao: "tabela" });
  });
});

describe("saidasDoVazio — o que a tela vazia oferece", () => {
  it("período: recua 12 meses no início, sem passar de 10 anos", () => {
    const p = lerParametros({ de: "2026-01-01", ate: "2026-11-30" }, HOJE);
    expect(saidasDoVazio(p, "horas")).toEqual([{ id: "ampliar", rotulo: "Ampliar o período", mudanca: { de: "2025-01-01" } }]);
    const noLimite = lerParametros({ de: "2016-12-01", ate: "2026-11-30" }, HOJE);
    expect(saidasDoVazio(noLimite, "horas")).toEqual([]);
    const quase = lerParametros({ de: "2017-06-01", ate: "2026-11-30" }, HOJE);
    expect(saidasDoVazio(quase, "horas")[0].mudanca).toEqual({ de: "2016-12-01" });
  });

  it("filtros: limpa todos de uma vez, só quando há algum", () => {
    const p = lerParametros({ de: "2016-12-01", ate: "2026-11-30", fase: "ex", pessoa: "u1" }, HOJE);
    const [limpar] = saidasDoVazio(p, "horas");
    expect(limpar.id).toBe("limpar");
    expect(Object.values(limpar.mudanca.filtros ?? {}).every((v) => v.length === 0)).toBe(true);
  });

  it("concluídas sem as em andamento: oferece incluí-las", () => {
    const p = lerParametros({ de: "2016-12-01", ate: "2026-11-30" }, HOJE);
    expect(saidasDoVazio(p, "concluidas")).toEqual([{ id: "andamento", rotulo: "Incluir em andamento", mudanca: { incluirAndamento: true } }]);
    expect(saidasDoVazio({ ...p, incluirAndamento: true }, "concluidas")).toEqual([]);
  });
});

describe("parametrosSchema — tamanho dos registros", () => {
  it("recusa mais de 12 chaves em graficos ou agrupamentos", () => {
    const base = lerParametros({}, HOJE);
    const muitos = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`c${i}`, "barras"]));
    expect(parametrosSchema.safeParse({ ...base, graficos: muitos }).success).toBe(false);
    const muitosA = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`c${i}`, "tarefa"]));
    expect(parametrosSchema.safeParse({ ...base, agrupamentos: muitosA }).success).toBe(false);
    expect(parametrosSchema.safeParse(base).success).toBe(true);
  });

  it("lerParametros guarda no máximo 12 chaves de gráfico vindas do endereço", () => {
    const busca = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`g_c${i}`, "barras"]));
    expect(Object.keys(lerParametros(busca, HOJE).graficos).length).toBe(12);
  });
});
