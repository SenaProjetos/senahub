import { describe, expect, it } from "vitest";
import { ACAO_ABRIR, ACAO_ATUALIZAR, ACAO_COMPARTILHAR, ACAO_EXCLUIR, ACAO_RENOMEAR, itensDaVisao } from "./acoes";

const ids = (itens: ReturnType<typeof itensDaVisao>) => itens.map((i) => i.id);

describe("itensDaVisao", () => {
  it("dono vê todas as ações; excluir pede confirmação", () => {
    const itens = itensDaVisao({ donoId: "u1", compartilhada: false }, { id: "u1", contaPrincipal: false });
    expect(ids(itens)).toEqual([ACAO_ABRIR, ACAO_RENOMEAR, ACAO_ATUALIZAR, ACAO_COMPARTILHAR, ACAO_EXCLUIR]);
    const excluir = itens.find((i) => i.id === ACAO_EXCLUIR);
    expect(excluir?.tipo === "acao" && excluir.confirmar).toBeTruthy();
  });

  it("compartilhar vira 'Tornar pessoal' na compartilhada", () => {
    const itens = itensDaVisao({ donoId: "u1", compartilhada: true }, { id: "u1", contaPrincipal: false });
    const item = itens.find((i) => i.id === ACAO_COMPARTILHAR);
    expect(item && "rotulo" in item ? item.rotulo : null).toBe("Tornar pessoal");
  });

  it("visão compartilhada de outra pessoa, para quem não é conta principal: só Abrir", () => {
    expect(ids(itensDaVisao({ donoId: "u1", compartilhada: true }, { id: "u2", contaPrincipal: false }))).toEqual([ACAO_ABRIR]);
  });

  it("conta principal pode excluir a compartilhada de outra pessoa", () => {
    expect(ids(itensDaVisao({ donoId: "u1", compartilhada: true }, { id: "u3", contaPrincipal: true }))).toEqual([ACAO_ABRIR, ACAO_EXCLUIR]);
  });
});
