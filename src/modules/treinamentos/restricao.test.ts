import { describe, expect, it } from "vitest";
import { PERMISSOES_CATALOGO } from "@/lib/permissions-catalog";
import {
  avisoPermissaoInexistente,
  chavesDoPublico,
  chavesForaDoCatalogo,
  motivoPermissaoInexistente,
  normalizarPermissoes,
  ondeLeitorVe,
  opcoesDePermissao,
  podeVerVideo,
  restritoParaTela,
  rotuloDaPermissao,
} from "./restricao";

describe("chavesDoPublico (relatório)", () => {
  it("lista vazia = todos", () => expect(chavesDoPublico([])).toBe("todos"));
  it("tira a chave que saiu do catálogo (D9: ninguém a tem)", () =>
    expect(chavesDoPublico(["rh:gerir", "modulo_velho:ver"])).toEqual(["rh:gerir"]));
  it("só chaves mortas = ninguém, nunca todos", () => expect(chavesDoPublico(["modulo_velho:ver"])).toEqual([]));
});

describe("podeVerVideo", () => {
  it("lista vazia = todos", () => expect(podeVerVideo([], new Set())).toBe(true));
  it("basta uma", () => expect(podeVerVideo(["rh:gerir", "planejamento:gerir"], new Set(["planejamento:gerir"]))).toBe(true));
  it("nenhuma em comum = não vê", () => expect(podeVerVideo(["rh:gerir"], new Set(["financeiro:ver"]))).toBe(false));
  it("quem gere vê tudo", () => expect(podeVerVideo(["rh:gerir"], "tudo")).toBe(true));
});

describe("ondeLeitorVe", () => {
  it("tudo = sem filtro", () => expect(ondeLeitorVe("tudo")).toEqual({}));
  it("conjunto = vazio OU alguma", () =>
    expect(ondeLeitorVe(new Set(["rh:gerir"]))).toEqual({
      OR: [{ permissoes: { isEmpty: true } }, { permissoes: { hasSome: ["rh:gerir"] } }],
    }));
  it("conjunto vazio = só os abertos", () =>
    expect(ondeLeitorVe(new Set())).toEqual({ OR: [{ permissoes: { isEmpty: true } }, { permissoes: { hasSome: [] } }] }));
});

it("normalizarPermissoes tira espaço, repetição e ordena", () =>
  expect(normalizarPermissoes([" rh:gerir", "cronograma:gerir", "rh:gerir"])).toEqual(["cronograma:gerir", "rh:gerir"]));

it("chavesForaDoCatalogo", () => expect(chavesForaDoCatalogo(["rh:gerir", "xpto:ver"])).toEqual(["xpto:ver"]));

it("rotuloDaPermissao", () => {
  expect(rotuloDaPermissao("planejamento:gerir")).toBe("Planejamento · Editar EAP, linha de base e aplicar plano");
  expect(rotuloDaPermissao("xpto:ver")).toBe("xpto:ver");
});

it("opcoesDePermissao cobre o catálogo inteiro, id = chave", () => {
  const opcoes = opcoesDePermissao();
  expect(opcoes.length).toBe(PERMISSOES_CATALOGO.flatMap((r) => r.acoes).length);
  expect(opcoes.find((o) => o.id === "rh:gerir")?.detalhe).toBe("rh:gerir");
});

it("restritoParaTela só mostra a quem gere", () => {
  expect(restritoParaTela(["rh:gerir"], "tudo")).toEqual(["rh:gerir"]);
  expect(restritoParaTela(["rh:gerir"], new Set(["rh:gerir"]))).toEqual([]);
});

it("frases", () => {
  expect(motivoPermissaoInexistente("x:y")).toBe("A permissão x:y não existe mais. Tire-a da lista.");
  expect(avisoPermissaoInexistente("x:y")).toBe("Permissão que não existe mais: x:y");
});
