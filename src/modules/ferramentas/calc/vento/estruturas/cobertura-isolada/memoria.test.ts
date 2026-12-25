import { describe, expect, it } from "vitest";
import type { MemoriaDoc, MemoriaSecao } from "../../../../memoria";
import type { BaseMemoriaVento, ContextoMemoriaVento } from "../../memoria";
import { AVISO_COLUNAS, AVISO_PLACAS_RETICULADOS, calcularCoberturaIsolada } from "./calcular";
import { COBERTURA_DE_TESTE, coberturaDeReferencia } from "./cobertura-de-teste";
import type { EntradaCobertura } from "./entrada";
import { memoriaCoberturaIsolada } from "./memoria";
import { leiturasDaCobertura } from "./leituras";
import { metodoDaCobertura } from "./metodo";

const BASE: BaseMemoriaVento = {
  ferramenta: "vento-cobertura-isolada-nbr6123-2023",
  titulo: "Vento — Cobertura teste",
  geradoEm: "2026-12-23T12:00:00.000Z",
  autor: "Eng. Teste",
};

const CTX: ContextoMemoriaVento = {
  origem: { v0: "Isopleta da Figura 1, conferido" },
  confirmacoes: [
    { item: "v0", por: "Eng. Teste", em: "2026-12-23T11:00:00.000Z" },
    { item: "cpi", por: "Eng. Teste", em: "2026-12-23T11:05:00.000Z" },
  ],
};

const gerar = (e: EntradaCobertura = COBERTURA_DE_TESTE): MemoriaDoc =>
  memoriaCoberturaIsolada(e, calcularCoberturaIsolada(e), CTX, BASE);

const texto = (s: MemoriaSecao) =>
  [
    s.titulo,
    ...(s.paragrafos ?? []),
    ...(s.valores ?? []).flatMap((v) => [v.simbolo ?? "", v.descricao, String(v.valor), v.formula ?? "", v.substituicao ?? ""]),
    ...(s.tabelas ?? []).flatMap((t) => [t.titulo ?? "", ...t.colunas, ...t.linhas.flat().map(String)]),
    ...(s.imagens ?? []).flatMap((i) => [i.titulo ?? "", i.svg]),
    ...(s.notas ?? []),
  ].join("\n");
const tudo = (doc: MemoriaDoc) => doc.secoes.map(texto).join("\n");
const secao = (doc: MemoriaDoc, trecho: string): MemoriaSecao => {
  const s = doc.secoes.find((x) => x.titulo.includes(trecho));
  if (!s) throw new Error(`sem a seção "${trecho}": ${doc.secoes.map((x) => x.titulo).join(" | ")}`);
  return s;
};

const ORDEM = [
  "Objetivo",
  "Base normativa e convenção de sinais",
  "Dados de entrada",
  "Vk e q",
  "Coeficientes, pressões e esforços",
  "Limites de validade",
  "Notas e responsabilidade técnica",
];

describe("memoriaCoberturaIsolada — memorial vento1 (método 2)", () => {
  const doc = gerar();
  const s5 = secao(doc, "Coeficientes, pressões e esforços");

  it("sete seções numeradas e o subtítulo da cobertura isolada", () => {
    expect(doc.subtitulo).toBe("Vento em cobertura isolada");
    expect(doc.ferramenta).toBe("vento-cobertura-isolada-nbr6123-2023");
    expect(doc.secoes).toHaveLength(7);
    ORDEM.forEach((t, i) => expect(doc.secoes[i]!.titulo).toBe(`${i + 1}. ${t}`));
  });

  it("a seção 5 abre com o cartão Método e o motivo", () => {
    expect(s5.paragrafos![0]).toBe("Método: edificação fechada com cpi de obstrução (7.2.1).");
    expect(s5.paragrafos![1]).toContain("7,5 m < 0,5·ℓ2 = 15 m");
    expect(s5.paragrafos!.join("\n")).toContain("obstrução na borda de sotavento");
  });

  it("o título de cada caso diz o que o cpi significa", () => {
    const t = texto(s5);
    expect(t).toContain("Vento a 90°, cpi +0,80 (obstrução na borda de sotavento)");
    expect(t).toContain("cpi −0,30 (obstrução na borda de barlavento)");
    expect(t).not.toContain("(informado)");
  });

  it("os valores do memorial: −4,945 kN/m no pórtico e Ft = 315,63 kN", () => {
    const t = texto(s5);
    expect(t).toContain("−4,945");
    expect(t).toContain("315,63");
    expect(t).toContain("Ft = 0,5·q·a·b");
  });

  it("atrito por largura de influência: pórticos de extremidade (19,73 kN) e intermediários (39,45 kN)", () => {
    const atrito = s5.tabelas!.find((tb) => tb.titulo?.startsWith("Atrito"))!;
    const rotulos = atrito.linhas.map((l) => l[3]);
    expect(rotulos).toEqual([
      "Pórticos de extremidade",
      "Pórticos intermediários",
      "Pórticos de extremidade",
      "Pórticos intermediários",
    ]);
    expect(String(atrito.linhas[0]![6])).toContain("19,73");
    expect(String(atrito.linhas[1]![6])).toContain("39,45");
    expect(texto(s5)).toContain("Ft × largura de influência ÷ a");
  });

  it("Tabela 25 só na seção de limites", () => {
    for (const s of doc.secoes) {
      if (s.titulo.includes("Limites de validade")) continue;
      expect(texto(s), s.titulo).not.toMatch(/Tabela 25|Tab\. 25/);
    }
    expect(texto(secao(doc, "Limites de validade"))).toContain("Tabela 25");
  });

  it("nada do método 1 e nenhuma parede com valores", () => {
    const t = tudo(doc);
    expect(t).not.toMatch(/[Cc]arregamento/);
    expect(t).not.toContain("Panos —");
    expect(t).not.toMatch(/Parede y|Empena x|Terças de fechamento|Coluna y/);
  });

  it("vedações ±2,0 e os avisos fixos nos limites", () => {
    expect(texto(s5)).toContain("Vedações");
    const notas = secao(doc, "Limites de validade").notas!.join("\n");
    expect(notas).toContain(AVISO_COLUNAS);
    expect(notas).toContain(AVISO_PLACAS_RETICULADOS);
    expect(notas).toContain("caso independente");
  });
});

describe("memoriaCoberturaIsolada — método 1", () => {
  const duas = gerar(coberturaDeReferencia({ h: 16 }));
  const uma = gerar(coberturaDeReferencia({ cobertura: "uma_agua", h: 16, inclinacao: { modo: "graus", valor: 10 } }));

  it("escreve o sentido e nunca fala em cpi", () => {
    for (const doc of [duas, uma]) {
      const t = tudo(doc);
      expect(t).toContain("↑ levanta a cobertura");
      expect(t).toContain("↓ comprime a cobertura");
      expect(t.toLowerCase()).not.toContain("cpi");
    }
  });

  it("cartão Método das tabelas, panos por caso, pórticos, envoltória e terças; nada do método 2", () => {
    const s5 = secao(duas, "Coeficientes, pressões e esforços");
    expect(s5.paragrafos![0]).toBe("Método: Tabela 25 da cobertura isolada de duas águas (7.2.1).");
    const titulos = s5.tabelas!.map((t) => t.titulo ?? "");
    expect(titulos.filter((t) => t.startsWith("Panos — "))).toHaveLength(4);
    expect(titulos.filter((t) => t.startsWith("Pórticos — "))).toHaveLength(4);
    expect(titulos.some((t) => t.startsWith("Envoltória por barra"))).toBe(true);
    expect(titulos.some((t) => t.startsWith("Terças"))).toBe(true);
    expect(titulos.some((t) => t.startsWith("Zonas — "))).toBe(false);
    expect(texto(s5)).toContain("beira");
    expect(s5.imagens!.filter((i) => i.titulo?.startsWith("Corte do pórtico"))).toHaveLength(4);
  });

  it("uma água: tabela dos dois valores de borda por caso", () => {
    const s5 = secao(uma, "Coeficientes, pressões e esforços");
    const bordas = s5.tabelas!.filter((t) => t.titulo?.startsWith("Valores nas bordas — "));
    expect(bordas.length).toBeGreaterThan(0);
    expect(bordas[0]!.linhas).toHaveLength(2);
  });
});

describe("memoriaCoberturaIsolada — entrada com pendência", () => {
  it("não lança e diz que nada foi calculado", () => {
    const doc = gerar(coberturaDeReferencia({ v0: 0 }));
    expect(doc.secoes).toHaveLength(7);
    expect(texto(secao(doc, "Coeficientes, pressões e esforços"))).toContain("pendências");
    expect(secao(doc, "Limites de validade").notas!.some((n) => n.startsWith("Pendência:"))).toBe(true);
  });
});

describe("memoriaCoberturaIsolada — leituras de tabela", () => {
  const APROVACAO = { por: "Fulano", em: "2026-12-25T14:30:00.000Z", justificativa: "Quase plana: como edificação fechada." };

  it("extensão aprovada: a seção sai depois dos dados de entrada, com o motivo por extenso e a aprovação do RT", () => {
    const e = coberturaDeReferencia({ h: 20, inclinacao: { modo: "porcento", valor: 5 } });
    const r = calcularCoberturaIsolada(e);
    const ctx = { ...CTX, leituras: { lista: leiturasDaCobertura(e), aprovacao: APROVACAO } };
    const doc = memoriaCoberturaIsolada(e, r, ctx, BASE);
    expect(doc.secoes).toHaveLength(8);
    expect(doc.secoes[3]!.titulo).toBe("4. Interpolações, extrapolações e extensões");
    const t = texto(doc.secoes[3]!);
    expect(t).toContain("Ciente e aprovado pelo responsável técnico: Fulano, em");
    const motivo = metodoDaCobertura(e).motivo;
    expect(t).toContain(motivo);
    expect(r.avisos).toContain(motivo);
    expect(secao(doc, "Limites de validade").notas).not.toContain(`Aviso: ${motivo}`);
  });

  it("método 1 (sem leituras): a seção não sai", () => {
    const e = coberturaDeReferencia({ h: 16 });
    const doc = memoriaCoberturaIsolada(e, calcularCoberturaIsolada(e), { ...CTX, leituras: { lista: leiturasDaCobertura(e), aprovacao: null } }, BASE);
    expect(doc.secoes).toHaveLength(7);
    expect(tudo(doc)).not.toContain("Interpolações, extrapolações");
  });
});
