import { describe, expect, it } from "vitest";
import {
  MOTIVO_APROVADO_SEM_REVISAO,
  MOTIVO_JA_COMECOU,
  MOTIVO_JA_NA_TAREFA,
  MOTIVO_SEM_PERMISSAO_NO_PROJETO,
  MOTIVO_TIRAR_PESSOA,
  aposDiasNoDia,
  comPausa,
  comRetomada,
  diasDoArrasto,
  motivoDoDiaDaPausa,
  motivoParaNaoPausar,
  pausaDoPedacoNoDia,
  semPausa,
  motivoParaNaoMoverData,
  motivoParaNaoTrocarPessoa,
  resumoDasSeguintes,
  seguintesDaLinha,
  textoDasSeguintes,
  textoDoAvisoDeMudanca,
  traduzirMotivoDoServidor,
  type LinhaParaSeguintes,
} from "./planejador-acoes";
import { MOTIVO_PLANO_TRAVADO } from "./trava-plano";
import { MOTIVO_PAUSA_CONCLUIDA, MOTIVO_PAUSA_FORA, MOTIVO_PAUSA_MARCO } from "./pausas";
import { criarCalendario } from "@/lib/calendario-trabalho";

const rascunho = { editavel: true, aprovado: false, emRevisao: false, souCoordenador: true };

describe("o que a barra pode fazer (cenário A do Ryan)", () => {
  it("rascunho: move a data e troca a pessoa", () => {
    expect(motivoParaNaoMoverData(rascunho, { iniciada: false })).toBeNull();
    expect(motivoParaNaoTrocarPessoa(rascunho, ["mireli"], "joao")).toBeNull();
  });

  it("aprovado sem revisão: a data não se move, a pessoa troca; com a revisão aberta, a data move", () => {
    const aprovado = { ...rascunho, aprovado: true };
    expect(motivoParaNaoMoverData(aprovado, { iniciada: false })).toBe(MOTIVO_APROVADO_SEM_REVISAO);
    expect(motivoParaNaoTrocarPessoa(aprovado, ["mireli"], "joao")).toBeNull();
    expect(motivoParaNaoMoverData({ ...aprovado, emRevisao: true }, { iniciada: false })).toBeNull();
  });

  it("sem permissão no projeto (ou sem dado do projeto): nada", () => {
    const fora = { ...rascunho, editavel: false };
    expect(motivoParaNaoMoverData(fora, { iniciada: false })).toBe(MOTIVO_SEM_PERMISSAO_NO_PROJETO);
    expect(motivoParaNaoTrocarPessoa(fora, [], "joao")).toBe(MOTIVO_SEM_PERMISSAO_NO_PROJETO);
    expect(motivoParaNaoMoverData(null, { iniciada: false })).toBe(MOTIVO_SEM_PERMISSAO_NO_PROJETO);
  });

  it("tarefa que já começou não muda de data; pessoa repetida e 'tirar' são recusados", () => {
    expect(motivoParaNaoMoverData(rascunho, { iniciada: true })).toBe(MOTIVO_JA_COMECOU);
    expect(motivoParaNaoTrocarPessoa(rascunho, ["mireli", "joao"], "joao")).toBe(MOTIVO_JA_NA_TAREFA);
    expect(motivoParaNaoTrocarPessoa(rascunho, ["mireli"], null)).toBe(MOTIVO_TIRAR_PESSOA);
  });

  it("a recusa do plano travado no servidor vira a frase da barra", () => {
    expect(traduzirMotivoDoServidor(MOTIVO_PLANO_TRAVADO)).toBe(MOTIVO_APROVADO_SEM_REVISAO);
    expect(traduzirMotivoDoServidor("outra")).toBe("outra");
  });
});

describe("diasDoArrasto", () => {
  it("arredonda para o dia mais perto, sem -0", () => {
    expect(diasDoArrasto(95, 44)).toBe(2);
    expect(diasDoArrasto(20, 44)).toBe(0);
    expect(diasDoArrasto(-20, 44)).toBe(0);
    expect(diasDoArrasto(-31, 12)).toBe(-3);
    expect(diasDoArrasto(10, 0)).toBe(0);
  });
});

describe("seguintesDaLinha", () => {
  const linhas = new Map<string, LinhaParaSeguintes>([
    ["a", { id: "a", nome: "Modelagem", restricaoData: null, aberta: true }],
    ["b", { id: "b", nome: "Revisão interna", restricaoData: null, aberta: true }],
    ["c", { id: "c", nome: "Entrega", restricaoData: "2026-12-10", aberta: true }],
    ["d", { id: "d", nome: "Aprovação", restricaoData: "2026-12-15", aberta: false }],
    ["x", { id: "x", nome: "Outra", restricaoData: "2026-12-01", aberta: true }],
  ]);
  const vinculos = [
    { tarefaId: "b", predecessoraId: "a" },
    { tarefaId: "c", predecessoraId: "b" },
    { tarefaId: "d", predecessoraId: "c" },
    // Ciclo não trava a busca.
    { tarefaId: "a", predecessoraId: "d" },
  ];

  it("todas pelos vínculos, em ordem de distância; fixadas = abertas com data fixada", () => {
    const s = seguintesDaLinha("a", vinculos, linhas);
    expect(s).toEqual({ todas: ["b", "c", "d"], fixadas: ["c"] });
    expect(seguintesDaLinha("x", vinculos, linhas)).toEqual({ todas: [], fixadas: [] });
  });

  it("o texto da confirmação", () => {
    const r = resumoDasSeguintes(seguintesDaLinha("a", vinculos, linhas), linhas);
    expect(r).toEqual({ total: 3, fixadas: 1, nomes: ["Revisão interna", "Entrega"] });
    expect(textoDasSeguintes(r)).toBe('"Revisão interna" e mais 2');
    expect(textoDasSeguintes({ total: 1, fixadas: 0, nomes: ["Revisão interna"] })).toBe('"Revisão interna"');
    expect(textoDasSeguintes({ total: 2, fixadas: 0, nomes: ["A", "B"] })).toBe('"A" e "B"');
    expect(textoDasSeguintes({ total: 0, fixadas: 0, nomes: [] })).toBe("");
  });
});

describe("pausar pela tela por pessoa (dividir tarefa)", () => {
  const cal = criarCalendario();
  const trechos = [
    { inicio: "2026-09-14", fim: "2026-09-15" },
    { inicio: "2026-09-24", fim: "2026-09-28" },
  ];

  it("motivoParaNaoPausar: livre no aprovado sem revisão e em tarefa começada; recusa sem permissão, marco e concluída", () => {
    const aprovado = { ...rascunho, aprovado: true };
    expect(motivoParaNaoPausar(aprovado, { marco: false, concluida: false })).toBeNull();
    expect(motivoParaNaoPausar(rascunho, { marco: false, concluida: false })).toBeNull();
    expect(motivoParaNaoPausar({ ...rascunho, editavel: false }, { marco: false, concluida: false })).toBe(MOTIVO_SEM_PERMISSAO_NO_PROJETO);
    expect(motivoParaNaoPausar(null, { marco: false, concluida: false })).toBe(MOTIVO_SEM_PERMISSAO_NO_PROJETO);
    expect(motivoParaNaoPausar(aprovado, { marco: true, concluida: false })).toBe(MOTIVO_PAUSA_MARCO);
    expect(motivoParaNaoPausar(aprovado, { marco: false, concluida: true })).toBe(MOTIVO_PAUSA_CONCLUIDA);
  });

  it("aposDiasNoDia: dias de trabalho antes do dia clicado; null fora dos pedaços ou em dia não útil", () => {
    expect(aposDiasNoDia(trechos, "2026-09-25", cal)).toBe(3);
    expect(aposDiasNoDia(trechos, "2026-09-21", cal)).toBeNull();
    expect(aposDiasNoDia(trechos, "2026-09-14", cal)).toBe(0);
    expect(aposDiasNoDia(trechos, "2026-09-26", cal)).toBeNull();
    expect(aposDiasNoDia(trechos, "2026-09-28", cal)).toBe(4);
  });

  it("motivoDoDiaDaPausa: o 1º dia de trabalho e o dia fora da linha são recusados com MOTIVO_PAUSA_FORA", () => {
    expect(motivoDoDiaDaPausa(trechos, "2026-09-14", cal)).toBe(MOTIVO_PAUSA_FORA);
    expect(motivoDoDiaDaPausa(trechos, "2026-09-21", cal)).toBe(MOTIVO_PAUSA_FORA);
    expect(motivoDoDiaDaPausa(trechos, "", cal)).toBe(MOTIVO_PAUSA_FORA);
    expect(motivoDoDiaDaPausa(trechos, "2026-09-25", cal)).toBeNull();
  });

  it("pausaDoPedacoNoDia: o dia num pedaço depois de pausa devolve a pausa que o abriu; 1º pedaço, vão e salto sem pausa = null", () => {
    const pausas = [{ aposDias: 2, retomaEm: "2026-09-24" }];
    expect(pausaDoPedacoNoDia(trechos, pausas, "2026-09-25", cal)).toEqual({ aposDias: 2, retomaEm: "2026-09-24" });
    expect(pausaDoPedacoNoDia(trechos, pausas, "2026-09-15", cal)).toBeNull();
    expect(pausaDoPedacoNoDia(trechos, pausas, "2026-09-21", cal)).toBeNull();
    // Pedaço aberto pela Data de Status (nenhuma pausa com esse número de dias): o arrasto continua mudando o início.
    expect(pausaDoPedacoNoDia(trechos, [], "2026-09-25", cal)).toBeNull();
  });

  it("comPausa: entra na ordem e substitui a do mesmo dia; semPausa tira; comRetomada muda só a retomada", () => {
    const pausas = [{ aposDias: 2, retomaEm: "2026-09-24" }];
    expect(comPausa(pausas, { aposDias: 1, retomaEm: "2026-09-20" })).toEqual([
      { aposDias: 1, retomaEm: "2026-09-20" },
      { aposDias: 2, retomaEm: "2026-09-24" },
    ]);
    expect(comPausa(pausas, { aposDias: 2, retomaEm: "2026-09-30" })).toEqual([{ aposDias: 2, retomaEm: "2026-09-30" }]);
    expect(semPausa(pausas, 2)).toEqual([]);
    expect(comRetomada(pausas, 2, "2026-10-01")).toEqual([{ aposDias: 2, retomaEm: "2026-10-01" }]);
  });
});

describe("textoDoAvisoDeMudanca", () => {
  it("data, troca e atribuição", () => {
    expect(textoDoAvisoDeMudanca({ tipo: "data", autor: "Ana", projeto: "X", tarefa: "Modelagem", inicio: "2026-11-30" })).toEqual({
      titulo: "Cronograma X: data mudada",
      corpo: 'Ana mudou o início de "Modelagem" para 30/11 na tela por pessoa de Recursos.',
    });
    expect(textoDoAvisoDeMudanca({ tipo: "pessoa", autor: "Ana", projeto: "X", tarefa: "M", de: "Mireli", para: "João" }).corpo).toBe(
      'Ana trocou Mireli por João em "M" na tela por pessoa de Recursos.',
    );
    expect(textoDoAvisoDeMudanca({ tipo: "pessoa", autor: "Ana", projeto: "X", tarefa: "M", de: null, para: "João" }).titulo).toBe(
      "Cronograma X: pessoa atribuída",
    );
  });

  it("pausa: pausou (com a lista) e tirou a pausa", () => {
    expect(
      textoDoAvisoDeMudanca({
        tipo: "pausa",
        autor: "Ana",
        projeto: "X",
        tarefa: "Modelagem",
        pausas: [
          { aposDias: 2, retomaEm: "2027-01-18" },
          { aposDias: 3, retomaEm: "2027-02-01" },
        ],
      }),
    ).toEqual({
      titulo: "Cronograma X: atividade pausada",
      corpo: 'Ana pausou "Modelagem" (depois de 2 dias · continua em 18/01; depois de 3 dias · continua em 01/02).',
    });
    expect(textoDoAvisoDeMudanca({ tipo: "pausa", autor: "Ana", projeto: "X", tarefa: "Modelagem", pausas: [] })).toEqual({
      titulo: "Cronograma X: pausa retirada",
      corpo: 'Ana tirou a pausa de "Modelagem".',
    });
  });
});
