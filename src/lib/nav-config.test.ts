import { describe, expect, it } from "vitest";
import { NAV_GROUPS, hrefAtivo, navItemsPara } from "@/lib/nav-config";

const itens = NAV_GROUPS.flatMap((g) => g.items);

describe("hrefAtivo", () => {
  it("acende só o item mais específico", () => {
    expect(hrefAtivo("/planejamento/modelos/abc", itens)).toBe("/planejamento/modelos");
    expect(hrefAtivo("/planejamento", itens)).toBe("/planejamento");
    expect(hrefAtivo("/rh/catalogos", itens)).toBe("/rh/catalogos");
    expect(hrefAtivo("/rh", itens)).toBe("/rh");
    expect(hrefAtivo("/patrimonio/ti/maquina-1", itens)).toBe("/patrimonio/ti");
    expect(hrefAtivo("/projetos/meu-trabalho", itens)).toBe("/projetos/meu-trabalho");
    expect(hrefAtivo("/projetos/p1/arquivos", itens)).toBe("/projetos");
    expect(hrefAtivo("/arquivos/pendencias", itens)).toBe("/arquivos/pendencias");
    expect(hrefAtivo("/arquivos", itens)).toBe("/arquivos");
  });

  it("casa por segmento, não por prefixo de texto", () => {
    expect(hrefAtivo("/rhx", [{ href: "/rh" }])).toBeNull();
    expect(hrefAtivo("/rh/", [{ href: "/rh" }])).toBe("/rh");
  });

  it("Início só na raiz", () => {
    expect(hrefAtivo("/", itens)).toBe("/");
    expect(hrefAtivo("/chat", [{ href: "/" }])).toBeNull();
  });

  it("sem item correspondente, nada acende", () => {
    expect(hrefAtivo("/versoes", itens)).toBeNull();
  });
});

describe("item Pendências documentais", () => {
  it("fica ao lado de Aprovações, só para quem recebe os avisos de gestão", () => {
    const item = itens.find((i) => i.href === "/arquivos/pendencias");
    expect(item).toMatchObject({ title: "Pendências", permissao: "notificacoes:gestao", tipo: "interno" });
  });
});

describe("item Pedidos do cliente", () => {
  it("fica em Trabalho, só para interno com o gate de marcar Em revisão", () => {
    const item = itens.find((i) => i.href === "/arquivos/pedidos-cliente");
    expect(item).toMatchObject({ title: "Pedidos do cliente", permissao: "arquivos:alterar_status", tipo: "interno" });
    expect(hrefAtivo("/arquivos/pedidos-cliente/abc", itens)).toBe("/arquivos/pedidos-cliente");
  });
});

describe("item Relatórios (horas por tarefa)", () => {
  const relatorios = (permitidas: string[]) =>
    navItemsPara({ permitidas, tipo: "interno", setor: null })
      .flatMap((g) => g.items)
      .find((i) => i.href === "/planejamento/relatorios");

  it("acende só Relatórios, não Planejamento", () => {
    expect(hrefAtivo("/planejamento/relatorios", itens)).toBe("/planejamento/relatorios");
  });

  it("só com planejamento:relatorios — planejamento:ver não basta", () => {
    expect(relatorios(["planejamento:ver"])).toBeUndefined();
    expect(relatorios(["planejamento:relatorios"])).toMatchObject({ title: "Relatórios", tipo: "interno" });
  });
});
