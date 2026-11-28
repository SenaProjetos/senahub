import { describe, expect, it } from "vitest";
import { criarCalendario } from "@/lib/calendario-trabalho";
import { agendar, diasFeitos, trechosDaLinha, type LinhaEntrada, type Vinculo } from "./motor";

/**
 * Pausa na atividade (dividir tarefa): o motor posiciona os dias de trabalho um a um e devolve os pedaços
 * (`trechos`). A duração não muda; só o calendário da barra ganha buraco.
 */

const cal = criarCalendario();

const folha = (id: string, duracaoDias: number, extra: Partial<LinhaEntrada> = {}): LinhaEntrada => ({
  id,
  parentId: null,
  duracaoDias,
  predecessoras: [],
  ...extra,
});
const dep = (predecessoraId: string, tipo: Vinculo["tipo"] = "fs", lagDias = 0): Vinculo => ({ predecessoraId, tipo, lagDias });
const linha = (r: ReturnType<typeof agendar>, id: string) => r.linhas.get(id)!;
const datas = (r: ReturnType<typeof agendar>, id: string) => `${linha(r, id).inicio}..${linha(r, id).fim}`;
const pedacos = (r: ReturnType<typeof agendar>, id: string) => linha(r, id).trechos.map((t) => `${t.inicio}..${t.fim}`);

// 2026-09-14 é segunda-feira.
const ANCORA = "2026-09-14";

describe("pausa quebra a atividade em pedaços", () => {
  it("5 dias com pausa depois de 2: 14-15, depois 24-28", () => {
    const r = agendar([folha("a", 5, { pausas: [{ aposDias: 2, retomaEm: "2026-09-24" }] })], ANCORA, cal);
    expect(datas(r, "a")).toBe("2026-09-14..2026-09-28");
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-15", "2026-09-24..2026-09-28"]);
    expect(linha(r, "a").pausasAbsorvidas).toBe(0);
    expect(linha(r, "a").pausasPassadas).toBe(0);
    expect(linha(r, "a").duracaoDias).toBe(5);
  });

  it("pausa absorvida: o trabalho antes dela já chega na retomada — um pedaço só", () => {
    const r = agendar([folha("a", 5, { pausas: [{ aposDias: 2, retomaEm: "2026-09-15" }] })], ANCORA, cal);
    expect(datas(r, "a")).toBe("2026-09-14..2026-09-18");
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-18"]);
    expect(linha(r, "a").pausasAbsorvidas).toBe(1);
  });

  it("retomada no dia útil seguinte não abre buraco, mas também não é absorvida (D1)", () => {
    const r = agendar([folha("a", 5, { pausas: [{ aposDias: 1, retomaEm: "2026-09-15" }] })], ANCORA, cal);
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-18"]);
    expect(linha(r, "a").pausasAbsorvidas).toBe(0);
  });

  it("retomada no fim de semana logo depois do dia de trabalho: sem buraco, não absorvida", () => {
    // 5º dia = sexta 18; retomada no sábado 19 → segunda 21, que já é o dia seguinte de trabalho.
    const r = agendar([folha("a", 7, { pausas: [{ aposDias: 5, retomaEm: "2026-09-19" }] })], ANCORA, cal);
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-22"]);
    expect(linha(r, "a").pausasAbsorvidas).toBe(0);
  });

  it("retomada em sábado vira segunda", () => {
    const r = agendar([folha("a", 5, { pausas: [{ aposDias: 2, retomaEm: "2026-09-19" }] })], ANCORA, cal);
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-15", "2026-09-21..2026-09-23"]);
  });

  it("duas pausas: três pedaços", () => {
    const r = agendar(
      [
        folha("a", 6, {
          pausas: [
            { aposDias: 2, retomaEm: "2026-09-21" },
            { aposDias: 4, retomaEm: "2026-09-28" },
          ],
        }),
      ],
      ANCORA,
      cal,
    );
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-15", "2026-09-21..2026-09-22", "2026-09-28..2026-09-29"]);
    expect(datas(r, "a")).toBe("2026-09-14..2026-09-29");
  });

  it("sucessora FS de linha pausada começa depois do último pedaço", () => {
    const r = agendar(
      [
        folha("a", 6, {
          pausas: [
            { aposDias: 2, retomaEm: "2026-09-21" },
            { aposDias: 4, retomaEm: "2026-09-28" },
          ],
        }),
        folha("b", 2, { predecessoras: [dep("a")] }),
      ],
      ANCORA,
      cal,
    );
    expect(datas(r, "b")).toBe("2026-09-30..2026-10-01");
    expect(pedacos(r, "b")).toEqual(["2026-09-30..2026-10-01"]);
  });

  it("pausa da sucessora é só um piso no meio: a predecessora mantém a folga pela duração", () => {
    // a (2 dias) → b (5 dias, pausa até 24) ; c (15 dias) define o fim do projeto.
    const r = agendar(
      [
        folha("a", 2),
        folha("b", 5, { predecessoras: [dep("a")], pausas: [{ aposDias: 2, retomaEm: "2026-09-24" }] }),
        folha("c", 15),
      ],
      ANCORA,
      cal,
    );
    expect(datas(r, "b")).toBe("2026-09-16..2026-09-28");
    // Fim do projeto = 02/10 (c). b pode começar até 28/09 e terminar em 02/10 sem furar a retomada de 24/09,
    // então a pode terminar até 25/09: 8 dias de folga, fora do caminho crítico.
    expect(linha(r, "a").folgaTotal).toBe(8);
    expect(linha(r, "a").critica).toBe(false);
  });

  it("não iniciada empurrada pela Data de Status e com pausa", () => {
    const r = agendar([folha("a", 5, { pausas: [{ aposDias: 2, retomaEm: "2026-09-24" }] })], ANCORA, cal, {
      dataStatus: "2026-09-15",
    });
    expect(datas(r, "a")).toBe("2026-09-16..2026-09-28");
    expect(pedacos(r, "a")).toEqual(["2026-09-16..2026-09-17", "2026-09-24..2026-09-28"]);
    expect(linha(r, "a").reprogramada).toBe(true);
  });

  it("restrição de término deriva o início pela duração, ignorando a pausa", () => {
    // terminar_em 25/09 com 5 dias → começa 21/09 (a pausa não entra nessa conta); depois a pausa estica a barra.
    const r = agendar(
      [
        folha("a", 5, {
          restricaoTipo: "terminar_em",
          restricaoData: "2026-09-25",
          pausas: [{ aposDias: 2, retomaEm: "2026-09-28" }],
        }),
      ],
      ANCORA,
      cal,
    );
    expect(linha(r, "a").inicio).toBe("2026-09-21");
    expect(pedacos(r, "a")).toEqual(["2026-09-21..2026-09-22", "2026-09-28..2026-09-30"]);
    expect(linha(r, "a").fim).toBe("2026-09-30");
    // A pausa levou o término para depois do fixado: é conflito, não ajuste calado.
    expect(linha(r, "a").conflitoRestricao).toBe(true);
  });

  it("restrição de término que a pausa não estoura: sem conflito", () => {
    // terminar_em 25/09 → 21/09; a pausa (retoma 22/09) é absorvida e a linha ainda fecha em 25/09.
    const absorvida = agendar(
      [folha("a", 5, { restricaoTipo: "terminar_em", restricaoData: "2026-09-25", pausas: [{ aposDias: 2, retomaEm: "2026-09-22" }] })],
      ANCORA,
      cal,
    );
    expect(linha(absorvida, "a").fim).toBe("2026-09-25");
    expect(linha(absorvida, "a").conflitoRestricao).toBe(false);
    // terminar_nao_depois_de 02/10: começa na âncora, a pausa leva o término a 23/09 — ainda antes do teto.
    const folgada = agendar(
      [folha("a", 5, { restricaoTipo: "terminar_nao_depois_de", restricaoData: "2026-10-02", pausas: [{ aposDias: 2, retomaEm: "2026-09-21" }] })],
      ANCORA,
      cal,
    );
    expect(linha(folgada, "a").fim).toBe("2026-09-23");
    expect(linha(folgada, "a").conflitoRestricao).toBe(false);
  });

  it("terminar_nao_depois_de com a pausa estourando: conflito (não iniciada e começada)", () => {
    const pausas = [{ aposDias: 2, retomaEm: "2026-10-05" }];
    const nao = agendar([folha("a", 5, { restricaoTipo: "terminar_nao_depois_de", restricaoData: "2026-09-25", pausas })], ANCORA, cal);
    expect(linha(nao, "a").fim > "2026-09-25").toBe(true);
    expect(linha(nao, "a").conflitoRestricao).toBe(true);
    const comecada = agendar(
      [folha("a", 5, { inicioReal: "2026-09-14", progresso: 40, restricaoTipo: "terminar_nao_depois_de", restricaoData: "2026-09-25", pausas })],
      ANCORA,
      cal,
    );
    expect(linha(comecada, "a").fim).toBe("2026-10-07");
    expect(linha(comecada, "a").conflitoRestricao).toBe(true);
    // Sem a pausa ela fecharia (14–18/09): a linha começada sem pausa segue sem conflito, como sempre.
    const semPausa = agendar([folha("a", 5, { inicioReal: "2026-09-14", progresso: 40, restricaoTipo: "terminar_nao_depois_de", restricaoData: "2026-09-25" })], ANCORA, cal);
    expect(linha(semPausa, "a").conflitoRestricao).toBe(false);
  });
});

describe("pausa com o realizado e a Data de Status", () => {
  const andamento = (extra: Partial<LinhaEntrada> = {}) =>
    folha("a", 5, { progresso: 40, inicioReal: "2026-09-14", ...extra });

  it("Data de Status sem pausa já vira pedaço (o salto do status aparece)", () => {
    const r = agendar([andamento()], ANCORA, cal, { dataStatus: "2026-09-17" });
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-15", "2026-09-18..2026-09-22"]);
    expect(linha(r, "a").fim).toBe("2026-09-22");
    expect(linha(r, "a").reprogramada).toBe(true);
  });

  it("Data de Status + pausa: três pedaços", () => {
    const r = agendar([andamento({ pausas: [{ aposDias: 3, retomaEm: "2026-09-28" }] })], ANCORA, cal, {
      dataStatus: "2026-09-17",
    });
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-15", "2026-09-18..2026-09-18", "2026-09-28..2026-09-29"]);
    expect(linha(r, "a").fim).toBe("2026-09-29");
    expect(linha(r, "a").reprogramada).toBe(true);
  });

  it("salto da Data de Status que já passou da retomada: sem buraco da pausa, não absorvida (D1)", () => {
    // 2 dias feitos (14, 15); pausa depois de 2 com retomada 17; o status (17) já leva o resto para 18.
    const r = agendar([andamento({ pausas: [{ aposDias: 2, retomaEm: "2026-09-17" }] })], ANCORA, cal, {
      dataStatus: "2026-09-17",
    });
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-15", "2026-09-18..2026-09-22"]);
    expect(linha(r, "a").pausasAbsorvidas).toBe(0);
    expect(linha(r, "a").pausasPassadas).toBe(0);
  });

  it("pausa cuja retomada o status já alcançou no dia dela é absorvida", () => {
    // dia 3 = 18 (pelo status) já está depois da retomada 17 → pedaços colam.
    const r = agendar([andamento({ pausas: [{ aposDias: 3, retomaEm: "2026-09-17" }] })], ANCORA, cal, {
      dataStatus: "2026-09-17",
    });
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-15", "2026-09-18..2026-09-22"]);
    expect(linha(r, "a").pausasAbsorvidas).toBe(1);
  });

  it("pausa passada (antes do que já foi feito) é ignorada e contada", () => {
    const sem = agendar([folha("a", 5, { progresso: 60 })], ANCORA, cal);
    const r = agendar([folha("a", 5, { progresso: 60, pausas: [{ aposDias: 2, retomaEm: "2026-09-28" }] })], ANCORA, cal);
    expect(datas(r, "a")).toBe(datas(sem, "a"));
    expect(pedacos(r, "a")).toEqual(pedacos(sem, "a"));
    expect(linha(r, "a").pausasPassadas).toBe(1);
    expect(linha(r, "a").pausasAbsorvidas).toBe(0);
  });

  it("pausa exatamente no que foi feito vale (avançou até aqui, pausa)", () => {
    // 40% de 5 = 2 dias feitos; pausa depois de 2.
    const r = agendar([andamento({ pausas: [{ aposDias: 2, retomaEm: "2026-09-24" }] })], ANCORA, cal);
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-15", "2026-09-24..2026-09-28"]);
    expect(linha(r, "a").pausasPassadas).toBe(0);
  });

  it("pausa além da duração é ignorada e não conta", () => {
    const r = agendar([folha("a", 3, { pausas: [{ aposDias: 5, retomaEm: "2026-09-28" }] })], ANCORA, cal);
    expect(datas(r, "a")).toBe("2026-09-14..2026-09-16");
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-16"]);
    expect(linha(r, "a").pausasAbsorvidas).toBe(0);
    expect(linha(r, "a").pausasPassadas).toBe(0);
  });

  it("concluída pelo término real ignora as pausas", () => {
    const r = agendar(
      [folha("a", 5, { inicioReal: "2026-09-14", fimReal: "2026-09-22", pausas: [{ aposDias: 2, retomaEm: "2026-09-28" }] })],
      ANCORA,
      cal,
    );
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-22"]);
    expect(linha(r, "a").pausasAbsorvidas).toBe(0);
    expect(linha(r, "a").pausasPassadas).toBe(0);
  });

  it("100% sem término real: um pedaço, pausas contadas como passadas", () => {
    const r = agendar([folha("a", 5, { progresso: 100, pausas: [{ aposDias: 2, retomaEm: "2026-09-28" }] })], ANCORA, cal);
    expect(datas(r, "a")).toBe("2026-09-14..2026-09-18");
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-18"]);
    expect(linha(r, "a").pausasPassadas).toBe(1);
  });
});

describe("linhas sem pedaço", () => {
  it("linha sem pausa: um trecho igual a início..fim", () => {
    const r = agendar([folha("a", 5)], ANCORA, cal);
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-18"]);
    expect(linha(r, "a").pausasAbsorvidas).toBe(0);
    expect(linha(r, "a").pausasPassadas).toBe(0);
  });

  it("marco ignora pausas", () => {
    const r = agendar([folha("m", 0, { pausas: [{ aposDias: 1, retomaEm: "2026-09-28" }] })], ANCORA, cal);
    expect(pedacos(r, "m")).toEqual(["2026-09-14..2026-09-14"]);
    expect(linha(r, "m").pausasAbsorvidas).toBe(0);
  });

  it("resumo: um trecho só, do rollup, mesmo com filho pausado", () => {
    const r = agendar(
      [
        { id: "g", parentId: null, duracaoDias: 0, predecessoras: [] },
        folha("a", 5, { parentId: "g", pausas: [{ aposDias: 2, retomaEm: "2026-09-24" }] }),
      ],
      ANCORA,
      cal,
    );
    expect(pedacos(r, "g")).toEqual(["2026-09-14..2026-09-28"]);
    expect(linha(r, "g").pausasAbsorvidas).toBe(0);
    expect(linha(r, "g").pausasPassadas).toBe(0);
  });
});

describe("diasFeitos (a mesma conta do motor e da validação da pausa)", () => {
  it("duração × % para baixo, sempre deixando um dia por fazer", () => {
    expect(diasFeitos(4, 0)).toBe(0);
    expect(diasFeitos(4, 50)).toBe(2);
    expect(diasFeitos(4, 74)).toBe(2);
    expect(diasFeitos(4, 99)).toBe(3);
    expect(diasFeitos(4, 100)).toBe(3);
    expect(diasFeitos(1, 80)).toBe(0);
  });
  it("marco (0 dia) e % fora da faixa não quebram", () => {
    expect(diasFeitos(0, 50)).toBe(0);
    expect(diasFeitos(4, -10)).toBe(0);
  });
});

describe("trechosDaLinha (os pedaços de uma linha sem rodar o projeto)", () => {
  it("bate com o motor numa linha não iniciada com pausa", () => {
    const l = folha("a", 5, { pausas: [{ aposDias: 2, retomaEm: "2026-09-24" }] });
    const r = agendar([l], ANCORA, cal);
    expect(trechosDaLinha({ inicio: linha(r, "a").inicio, duracaoDias: 5, progresso: 0, pausas: l.pausas! }, cal, null)).toEqual(linha(r, "a").trechos);
  });

  it("bate com o motor numa linha começada empurrada pela Data de Status, com pausa", () => {
    const l = folha("a", 6, { progresso: 50, inicioReal: "2026-09-14", pausas: [{ aposDias: 4, retomaEm: "2026-10-05" }] });
    const r = agendar([l], ANCORA, cal, { dataStatus: "2026-09-22" });
    expect(trechosDaLinha({ inicio: linha(r, "a").inicio, duracaoDias: 6, progresso: 50, pausas: l.pausas! }, cal, "2026-09-22")).toEqual(linha(r, "a").trechos);
  });

  it("lista nova de pausas: os pedaços que o motor daria com ela", () => {
    const pausas = [{ aposDias: 3, retomaEm: "2026-10-01" }];
    const r = agendar([folha("a", 5, { pausas })], ANCORA, cal);
    expect(trechosDaLinha({ inicio: ANCORA, duracaoDias: 5, progresso: 0, pausas }, cal, null)).toEqual(linha(r, "a").trechos);
  });
});
