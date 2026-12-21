import { describe, expect, it } from "vitest";
import {
  MOTIVO_PEDIDO_DE_RH,
  MOTIVO_PEDIDO_JA_DECIDIDO,
  MOTIVO_PEDIDO_PROPRIO,
  diaMudou,
  jornadaAberta,
  diasParaAprovarSozinho,
  fotoDasBatidas,
  motivoParaNaoDecidirPedido,
  pedidoVencido,
} from "./regras";

describe("fotoDasBatidas", () => {
  it("ordena pelo horário e grava o horário em ISO", () => {
    const foto = fotoDasBatidas([
      { tipo: "saida", horario: new Date("2026-12-18T19:22:00.000Z"), projetoId: null, tipoAlocacao: null },
      { tipo: "entrada", horario: new Date("2026-12-18T11:07:00.000Z"), projetoId: "p1", tipoAlocacao: "projeto" },
    ]);
    expect(foto).toEqual([
      { tipo: "entrada", horario: "2026-12-18T11:07:00.000Z", projetoId: "p1", tipoAlocacao: "projeto" },
      { tipo: "saida", horario: "2026-12-18T19:22:00.000Z", projetoId: null, tipoAlocacao: null },
    ]);
  });
});

describe("diaMudou", () => {
  const a = { tipo: "entrada", horario: "2026-12-18T11:07:00.000Z", projetoId: "p1", tipoAlocacao: "projeto" };
  const b = { tipo: "saida", horario: "2026-12-18T19:22:00.000Z", projetoId: null, tipoAlocacao: null };
  it("mesma lista em outra ordem não mudou", () => expect(diaMudou([b, a], [a, b])).toBe(false));
  it("horário diferente mudou", () =>
    expect(diaMudou([a, b], [a, { ...b, horario: "2026-12-18T19:30:00.000Z" }])).toBe(true));
  it("projeto diferente mudou", () => expect(diaMudou([a], [{ ...a, projetoId: "p2" }])).toBe(true));
  it("batida a mais mudou", () => expect(diaMudou([a], [a, b])).toBe(true));
  it("dia vazio continua vazio", () => expect(diaMudou([], [])).toBe(false));
  it("foto ilegível conta como mudou", () => expect(diaMudou("x", [])).toBe(true));
  it("jornada noturna igual não conta como mudança", () => {
    const e = { ...a, horario: "2026-12-19T01:00:00.000Z" };
    const s = { ...b, horario: "2026-12-19T09:00:00.000Z" };
    expect(diaMudou([e, s], [e, s])).toBe(false);
  });
});

describe("pedidoVencido", () => {
  const criado = new Date("2026-12-10T12:00:00Z");
  it("7 dias exatos ainda não", () => expect(pedidoVencido(criado, new Date("2026-12-17T12:00:00Z"))).toBe(false));
  it("mais de 7 dias sim", () => expect(pedidoVencido(criado, new Date("2026-12-17T12:00:01Z"))).toBe(true));
  it("faltam dias", () => expect(diasParaAprovarSozinho(criado, new Date("2026-12-15T12:00:00Z"))).toBe(2));
  it("vencido não fica negativo", () => expect(diasParaAprovarSozinho(criado, new Date("2026-12-30T12:00:00Z"))).toBe(0));
});

describe("motivoParaNaoDecidirPedido", () => {
  const p = { status: "aguardando", userId: "u1", donoEhRh: false };
  it("RH decide pedido de outro", () =>
    expect(motivoParaNaoDecidirPedido(p, { id: "rh", superUsuario: false })).toBeNull());
  it("já decidido", () =>
    expect(motivoParaNaoDecidirPedido({ ...p, status: "aprovado" }, { id: "rh", superUsuario: false })).toBe(
      MOTIVO_PEDIDO_JA_DECIDIDO,
    ));
  it("próprio", () =>
    expect(motivoParaNaoDecidirPedido(p, { id: "u1", superUsuario: false })).toBe(MOTIVO_PEDIDO_PROPRIO));
  it("dono do RH só admin", () =>
    expect(motivoParaNaoDecidirPedido({ ...p, donoEhRh: true }, { id: "rh", superUsuario: false })).toBe(
      MOTIVO_PEDIDO_DE_RH,
    ));
  it("superusuário decide o próprio", () =>
    expect(motivoParaNaoDecidirPedido(p, { id: "u1", superUsuario: true })).toBeNull());
});

describe("jornadaAberta", () => {
  it("sem batidas não está aberta", () => expect(jornadaAberta([])).toBe(false));
  it("última é saída: fechada", () => expect(jornadaAberta(["entrada", "inicio_descanso", "fim_descanso", "saida"])).toBe(false));
  it("em descanso: aberta", () => expect(jornadaAberta(["entrada", "inicio_descanso"])).toBe(true));
  it("só entrada: aberta", () => expect(jornadaAberta(["entrada"])).toBe(true));
});
