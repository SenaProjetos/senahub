import { describe, expect, it } from "vitest";
import {
  planejarDatasDosCards,
  type DisciplinaDoCard,
  type EtapaDoCard,
  type LinhaComDatas,
} from "./sincronizar";

const nomes = new Map([
  ["u1", "Fulano 03"],
  ["u2", "Beltrano"],
]);
const siglas = new Map([
  ["bs", "BS"],
  ["ex", "EX"],
  ["ap", "AP"],
]);

const linha = (
  id: string,
  parentId: string | null,
  disciplinaId: string | null,
  etapaId: string | null,
  inicio: string,
  fim: string,
  pessoas: string[] = [],
): LinhaComDatas => ({ id, parentId, disciplinaId, etapaId, inicio, fim, pessoas });

const etapa = (
  id: string,
  etapaId: string,
  sigla: string,
  status: EtapaDoCard["status"] = "aguardando",
  inicio: string | null = null,
  prazo: string | null = null,
): EtapaDoCard => ({ id, etapaId, sigla, status, inicio, prazo });

const disc = (
  id: string,
  nome: string,
  etapas: EtapaDoCard[],
  extra: Partial<DisciplinaDoCard> = {},
): DisciplinaDoCard => ({
  id,
  nome,
  status: "aguardando",
  prazo: null,
  responsaveis: [],
  etapas,
  ...extra,
});

const plano = (
  linhas: LinhaComDatas[],
  disciplinas: DisciplinaDoCard[],
  prazoPlanejado: string | null = null,
) =>
  planejarDatasDosCards({
    linhas,
    disciplinas,
    prazoPlanejado,
    nomeDaPessoa: nomes,
    siglaDaFase: siglas,
  });

describe("planejarDatasDosCards", () => {
  it("menor início e maior término por disciplina + fase efetivas", () => {
    // F(BS) › E(ele) › [M1 27/11–01/12, M2 02/12–05/12]; as tarefas herdam disciplina e fase
    const linhas = [
      linha("F", null, null, "bs", "2026-11-27", "2026-12-05"),
      linha("E", "F", "ele", null, "2026-11-27", "2026-12-05"),
      linha("M1", "E", null, null, "2026-11-27", "2026-12-01"),
      linha("M2", "E", null, null, "2026-12-02", "2026-12-05"),
    ];
    const p = plano(linhas, [disc("ele", "Elétrico", [etapa("ele-bs", "bs", "BS")])]);
    expect(p.mudancas).toContainEqual(
      expect.objectContaining({
        alvo: "etapa",
        id: "ele-bs",
        disciplinaId: "ele",
        rotulo: "Elétrico · BS",
        antes: { inicio: null, prazo: null },
        depois: { inicio: "2026-11-27", prazo: "2026-12-05" },
      }),
    );
    expect(p.mudancas).toHaveLength(1);
  });

  it("caso do print: Elétrico e Incêndio, BS e EX cada um com a sua data", () => {
    const linhas = [
      linha("a", null, "ele", "bs", "2026-11-27", "2026-12-04"),
      linha("b", null, "ele", "ex", "2026-12-09", "2026-12-16"),
      linha("c", null, "inc", "bs", "2026-11-27", "2026-12-01"),
      linha("d", null, "inc", "ex", "2026-12-02", "2026-12-04"),
    ];
    const p = plano(linhas, [
      disc("ele", "Elétrico", [etapa("ele-bs", "bs", "BS"), etapa("ele-ex", "ex", "EX")]),
      disc("inc", "Incêndio", [etapa("inc-bs", "bs", "BS"), etapa("inc-ex", "ex", "EX")]),
    ]);
    const por = Object.fromEntries(p.mudancas.map((m) => [m.id, m.depois]));
    expect(por["ele-bs"]).toEqual({ inicio: "2026-11-27", prazo: "2026-12-04" });
    expect(por["ele-ex"]).toEqual({ inicio: "2026-12-09", prazo: "2026-12-16" });
    expect(por["inc-bs"]).toEqual({ inicio: "2026-11-27", prazo: "2026-12-01" });
    expect(por["inc-ex"]).toEqual({ inicio: "2026-12-02", prazo: "2026-12-04" });
    // ordenadas pelo rótulo
    expect(p.mudancas.map((m) => m.rotulo)).toEqual([
      "Elétrico · BS",
      "Elétrico · EX",
      "Incêndio · BS",
      "Incêndio · EX",
    ]);
  });

  it("não gera mudança quando o card já está igual", () => {
    const linhas = [linha("a", null, "ele", "bs", "2026-11-27", "2026-12-04")];
    const p = plano(linhas, [
      disc("ele", "Elétrico", [etapa("ele-bs", "bs", "BS", "em_andamento", "2026-11-27", "2026-12-04")]),
    ]);
    expect(p.mudancas).toEqual([]);
    expect(p.avisos).toEqual([]);
  });

  it("etapa em_revisao, entregue ou aprovado não muda e não vira fase_sem_linha", () => {
    for (const status of ["em_revisao", "entregue", "aprovado"] as const) {
      // com linha: não muda
      const comLinha = plano(
        [linha("a", null, "ele", "bs", "2026-11-27", "2026-12-04")],
        [disc("ele", "Elétrico", [etapa("ele-bs", "bs", "BS", status, "2026-01-01", "2026-01-31")])],
      );
      expect(comLinha.mudancas).toEqual([]);
      // sem linha: não avisa
      const semLinha = plano(
        [linha("x", null, "ele", "ex", "2026-11-27", "2026-12-04")],
        [disc("ele", "Elétrico", [etapa("ele-bs", "bs", "BS", status), etapa("ele-ex", "ex", "EX", status)])],
      );
      expect(semLinha.avisos.filter((a) => a.tipo === "fase_sem_linha")).toEqual([]);
    }
  });

  it("disciplina sem etapa recebe só o prazo (maior término)", () => {
    const linhas = [
      linha("a", null, "est", null, "2026-11-27", "2026-12-01"),
      linha("b", null, "est", "bs", "2026-12-02", "2026-12-10"),
    ];
    const p = plano(linhas, [disc("est", "Estrutural", [], { prazo: "2026-12-01" })]);
    expect(p.mudancas).toEqual([
      {
        alvo: "disciplina",
        id: "est",
        disciplinaId: "est",
        rotulo: "Estrutural",
        antes: { prazo: "2026-12-01" },
        depois: { prazo: "2026-12-10" },
      },
    ]);
    // sem etapas: nenhum aviso de fase
    expect(p.avisos).toEqual([]);
  });

  it("disciplina sem etapa com prazo já igual não muda", () => {
    const p = plano(
      [linha("a", null, "est", null, "2026-11-27", "2026-12-10")],
      [disc("est", "Estrutural", [], { prazo: "2026-12-10" })],
    );
    expect(p.mudancas).toEqual([]);
  });

  it("disciplina sem etapa com status entregue não muda", () => {
    for (const status of ["em_revisao", "entregue", "aprovado"] as const) {
      const p = plano(
        [linha("a", null, "est", null, "2026-11-27", "2026-12-10")],
        [disc("est", "Estrutural", [], { status, prazo: "2026-12-01" })],
      );
      expect(p.mudancas).toEqual([]);
    }
  });

  it("linhas sem disciplina efetiva ou de disciplina fora da lista são ignoradas", () => {
    const p = plano(
      [
        linha("a", null, null, "bs", "2026-11-27", "2026-12-04", ["u1"]),
        linha("b", null, "outra", "bs", "2026-11-27", "2026-12-04", ["u1"]),
      ],
      [disc("ele", "Elétrico", [etapa("ele-bs", "bs", "BS")])],
    );
    expect(p.mudancas).toEqual([]);
    expect(p.avisos).toEqual([
      { tipo: "fase_sem_linha", texto: "Elétrico · BS: sem linha na EAP, continua com a data do card." },
    ]);
  });

  it("responsavel_diferente só para pessoa da EAP fora do card; perfil (sem userId) não conta", () => {
    const linhas = [
      linha("a", null, "ele", "bs", "2026-11-27", "2026-12-04", ["u1", "u2"]),
      linha("b", null, "ele", "bs", "2026-11-28", "2026-12-04", ["u1"]), // u1 de novo: conta uma vez
      linha("c", null, "ele", "bs", "2026-11-28", "2026-12-04", []), // só perfil: sem userId
    ];
    const p = plano(linhas, [
      disc("ele", "Elétrico", [etapa("ele-bs", "bs", "BS", "aguardando", "2026-11-27", "2026-12-04")], {
        responsaveis: ["u2"],
      }),
    ]);
    expect(p.avisos).toEqual([
      { tipo: "responsavel_diferente", texto: "Elétrico: Fulano 03 está na EAP e não é responsável no card." },
    ]);
  });

  it("fase_fora_do_card, linha_sem_fase (uma por disciplina), fase_sem_linha", () => {
    const linhas = [
      linha("a", null, "ele", "ap", "2026-11-20", "2026-11-25"), // fase que o card não tem
      linha("b", null, "ele", "ap", "2026-11-21", "2026-11-26"), // mesmo par: um aviso só
      linha("c", null, "ele", null, "2026-11-27", "2026-12-04"), // sem fase
      linha("d", null, "ele", null, "2026-11-27", "2026-12-04"), // sem fase: um aviso só
      linha("e", null, "ele", "bs", "2026-11-27", "2026-12-04"),
    ];
    const p = plano(linhas, [
      disc("ele", "Elétrico", [
        etapa("ele-bs", "bs", "BS", "aguardando", "2026-11-27", "2026-12-04"),
        etapa("ele-ex", "ex", "EX"),
      ]),
    ]);
    expect(p.mudancas).toEqual([]);
    expect(p.avisos).toEqual(
      expect.arrayContaining([
        { tipo: "fase_fora_do_card", texto: "Elétrico: a EAP tem a fase AP, que o card não tem." },
        { tipo: "linha_sem_fase", texto: "Elétrico: há linha na EAP sem fase." },
        { tipo: "fase_sem_linha", texto: "Elétrico · EX: sem linha na EAP, continua com a data do card." },
      ]),
    );
    expect(p.avisos).toHaveLength(3);
  });

  it("linha resumo sem fase (raiz `disc` do formato por modelos) não vira linha_sem_fase; folha sem fase sim", () => {
    const linhas = [
      linha("root", null, "ele", null, "2026-11-27", "2026-12-16"), // resumo da disciplina: as fases estão nas filhas
      linha("bs", "root", null, "bs", "2026-11-27", "2026-12-04"),
      linha("ex", "root", null, "ex", "2026-12-09", "2026-12-16"),
    ];
    const card = disc("ele", "Elétrico", [
      etapa("ele-bs", "bs", "BS", "aguardando", "2026-11-27", "2026-12-04"),
      etapa("ele-ex", "ex", "EX", "aguardando", "2026-12-09", "2026-12-16"),
    ]);
    expect(plano(linhas, [card])).toEqual({ mudancas: [], avisos: [] });

    const comFolhaSemFase = [...linhas, linha("solta", "root", null, null, "2026-12-01", "2026-12-02")];
    expect(plano(comFolhaSemFase, [card]).avisos).toEqual([
      { tipo: "linha_sem_fase", texto: "Elétrico: há linha na EAP sem fase." },
    ]);
  });

  it("passa_prazo_projeto com datas dd/mm/aaaa; sem prazoPlanejado não avisa", () => {
    const linhas = [linha("a", null, "ele", "ex", "2026-12-09", "2026-12-20")];
    const disciplinas = [disc("ele", "Elétrico", [etapa("ele-ex", "ex", "EX")])];
    const com = plano(linhas, disciplinas, "2026-12-16");
    expect(com.avisos).toEqual([
      {
        tipo: "passa_prazo_projeto",
        texto: "Elétrico · EX: termina em 20/12/2026, depois do prazo planejado do projeto (16/12/2026).",
      },
    ]);
    expect(plano(linhas, disciplinas, null).avisos).toEqual([]);
    // no limite, não passa
    expect(plano(linhas, disciplinas, "2026-12-20").avisos).toEqual([]);
  });

  it("passa_prazo_projeto também vale para o prazo da disciplina sem etapa", () => {
    const p = plano(
      [linha("a", null, "est", null, "2026-12-01", "2026-12-20")],
      [disc("est", "Estrutural", [])],
      "2026-12-16",
    );
    expect(p.avisos).toEqual([
      {
        tipo: "passa_prazo_projeto",
        texto: "Estrutural: termina em 20/12/2026, depois do prazo planejado do projeto (16/12/2026).",
      },
    ]);
  });

  it("avisos saem ordenados e de forma determinística", () => {
    const linhas = [
      linha("a", null, "inc", "bs", "2026-11-27", "2026-12-04", ["u1"]),
      linha("b", null, "ele", "bs", "2026-11-27", "2026-12-04", ["u1"]),
    ];
    const p = plano(linhas, [
      disc("inc", "Incêndio", [etapa("inc-bs", "bs", "BS", "aguardando", "2026-11-27", "2026-12-04")]),
      disc("ele", "Elétrico", [etapa("ele-bs", "bs", "BS", "aguardando", "2026-11-27", "2026-12-04")]),
    ]);
    expect(p.avisos.map((a) => a.texto)).toEqual([
      "Elétrico: Fulano 03 está na EAP e não é responsável no card.",
      "Incêndio: Fulano 03 está na EAP e não é responsável no card.",
    ]);
  });
});
