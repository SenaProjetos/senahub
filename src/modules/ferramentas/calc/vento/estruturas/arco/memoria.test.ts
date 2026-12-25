import { describe, expect, it } from "vitest";
import type { MemoriaDoc, MemoriaSecao } from "../../../../memoria";
import type { BaseMemoriaVento, ContextoMemoriaVento } from "../../memoria";
import { fmtKnTf } from "../unidades";
import { ARCO_ABERTO_DE_TESTE, ARCO_DE_TESTE, arcoDeReferencia } from "./arco-de-teste";
import {
  AVISO_CASOS_INDEPENDENTES,
  AVISO_ORIENTACAO_623,
  AVISO_SECAO_CIRCULAR,
  AVISO_TAB18_A_20,
  calcularArco,
} from "./calcular";
import { TEXTO_EXTENSAO_ABERTO } from "./casos";
import type { EntradaArco } from "./entrada";
import { memoriaArco } from "./memoria";

const BASE: BaseMemoriaVento = {
  ferramenta: "vento-arco-nbr6123-2023",
  titulo: "Vento — Arco teste",
  geradoEm: "2026-12-25T12:00:00.000Z",
  autor: "Eng. Teste",
};

const ctxDe = (e: EntradaArco, aprovado = true): ContextoMemoriaVento => ({
  origem: { v0: "Isopleta da Figura 1, conferido" },
  confirmacoes: [{ item: "v0", por: "Eng. Teste", em: "2026-12-25T11:00:00.000Z" }],
  leituras: {
    lista: calcularArco(e).leituras,
    aprovacao: aprovado
      ? { por: "Eng. Teste", em: "2026-12-25T11:30:00.000Z", justificativa: "Leituras conferidas com o memorial vento2." }
      : null,
  },
});

const gerar = (e: EntradaArco, aprovado = true): MemoriaDoc => memoriaArco(e, calcularArco(e), ctxDe(e, aprovado), BASE);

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

const FRASE_METODO_BAIXO = "e o caso para baixo em 90°/270° pela opção do RT";
const FRASE_BASE_BAIXO = "No caso para baixo (sem cpi)";

const ORDEM = [
  "Objetivo",
  "Base normativa e convenção de sinais",
  "Dados de entrada",
  "Interpolações, extrapolações e extensões",
  "Vk e q",
  "Coeficientes, pressões e esforços",
  "Limites de validade",
  "Notas e responsabilidade técnica",
];

describe("memoriaArco — memorial vento2, fechado", () => {
  const r = calcularArco(ARCO_DE_TESTE);
  const doc = gerar(ARCO_DE_TESTE);
  const t = tudo(doc);
  const s5 = secao(doc, "Coeficientes, pressões e esforços");

  it("oito seções numeradas, com a das leituras antes dos resultados, e o subtítulo do arco", () => {
    expect(doc.subtitulo).toBe("Vento em cobertura em arco");
    expect(doc.ferramenta).toBe("vento-arco-nbr6123-2023");
    expect(doc.secoes.map((s) => s.titulo)).toEqual(ORDEM.map((x, i) => `${i + 1}. ${x}`));
  });

  it("os números do memorial: R = 39, Tabela 15 com −1,12 e a aprovação do RT", () => {
    expect(t).toContain("R = 39");
    expect(t).toContain("Tabela 15");
    expect(t).toContain("−1,12");
    expect(t).toContain("Ciente e aprovado pelo responsável técnico");
    expect(t).toContain("Justificativa: Leituras conferidas com o memorial vento2.");
  });

  it("o cartão Método abre a seção 5, sem a extensão do aberto", () => {
    expect(s5.paragrafos![0]).toContain("Método: cobertura em arco fechada");
    expect(t).not.toContain("Extensão interpretativa do item 7.2");
    expect(t).not.toContain("Para baixo —");
  });

  it("pórtico, parte 1: cpi 0 dá −2,912 kN/m e cpi −0,3 dá −2,132 kN/m (q do memorial a 0,52), com o sentido escrito", () => {
    // O memorial arredonda q a 0,52; o motor usa o q sem arredondar.
    const parte1 = (id: string) =>
      r.porticos.find((p) => p.caso === id)!.grupos.find((g) => g.largura === 5)!.cargas.find((c) => c.parte === 1)!.w;
    expect(parte1("90|0")).toBeCloseTo(-2.912, 2);
    expect(parte1("90|-0.3")).toBeCloseTo(-2.132, 2);
    expect(texto(s5)).toContain(fmtKnTf(parte1("90|0"), 3, "kN/m"));
    expect(texto(s5)).toContain(fmtKnTf(parte1("90|-0.3"), 3, "kN/m"));
    expect(texto(s5)).toContain("sucção, puxa a cobertura");
    expect(texto(s5)).toContain("Vento a 90°, cpi +0,00 (quatro faces permeáveis)");
  });

  it("terças com o q da vedação, nós, envoltória, telhas, atrito 6.1.5, paredes e terças de fechamento", () => {
    const s = texto(s5);
    const terca1 = r.tercas[0]!;
    expect(s).toContain(fmtKnTf(terca1.cima, 3, "kN/m"));
    for (const titulo of [
      "Terças da cobertura",
      "Nós —",
      "Envoltória por corda",
      "Telhas",
      "Atrito (6.1.5)",
      "Zonas das paredes —",
      "Colunas —",
      "Terças de fechamento",
    ]) {
      expect(s).toContain(titulo);
    }
    expect(s).not.toContain("Abas (7.2.5)");
  });

  it("empenas: o retângulo é recortado pelo perfil do arco, nunca uma área", () => {
    const s = texto(s5);
    expect(s).toContain("recortado pelo perfil do arco");
    expect(s).not.toMatch(/Área/);
  });

  it("os avisos fixos do fechado nos limites", () => {
    const lim = texto(secao(doc, "Limites de validade"));
    for (const a of [AVISO_ORIENTACAO_623, AVISO_SECAO_CIRCULAR, AVISO_TAB18_A_20]) expect(lim).toContain(a);
    expect(lim).toContain("caso de carga independente");
  });

  it("sem aprovação: a seção das leituras diz pendente", () => {
    const sem = tudo(gerar(ARCO_DE_TESTE, false));
    expect(sem).toContain("Aprovação do responsável técnico: pendente.");
    expect(sem).not.toContain("Ciente e aprovado");
  });
});

describe("memoriaArco — aberto", () => {
  const doc = gerar(ARCO_ABERTO_DE_TESTE);
  const t = tudo(doc);
  const s5 = secao(doc, "Coeficientes, pressões e esforços");

  it("a extensão de 7.2 por extenso no cartão Método e o caso para baixo da Tab. 25", () => {
    expect(s5.paragrafos!.join("\n")).toContain(TEXTO_EXTENSAO_ABERTO);
    expect(t).toContain("Extensão interpretativa do item 7.2");
    expect(t).toContain("Para baixo — Tab. 25 equivalente");
    expect(t).toContain("↓ comprime a cobertura");
    expect(t).toContain("Vento a 90°, cpi +0,8 — obstrução na borda de sotavento");
  });

  it("atrito 7.2.2 por pórtico, telhas com ±2,0, sem paredes", () => {
    const s = texto(s5);
    expect(s).toContain("Atrito (7.2.2)");
    expect(s).toContain("Ft = 0,5·q·a·b");
    expect(s).toContain("Pórticos de extremidade");
    expect(s).toContain("±2,0");
    expect(s).not.toContain("Zonas das paredes");
    expect(s).not.toContain("Terças de fechamento");
  });

  it("os avisos fixos do aberto", () => {
    const lim = texto(secao(doc, "Limites de validade"));
    expect(lim).toContain(AVISO_CASOS_INDEPENDENTES);
    expect(lim).toContain("Colunas fora");
  });

  it("com `nenhum`, nenhum caso para baixo", () => {
    const e = arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "nenhum" } });
    const sem = tudo(gerar(e));
    expect(sem).not.toContain("Para baixo —");
    expect(sem).toContain("Extensão interpretativa do item 7.2");
    expect(sem).not.toContain(FRASE_METODO_BAIXO);
    expect(sem).not.toContain(FRASE_BASE_BAIXO);
  });

  it("com `tab25`, o cartão Método e a base citam o caso para baixo", () => {
    const com = tudo(gerar(ARCO_ABERTO_DE_TESTE));
    expect(com).toContain(FRASE_METODO_BAIXO);
    expect(com).toContain(FRASE_BASE_BAIXO);
  });

  it("o tgθeq da geometria só com o caso para baixo da Tabela 25", () => {
    expect(tudo(gerar(ARCO_ABERTO_DE_TESTE))).toContain("tgθeq = 2f/b");
    expect(tudo(gerar(arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "nenhum" } })))).not.toContain("tgθeq = 2f/b");
    const informado = arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.2 } });
    expect(tudo(gerar(informado))).not.toContain("tgθeq = 2f/b");
    expect(tudo(gerar(ARCO_DE_TESTE))).not.toContain("tgθeq = 2f/b");
  });

  it("com `tab25` fora de tgθeq (sem caso para baixo, com pendência), nenhuma das duas frases", () => {
    const e = arcoDeReferencia({ condicao: "aberto", f: 0.9 });
    const r = calcularArco(e);
    expect(r.casos.some((c) => c.tipo === "para_baixo")).toBe(false);
    expect(r.pendencias.length).toBeGreaterThan(0);
    const sem = tudo(memoriaArco(e, r, { origem: {}, confirmacoes: [] }, BASE));
    expect(sem).toContain("Método: cobertura em arco aberta");
    expect(sem).not.toContain(FRASE_METODO_BAIXO);
    expect(sem).not.toContain(FRASE_BASE_BAIXO);
  });

  it("com `informado`, o rótulo dos coeficientes informados", () => {
    const e = arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.2 } });
    const s = tudo(gerar(e));
    expect(s).toContain("Para baixo — coeficientes informados");
    // Parte 1 no pórtico, +1,30 kN/m no memorial (q a 0,52).
    const w = calcularArco(e)
      .porticos.find((p) => p.caso === "90|baixo")!
      .grupos.find((g) => g.largura === 5)!
      .cargas.find((c) => c.parte === 1)!.w;
    expect(w).toBeCloseTo(1.3, 2);
    expect(s).toContain(`${fmtKnTf(w, 3, "kN/m")}`);
    expect(s).toContain("↓ comprime a cobertura");
  });

  it("abas: só quando há aba", () => {
    const e = arcoDeReferencia({ condicao: "aberto", abas: { longitudinal: 1, transversal: 0 } });
    expect(texto(secao(gerar(e), "Coeficientes"))).toContain("Abas (7.2.5)");
  });
});

describe("memoriaArco — fechado com a < b (eixos trocados nas paredes)", () => {
  it("a seção das paredes diz que elas vêm do galpão girado", () => {
    const e = arcoDeReferencia({ a: 20 });
    const r = calcularArco(e);
    expect(r.pendencias).toEqual([]);
    const s = texto(secao(memoriaArco(e, r, ctxDe(e), BASE), "Coeficientes"));
    expect(s).toContain("a′ = max(a, b) = 30,00 m");
    expect(s).toContain("b′ = min(a, b) = 20,00 m");
    expect(s).toContain("galpão girado");
  });
});

describe("memoriaArco — entrada com pendência", () => {
  it("não escreve números da geometria nem quebra", () => {
    const e = arcoDeReferencia({ f: 0 });
    const r = calcularArco(e);
    expect(r.pendencias.length).toBeGreaterThan(0);
    const t = tudo(memoriaArco(e, r, { origem: {}, confirmacoes: [] }, BASE));
    expect(t).not.toMatch(/NaN|Infinity/);
    expect(t).not.toContain("R = ");
    expect(t).toContain("nada foi calculado");
    expect(t).toContain("Pendência:");
  });
});
