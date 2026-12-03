import { describe, expect, it } from "vitest";
import {
  CAMPOS_DO_PLANO,
  impressaoDoPlano,
  planoDeRestauracao,
  semMudanca,
  type AtribuicaoFoto,
  type DependenciaFoto,
  type EstadoPlano,
  type LinhaFoto,
} from "./estado";

const linha = (id: string, parentId: string | null, extra: Record<string, unknown> = {}): LinhaFoto => ({
  id,
  parentId,
  ordem: 0,
  nome: id,
  disciplinaId: null,
  etapaId: null,
  tipoEap: "atv",
  duracaoDias: "2",
  tipoAtividadeId: null,
  sistemaId: null,
  localizacaoId: null,
  origemId: null,
  prioridade: "med",
  restricaoTipo: null,
  restricaoData: null,
  pausas: null,
  // fora do plano:
  progresso: 0,
  status: "nin",
  codigoEap: "1",
  inicioPrevisto: "2026-10-05T00:00:00.000Z",
  fimPrevisto: "2026-10-06T00:00:00.000Z",
  ...extra,
});
const dep = (id: string, tarefaId: string, predecessoraId: string, extra: Partial<DependenciaFoto> = {}): DependenciaFoto => ({
  id,
  tarefaId,
  predecessoraId,
  tipo: "fs",
  lagDias: "0",
  ...extra,
});
const atr = (id: string, tarefaId: string, extra: Partial<AtribuicaoFoto> = {}): AtribuicaoFoto => ({
  id,
  tarefaId,
  userId: "u1",
  papel: "pro",
  horasPrevistas: "8",
  principal: true,
  ...extra,
});
const estado = (extra: Partial<EstadoPlano> = {}): EstadoPlano => ({
  inicioProjeto: "2026-10-05",
  linhas: [],
  dependencias: [],
  atribuicoes: [],
  parcelas: [],
  baselineLinhas: [],
  ...extra,
});

describe("impressaoDoPlano", () => {
  const base = () => estado({ linhas: [linha("A", null), linha("B", "A")], dependencias: [dep("d1", "B", "A")], atribuicoes: [atr("t1", "A")] });

  it("é a mesma para os mesmos dados em outra ordem", () => {
    const e = base();
    const invertido = estado({ linhas: [...e.linhas].reverse(), dependencias: [...e.dependencias].reverse(), atribuicoes: [...e.atribuicoes].reverse() });
    expect(impressaoDoPlano(invertido)).toBe(impressaoDoPlano(e));
  });

  it("muda com campo do plano: nome, vínculo, horas, início do projeto", () => {
    const i = impressaoDoPlano(base());
    expect(impressaoDoPlano(estado({ ...base(), linhas: [linha("A", null, { nome: "Outro" }), linha("B", "A")] }))).not.toBe(i);
    expect(impressaoDoPlano(estado({ ...base(), dependencias: [dep("d1", "B", "A", { lagDias: "2" })] }))).not.toBe(i);
    expect(impressaoDoPlano(estado({ ...base(), atribuicoes: [atr("t1", "A", { horasPrevistas: "9" })] }))).not.toBe(i);
    expect(impressaoDoPlano(estado({ ...base(), inicioProjeto: "2026-10-12" }))).not.toBe(i);
  });

  it("pausas entram na impressão (lista nova ou diferente muda); sem pausa a impressão é a de antes do campo", () => {
    const comPausa = (retomaEm: string | null) => estado({ ...base(), linhas: [linha("A", null, { pausas: retomaEm ? [{ aposDias: 2, retomaEm }] : null }), linha("B", "A")] });
    expect(impressaoDoPlano(comPausa("2026-10-20"))).not.toBe(impressaoDoPlano(comPausa(null)));
    expect(impressaoDoPlano(comPausa("2026-10-20"))).not.toBe(impressaoDoPlano(comPausa("2026-10-21")));
    // mesma lista, objeto novo: mesma impressão
    expect(impressaoDoPlano(comPausa("2026-10-20"))).toBe(impressaoDoPlano(comPausa("2026-10-20")));
    // foto de antes do campo (chave ausente) = sem pausa
    const antiga = linha("A", null);
    delete (antiga as Record<string, unknown>).pausas;
    expect(impressaoDoPlano(estado({ ...base(), linhas: [antiga, linha("B", "A")] }))).toBe(impressaoDoPlano(base()));
  });

  it("pausas é o ÚLTIMO campo do plano (a impressão corta o último quando é nulo)", () => {
    expect(CAMPOS_DO_PLANO.at(-1)).toBe("pausas");
  });

  it("trechosPrevistos (saída do motor) não entra na impressão", () => {
    const i = impressaoDoPlano(base());
    const mexido = estado({ ...base(), linhas: [linha("A", null, { trechosPrevistos: [{ inicio: "2026-10-05", fim: "2026-10-06" }] }), linha("B", "A")] });
    expect(impressaoDoPlano(mexido)).toBe(i);
  });

  it("não muda com campo fora do plano: progresso, status, código, datas previstas", () => {
    const i = impressaoDoPlano(base());
    const mexido = estado({
      ...base(),
      linhas: [linha("A", null, { progresso: 50, status: "and", codigoEap: "9", inicioPrevisto: "2027-01-01T00:00:00.000Z" }), linha("B", "A")],
    });
    expect(impressaoDoPlano(mexido)).toBe(i);
  });
});

describe("planoDeRestauracao", () => {
  it("sem diferença: nada a fazer", () => {
    const e = estado({ linhas: [linha("A", null)], dependencias: [], atribuicoes: [atr("t1", "A")] });
    expect(semMudanca(planoDeRestauracao(e, e))).toBe(true);
  });

  it("linha só na foto volta inteira, com o pai antes do filho", () => {
    const antes = estado({ linhas: [linha("B", "A", { progresso: 30 }), linha("A", null)] });
    const p = planoDeRestauracao(estado(), antes);
    expect(p.criarLinhas.map((l) => l.id)).toEqual(["A", "B"]);
    expect(p.criarLinhas[1].progresso).toBe(30);
  });

  it("linha só no atual é apagada, e a filha dela não é repetida (cascade)", () => {
    const atual = estado({ linhas: [linha("A", null), linha("B", "A"), linha("C", null)] });
    const p = planoDeRestauracao(atual, estado({ linhas: [linha("C", null)] }));
    expect(p.apagarLinhas).toEqual(["A"]);
  });

  it("o parceiro da etapa de terceiro entra na impressão e volta no desfazer (pool de recursos, parte 6)", () => {
    const ext = (parceiroId?: string | null) => atr("te", "A", { userId: null, papel: "ext", horasPrevistas: "0", principal: false, parceiroId });
    const comParceiro = estado({ linhas: [linha("A", null)], atribuicoes: [ext("clima")] });
    const semParceiro = estado({ linhas: [linha("A", null)], atribuicoes: [ext(null)] });
    expect(impressaoDoPlano(comParceiro)).not.toBe(impressaoDoPlano(semParceiro));
    // Foto de antes do campo (ausente) = sem parceiro: mesma impressão.
    expect(impressaoDoPlano(estado({ linhas: [linha("A", null)], atribuicoes: [ext(undefined)] }))).toBe(impressaoDoPlano(semParceiro));
    expect(planoDeRestauracao(semParceiro, comParceiro).atualizarAtribuicoes).toEqual([{ id: "te", campos: { parceiroId: "clima" } }]);
    expect(planoDeRestauracao(comParceiro, semParceiro).atualizarAtribuicoes).toEqual([{ id: "te", campos: { parceiroId: null } }]);
  });

  it("pausas: o desfazer volta a lista da foto (ou nenhuma), e a mesma lista não conta como diferença", () => {
    const p1 = [{ aposDias: 2, retomaEm: "2026-10-20" }];
    const com = estado({ linhas: [linha("A", null, { pausas: p1 })] });
    const sem = estado({ linhas: [linha("A", null)] });
    expect(planoDeRestauracao(sem, com).atualizarLinhas).toEqual([{ id: "A", campos: { pausas: p1 } }]);
    expect(planoDeRestauracao(com, sem).atualizarLinhas).toEqual([{ id: "A", campos: { pausas: null } }]);
    expect(semMudanca(planoDeRestauracao(com, estado({ linhas: [linha("A", null, { pausas: [{ aposDias: 2, retomaEm: "2026-10-20" }] })] })))).toBe(true);
  });

  it("atualiza só os campos do plano que diferem", () => {
    const atual = estado({ linhas: [linha("A", null, { nome: "Novo", ordem: 3, progresso: 90 })] });
    const antes = estado({ linhas: [linha("A", null, { nome: "Velho", ordem: 1, progresso: 10 })] });
    expect(planoDeRestauracao(atual, antes).atualizarLinhas).toEqual([{ id: "A", campos: { nome: "Velho", ordem: 1 } }]);
  });

  it("vínculos e pessoas: cria, apaga e atualiza; o que cairia por cascade não é apagado à parte", () => {
    const atual = estado({
      linhas: [linha("A", null), linha("B", "A"), linha("X", null)],
      dependencias: [dep("dx", "X", "A"), dep("d2", "B", "A", { lagDias: "3" })],
      atribuicoes: [atr("tb", "B", { horasPrevistas: "1" }), atr("tx", "X")],
    });
    const antes = estado({
      linhas: [linha("A", null), linha("B", "A")],
      dependencias: [dep("d1", "A", "B"), dep("d2", "B", "A", { lagDias: "0" })],
      atribuicoes: [atr("tb", "B", { horasPrevistas: "5" }), atr("ta", "A")],
    });
    const p = planoDeRestauracao(atual, antes);
    expect(p.apagarLinhas).toEqual(["X"]);
    expect(p.apagarDependencias).toEqual([]); // dx cai junto com X
    expect(p.criarDependencias.map((d) => d.id)).toEqual(["d1"]);
    expect(p.atualizarDependencias).toEqual([{ id: "d2", tipo: "fs", lagDias: "0" }]);
    expect(p.apagarAtribuicoes).toEqual([]); // tx cai junto com X
    expect(p.criarAtribuicoes.map((a) => a.id)).toEqual(["ta"]);
    expect(p.atualizarAtribuicoes).toEqual([{ id: "tb", campos: { horasPrevistas: "5" } }]);
  });

  it("parcela de contrato ligada na foto e solta hoje é religada; ligada a outro marco não é mexida", () => {
    const antes = estado({ parcelas: [{ id: "p1", marcoId: "K" }, { id: "p2", marcoId: "K" }] });
    const atual = estado({ parcelas: [{ id: "p1", marcoId: null }, { id: "p2", marcoId: "OUTRO" }] });
    expect(planoDeRestauracao(atual, antes).religarParcelas).toEqual([{ id: "p1", marcoId: "K" }]);
  });

  it("parcela e baseline que a foto de hoje nem lista (o marco sumiu, o ganho do SetNull) também são religadas", () => {
    // A foto de hoje só lista o que aponta para uma linha que existe; a solta não aparece.
    const antes = estado({ parcelas: [{ id: "p1", marcoId: "K" }], baselineLinhas: [{ id: "b1", tarefaId: "A" }] });
    const p = planoDeRestauracao(estado(), antes);
    expect(p.religarParcelas).toEqual([{ id: "p1", marcoId: "K" }]);
    expect(p.religarBaselineLinhas).toEqual([{ id: "b1", tarefaId: "A" }]);
  });

  it("entrada do diário registrada da linha apagada volta a apontar para ela; ligada a outra linha não é mexida", () => {
    const antes = estado({ diarioEntradas: [{ id: "d1", eapTarefaId: "A" }, { id: "d2", eapTarefaId: "A" }] });
    const atual = estado({ diarioEntradas: [{ id: "d2", eapTarefaId: "OUTRA" }] });
    expect(planoDeRestauracao(atual, antes).religarDiario).toEqual([{ id: "d1", eapTarefaId: "A" }]);
    // foto antiga (sem `diarioEntradas`) não quebra
    expect(planoDeRestauracao(estado(), estado()).religarDiario).toEqual([]);
  });

  it("linha de baseline solta hoje volta a apontar para a linha", () => {
    const antes = estado({ baselineLinhas: [{ id: "b1", tarefaId: "A" }] });
    const atual = estado({ baselineLinhas: [{ id: "b1", tarefaId: null }] });
    expect(planoDeRestauracao(atual, antes).religarBaselineLinhas).toEqual([{ id: "b1", tarefaId: "A" }]);
  });

  it("o histórico de % das linhas RECRIADAS volta; o das que continuam não é duplicado", () => {
    const reg = (id: string, tarefaId: string) => ({ id, tarefaId, progresso: 40, anterior: 0, em: "2026-10-10T12:00:00.000Z", dataStatusVigente: null, origem: "informado", autorId: null });
    const antes = estado({ linhas: [linha("A", null), linha("C", null)], progressos: [reg("r1", "A"), reg("r2", "C")] });
    const atual = estado({ linhas: [linha("C", null)], progressos: [reg("r2", "C")] });
    expect(planoDeRestauracao(atual, antes).criarProgressos.map((r) => r.id)).toEqual(["r1"]);
    // foto antiga (sem `progressos`) não quebra
    expect(planoDeRestauracao(atual, estado({ linhas: [linha("A", null), linha("C", null)] })).criarProgressos).toEqual([]);
  });

  it("o cascade é calculado sobre a árvore DEPOIS das atualizações: linha nova sob linha que sai de dentro da subárvore apagada", () => {
    // antes: P › X.  hoje: S2 (nova) › X › S (nova).  Atualizar X de volta para P a tira de S2; S não cai junto.
    const antes = estado({ linhas: [linha("P", null), linha("X", "P")] });
    const atual = estado({ linhas: [linha("P", null), linha("S2", null), linha("X", "S2"), linha("S", "X")] });
    expect([...planoDeRestauracao(atual, antes).apagarLinhas].sort()).toEqual(["S", "S2"]);
  });

  it("início do projeto diferente entra no plano", () => {
    const p = planoDeRestauracao(estado({ inicioProjeto: "2026-10-12" }), estado({ inicioProjeto: "2026-10-05" }));
    expect(p.inicioProjeto).toEqual({ de: "2026-10-12", para: "2026-10-05" });
    expect(semMudanca(p)).toBe(false);
  });
});
