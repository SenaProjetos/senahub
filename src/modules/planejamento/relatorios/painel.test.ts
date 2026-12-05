import { describe, expect, it } from "vitest";
import { criarCalendario } from "@/lib/calendario-trabalho";
import { ensaio, PERIODO, TODOS } from "./fixtures";
import { montarPainel } from "./painel";
import { lerParametros } from "./parametros";

const HOJE = "2031-11-30";
const CAL = criarCalendario();
const params = (extra: Record<string, string | string[]> = {}) => lerParametros({ ...PERIODO, ...extra }, HOJE);

describe("montarPainel", () => {
  const { base, nomes } = ensaio({ comparar: "original" });
  const r = montarPainel(base, params(), nomes, HOJE, CAL);

  it("cartões: horas pelo critério horas, orçado e desvio pelo critério concluídas", () => {
    expect(r.kpis.realizadoMin).toBe(1260);
    expect(r.kpis.semTarefaPct).toBeCloseTo(11.9048, 3);
    expect(r.kpis.orcadoMin).toBe(720);
    expect(r.kpis.desvioPct).toBeCloseTo(8.3333, 3);
    expect(r.kpis.custoCent).not.toBeNull();
    expect(r.kpis.estimado).toBe(true);
  });

  it("distribuição por disciplina (padrão), com 'Sem disciplina'", () => {
    expect(r.distribuicao.dimensao).toBe("disciplina");
    expect(r.distribuicao.itens.map((i) => [i.chave, i.valor])).toEqual([
      ["est", 1200],
      ["__sem", 60],
    ]);
  });

  it("distribuição por tarefa inclui GEN e sem tarefa para fechar o total", () => {
    const t = montarPainel(base, params({ a_rosca: "tarefa" }), nomes, HOJE, CAL);
    expect(t.distribuicao.itens.reduce((s, i) => s + i.valor, 0)).toBe(1260);
  });

  it("tarefas que mais consomem e orçado × realizado por disciplina", () => {
    expect(r.top.itens[0]).toMatchObject({ chave: "m", valor: 660 });
    expect(r.comparacao.itens).toEqual([{ chave: "est", rotulo: "Estrutura", valor: 720, valor2: 780 }]);
  });

  it("série da tarefa: a que mais consome por padrão, média por mês de conclusão", () => {
    expect(r.serie.tarefa).toEqual({ id: "m", rotulo: "MODELAGEM SUPERESTRUTURA" });
    expect(r.serie.pontos).toEqual([{ periodo: "2031-10", rotulo: "out/2031", media: 330, mediana: 330, n: 2 }]);
    expect(montarPainel(base, params({ serie: "d" }), nomes, HOJE, CAL).serie.tarefa?.id).toBe("d");
  });

  it("sem custo: cartão nulo", () => {
    const e = ensaio({ alcance: { ...TODOS, custo: false } });
    expect(montarPainel(e.base, params(), e.nomes, HOJE, CAL).kpis.custoCent).toBeNull();
  });

  it("filtro vazio: zeros e nulos, nunca NaN", () => {
    const v = montarPainel(base, lerParametros({ de: "2030-01-01", ate: "2030-01-31" }, HOJE), nomes, HOJE, CAL);
    expect(v.kpis.realizadoMin).toBe(0);
    expect(v.kpis.orcadoMin).toBeNull();
    expect(v.serie.tarefa).toBeNull();
    expect(JSON.stringify(v)).not.toMatch(/NaN/);
  });
});
