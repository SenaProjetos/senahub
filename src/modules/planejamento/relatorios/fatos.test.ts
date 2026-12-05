import { describe, expect, it } from "vitest";
import { ID_GEN } from "@/modules/planejamento/dicionario/regras";
import { montarFatos, type EntradaFatos } from "./fatos";
import { tabelaDeCustoHora } from "./custo-hora";
import type { Alcance } from "./tipos";

const TODOS: Alcance = { projetos: "todos", pessoas: "todas", custo: true, datas: true };
const SO_EU: Alcance = { projetos: "escopo", pessoas: "so_eu", custo: false, datas: true };

const at = (iso: string) => new Date(iso);

function entrada(): EntradaFatos {
  return {
    sessoes: [
      // L1 (item variante V da mãe M), 2031-10-05 10:00–14:00 em SP
      { userId: "ana", projetoId: "p1", inicio: at("2031-10-05T13:00:00Z"), fim: at("2031-10-05T17:00:00Z"), tipoAlocacao: "projeto", disciplinaCatId: "est", eapTarefaId: "l1", temTarefa: true },
      // GEN
      { userId: "beto", projetoId: "p1", inicio: at("2031-11-04T13:00:00Z"), fim: at("2031-11-04T14:00:00Z"), tipoAlocacao: "projeto", disciplinaCatId: "est", eapTarefaId: "l4", temTarefa: true },
      // linha sem item
      { userId: "caio", projetoId: "p1", inicio: at("2031-11-05T13:00:00Z"), fim: at("2031-11-05T14:00:00Z"), tipoAlocacao: "projeto", disciplinaCatId: null, eapTarefaId: "l5", temTarefa: true },
      // sem card
      { userId: "ana", projetoId: "p1", inicio: at("2031-11-06T13:00:00Z"), fim: at("2031-11-06T13:30:00Z"), tipoAlocacao: "projeto", disciplinaCatId: "est", eapTarefaId: null, temTarefa: false },
      // card manual (tarefa sem linha)
      { userId: "beto", projetoId: "p1", inicio: at("2031-11-07T13:00:00Z"), fim: at("2031-11-07T14:00:00Z"), tipoAlocacao: "projeto", disciplinaCatId: "est", eapTarefaId: null, temTarefa: true },
      // reunião ligada ao projeto
      { userId: "ana", projetoId: "p1", inicio: at("2031-11-11T13:00:00Z"), fim: at("2031-11-11T14:00:00Z"), tipoAlocacao: "reuniao_externa", disciplinaCatId: null, eapTarefaId: null, temTarefa: false },
      // linha que virou agrupamento (tem filha)
      { userId: "beto", projetoId: "p1", inicio: at("2031-11-12T13:00:00Z"), fim: at("2031-11-12T14:00:00Z"), tipoAlocacao: "projeto", disciplinaCatId: "est", eapTarefaId: "lpai", temTarefa: true },
      // sessão das 23h de SP conta no dia em que começou
      { userId: "ana", projetoId: "p1", inicio: at("2031-10-06T02:30:00Z"), fim: at("2031-10-06T03:30:00Z"), tipoAlocacao: "projeto", disciplinaCatId: "est", eapTarefaId: "l1", temTarefa: true },
    ],
    linhas: [
      { id: "fase", parentId: null, projetoId: "p1", tipoEap: "fas", status: "nin", disciplinaCatId: "est", etapaId: "bs", itemId: null, inicioReal: null, fimReal: null, nome: "BÁSICO", codigoEap: null, planejadoMin: 0 },
      { id: "l1", parentId: "fase", projetoId: "p1", tipoEap: "atv", status: "con", disciplinaCatId: null, etapaId: null, itemId: "v", inicioReal: "2031-10-05", fimReal: "2031-10-20", nome: "MODELAGEM DE VIGAS", codigoEap: "ATV-1", planejadoMin: 240 },
      { id: "l4", parentId: "fase", projetoId: "p1", tipoEap: "atv", status: "and", disciplinaCatId: null, etapaId: "ex", itemId: ID_GEN, inicioReal: null, fimReal: null, nome: "LIVRE", codigoEap: "ATV-4", planejadoMin: 0 },
      { id: "l5", parentId: null, projetoId: "p1", tipoEap: "atv", status: "and", disciplinaCatId: "est", etapaId: "ex", itemId: null, inicioReal: null, fimReal: null, nome: "ANTIGA", codigoEap: "ATV-5", planejadoMin: 0 },
      { id: "lpai", parentId: null, projetoId: "p1", tipoEap: "atv", status: "and", disciplinaCatId: "est", etapaId: "ex", itemId: "d", inicioReal: null, fimReal: null, nome: "VIROU GRUPO", codigoEap: "ATV-6", planejadoMin: 0 },
      { id: "lfilha", parentId: "lpai", projetoId: "p1", tipoEap: "atv", status: "and", disciplinaCatId: null, etapaId: null, itemId: "d", inicioReal: null, fimReal: null, nome: "FILHA", codigoEap: "ATV-7", planejadoMin: 0 },
    ],
    itens: new Map([
      ["m", { maeId: null, sistemaId: "sup", tipoSigla: "MOD", disciplinaCatId: "est" }],
      ["v", { maeId: "m", sistemaId: "sup", tipoSigla: "MOD", disciplinaCatId: "est" }],
      ["d", { maeId: null, sistemaId: "sup", tipoSigla: "DOC", disciplinaCatId: "est" }],
      [ID_GEN, { maeId: null, sistemaId: null, tipoSigla: null, disciplinaCatId: null }],
    ]),
    base: new Map([["l1", { orcadoMin: 180, fim: "2031-10-15" }]]),
    projetos: [{ id: "p1", codigo: "P1", nome: "Projeto 1", clienteId: "c1", tipoEmpreendimentoId: "res", areaM2: 200, situacao: "em_andamento", temBase: true }],
    custo: tabelaDeCustoHora([{ userId: "ana", ano: 2031, mes: 10, minutos: 240, custoCent: 20000 }], [{ ano: 2031, mes: 10 }]),
    agora: at("2031-12-01T12:00:00Z"),
  };
}

describe("montarFatos", () => {
  const base = montarFatos(entrada(), TODOS, "ana");
  const motivos = base.fatos.map((f) => f.semTarefa);

  it("um fato por sessão, com o motivo de não ter tarefa", () => {
    expect(motivos).toEqual([null, null, "linha_sem_codigo", "sem_card", "card_manual", "reuniao", "linha_sem_codigo", null]);
  });

  it("dia de São Paulo do início e minutos da sessão", () => {
    expect(base.fatos[0]).toMatchObject({ dia: "2031-10-05", minutos: 240, linhaId: "l1", pessoaId: "ana" });
    expect(base.fatos[7].dia).toBe("2031-10-05");
  });

  it("disciplina da sessão; sem ela, a efetiva da linha", () => {
    expect(base.fatos[0].disciplinaId).toBe("est");
    expect(base.fatos[2].disciplinaId).toBe("est"); // l5 tem disciplina própria
    expect(base.fatos[5].disciplinaId).toBeNull(); // reunião sem disciplina
  });

  it("variante aponta para a mãe; GEN e sem item não têm tarefa", () => {
    expect(base.linhas.get("l1")).toMatchObject({ itemId: "v", tarefaChave: "m", ehGen: false, tipoSigla: "MOD", sistemaId: "sup" });
    expect(base.linhas.get("l4")).toMatchObject({ tarefaChave: null, ehGen: true });
    expect(base.linhas.get("l5")).toMatchObject({ tarefaChave: null, ehGen: false });
    expect(base.linhas.get("lpai")).toMatchObject({ tarefaChave: null });
  });

  it("fase e disciplina efetivas herdadas do agrupamento; agrupamentos não viram linha", () => {
    expect(base.linhas.get("l1")).toMatchObject({ faseId: "bs", disciplinaId: "est" });
    expect(base.linhas.get("l4")).toMatchObject({ faseId: "ex" });
    expect(base.linhas.has("fase")).toBe(false);
  });

  it("hora apontada numa linha de agrupamento leva a fase dele (não cai em Sem fase)", () => {
    const e = entrada();
    e.sessoes.push({ userId: "ana", projetoId: "p1", inicio: at("2031-11-13T13:00:00Z"), fim: at("2031-11-13T14:00:00Z"), tipoAlocacao: "projeto", disciplinaCatId: "est", eapTarefaId: "fase", temTarefa: true });
    const b = montarFatos(e, TODOS, "ana");
    expect(b.fatos.at(-1)).toMatchObject({ linhaId: null, faseId: "bs" });
    expect(b.fatos[0].faseId).toBe("bs"); // l1 herda do agrupamento
    expect(b.fatos[4].faseId).toBeNull(); // card manual: sem linha
  });

  it("linha de base, planejado e conclusão", () => {
    expect(base.linhas.get("l1")).toMatchObject({ orcadoMin: 180, fimBase: "2031-10-15", planejadoMin: 240, concluida: true, fimReal: "2031-10-20" });
    expect(base.linhas.get("l4")).toMatchObject({ orcadoMin: null, fimBase: null, concluida: false });
  });

  it("custo: mês fechado real, mês aberto estimado, sem rateio sem custo", () => {
    expect(base.fatos[0]).toMatchObject({ custoCent: 20000, estimado: false, semCusto: false });
    expect(base.fatos[3]).toMatchObject({ custoCent: 2500, estimado: true, semCusto: false });
    expect(base.fatos[1]).toMatchObject({ custoCent: null, semCusto: true });
  });

  it("montarFatos anonimiza: só as próprias horas guardam a pessoa", () => {
    const so = montarFatos(entrada(), SO_EU, "caio");
    expect(so.fatos.map((f) => f.pessoaId)).toEqual([null, null, "caio", null, null, null, null, null]);
    expect(JSON.stringify(so.fatos)).not.toMatch(/ana|beto/);
  });

  it("sem permissão de custo: nenhum valor em reais e ninguém marcado sem custo", () => {
    const so = montarFatos(entrada(), SO_EU, "caio");
    expect(so.fatos.every((f) => f.custoCent === null && !f.semCusto && !f.estimado)).toBe(true);
  });

  it("projetos e alcance vão para a base", () => {
    expect(base.projetos.get("p1")?.areaM2).toBe(200);
    expect(base.alcance).toBe(TODOS);
    expect(base.viewerId).toBe("ana");
  });
});
