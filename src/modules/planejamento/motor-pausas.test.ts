import { describe, expect, it } from "vitest";
import { criarCalendario } from "@/lib/calendario-trabalho";
import { agendar, type LinhaEntrada, type Vinculo } from "./motor";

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

  it("retomada no próprio dia seguinte de trabalho não abre buraco: absorvida", () => {
    const r = agendar([folha("a", 5, { pausas: [{ aposDias: 1, retomaEm: "2026-09-15" }] })], ANCORA, cal);
    expect(pedacos(r, "a")).toEqual(["2026-09-14..2026-09-18"]);
    expect(linha(r, "a").pausasAbsorvidas).toBe(1);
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

  it("predecessora de uma sucessora pausada usa o início da sucessora como limite (retomada fixa)", () => {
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
    // Sem a âncora, a volta pela duração daria folga a "a"; com a retomada fixa o limite é o início de b.
    expect(linha(r, "a").folgaTotal).toBe(0);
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
