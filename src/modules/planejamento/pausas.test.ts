import { describe, expect, it } from "vitest";
import { criarCalendario } from "@/lib/calendario-trabalho";
import { duracaoPeloTermino } from "./datas-linha";
import {
  MAX_PAUSAS,
  MOTIVO_PAUSA_AGRUPAMENTO,
  MOTIVO_PAUSA_CONCLUIDA,
  MOTIVO_PAUSA_FEITO,
  MOTIVO_PAUSA_FORA,
  MOTIVO_PAUSA_MARCO,
  MOTIVO_PAUSA_MAX,
  MOTIVO_PAUSA_ORDEM,
  diaNosTrechos,
  lerPausas,
  lerTrechos,
  motivoPausasInvalidas,
  motivoParaNaoPausarLinha,
  pausasSchema,
  textoDaPausa,
  avisosDasPausas,
  duracaoPeloTerminoComPausas,
  duracaoPeloTerminoDaLinha,
  mesmasPausas,
  seguintesPresasPelaPausa,
  MOTIVO_TERMINO_NA_PAUSA,
} from "./pausas";
import { trechosDaLinha } from "./motor";

const linha = (o: Partial<{ duracaoDias: number; feitos: number; antes: { aposDias: number; retomaEm: string }[] }> = {}) => ({
  duracaoDias: 5,
  feitos: 0,
  antes: [],
  ...o,
});

describe("lerPausas", () => {
  it("é tolerante com lixo e null", () => {
    expect(lerPausas(null)).toEqual([]);
    expect(lerPausas("x")).toEqual([]);
    expect(lerPausas([{ aposDias: 0, retomaEm: "2026-09-21" }])).toEqual([]);
  });
  it("ordena por aposDias", () => {
    expect(
      lerPausas([
        { aposDias: 3, retomaEm: "2026-09-28" },
        { aposDias: 1, retomaEm: "2026-09-21" },
      ]),
    ).toEqual([
      { aposDias: 1, retomaEm: "2026-09-21" },
      { aposDias: 3, retomaEm: "2026-09-28" },
    ]);
  });
});

describe("pausasSchema", () => {
  it("aceita pausa válida e recusa data inexistente, fração e excesso", () => {
    expect(pausasSchema.safeParse([{ aposDias: 1, retomaEm: "2026-09-21" }]).success).toBe(true);
    expect(pausasSchema.safeParse([{ aposDias: 1, retomaEm: "2026-02-31" }]).success).toBe(false);
    expect(pausasSchema.safeParse([{ aposDias: 1.5, retomaEm: "2026-09-21" }]).success).toBe(false);
    const muitas = Array.from({ length: MAX_PAUSAS + 1 }, (_, i) => ({ aposDias: i + 1, retomaEm: "2026-09-21" }));
    expect(pausasSchema.safeParse(muitas).success).toBe(false);
  });
});

describe("motivoPausasInvalidas", () => {
  it("pausa no último dia de trabalho ou em 0 cai fora", () => {
    expect(motivoPausasInvalidas([{ aposDias: 5, retomaEm: "2026-09-28" }], linha())).toBe(MOTIVO_PAUSA_FORA);
    expect(motivoPausasInvalidas([{ aposDias: 0, retomaEm: "2026-09-28" }], linha())).toBe(MOTIVO_PAUSA_FORA);
    expect(motivoPausasInvalidas([{ aposDias: 4, retomaEm: "2026-09-28" }], linha())).toBeNull();
  });
  it("usa os dias que a barra ocupa (fração arredonda para cima)", () => {
    expect(motivoPausasInvalidas([{ aposDias: 2, retomaEm: "2026-09-28" }], linha({ duracaoDias: 2.5 }))).toBeNull();
    expect(motivoPausasInvalidas([{ aposDias: 3, retomaEm: "2026-09-28" }], linha({ duracaoDias: 2.5 }))).toBe(MOTIVO_PAUSA_FORA);
  });
  it("exige ordem crescente em aposDias e retomaEm", () => {
    const l = linha({ duracaoDias: 10 });
    expect(
      motivoPausasInvalidas(
        [
          { aposDias: 1, retomaEm: "2026-09-21" },
          { aposDias: 2, retomaEm: "2026-09-21" },
        ],
        l,
      ),
    ).toBe(MOTIVO_PAUSA_ORDEM);
    expect(
      motivoPausasInvalidas(
        [
          { aposDias: 1, retomaEm: "2026-09-28" },
          { aposDias: 2, retomaEm: "2026-09-21" },
        ],
        l,
      ),
    ).toBe(MOTIVO_PAUSA_ORDEM);
    expect(
      motivoPausasInvalidas(
        [
          { aposDias: 2, retomaEm: "2026-09-21" },
          { aposDias: 2, retomaEm: "2026-09-28" },
        ],
        l,
      ),
    ).toBe(MOTIVO_PAUSA_ORDEM);
  });
  it("recusa pausa nova em trabalho já feito, mas deixa a passada inalterada", () => {
    const p = { aposDias: 1, retomaEm: "2026-09-21" };
    expect(motivoPausasInvalidas([p], linha({ feitos: 2 }))).toBe(MOTIVO_PAUSA_FEITO);
    expect(motivoPausasInvalidas([p], linha({ feitos: 2, antes: [p] }))).toBeNull();
    expect(motivoPausasInvalidas([{ aposDias: 2, retomaEm: "2026-09-21" }], linha({ feitos: 2 }))).toBeNull();
  });
  it("pausa passada com retomada alterada deixa de ser 'inalterada'", () => {
    const antes = [{ aposDias: 1, retomaEm: "2026-09-21" }];
    expect(motivoPausasInvalidas([{ aposDias: 1, retomaEm: "2026-09-22" }], linha({ feitos: 2, antes }))).toBe(MOTIVO_PAUSA_FEITO);
  });
  it("a pausa inalterada continua sujeita às outras regras", () => {
    const p = { aposDias: 5, retomaEm: "2026-09-28" };
    expect(motivoPausasInvalidas([p], linha({ feitos: 9, antes: [p] }))).toBe(MOTIVO_PAUSA_FORA);
  });
  it("limita a 10 pausas", () => {
    const muitas = Array.from({ length: 11 }, (_, i) => ({ aposDias: i + 1, retomaEm: `2026-10-${String(i + 1).padStart(2, "0")}` }));
    expect(motivoPausasInvalidas(muitas, linha({ duracaoDias: 30 }))).toBe(MOTIVO_PAUSA_MAX);
  });
  it("lista vazia é válida", () => {
    expect(motivoPausasInvalidas([], linha())).toBeNull();
  });
});

describe("motivoParaNaoPausarLinha", () => {
  const aberta = { ehResumo: false, tipoEap: "ativ", status: "and", fimReal: null };
  it("recusa agrupamento, marco e concluída", () => {
    expect(motivoParaNaoPausarLinha({ ...aberta, ehResumo: true })).toBe(MOTIVO_PAUSA_AGRUPAMENTO);
    expect(motivoParaNaoPausarLinha({ ...aberta, tipoEap: "mrc" })).toBe(MOTIVO_PAUSA_MARCO);
    expect(motivoParaNaoPausarLinha({ ...aberta, status: "con" })).toBe(MOTIVO_PAUSA_CONCLUIDA);
    expect(motivoParaNaoPausarLinha({ ...aberta, fimReal: "2026-09-20" })).toBe(MOTIVO_PAUSA_CONCLUIDA);
  });
  it("aceita atividade aberta", () => {
    expect(motivoParaNaoPausarLinha(aberta)).toBeNull();
  });
});

describe("diaNosTrechos", () => {
  const trechos = [
    { inicio: "2026-09-14", fim: "2026-09-15" },
    { inicio: "2026-09-24", fim: "2026-09-28" },
  ];
  it("dia dentro de algum trecho", () => {
    expect(diaNosTrechos(trechos, "2026-09-21")).toBe(false);
    expect(diaNosTrechos(trechos, "2026-09-24")).toBe(true);
    expect(diaNosTrechos(trechos, "2026-09-15")).toBe(true);
    expect(diaNosTrechos([], "2026-09-15")).toBe(false);
  });
});

describe("textoDaPausa", () => {
  it("singular e plural", () => {
    expect(textoDaPausa({ aposDias: 1, retomaEm: "2026-09-24" })).toBe("Depois de 1 dia · continua em 24/09");
    expect(textoDaPausa({ aposDias: 2, retomaEm: "2026-09-24" })).toBe("Depois de 2 dias · continua em 24/09");
  });
});

describe("avisosDasPausas", () => {
  it("sem pausa absorvida nem passada: nada", () => {
    expect(avisosDasPausas({ pausasAbsorvidas: 0, pausasPassadas: 0 })).toEqual([]);
  });

  it("as frases exatas, absorvida antes de passada", () => {
    expect(avisosDasPausas({ pausasAbsorvidas: 2, pausasPassadas: 1 })).toEqual([
      "Pausa absorvida: o trabalho antes dela já passa da retomada.",
      "Pausa já passou.",
    ]);
  });
});

describe("duracaoPeloTerminoComPausas (término digitado numa linha com pausa)", () => {
  const cal = criarCalendario();
  // 05/10/2026 é segunda. Linha de 5 dias, pausa depois de 2, retoma 26/10: pedaços 05–06/10 e 26–28/10.
  const trechos = [
    { inicio: "2026-10-05", fim: "2026-10-06" },
    { inicio: "2026-10-26", fim: "2026-10-28" },
  ];

  it("sem pedaços (linha sem pausa): o mesmo resultado de hoje", () => {
    expect(duracaoPeloTerminoComPausas({ inicio: "2026-10-05", fim: "2026-10-29", cal })).toEqual(duracaoPeloTermino({ inicio: "2026-10-05", fim: "2026-10-29", cal }));
    expect(duracaoPeloTerminoComPausas({ inicio: "2026-10-05", fim: "2026-10-29", cal, trechos: [{ inicio: "2026-10-05", fim: "2026-10-09" }] })).toEqual({ ok: true, dias: 19 });
  });

  it("término depois da pausa: os dias do vão não contam como trabalho", () => {
    // 05–29/10 = 19 dias úteis; o vão 07–23/10 tem 13 → 6 dias de trabalho (05, 06, 26, 27, 28, 29).
    expect(duracaoPeloTerminoComPausas({ inicio: "2026-10-05", fim: "2026-10-29", cal, trechos })).toEqual({ ok: true, dias: 6 });
  });

  it("término antes da pausa: só os dias até ele", () => {
    expect(duracaoPeloTerminoComPausas({ inicio: "2026-10-05", fim: "2026-10-06", cal, trechos })).toEqual({ ok: true, dias: 2 });
  });

  it("término dentro da pausa (inclusive o fim de semana antes da retomada): recusado com a frase", () => {
    for (const fim of ["2026-10-07", "2026-10-16", "2026-10-23", "2026-10-25"]) {
      expect(duracaoPeloTerminoComPausas({ inicio: "2026-10-05", fim, cal, trechos })).toEqual({ ok: false, motivo: MOTIVO_TERMINO_NA_PAUSA });
    }
  });

  it("o sábado logo depois de um pedaço que acaba na sexta não é pausa", () => {
    const t = [
      { inicio: "2026-10-05", fim: "2026-10-09" },
      { inicio: "2026-10-19", fim: "2026-10-20" },
    ];
    expect(duracaoPeloTerminoComPausas({ inicio: "2026-10-05", fim: "2026-10-10", cal, trechos: t })).toEqual({ ok: true, dias: 5 });
  });

  it("os erros de sempre continuam (término antes do início)", () => {
    const r = duracaoPeloTerminoComPausas({ inicio: "2026-10-05", fim: "2026-10-01", cal, trechos });
    expect(r.ok).toBe(false);
  });
});

describe("lerTrechos", () => {
  it("lê os pedaços gravados, em ordem", () => {
    expect(
      lerTrechos([
        { inicio: "2026-10-19", fim: "2026-10-20" },
        { inicio: "2026-10-05", fim: "2026-10-06" },
      ]),
    ).toEqual([
      { inicio: "2026-10-05", fim: "2026-10-06" },
      { inicio: "2026-10-19", fim: "2026-10-20" },
    ]);
  });

  it("nulo, vazio ou fora do formato = sem pedaços (a linha é um pedaço só)", () => {
    expect(lerTrechos(null)).toBeUndefined();
    expect(lerTrechos(undefined)).toBeUndefined();
    expect(lerTrechos([])).toBeUndefined();
    expect(lerTrechos("x")).toBeUndefined();
    expect(lerTrechos([{ inicio: "05/10", fim: "06/10" }])).toBeUndefined();
    expect(lerTrechos([{ inicio: "2026-10-06", fim: "2026-10-05" }])).toBeUndefined();
  });
});

describe("duracaoPeloTerminoDaLinha (término + lista de pausas que vai valer, em ponto fixo)", () => {
  const cal = criarCalendario();
  // 14/09/2026 é segunda. Linha gravada com 5 dias (14–18/09).
  const nova = [{ aposDias: 6, retomaEm: "2026-09-28" }];

  it("pausa nova além do término gravado: a duração é a que a pessoa quis, e o motor termina no dia digitado", () => {
    // 14–21/09 = 6 dias, vão 22–25/09, 28/09–02/10 = 5 dias → 11 (não 15: o vão não é trabalho).
    const r = duracaoPeloTerminoDaLinha({ inicio: "2026-09-14", fim: "2026-10-02", progresso: 0, pausas: nova, cal, dataStatus: null });
    expect(r).toEqual({ ok: true, dias: 11 });
    const t = trechosDaLinha({ inicio: "2026-09-14", duracaoDias: 11, progresso: 0, pausas: nova }, cal, null);
    expect(t.at(-1)?.fim).toBe("2026-10-02");
  });

  it("término dentro do vão da pausa nova: recusado com a frase", () => {
    expect(duracaoPeloTerminoDaLinha({ inicio: "2026-09-14", fim: "2026-09-23", progresso: 0, pausas: nova, cal, dataStatus: null })).toEqual({
      ok: false,
      motivo: MOTIVO_TERMINO_NA_PAUSA,
    });
  });

  it("sem pausa: exatamente a regra de sempre", () => {
    for (const fim of ["2026-09-18", "2026-10-02", "2026-09-10"]) {
      expect(duracaoPeloTerminoDaLinha({ inicio: "2026-09-14", fim, progresso: 0, pausas: [], cal, dataStatus: null })).toEqual(
        duracaoPeloTermino({ inicio: "2026-09-14", fim, cal }),
      );
    }
  });

  it("pausa que já estava dentro da atividade: a mesma conta dos pedaços de hoje", () => {
    // 05/10, 5 dias, pausa depois de 2 retomando 26/10 → término 29/10 = 6 dias (05, 06, 26–29).
    const pausas = [{ aposDias: 2, retomaEm: "2026-10-26" }];
    expect(duracaoPeloTerminoDaLinha({ inicio: "2026-10-05", fim: "2026-10-29", progresso: 0, pausas, cal, dataStatus: null })).toEqual({ ok: true, dias: 6 });
  });
});

describe("mesmasPausas (a trava da pausa: a lista que a tela leu)", () => {
  it("compara pelo conteúdo, sem ligar para a ordem", () => {
    const a = { aposDias: 1, retomaEm: "2026-10-20" };
    const b = { aposDias: 3, retomaEm: "2026-10-27" };
    expect(mesmasPausas([a, b], [b, a])).toBe(true);
    expect(mesmasPausas([], [])).toBe(true);
    expect(mesmasPausas([a], [])).toBe(false);
    expect(mesmasPausas([a], [{ ...a, retomaEm: "2026-10-21" }])).toBe(false);
  });
});

describe("seguintesPresasPelaPausa (as que ficam MESMO na data fixada)", () => {
  const l = (id: string, restricaoTipo: string | null, restricaoData: string | null) => ({ id, nome: id, restricaoTipo, restricaoData });
  const linhas = [
    l("piso", "iniciar_nao_antes_de", "2027-01-15"),
    l("em", "iniciar_em", "2027-01-15"),
    l("teto", "iniciar_nao_depois_de", "2027-01-19"),
    l("jaAntes", "iniciar_em", "2027-01-14"),
    l("depois", "iniciar_em", "2027-01-20"),
    l("termino", "terminar_em", "2027-01-15"),
    l("semData", null, null),
  ];

  it("só data presa de início, depois do término antigo e até o novo", () => {
    expect(seguintesPresasPelaPausa(linhas, "2027-01-14", "2027-01-19").map((x) => x.id)).toEqual(["em", "teto"]);
  });

  it("término que não anda (ou volta) não prende ninguém", () => {
    expect(seguintesPresasPelaPausa(linhas, "2027-01-19", "2027-01-19")).toEqual([]);
    expect(seguintesPresasPelaPausa(linhas, "2027-01-19", "2027-01-14")).toEqual([]);
  });
});
