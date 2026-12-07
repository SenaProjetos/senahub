import { describe, expect, it } from "vitest";
import { criarCalendario } from "@/lib/calendario-trabalho";
import {
  atividadesSemHora,
  capacidadeHorasNoDia,
  capacidadePorSemana,
  detectarSobrecargas,
  detectarSobrecargasPorDia,
  diasEntre,
  distribuirHoras,
  ehEtapaDeTerceiro,
  escolherPrincipal,
  herdarResponsaveis,
  horasDaLinha,
  linhaAceitaAtribuicao,
  linhaAceitaHoras,
  linhaGeraCard,
  parcelasDaAlocacaoDigitada,
  parcelasDasLinhas,
  parcelasDePerfis,
  parcelasDiariasDasLinhas,
  pessoasSemHoras,
  regraDoRecursoExterno,
  tituloDoCard,
  somarCarga,
  trabalhaNoDia,
  type LinhaCarga,
  type PessoaCapacidade,
} from "./recursos";

// Semana de 14/09/2026 (segunda) a 20/09; 21/09 começa a seguinte. 2026-W38 e W39.
const cal = criarCalendario();
const comFeriado = criarCalendario({ feriados: ["2026-09-16"] });

const gradeCheia = [1, 2, 3, 4, 5].map((d) => ({ diaSemana: d, ativo: true, horasDia: 8 }));
const pessoa = (userId: string, extra: Partial<PessoaCapacidade> = {}): PessoaCapacidade => ({
  userId,
  multiplicador: 1,
  grade: gradeCheia,
  ausencias: new Set(),
  ...extra,
});

describe("o que a linha aceita", () => {
  it("atividade e marco recebem gente; resumo e agrupador não", () => {
    expect(linhaAceitaAtribuicao({ tipoEap: "atv", ehResumo: false }).ok).toBe(true);
    expect(linhaAceitaAtribuicao({ tipoEap: "mrc", ehResumo: false }).ok).toBe(true);
    expect(linhaAceitaAtribuicao({ tipoEap: "disc", ehResumo: false }).ok).toBe(false);
  });

  it("atividade que ganhou filhos virou resumo e deixa de receber — contaria as horas duas vezes", () => {
    expect(linhaAceitaAtribuicao({ tipoEap: "atv", ehResumo: true }).ok).toBe(false);
  });

  it("marco recebe gente mas não hora — não há dia para espalhar", () => {
    expect(linhaAceitaHoras({ tipoEap: "mrc", ehResumo: false, duracaoDias: 0 })).toBe(false);
    expect(linhaAceitaHoras({ tipoEap: "atv", ehResumo: false, duracaoDias: 0 })).toBe(false);
    expect(linhaAceitaHoras({ tipoEap: "atv", ehResumo: false, duracaoDias: 0.5 })).toBe(true);
  });
});

describe('etapa de terceiro — o recurso "Externo" (decisão #1)', () => {
  it('a linha com o recurso "Externo" é de terceiro, mesmo tendo gente da casa junto', () => {
    expect(ehEtapaDeTerceiro([{ papel: "ext" }])).toBe(true);
    expect(ehEtapaDeTerceiro([{ papel: "coo" }, { papel: "ext" }])).toBe(true);
  });

  it("linha só com gente da casa não é de terceiro", () => {
    expect(ehEtapaDeTerceiro([{ papel: "pro" }, { papel: "rev" }])).toBe(false);
  });

  it("linha SEM ninguém não é de terceiro — é linha da casa que ninguém escalou ainda", () => {
    expect(ehEtapaDeTerceiro([])).toBe(false);
    expect(ehEtapaDeTerceiro(null)).toBe(false);
    expect(ehEtapaDeTerceiro(undefined)).toBe(false);
  });

  it('"Externo" não leva pessoa nem hora — os dois também são CHECK no banco', () => {
    expect(regraDoRecursoExterno({ papel: "ext", userId: null, horas: 0 }).ok).toBe(true);
    const comPessoa = regraDoRecursoExterno({ papel: "ext", userId: "u1", horas: 0 });
    expect(comPessoa.ok).toBe(false);
    expect(comPessoa.ok === false && comPessoa.motivo).toContain("fora da casa");
    const comHora = regraDoRecursoExterno({ papel: "ext", userId: null, horas: 8 });
    expect(comHora.ok).toBe(false);
    expect(comHora.ok === false && comHora.motivo).toContain("hora");
  });

  it("a regra só olha o Externo: pessoa com hora em qualquer outro papel passa", () => {
    expect(regraDoRecursoExterno({ papel: "pro", userId: "u1", horas: 40 }).ok).toBe(true);
    expect(regraDoRecursoExterno({ papel: "pro", userId: null, horas: 40 }).ok).toBe(true);
  });
});

describe('carga e principal com o recurso "Externo"', () => {
  const linha = (atribuicoes: LinhaCarga["atribuicoes"]): LinhaCarga => ({
    id: "l1",
    projetoId: "p1",
    tipoEap: "atv",
    ehResumo: false,
    duracaoDias: 5,
    status: "nin",
    inicio: "2026-09-14",
    fim: "2026-09-18",
    atribuicoes,
  });

  it('"Externo" não entra na demanda por perfil — não é vaga esperando projetista', () => {
    const l = linha([
      { id: "a1", userId: null, papel: "ext", horas: 0 },
      { id: "a2", userId: null, papel: "pro", horas: 40 },
    ]);
    expect(parcelasDePerfis([l], cal).map((x) => x.papel)).toEqual(["pro"]);
  });

  it('"Externo" não entra na carga de ninguém (não tem pessoa)', () => {
    expect(parcelasDasLinhas([linha([{ id: "a1", userId: null, papel: "ext", horas: 0 }])], cal)).toEqual([]);
  });

  it('"Externo" nunca é o principal, mesmo se um dado ruim lhe der pessoa', () => {
    expect(
      escolherPrincipal([
        { id: "a1", userId: "u1", papel: "ext", principal: false },
        { id: "a2", userId: "u2", papel: "rev", principal: false },
      ]),
    ).toBe("a2");
  });
});

describe("horasDaLinha — o que o motor pondera", () => {
  const atv = { tipoEap: "atv" as const, ehResumo: false, duracaoDias: 5, deTerceiro: false };

  it("soma as horas de todo mundo na linha", () => {
    expect(horasDaLinha(atv, [{ horas: 40 }, { horas: 4 }])).toBe(44);
  });

  it("interna sem ninguém, ou só com zero hora, é NÃO ESTIMADA (null)", () => {
    expect(horasDaLinha(atv, [])).toBeNull();
    expect(horasDaLinha(atv, [{ horas: 0 }])).toBeNull();
  });

  it("coordenador com zero hora ao lado de projetista com 40 não derruba a estimativa", () => {
    expect(horasDaLinha(atv, [{ horas: 40 }, { horas: 0 }])).toBe(40);
  });

  it("etapa de terceiro é sempre estimada — zero hora da casa é a resposta certa", () => {
    expect(horasDaLinha({ ...atv, deTerceiro: true }, [])).toBe(0);
  });

  it("marco e resumo devolvem undefined: o motor decide", () => {
    expect(horasDaLinha({ ...atv, tipoEap: "mrc", duracaoDias: 0 }, [{ horas: 3 }])).toBeUndefined();
    expect(horasDaLinha({ ...atv, ehResumo: true }, [{ horas: 3 }])).toBeUndefined();
  });
});

describe("atividadesSemHora — o aviso de aprovar separa a causa", () => {
  const l = (id: string, p: Partial<Parameters<typeof atividadesSemHora>[0][number]> = {}) => ({
    id,
    tipoEap: "atv" as const,
    ehResumo: false,
    deTerceiro: false,
    trabalhoHoras: null,
    atribuicoes: [] as unknown[],
    ...p,
  });
  it("sem ninguém × com gente sem hora; estimada, terceiro, marco e agrupamento fora", () => {
    expect(
      atividadesSemHora([
        l("vazia"),
        l("perfil0", { atribuicoes: [{}] }),
        l("ok", { atribuicoes: [{}], trabalhoHoras: 40 }),
        l("terceiro", { atribuicoes: [{}], deTerceiro: true }),
        l("marco", { tipoEap: "mrc" }),
        l("grupo", { ehResumo: true }),
      ]),
    ).toEqual({ semNinguem: ["vazia"], semHoras: ["perfil0"] });
  });
});

describe("pessoasSemHoras — o que o verificador acusa", () => {
  const atv = { tipoEap: "atv" as const, ehResumo: false, duracaoDias: 5, deTerceiro: false, status: "nin" as const };

  it("conta PESSOAS com zero hora; perfil sem hora é vaga, não conta", () => {
    expect(
      pessoasSemHoras(atv, [
        { userId: "maria", horas: 0 },
        { userId: "joao", horas: 8 },
        { userId: null, horas: 0 },
      ]),
    ).toBe(1);
  });

  it("terceiro, encerrada e marco não cobram hora", () => {
    const zero = [{ userId: "maria", horas: 0 }];
    expect(pessoasSemHoras({ ...atv, deTerceiro: true }, zero)).toBe(0);
    expect(pessoasSemHoras({ ...atv, status: "con" }, zero)).toBe(0);
    expect(pessoasSemHoras({ ...atv, tipoEap: "mrc", duracaoDias: 0 }, zero)).toBe(0);
  });
});

describe("escolherPrincipal", () => {
  const a = (id: string, userId: string | null, papel: "pro" | "rev" | "coo" | "mod" | "est", principal = false) => ({
    id,
    userId,
    papel,
    principal,
  });

  it("mantém o principal atual enquanto ele for pessoa", () => {
    expect(escolherPrincipal([a("1", "u1", "pro"), a("2", "u2", "rev", true)])).toBe("2");
  });

  it("estagiário executa: vem antes de quem revisa, mas depois do projetista", () => {
    expect(escolherPrincipal([a("1", "u1", "rev"), a("2", "u2", "est")])).toBe("2");
    expect(escolherPrincipal([a("1", "u1", "est"), a("2", "u2", "pro")])).toBe("2");
  });

  it("sem principal, quem executa vem antes de quem revisa ou coordena", () => {
    expect(escolherPrincipal([a("1", "u1", "rev"), a("2", "u2", "coo"), a("3", "u3", "mod")])).toBe("3");
  });

  it("empate de papel fica com o primeiro da lista", () => {
    expect(escolherPrincipal([a("1", "u1", "pro"), a("2", "u2", "pro")])).toBe("1");
  });

  it("perfil nunca é principal; só perfis = sem principal", () => {
    expect(escolherPrincipal([a("1", null, "pro"), a("2", "u2", "rev")])).toBe("2");
    expect(escolherPrincipal([a("1", null, "pro")])).toBeNull();
  });
});

describe("herdarResponsaveis (D22)", () => {
  const linha = (id: string, extra: Partial<Parameters<typeof herdarResponsaveis>[0][number]> = {}) => ({
    id,
    tipoEap: "atv" as const,
    ehResumo: false,
    disciplinaId: "ele",
    temAtribuicao: false,
    ...extra,
  });
  const resp = new Map([["ele", ["maria", "joao"]]]);

  it("os responsáveis da disciplina descem como Projetista, sem hora; o primeiro é o principal", () => {
    expect(herdarResponsaveis([linha("l1")], resp)).toEqual([
      { tarefaId: "l1", userId: "maria", papel: "pro", principal: true },
      { tarefaId: "l1", userId: "joao", papel: "pro", principal: false },
    ]);
  });

  it("linha que já tem QUALQUER atribuição não é tocada — nem para acrescentar", () => {
    expect(herdarResponsaveis([linha("l1", { temAtribuicao: true })], resp)).toEqual([]);
  });

  it("resumo, agrupador, linha sem disciplina e disciplina sem responsável ficam de fora", () => {
    expect(
      herdarResponsaveis(
        [
          linha("r", { ehResumo: true }),
          linha("d", { tipoEap: "disc" }),
          linha("s", { disciplinaId: null }),
          linha("x", { disciplinaId: "hid" }),
        ],
        resp,
      ),
    ).toEqual([]);
  });

  it("marco herda também — responsável sem hora", () => {
    expect(herdarResponsaveis([linha("m", { tipoEap: "mrc" })], resp)).toHaveLength(2);
  });

  it("responsável repetido na lista não duplica (o banco recusaria a transação inteira)", () => {
    expect(herdarResponsaveis([linha("l1")], new Map([["ele", ["maria", "maria"]]]))).toHaveLength(1);
  });
});

describe("linhaGeraCard (D24)", () => {
  const base = {
    tipoEap: "atv" as const,
    ehResumo: false,
    duracaoDias: 5,
    status: "nin" as const,
    deTerceiro: false,
    pessoas: ["maria"],
  };

  it("atividade da casa, com gente, em cronograma aprovado: vira card", () => {
    expect(linhaGeraCard(base, true)).toBe(true);
  });

  it("rascunho não gera card nenhum (D14)", () => {
    expect(linhaGeraCard(base, false)).toBe(false);
  });

  it("marco, resumo, terceiro e linha sem pessoa não geram card", () => {
    expect(linhaGeraCard({ ...base, tipoEap: "mrc", duracaoDias: 0 }, true)).toBe(false);
    expect(linhaGeraCard({ ...base, ehResumo: true }, true)).toBe(false);
    expect(linhaGeraCard({ ...base, deTerceiro: true }, true)).toBe(false);
    expect(linhaGeraCard({ ...base, pessoas: [] }, true)).toBe(false);
  });

  it("linha encerrada não nasce como card — cairia na primeira coluna como trabalho novo", () => {
    for (const status of ["con", "can", "arq"] as const) expect(linhaGeraCard({ ...base, status }, true)).toBe(false);
  });
});

describe("distribuirHoras", () => {
  it("espalha por igual nos dias úteis — 40 h em 5 dias são 8 h por dia", () => {
    const d = distribuirHoras("2026-09-14", "2026-09-18", 40, cal);
    expect([...d.values()]).toEqual([8, 8, 8, 8, 8]);
  });

  it("pula fim de semana e feriado do calendário", () => {
    const d = distribuirHoras("2026-09-14", "2026-09-21", 30, comFeriado);
    // Úteis: 14, 15, 17, 18, 21 (16 é feriado, 19/20 fim de semana).
    expect([...d.keys()]).toEqual(["2026-09-14", "2026-09-15", "2026-09-17", "2026-09-18", "2026-09-21"]);
    expect(d.get("2026-09-17")).toBe(6);
  });

  it("linha de meio dia (duração fracionada) cabe num dia só", () => {
    expect([...distribuirHoras("2026-09-14", "2026-09-14", 4, cal)]).toEqual([["2026-09-14", 4]]);
  });

  it("sem dia útil dentro dela, joga tudo no primeiro dia em vez de sumir com as horas", () => {
    expect([...distribuirHoras("2026-09-19", "2026-09-20", 6, cal)]).toEqual([["2026-09-19", 6]]);
  });

  it("zero, negativo ou datas invertidas não produzem carga", () => {
    expect(distribuirHoras("2026-09-14", "2026-09-18", 0, cal).size).toBe(0);
    expect(distribuirHoras("2026-09-14", "2026-09-18", -3, cal).size).toBe(0);
    expect(distribuirHoras("2026-09-18", "2026-09-14", 8, cal).size).toBe(0);
  });

  it("a soma espalhada devolve exatamente o total (sem hora perdida em dízima)", () => {
    const d = distribuirHoras("2026-09-14", "2026-09-16", 10, cal);
    expect([...d.values()].reduce((s, h) => s + h, 0)).toBeCloseTo(10, 10);
  });
});

describe("distribuirHoras com pausas (trechos)", () => {
  const trechos = [
    { inicio: "2026-09-14", fim: "2026-09-15" },
    { inicio: "2026-09-24", fim: "2026-09-28" },
  ];

  it("espalha só nos dias úteis dos trechos: dia de pausa fica sem hora", () => {
    const d = distribuirHoras("2026-09-14", "2026-09-28", 40, cal, trechos);
    expect([...d.keys()]).toEqual(["2026-09-14", "2026-09-15", "2026-09-24", "2026-09-25", "2026-09-28"]);
    expect([...d.values()]).toEqual([8, 8, 8, 8, 8]);
    expect(d.has("2026-09-21")).toBe(false);
  });

  it("as horas nunca somem, com ou sem trechos", () => {
    const soma = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
    expect(soma(distribuirHoras("2026-09-14", "2026-09-28", 40, cal, trechos))).toBeCloseTo(40);
    expect(soma(distribuirHoras("2026-09-14", "2026-09-28", 40, cal))).toBeCloseTo(40);
    // trechos só com dia não útil (sábado e domingo): tudo no início do 1º trecho
    const fds = distribuirHoras("2026-09-19", "2026-09-27", 6, cal, [{ inicio: "2026-09-19", fim: "2026-09-20" }, { inicio: "2026-09-26", fim: "2026-09-27" }]);
    expect([...fds]).toEqual([["2026-09-19", 6]]);
  });

  it("sem trechos (ausente, null ou vazio) mantém o comportamento por [inicio..fim]", () => {
    const base = [...distribuirHoras("2026-09-14", "2026-09-18", 40, cal)];
    expect([...distribuirHoras("2026-09-14", "2026-09-18", 40, cal, null)]).toEqual(base);
    expect([...distribuirHoras("2026-09-14", "2026-09-18", 40, cal, [])]).toEqual(base);
  });

  it("parcelasDiariasDasLinhas, parcelasDasLinhas e parcelasDePerfis respeitam os trechos", () => {
    const l: LinhaCarga = {
      id: "l1",
      projetoId: "p1",
      tipoEap: "atv",
      ehResumo: false,
      duracaoDias: 7,
      status: "nin",
      inicio: "2026-09-14",
      fim: "2026-09-28",
      trechos,
      atribuicoes: [
        { id: "a1", userId: "maria", papel: "pro", horas: 40 },
        { id: "a2", userId: null, papel: "pro", horas: 40 },
      ],
    };
    const dias = parcelasDiariasDasLinhas([l], cal).map((p) => p.dia);
    expect(dias).toEqual(["2026-09-14", "2026-09-15", "2026-09-24", "2026-09-25", "2026-09-28"]);
    expect(parcelasDasLinhas([l], cal).map((p) => [p.semana, p.horas])).toEqual([
      ["2026-W38", 16],
      ["2026-W39", 16],
      ["2026-W40", 8],
    ]);
    expect(parcelasDePerfis([l], cal).map((p) => [p.semana, p.horas])).toEqual([
      ["2026-W38", 16],
      ["2026-W39", 16],
      ["2026-W40", 8],
    ]);
  });
});

describe("capacidade", () => {
  it("jornada do dia × multiplicador", () => {
    expect(capacidadeHorasNoDia("2026-09-14", pessoa("u", { multiplicador: 0.5 }), cal)).toBe(4);
  });

  it("zero em feriado DO CALENDÁRIO, em ausência e em dia sem jornada", () => {
    expect(capacidadeHorasNoDia("2026-09-16", pessoa("u"), comFeriado)).toBe(0);
    expect(capacidadeHorasNoDia("2026-09-15", pessoa("u", { ausencias: new Set(["2026-09-15"]) }), cal)).toBe(0);
    expect(capacidadeHorasNoDia("2026-09-19", pessoa("u"), cal)).toBe(0);
  });

  it("quem trabalha sábado tem capacidade no sábado — o fim de semana vem da grade", () => {
    const comSabado = pessoa("u", { grade: [...gradeCheia, { diaSemana: 6, ativo: true, horasDia: 4 }] });
    expect(capacidadeHorasNoDia("2026-09-19", comSabado, cal)).toBe(4);
  });

  it("soma por semana ISO", () => {
    const c = capacidadePorSemana(diasEntre("2026-09-14", "2026-09-27"), pessoa("u"), comFeriado);
    expect(c.get("2026-W38")).toBe(32);
    expect(c.get("2026-W39")).toBe(40);
  });
});

describe("carga", () => {
  const linha = (extra: Partial<LinhaCarga> = {}): LinhaCarga => ({
    id: "l1",
    projetoId: "p1",
    tipoEap: "atv",
    ehResumo: false,
    duracaoDias: 10,
    status: "nin",
    inicio: "2026-09-14",
    fim: "2026-09-25",
    atribuicoes: [{ id: "a1", userId: "maria", papel: "pro", horas: 60 }],
    ...extra,
  });

  it("espalha a atribuição e parte em semanas", () => {
    const p = parcelasDasLinhas([linha()], cal);
    expect(p.map((x) => [x.semana, x.horas])).toEqual([
      ["2026-W38", 30],
      ["2026-W39", 30],
    ]);
    expect(p[0]).toMatchObject({ userId: "maria", linhaId: "l1", atribuicaoId: "a1", projetoId: "p1" });
  });

  it("perfil, zero hora, linha encerrada, marco e resumo não viram carga", () => {
    expect(
      parcelasDasLinhas(
        [
          linha({ atribuicoes: [{ id: "a", userId: null, papel: "pro", horas: 40 }] }),
          linha({ atribuicoes: [{ id: "a", userId: "maria", papel: "pro", horas: 0 }] }),
          linha({ status: "con" }),
          linha({ tipoEap: "mrc", duracaoDias: 0 }),
          linha({ ehResumo: true }),
        ],
        cal,
      ),
    ).toEqual([]);
  });

  it("todos os papéis entram na carga — o revisor aparece nas horas dele (D41)", () => {
    const p = parcelasDasLinhas(
      [
        linha({
          atribuicoes: [
            { id: "a1", userId: "maria", papel: "pro", horas: 40 },
            { id: "a2", userId: "joao", papel: "rev", horas: 4 },
          ],
        }),
      ],
      cal,
    );
    const total = somarCarga(p);
    expect((total.get("joao")?.get("2026-W38") ?? 0) + (total.get("joao")?.get("2026-W39") ?? 0)).toBeCloseTo(4);
  });

  it("perfil vira DEMANDA, não carga: aparece em parcelasDePerfis e nunca em parcelasDasLinhas", () => {
    const l = linha({ atribuicoes: [{ id: "a", userId: null, papel: "pro", horas: 60 }] });
    expect(parcelasDasLinhas([l], cal)).toEqual([]);
    expect(parcelasDePerfis([l], cal).map((p) => [p.papel, p.semana, p.horas])).toEqual([
      ["pro", "2026-W38", 30],
      ["pro", "2026-W39", 30],
    ]);
  });

  it("alocação digitada vira hora: 50% de 8 h/dia é 20 h numa semana cheia", () => {
    const p = parcelasDaAlocacaoDigitada(
      { projetoId: "antigo", percentual: 50, inicio: null, fim: null },
      pessoa("maria"),
      diasEntre("2026-09-14", "2026-09-20"),
      cal,
    );
    expect(p).toEqual([
      { userId: "maria", semana: "2026-W38", projetoId: "antigo", linhaId: null, atribuicaoId: null, horas: 20 },
    ]);
  });

  it("alocação digitada respeita a faixa de vigência e a ausência", () => {
    const p = parcelasDaAlocacaoDigitada(
      { projetoId: "antigo", percentual: 100, inicio: "2026-09-16", fim: null },
      pessoa("maria", { ausencias: new Set(["2026-09-17"]) }),
      diasEntre("2026-09-14", "2026-09-20"),
      cal,
    );
    expect(p[0].horas).toBe(16); // 16 e 18; 17 é férias
  });
});

describe("detectarSobrecargas (D18)", () => {
  const cap = new Map([["maria", new Map([["2026-W38", 40]])]]);
  const pc = (horas: number, linhaId = "l1") => ({
    userId: "maria",
    semana: "2026-W38",
    projetoId: "p1",
    linhaId,
    atribuicaoId: `a-${linhaId}`,
    horas,
  });

  it("acusa quando a carga passa da capacidade, com o excesso e as parcelas da maior para a menor", () => {
    const s = detectarSobrecargas([pc(20, "a"), pc(28, "b")], cap, { semanas: ["2026-W38"] });
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ userId: "maria", carga: 48, capacidade: 40, excesso: 8 });
    expect(s[0].parcelas.map((p) => p.linhaId)).toEqual(["b", "a"]);
  });

  it("dízima de espalhar hora não é sobrecarga", () => {
    expect(detectarSobrecargas([pc(40.01)], cap, { semanas: ["2026-W38"] })).toEqual([]);
  });

  it("semana fora da janela não é analisada", () => {
    expect(detectarSobrecargas([pc(80)], cap, { semanas: ["2026-W39"] })).toEqual([]);
  });

  it("capacidade zero com carga é sobrecarga, e o motivo da redução acompanha (D8)", () => {
    const s = detectarSobrecargas([{ ...pc(10), userId: "joao" }], cap, {
      semanas: ["2026-W38"],
      motivosReducao: new Map([["joao", new Map([["2026-W38", ["férias"]]])]]),
    });
    expect(s[0]).toMatchObject({ userId: "joao", capacidade: 0, excesso: 10, motivosReducao: ["férias"] });
  });
});

describe("tituloDoCard (Fase A, A3)", () => {
  it("põe a sigla da fase antes do nome, para a mesma disciplina em fases distintas não virar dois cards iguais", () => {
    expect(tituloDoCard("Modelagem", "BS")).toBe("BS · Modelagem");
    expect(tituloDoCard("Modelagem", "EX")).toBe("EX · Modelagem");
  });

  it("sem fase, ou com fase em branco, o título é o nome da linha", () => {
    expect(tituloDoCard("Modelagem", null)).toBe("Modelagem");
    expect(tituloDoCard("Modelagem", "  ")).toBe("Modelagem");
  });
});

describe("sobrecarga por dia (pool de recursos, decisão A)", () => {
  const linha = (extra: Partial<LinhaCarga> = {}): LinhaCarga => ({
    id: "x",
    projetoId: "X",
    tipoEap: "atv",
    ehResumo: false,
    duracaoDias: 3,
    status: "nin",
    inicio: "2026-09-14",
    fim: "2026-09-16",
    atribuicoes: [{ id: "a1", userId: "mireli", papel: "pro", horas: 24 }],
    ...extra,
  });
  const capacidade = (userId: string, dia: string) => capacidadeHorasNoDia(dia, pessoa(userId), comFeriado);

  it("parcelas por dia útil, marcadas como rascunho quando pedido", () => {
    const p = parcelasDiariasDasLinhas([linha()], cal, true);
    expect(p.map((x) => [x.dia, x.horas, x.rascunho])).toEqual([
      ["2026-09-14", 8, true],
      ["2026-09-15", 8, true],
      ["2026-09-16", 8, true],
    ]);
  });

  it("o choque de um dia aparece mesmo com a semana folgada (o caso que a conta semanal perdia)", () => {
    const x = linha();
    const y = linha({ id: "y", projetoId: "Y", inicio: "2026-09-16", fim: "2026-09-17", duracaoDias: 2, atribuicoes: [{ id: "a2", userId: "mireli", papel: "pro", horas: 16 }] });
    const parcelas = parcelasDiariasDasLinhas([x, y], cal);
    const semFeriado = (userId: string, dia: string) => capacidadeHorasNoDia(dia, pessoa(userId), cal);
    const s = detectarSobrecargasPorDia(parcelas, semFeriado, { desde: "2026-09-14", ate: "2026-09-20" });
    expect(s.map((d) => [d.dia, d.carga, d.capacidade, d.excesso])).toEqual([["2026-09-16", 16, 8, 8]]);
    expect(s[0].parcelas.map((p) => p.projetoId).sort()).toEqual(["X", "Y"]);
    // A semana: 40 h de 40 h — sem sobrecarga semanal.
    expect(detectarSobrecargas(parcelasDasLinhas([x, y], cal), new Map([["mireli", capacidadePorSemana(diasEntre("2026-09-14", "2026-09-20"), pessoa("mireli"), cal)]]), { semanas: ["2026-W38"] })).toEqual([]);
  });

  it("feriado zera a capacidade do dia e o motivo vem junto; fora da janela não conta", () => {
    const s = detectarSobrecargasPorDia(parcelasDiariasDasLinhas([linha()], comFeriado), capacidade, {
      desde: "2026-09-15",
      ate: "2026-09-30",
      motivos: () => ["feriado (teste)"],
    });
    // 24 h em 2 dias úteis (16 é feriado): 12 h por dia contra 8 h.
    expect(s.map((d) => [d.dia, d.carga, d.motivosReducao])).toEqual([["2026-09-15", 12, ["feriado (teste)"]]]);
  });

  // O caso do Ricardo (2026-12-07): escala sem a sexta, 80% de capacidade, 6 h numa tarefa de 10 dias úteis. Espalhadas
  // pelos dias da EMPRESA, 0,6 h caíam em cada sexta, contra 0 h de jornada: "conflito" em toda sexta da tarefa, com a
  // pessoa quase ociosa. No MS Project o trabalho segue o calendário do recurso; aqui também.
  it("a hora da pessoa vai só para os dias da semana em que ela trabalha — dia de folga da escala não vira conflito", () => {
    const semSexta = pessoa("ricardo", { multiplicador: 0.8, grade: [1, 2, 3, 4].map((d) => ({ diaSemana: d, ativo: true, horasDia: 8 })) });
    const l = linha({ inicio: "2026-09-14", fim: "2026-09-25", duracaoDias: 10, atribuicoes: [{ id: "a1", userId: "ricardo", papel: "pro", horas: 6 }] });
    const trabalha = (_userId: string, dia: string) => trabalhaNoDia(dia, semSexta);
    const cap = (_userId: string, dia: string) => capacidadeHorasNoDia(dia, semSexta, cal);

    const parcelas = parcelasDiariasDasLinhas([l], cal, false, trabalha);
    expect(parcelas.some((p) => p.dia === "2026-09-18" || p.dia === "2026-09-25")).toBe(false);
    expect(parcelas.map((p) => p.horas)).toEqual(Array(8).fill(0.75));
    expect(detectarSobrecargasPorDia(parcelas, cap, { desde: "2026-09-14", ate: "2026-09-30" })).toEqual([]);

    // Sem a escala (como era): as duas sextas acusavam 0,6 h em 0 h.
    const antes = detectarSobrecargasPorDia(parcelasDiariasDasLinhas([l], cal), cap, { desde: "2026-09-14", ate: "2026-09-30" });
    expect(antes.map((d) => [d.dia, d.carga, d.capacidade])).toEqual([
      ["2026-09-18", 0.6, 0],
      ["2026-09-25", 0.6, 0],
    ]);
  });

  it("a semana soma pelos mesmos dias da pessoa", () => {
    const semSexta = pessoa("ricardo", { grade: [1, 2, 3, 4].map((d) => ({ diaSemana: d, ativo: true, horasDia: 8 })) });
    // Quinta 17 a segunda 21: a sexta 18 é folga, então 2 dias numa semana e 1 na outra.
    const l = linha({ inicio: "2026-09-17", fim: "2026-09-21", duracaoDias: 3, atribuicoes: [{ id: "a1", userId: "ricardo", papel: "pro", horas: 12 }] });
    const p = parcelasDasLinhas([l], cal, (_u, dia) => trabalhaNoDia(dia, semSexta));
    expect(p.map((x) => [x.semana, x.horas])).toEqual([
      ["2026-W38", 6],
      ["2026-W39", 6],
    ]);
  });
});

describe("trabalhaNoDia e distribuirHoras pela escala da pessoa", () => {
  const semSexta = pessoa("r", { grade: [1, 2, 3, 4].map((d) => ({ diaSemana: d, ativo: true, horasDia: 8 })) });

  it("dia inativo ou de 0 h na escala não é dia de trabalho; férias e feriado continuam sendo (são aviso, D8)", () => {
    expect(trabalhaNoDia("2026-09-17", semSexta)).toBe(true);
    expect(trabalhaNoDia("2026-09-18", semSexta)).toBe(false);
    expect(trabalhaNoDia("2026-09-18", pessoa("z", { grade: [{ diaSemana: 5, ativo: true, horasDia: 0 }] }))).toBe(false);
    expect(trabalhaNoDia("2026-09-16", pessoa("f", { ausencias: new Set(["2026-09-16"]) }))).toBe(true);
  });

  it("espalha só nos dias úteis em que a pessoa trabalha", () => {
    const d = distribuirHoras("2026-09-14", "2026-09-18", 8, cal, null, (dia) => trabalhaNoDia(dia, semSexta));
    expect([...d]).toEqual([
      ["2026-09-14", 2],
      ["2026-09-15", 2],
      ["2026-09-16", 2],
      ["2026-09-17", 2],
    ]);
  });

  it("tarefa só em dias de folga da pessoa fica nos dias da empresa — aí o conflito é real e aparece", () => {
    const d = distribuirHoras("2026-09-18", "2026-09-18", 4, cal, null, (dia) => trabalhaNoDia(dia, semSexta));
    expect([...d]).toEqual([["2026-09-18", 4]]);
  });
});
