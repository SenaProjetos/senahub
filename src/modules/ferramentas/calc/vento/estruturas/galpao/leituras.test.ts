import { describe, expect, it } from "vitest";
import type { Leitura } from "../leituras";
import { GALPAO_DE_TESTE, galpaoDeReferencia } from "./galpao-de-teste";
import { avisosSemLeituras, leiturasCpi, leiturasDoGalpao, leiturasTab6 } from "./leituras";
import { calcularGalpao } from "./calcular";
import type { EntradaGalpao } from "./entrada";
import { avisoTab9LocaisAb, avisoTab9LocaisTheta } from "./locais";
import { geometriaGalpao } from "./geometria";
import { AVISO_TAB6_AB_ACIMA_DE_4, AVISO_TAB8_ABAIXO_DE_5, avisoTab9Hb } from "./zonas";

const chaves = (ls: Leitura[]) => ls.map((l) => l.chave);
const achar = (ls: Leitura[], chave: string) => ls.find((l) => l.chave === chave);

describe("leiturasDoGalpao — GALPAO_DE_TESTE (duas águas 40 × 30 × 6, θ 8°, a/b 1,33, h/b 0,20)", () => {
  const ls = leiturasDoGalpao(GALPAO_DE_TESTE);

  it("A3B3, Ce em θ, IJ e cpe médio, na ordem", () => {
    expect(chaves(ls)).toEqual(["tab6.a3b3", "tab7.ce", "tab7.ij", "tab7.cpe"]);
  });

  it("Tab. 6 A3B3 pela Nota 3: entre A2B2 (a/b = 1) e −0,2 (a/b = 2)", () => {
    expect(achar(ls, "tab6.a3b3")).toMatchObject({
      tabela: "Tab. 6",
      tipo: "interpolacao",
      entrada: "a/b = 1,33",
      base: "a/b 1 e 2",
      resultado: "−0,40",
    });
  });

  it("Tab. 7 Ce interpolado em θ, só as colunas que mudam entre as linhas", () => {
    expect(achar(ls, "tab7.ce")).toMatchObject({
      tabela: "Tab. 7",
      tipo: "interpolacao",
      entrada: "θ = 8,0°",
      base: "θ 5° e 10°",
      resultado: "EFI −1,08; FH −0,52",
    });
  });

  it("Tab. 7 IJ pela Nota 3: entre FH e −0,2", () => {
    expect(achar(ls, "tab7.ij")).toMatchObject({
      tipo: "interpolacao",
      entrada: "a/b = 1,33",
      base: "a/b 1 e 2",
      resultado: "−0,41",
    });
  });

  it("Tab. 7 cpe médio entre linhas (o pior dos vizinhos), sem o oitão, igual nas duas linhas", () => {
    expect(achar(ls, "tab7.cpe")).toMatchObject({
      tipo: "entre_linhas",
      base: "θ 5° e 10°",
      resultado: "Canto do beiral −1,40; Beiral −1,20; Cumeeira −1,20",
    });
  });

  it("sem paredes (cobertura isolada) a Tab. 6 nem é lida", () => {
    expect(chaves(leiturasDoGalpao(GALPAO_DE_TESTE, { semParedes: true }))).toEqual(["tab7.ce", "tab7.ij", "tab7.cpe"]);
  });
});

describe("leiturasDoGalpao — casos", () => {
  it("duas águas com a/b = 2, θ = 10° e quatro faces: tudo em linha tabelada, lista vazia", () => {
    expect(leiturasDoGalpao(galpaoDeReferencia({ a: 60, b: 30, inclinacao: { modo: "graus", valor: 10 } }))).toEqual([]);
  });

  it("a/b = 1,5 está na linha 1–3/2 da Tab. 6; só as Notas 3 (A3B3 e IJ) interpolam", () => {
    const ls = leiturasDoGalpao(galpaoDeReferencia({ a: 45, b: 30, inclinacao: { modo: "graus", valor: 10 } }));
    expect(chaves(ls)).toEqual(["tab6.a3b3", "tab7.ij"]);
  });

  it("a/b = 1,8: Tab. 6 interpolada entre as linhas 3/2 e 2", () => {
    const l = achar(leiturasDoGalpao(galpaoDeReferencia({ a: 54, b: 30, inclinacao: { modo: "graus", valor: 10 } })), "tab6.ab")!;
    expect(l).toMatchObject({ tipo: "interpolacao", entrada: "a/b = 1,80", base: "a/b 3/2 e 2" });
    // h/b 0,2 (≤ 1/2): A2B2 −0,5 → −0,4 em 0,6 do caminho = −0,44; A1B1, C e A são iguais nas duas linhas e não saem.
    expect(l.resultado).toContain("A2B2 −0,44");
    expect(l.resultado).not.toContain("A1B1");
  });

  it("a/b = 5 → extrapolação da Tab. 6, com a frase do aviso", () => {
    const l = achar(leiturasDoGalpao(galpaoDeReferencia({ a: 150, b: 30 })), "tab6.ab4");
    expect(l).toMatchObject({ tipo: "extrapolacao", tabela: "Tab. 6", entrada: "a/b = 5,00", texto: AVISO_TAB6_AB_ACIMA_DE_4 });
  });

  it("uma água com θ = 3° → extensão da Nota 2 da Tab. 8, e a Tab. 7 interpolada", () => {
    const ls = leiturasDoGalpao(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 3 } }));
    expect(achar(ls, "tab8.nota2")).toMatchObject({ tipo: "extensao", tabela: "Tab. 8", texto: AVISO_TAB8_ABAIXO_DE_5 });
    expect(achar(ls, "tab7.ce")).toMatchObject({ base: "θ 0° e 5°" });
    expect(chaves(ls).some((c) => c.startsWith("tab8.") && c !== "tab8.nota2")).toBe(false);
  });

  it("uma água com θ = 12°: Ce e cpe médio da Tab. 8 e IJ pela Nota 1", () => {
    const ls = leiturasDoGalpao(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 12 } }));
    expect(chaves(ls)).toEqual(["tab6.a3b3", "tab8.ce", "tab8.ij", "tab8.cpe"]);
    expect(achar(ls, "tab8.ce")).toMatchObject({ base: "θ 10° e 15°" });
    expect(achar(ls, "tab8.ce")!.resultado).toContain("90° HI −0,96");
    // H1 −2,0 / −1,8 → −2,0; H2 −1,5 / −0,9 → −1,5; He e Le −2,0 nas duas e não saem.
    expect(achar(ls, "tab8.cpe")).toMatchObject({ tipo: "entre_linhas", resultado: "H1 −2,00; H2 −1,50; L1 −2,00; L2 −1,50" });
  });

  it("uma água com θ = 10° e a/b = 2: nenhuma leitura da Tab. 8", () => {
    const ls = leiturasDoGalpao(galpaoDeReferencia({ cobertura: "uma_agua", a: 60, inclinacao: { modo: "graus", valor: 10 } }));
    expect(ls).toEqual([]);
  });

  it("calha central com a/b 1,5: Tab. 9 interpolada e as ações locais pela figura de a/b = 2", () => {
    const e = galpaoDeReferencia({ cobertura: "calha_central", a: 30, b: 20, h: 10, inclinacao: { modo: "graus", valor: 10 } });
    const ls = leiturasDoGalpao(e);
    expect(achar(ls, "tab9.ab")).toMatchObject({ tipo: "interpolacao", base: "a/b 1 e 2" });
    expect(achar(ls, "tab9.locais")).toMatchObject({ tipo: "extrapolacao", texto: avisoTab9LocaisAb(geometriaGalpao(e)) });
  });

  it("calha central com h/b 0,52: a Tab. 9 (h/b = 0,5) estendida, com a frase do aviso", () => {
    const e = galpaoDeReferencia({ cobertura: "calha_central", a: 40, b: 20, h: 10.4, inclinacao: { modo: "graus", valor: 10 } });
    expect(achar(leiturasDoGalpao(e), "tab9.hb")).toMatchObject({ tipo: "extrapolacao", texto: avisoTab9Hb(geometriaGalpao(e)) });
  });

  it("calha central com h'p/h = 0,07: entre as linhas da Tab. 9, com os valores lidos e a frase", () => {
    const e = galpaoDeReferencia({
      cobertura: "calha_central",
      a: 40,
      b: 20,
      h: 10,
      platibanda: 0.7,
      inclinacao: { modo: "graus", valor: 10 },
    });
    const l = achar(leiturasDoGalpao(e), "tab9.hp");
    // a/b = 2: GH −0,3 → −0,5 e EG −0,4 → −0,5 mudam entre as linhas; EF e FH são iguais nas duas.
    expect(l).toMatchObject({ tipo: "entre_linhas", entrada: "h'p/h = 0,07", resultado: "GH −0,50; EG −0,50" });
    expect(l!.texto).toContain("h'p/h = 0,07");
  });

  it("calha central com θ = −12°: ações locais pela figura de −10° (a mais próxima)", () => {
    const e = galpaoDeReferencia({ cobertura: "calha_central", a: 40, b: 20, h: 10, inclinacao: { modo: "graus", valor: 12 } });
    expect(achar(leiturasDoGalpao(e), "tab9.locais.theta")).toMatchObject({
      tipo: "entre_linhas",
      resultado: "figura de θ = −10°",
      texto: avisoTab9LocaisTheta(geometriaGalpao(e)),
    });
  });

  it("calha central fora da Tab. 9 (a/b > 2): pendência do motor, nem a folga de h/b vira leitura", () => {
    const e = galpaoDeReferencia({ cobertura: "calha_central", a: 50, b: 20, h: 10.4, inclinacao: { modo: "graus", valor: 10 } });
    expect(chaves(leiturasDoGalpao(e)).filter((c) => c.startsWith("tab9."))).toEqual([]);
  });

  it("entrada com problema: lista vazia", () => {
    expect(leiturasDoGalpao(galpaoDeReferencia({ a: 20, b: 30 }))).toEqual([]);
  });

  it("cpi de abertura dominante entra na lista do galpão", () => {
    const ls = leiturasDoGalpao(galpaoDeReferencia({ a: 60, inclinacao: { modo: "graus", valor: 10 }, cpi: { tipo: "barlavento", proporcao: 2.5 } }));
    expect(chaves(ls)).toEqual(["cpi.barlavento"]);
  });
});

describe("leiturasTab6", () => {
  it("h/b acima de 6: sem valor na norma, sem leitura (é pendência)", () => {
    expect(leiturasTab6(7, 1.8)).toEqual([]);
  });
});

describe("leiturasCpi", () => {
  it("proporção 2,5 → 0,55 entre 2 e 3", () => {
    expect(leiturasCpi({ tipo: "barlavento", proporcao: 2.5 })).toEqual([
      expect.objectContaining({ chave: "cpi.barlavento", tipo: "interpolacao", base: "proporção 2 e 3", resultado: "0,55" }),
    ]);
  });

  it("proporção tabelada, de 6 em diante ou outra condição: nada", () => {
    expect(leiturasCpi({ tipo: "barlavento", proporcao: 3 })).toEqual([]);
    expect(leiturasCpi({ tipo: "barlavento", proporcao: 8 })).toEqual([]);
    expect(leiturasCpi({ tipo: "quatro_faces" })).toEqual([]);
  });
});

describe("paridade com os avisos do motor", () => {
  const casos: [string, EntradaGalpao][] = [
    ["GALPAO_DE_TESTE", GALPAO_DE_TESTE],
    ["a/b 5", galpaoDeReferencia({ a: 150, b: 30 })],
    ["uma água θ 3°", galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 3 } })],
    ["calha h/b 0,53", galpaoDeReferencia({ cobertura: "calha_central", a: 30, b: 20, h: 10.6, inclinacao: { modo: "graus", valor: 10 } })],
    ["calha θ −12°", galpaoDeReferencia({ cobertura: "calha_central", a: 30, b: 20, h: 10, inclinacao: { modo: "graus", valor: 12 } })],
  ];

  it.each(casos)("%s: todo aviso que é leitura tem a leitura, e sai da lista de quem mostra", (_nome, e) => {
    const g = geometriaGalpao(e);
    const viramLeitura = [
      AVISO_TAB6_AB_ACIMA_DE_4,
      AVISO_TAB8_ABAIXO_DE_5,
      avisoTab9Hb(g),
      avisoTab9LocaisAb(g),
      avisoTab9LocaisTheta(g),
    ];
    const avisos = calcularGalpao(e).avisos;
    const ls = leiturasDoGalpao(e);
    const restantes = avisosSemLeituras(avisos, ls);
    for (const texto of viramLeitura) {
      expect(restantes).not.toContain(texto);
      if (avisos.includes(texto)) expect(ls.some((l) => l.texto === texto), texto).toBe(true);
    }
  });

  it("os casos exercitam os avisos (a lista de avisos do motor não é vazia de leituras)", () => {
    const presentes = casos.flatMap(([, e]) => {
      const g = geometriaGalpao(e);
      const textos = [AVISO_TAB6_AB_ACIMA_DE_4, AVISO_TAB8_ABAIXO_DE_5, avisoTab9Hb(g), avisoTab9LocaisAb(g), avisoTab9LocaisTheta(g)];
      return calcularGalpao(e).avisos.filter((a) => textos.includes(a));
    });
    expect(presentes.length).toBeGreaterThanOrEqual(5);
  });
});

describe("avisosSemLeituras", () => {
  it("tira o aviso cuja frase é o texto de uma leitura", () => {
    const ls = leiturasDoGalpao(galpaoDeReferencia({ a: 150, b: 30 }));
    expect(avisosSemLeituras([AVISO_TAB6_AB_ACIMA_DE_4, "outro"], ls)).toEqual(["outro"]);
    expect(avisosSemLeituras([AVISO_TAB6_AB_ACIMA_DE_4], [])).toEqual([AVISO_TAB6_AB_ACIMA_DE_4]);
  });
});
