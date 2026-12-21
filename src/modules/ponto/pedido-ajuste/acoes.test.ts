import { describe, expect, it } from "vitest";
import { ACAO_LOTE_APROVAR, itensDeLoteAjustes, itensDoPedidoAjuste, type LinhaParaMenu } from "./acoes";
import { MOTIVO_DIA_MUDOU, MOTIVO_PEDIDO_DE_RH } from "./regras";

function linha(p: Partial<LinhaParaMenu> = {}): LinhaParaMenu {
  return { status: "aguardando", bloqueio: null, desatualizado: false, hrefEspelho: "/ponto/espelho?u=u1&a=2026&m=12", ...p };
}

describe("itensDoPedidoAjuste", () => {
  it("aguardando decidível tem aprovar, recusar e ver espelho", () =>
    expect(itensDoPedidoAjuste(linha()).map((i) => i.id)).toEqual(["aprovar", "recusar", "ver-espelho"]));

  it("bloqueado desabilita aprovar e recusar com a frase", () => {
    const itens = itensDoPedidoAjuste(linha({ bloqueio: MOTIVO_PEDIDO_DE_RH }));
    for (const id of ["aprovar", "recusar"]) {
      const item = itens.find((i) => i.id === id);
      expect(item?.tipo === "acao" && item.desabilitado).toBe(MOTIVO_PEDIDO_DE_RH);
    }
  });

  it("desatualizado não aprova, mas recusa", () => {
    const itens = itensDoPedidoAjuste(linha({ desatualizado: true }));
    const aprovar = itens.find((i) => i.id === "aprovar");
    const recusar = itens.find((i) => i.id === "recusar");
    expect(aprovar?.tipo === "acao" && aprovar.desabilitado).toBe(MOTIVO_DIA_MUDOU);
    expect(recusar?.tipo === "acao" && recusar.desabilitado).toBeFalsy();
  });

  it("decidido só ver espelho", () =>
    expect(itensDoPedidoAjuste(linha({ status: "recusado" })).map((i) => i.id)).toEqual(["ver-espelho"]));

  it("ver espelho leva ao espelho do dono", () => {
    const item = itensDoPedidoAjuste(linha()).find((i) => i.id === "ver-espelho");
    expect(item?.tipo === "link" && item.href).toBe("/ponto/espelho?u=u1&a=2026&m=12");
  });
});

describe("itensDeLoteAjustes", () => {
  it("lote só aprova", () => expect(itensDeLoteAjustes().map((i) => i.id)).toEqual([ACAO_LOTE_APROVAR]));
});
