import { describe, expect, it } from "vitest";
import { ACAO_ATENDER, ACAO_ATIVAR, ACAO_DESATIVAR, ACAO_EDITAR, ACAO_RECUSAR, itensDeItemDicionario, itensDeSistema, itensDeSolicitacao } from "./acoes";
import { MOTIVO_GEN_FIXO } from "./regras";

const acoes = (xs: ReturnType<typeof itensDeItemDicionario>) =>
  xs.flatMap((x) => (x.tipo === "acao" ? [{ id: x.id, rotulo: x.rotulo, desabilitado: x.desabilitado }] : []));

describe("ações de um item do dicionário", () => {
  it("sem permissão, nenhuma", () => {
    expect(itensDeItemDicionario({ codigo: "EST·MOD·SUP", ativo: true }, { podeGerir: false })).toEqual([]);
  });
  it("ativo: editar e desativar", () => {
    expect(acoes(itensDeItemDicionario({ codigo: "EST·MOD·SUP", ativo: true }, { podeGerir: true })).map((a) => a.id)).toEqual([ACAO_EDITAR, ACAO_DESATIVAR]);
  });
  it("inativo: editar e ativar", () => {
    const xs = acoes(itensDeItemDicionario({ codigo: "EST·MOD·SUP", ativo: false }, { podeGerir: true }));
    expect(xs.map((a) => a.id)).toEqual([ACAO_EDITAR, ACAO_ATIVAR]);
    expect(xs[1].rotulo).toBe("Ativar");
  });
  it("GEN: tudo desabilitado com a frase", () => {
    const xs = acoes(itensDeItemDicionario({ codigo: "GEN", ativo: true }, { podeGerir: true }));
    expect(xs.every((a) => a.desabilitado === MOTIVO_GEN_FIXO)).toBe(true);
  });
});

describe("ações de um sistema", () => {
  it("sem permissão, nenhuma; com permissão, editar e ativar/desativar", () => {
    expect(itensDeSistema({ ativo: true }, { podeGerir: false })).toEqual([]);
    expect(acoes(itensDeSistema({ ativo: true }, { podeGerir: true })).map((a) => a.id)).toEqual([ACAO_EDITAR, ACAO_DESATIVAR]);
    expect(acoes(itensDeSistema({ ativo: false }, { podeGerir: true })).map((a) => a.id)).toEqual([ACAO_EDITAR, ACAO_ATIVAR]);
  });
});

describe("ações de um pedido de item novo", () => {
  it("só pedido aberto, e só para quem gere, tem atender e recusar", () => {
    expect(itensDeSolicitacao({ status: "aberta" }, { podeGerir: false })).toEqual([]);
    expect(itensDeSolicitacao({ status: "atendida" }, { podeGerir: true })).toEqual([]);
    expect(acoes(itensDeSolicitacao({ status: "aberta" }, { podeGerir: true })).map((a) => a.id)).toEqual([ACAO_ATENDER, ACAO_RECUSAR]);
  });
});
