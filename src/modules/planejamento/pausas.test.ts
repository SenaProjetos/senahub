import { describe, expect, it } from "vitest";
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
  motivoPausasInvalidas,
  motivoParaNaoPausarLinha,
  pausasSchema,
  textoDaPausa,
  avisosDasPausas,
} from "./pausas";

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
