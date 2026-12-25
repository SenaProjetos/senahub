import { describe, expect, it } from "vitest";
import type { MemoriaDoc, MemoriaSecao } from "../../../../memoria";
import type { BaseMemoriaVento, ContextoMemoriaVento } from "../../memoria";
import { calcularGalpao } from "./calcular";
import { GALPAO_DE_TESTE, galpaoDeReferencia } from "./galpao-de-teste";
import { memoriaGalpao } from "./memoria";
import { leiturasDoGalpao } from "./leituras";
import { AVISO_TAB6_AB_ACIMA_DE_4 } from "./zonas";

const BASE: BaseMemoriaVento = {
  ferramenta: "vento-galpao-nbr6123-2023",
  titulo: "Vento — Galpão teste",
  geradoEm: "2026-12-22T12:00:00.000Z",
  autor: "Eng. Teste",
};

const CTX: ContextoMemoriaVento = {
  origem: { v0: "Isopleta da Figura 1, conferido" },
  confirmacoes: [
    { item: "v0", por: "Eng. Teste", em: "2026-12-22T11:00:00.000Z" },
    { item: "cpi", por: "Eng. Teste", em: "2026-12-22T11:05:00.000Z" },
  ],
};

const gerar = (e = GALPAO_DE_TESTE, ctx = CTX): MemoriaDoc => memoriaGalpao(e, calcularGalpao(e), ctx, BASE);
const secao = (doc: MemoriaDoc, trecho: string): MemoriaSecao => {
  const s = doc.secoes.find((x) => x.titulo.includes(trecho));
  if (!s) throw new Error(`sem a seção "${trecho}": ${doc.secoes.map((x) => x.titulo).join(" | ")}`);
  return s;
};
const texto = (s: MemoriaSecao) =>
  [
    ...(s.paragrafos ?? []),
    ...(s.valores ?? []).flatMap((v) => [v.descricao, String(v.valor), v.formula ?? "", v.substituicao ?? ""]),
    ...(s.tabelas ?? []).flatMap((t) => [t.titulo ?? "", ...t.colunas, ...t.linhas.flat().map(String)]),
    ...(s.notas ?? []),
  ].join("\n");

describe("memoriaGalpao — galpão do memorial (duas águas 40 × 30)", () => {
  const doc = gerar();

  it("sete seções numeradas, na ordem da spec", () => {
    const ordem = [
      "Objetivo",
      "Base normativa e convenção de sinais",
      "Dados de entrada",
      "Vk e q",
      "Coeficientes, pressões e esforços",
      "Limites de validade",
      "Notas e responsabilidade técnica",
    ];
    expect(doc.secoes).toHaveLength(7);
    ordem.forEach((t, i) => expect(doc.secoes[i]!.titulo).toBe(`${i + 1}. ${t}`));
    expect(doc.ferramenta).toBe("vento-galpao-nbr6123-2023");
    expect(doc.norma).toContain("NBR 6123:2023");
  });

  it("a tabela de zonas do caso 0° com cpi −0,30 tem a linha A1 com −0,26 kN/m² (−0,026 tf/m²)", () => {
    const s5 = secao(doc, "Coeficientes, pressões e esforços");
    const tabela = s5.tabelas!.find((t) => t.titulo?.startsWith("Zonas — Vento a 0°, cpi −0,30"));
    expect(tabela, "tabela de zonas do caso 0|-0.3").toBeDefined();
    expect(tabela!.colunas).toEqual([
      "Zona",
      "Superfície",
      "Retângulo (m)",
      "q (kN/m²)",
      "Ce",
      "cpi",
      "Ce − cpi",
      "Pressão kN/m² (tf/m²)",
    ]);
    const a1 = tabela!.linhas.filter((l) => l[0] === "A1");
    expect(a1.length).toBeGreaterThan(0);
    expect(a1.some((l) => String(l[7]) === "−0,26 kN/m² (−0,026 tf/m²)")).toBe(true);
  });

  it("cada caso tem planta e corte; são 8 casos", () => {
    const s5 = secao(doc, "Coeficientes, pressões e esforços");
    const plantas = s5.imagens!.filter((i) => i.titulo?.startsWith("Planta das zonas"));
    const cortes = s5.imagens!.filter((i) => i.titulo?.startsWith("Corte do pórtico"));
    expect(plantas).toHaveLength(8);
    expect(cortes).toHaveLength(8);
    for (const i of s5.imagens!) expect(i.svg.startsWith("<svg")).toBe(true);
  });

  it("traz grupos de pórticos, nós, envoltória, terças, ações locais e atrito", () => {
    const t = texto(secao(doc, "Coeficientes, pressões e esforços"));
    for (const trecho of [
      "Pórticos — Vento a 0°",
      "Nós — Vento a 0°",
      "Envoltória por barra",
      "Terças de cobertura",
      "Terças de fechamento",
      "Ações locais — Vento a 0°",
      "Atrito",
    ]) {
      expect(t, trecho).toContain(trecho);
    }
  });

  it("os itens confirmados e a origem dos dados aparecem", () => {
    const t = texto(secao(doc, "Dados de entrada"));
    expect(t).toContain("Isopleta da Figura 1, conferido");
    expect(t).toContain("Velocidade básica V0");
    expect(t).toContain("Pressão interna (cpi)");
    expect(t).toContain("Eng. Teste");
    expect(t).toContain("Digitado");
  });

  it("as escolhas confirmadas saem com o rótulo do galpão, não o do edifício", () => {
    const ctx = { origem: {}, confirmacoes: [{ item: "escolhas", por: "Eng. Teste", em: "2026-12-22T11:00:00.000Z" }] };
    const t = texto(secao(gerar(GALPAO_DE_TESTE, ctx), "Dados de entrada"));
    expect(t).toContain("Escolhas (categoria, classe, S3 e demais parâmetros do cálculo)");
    expect(t).not.toContain("sistema estrutural");
  });

  it("sem itens confirmados diz isso", () => {
    const t = texto(secao(gerar(GALPAO_DE_TESTE, { origem: {}, confirmacoes: [] }), "Dados de entrada"));
    expect(t).toContain("Nenhum item confirmado");
  });

  it("a seção 4 mostra Vk e q por direção, estrutura e vedação", () => {
    const s4 = secao(doc, "Vk e q");
    expect(s4.tabelas).toHaveLength(4);
    expect(texto(s4)).toContain("Vk = V0·S1·S2·S3");
    expect(texto(s4)).toContain("q = 0,613·Vk²");
  });

  it("a seção 7 diz que a envoltória é dos esforços, nunca dos coeficientes", () => {
    expect(texto(secao(doc, "Notas e responsabilidade técnica"))).toContain(
      "a envoltória é tomada nos esforços do modelo, nunca nos coeficientes",
    );
  });

  it("a convenção de sinais está na seção 2", () => {
    const t = texto(secao(doc, "Base normativa"));
    expect(t).toContain("(Ce − cpi)·q");
    expect(t).toContain("sucção");
  });
});

describe("memoriaGalpao — avisos e limites", () => {
  it("uma água: as envoltórias dizem que cobrem só 0°/90°/180°/270°; duas águas sem o sufixo", () => {
    const titulos = (doc: MemoriaDoc) => secao(doc, "Coeficientes").tabelas!.map((t) => t.titulo ?? "");
    const uma = titulos(gerar(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } })));
    const envoltorias = uma.filter((t) => t.includes("nvoltória"));
    expect(envoltorias.length).toBe(3);
    for (const t of envoltorias) expect(t).toContain("(0°/90°/180°/270°)");
    expect(titulos(gerar()).some((t) => t.includes("(0°/90°/180°/270°)"))).toBe(false);
  });

  it("os avisos do motor aparecem na seção 6, um a um", () => {
    const e = galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 3 } });
    const r = calcularGalpao(e);
    expect(r.avisos.length).toBeGreaterThan(0);
    const t = texto(secao(memoriaGalpao(e, r, CTX, BASE), "Limites de validade"));
    for (const aviso of r.avisos) expect(t).toContain(aviso);
  });

  it("os limites do tipo (o que não cobre) estão na seção 6", () => {
    const t = texto(secao(gerar(), "Limites de validade"));
    for (const trecho of ["shed", "torres reticuladas", "6.3.3", "análise dinâmica"]) expect(t).toContain(trecho);
  });

  it("uma água: a tabela dos ±45° entra na seção 5", () => {
    const e = galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } });
    const t = texto(secao(memoriaGalpao(e, calcularGalpao(e), CTX, BASE), "Coeficientes, pressões e esforços"));
    expect(t).toContain("Direções de 45°");
  });

  it("duas águas não tem a tabela dos ±45°", () => {
    expect(texto(secao(gerar(), "Coeficientes, pressões e esforços"))).not.toContain("Direções de 45°");
  });

  it("q em faixas de altura: a tabela da direção lista uma linha por faixa de parede", () => {
    const e = galpaoDeReferencia({ modoQ: "faixas", cortes: [3] });
    const s4 = secao(memoriaGalpao(e, calcularGalpao(e), CTX, BASE), "Vk e q");
    expect(s4.tabelas![0]!.linhas.filter((l) => String(l[0]).startsWith("Parede"))).toHaveLength(2);
  });

  it("calha central roda sem lançar", () => {
    const e = galpaoDeReferencia({
      cobertura: "calha_central",
      a: 40,
      b: 30,
      h: 15,
      platibanda: 1.5,
      inclinacao: { modo: "graus", valor: 12 },
    });
    const doc = memoriaGalpao(e, calcularGalpao(e), CTX, BASE);
    expect(doc.secoes).toHaveLength(7);
  });

  it("entrada com pendência (nada calculado, qVedacao nulo) não lança e lista a pendência na seção 6", () => {
    const e = galpaoDeReferencia({ a: 20, b: 30 });
    const r = calcularGalpao(e);
    expect(r.qVedacao).toBeNull();
    const doc = memoriaGalpao(e, r, CTX, BASE);
    expect(doc.secoes).toHaveLength(7);
    expect(texto(secao(doc, "Limites de validade"))).toContain("a é o comprimento (a ≥ b)");
    expect(secao(doc, "Vk e q").tabelas ?? []).toHaveLength(0);
  });

  it("não muda a entrada nem o resultado", () => {
    const e = galpaoDeReferencia();
    const r = calcularGalpao(e);
    const antes = JSON.stringify([e, r]);
    memoriaGalpao(e, r, CTX, BASE);
    expect(JSON.stringify([e, r])).toBe(antes);
  });
});

describe("memoriaGalpao — altura de referência e atrito", () => {
  it("calha central: a seção 4 e a nota da seção 7 trazem a MESMA altura (o beiral h, não o topo da platibanda)", () => {
    const e = galpaoDeReferencia({
      cobertura: "calha_central",
      h: 15,
      platibanda: 1.5,
      inclinacao: { modo: "graus", valor: 12 },
    });
    const r = calcularGalpao(e);
    expect(r.geometria.H).toBeCloseTo(16.5, 9);
    const doc = memoriaGalpao(e, r, CTX, BASE);
    const s7 = texto(secao(doc, "Notas e responsabilidade técnica"));
    expect(s7).toContain("classe A em z = 15,00 m");
    expect(s7).not.toContain("classe A em z = 16,50 m");
    expect(texto(secao(doc, "Vk e q"))).toContain("z = 15,00 m");
  });

  it("duas águas: a nota da seção 7 traz H", () => {
    const r = calcularGalpao(GALPAO_DE_TESTE);
    const t = texto(secao(memoriaGalpao(GALPAO_DE_TESTE, r, CTX, BASE), "Notas e responsabilidade técnica"));
    expect(t).toContain(`classe A em z = ${r.geometria.H.toFixed(2).replace(".", ",")} m`);
  });

  it("o atrito mostra ℓ1, ℓ2, h e se entra, sem repetir o critério da norma", () => {
    const e = GALPAO_DE_TESTE;
    const doc = memoriaGalpao(e, calcularGalpao(e), CTX, BASE);
    const s5 = secao(doc, "Coeficientes, pressões e esforços");
    const tabela = s5.tabelas!.find((t) => t.titulo === "Atrito")!;
    expect(tabela.colunas).toEqual(["Vento", "ℓ1 (m)", "ℓ2 (m)", "h (m)", "Entra na análise", "Telhado kN (tf)", "Paredes kN (tf)", "Total kN (tf)"]);
    const a0 = tabela.linhas.find((l) => l[0] === "0°")!;
    expect(a0.slice(1, 5)).toEqual(["30,00", "40,00", "6,00", "Sim"]);
    const t = texto(s5);
    expect(t).not.toContain("ℓ2/h > 4");
    expect(t).not.toContain("ℓ2/ℓ1 > 4");
  });
});

describe("memoriaGalpao — leituras de tabela", () => {
  const APROVACAO = { por: "Fulano", em: "2026-12-25T14:30:00.000Z", justificativa: "Galpão longo: a linha de 2 a 4 vale." };

  it("com leituras aprovadas: a seção sai logo depois dos dados de entrada, com a aprovação do RT", () => {
    const e = galpaoDeReferencia({ a: 150, b: 30 });
    const r = calcularGalpao(e);
    const doc = memoriaGalpao(e, r, { ...CTX, leituras: { lista: leiturasDoGalpao(e), aprovacao: APROVACAO } }, BASE);
    expect(doc.secoes).toHaveLength(8);
    expect(doc.secoes[3]!.titulo).toBe("4. Interpolações, extrapolações e extensões");
    expect(doc.secoes[4]!.titulo).toBe("5. Vk e q");
    const t = texto(doc.secoes[3]!);
    expect(t).toContain("Ciente e aprovado pelo responsável técnico: Fulano, em");
    expect(t).toContain(APROVACAO.justificativa);
    // O aviso que virou leitura sai na seção das leituras e não de novo nos limites.
    expect(r.avisos).toContain(AVISO_TAB6_AB_ACIMA_DE_4);
    expect(t).toContain(AVISO_TAB6_AB_ACIMA_DE_4);
    expect(texto(secao(doc, "Limites de validade"))).not.toContain(AVISO_TAB6_AB_ACIMA_DE_4);
  });

  it("sem leituras: a seção não sai", () => {
    const e = galpaoDeReferencia({ a: 60, b: 30, inclinacao: { modo: "graus", valor: 10 } });
    const doc = memoriaGalpao(e, calcularGalpao(e), { ...CTX, leituras: { lista: leiturasDoGalpao(e), aprovacao: null } }, BASE);
    expect(doc.secoes).toHaveLength(7);
    expect(doc.secoes.map(texto).join("\n")).not.toContain("Interpolações, extrapolações");
  });
});
