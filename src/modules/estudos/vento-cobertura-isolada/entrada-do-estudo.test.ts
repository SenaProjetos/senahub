import { describe, expect, it } from "vitest";

import { pendentesDeConfirmacao, ROTULO_ITEM_CONFIRMAVEL_COBERTURA, ROTULO_ITEM_CONFIRMAVEL_GALPAO } from "@/modules/ferramentas/calc/vento/confirmacoes";
import { calcularCoberturaIsolada } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/calcular";
import { coberturaDeReferencia } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/cobertura-de-teste";
import { entradaCoberturaSchema } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/entrada-schema";
import { geometriaGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/geometria";
import { paraGalpao } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/para-galpao";
import { leiturasDaCobertura } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/leituras";
import { metodoDaCobertura } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/metodo";
import { assinaturaDasLeituras, PENDENCIA_LEITURAS } from "@/modules/ferramentas/calc/vento/estruturas/leituras";

import { MOTIVO_PENDENCIAS_NA_MEMORIA as MOTIVO_EDIFICIO } from "../vento/entrada-do-estudo";
import { valoresConfirmaveis as valoresDoGalpao } from "../vento-galpao/entrada-do-estudo";
import { conteudoVazio as vazioDoGalpao } from "../vento-galpao/conteudo";
import { conteudoVazio, type ConteudoCobertura } from "./conteudo";
import {
  alturaParaOTerreno,
  aprovarLeituras,
  calculoDoEstudo,
  confirmacoesValidas,
  confirmarItem,
  contornoDaCobertura,
  entradaDoEstudo,
  etapaDoAlvo,
  leiturasDoEstudo,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
  PENDENCIA_CLASSE,
  valoresConfirmaveis,
} from "./entrada-do-estudo";

const EM = "2026-12-23T12:00:00.000Z";
/** O memorial `vento1`: duas águas 40 × 30, h 7,5, θ 8°, pórticos a 5 m, terças de 2,5 m (h < 0,5·b → método 2). */
const REF = coberturaDeReferencia();

/** O vazio com o V0, a categoria, a classe e a geometria do memorial `vento1`. */
function preenchido(): ConteudoCobertura {
  const c = conteudoVazio();
  return {
    ...c,
    local: { ...c.local, latitude: -8.05, longitude: -34.9 },
    v0: { sugerido: 30, valor: 30 },
    categoria: "II",
    classe: "B",
    geometria: {
      cobertura: "duas_aguas",
      a: REF.a,
      b: REF.b,
      h: REF.h,
      inclinacao: { modo: "graus", valor: 8 },
      espacamentoPorticos: REF.espacamentoPorticos,
      tercas: REF.tercas,
      abas: { longitudinal: 0, transversal: 0 },
    },
  };
}

/** Confirma os itens sem aprovar as leituras. */
function tudoConfirmadoSemLeituras(c: ConteudoCobertura): ConteudoCobertura {
  let doc = c;
  for (const item of Object.keys(valoresConfirmaveis(doc)) as (keyof ReturnType<typeof valoresConfirmaveis>)[]) {
    doc = confirmarItem(doc, item, "Engenheira", EM);
  }
  return doc;
}

function tudoConfirmado(c: ConteudoCobertura): ConteudoCobertura {
  return aprovarLeituras(tudoConfirmadoSemLeituras(c), "Engenheira", EM, "");
}

describe("entradaDoEstudo (cobertura isolada)", () => {
  it("vazio + categoria + V0 (+ classe e geometria) → a entrada do motor, igual à da calculadora, e o mesmo resultado", () => {
    const { entrada, pendencias } = entradaDoEstudo(preenchido());
    expect(entrada).toEqual(REF);
    expect(entradaCoberturaSchema.safeParse(entrada).success).toBe(true);
    // Sem confirmar nada: só pendências de confirmação, que não impedem a conta.
    expect(pendencias.every((p) => p.codigo === "nao_confirmado")).toBe(true);
    expect(calculoDoEstudo(preenchido()).resultado).toEqual(calcularCoberturaIsolada(REF));
  });

  it("sem confirmar: V0, S1 das quatro direções, escolhas e obstrução (sem cpi), com os rótulos da cobertura", () => {
    const { pendencias } = entradaDoEstudo(preenchido());
    expect(pendencias.map((p) => p.alvo)).toEqual(["v0", "s1_0", "s1_90", "s1_180", "s1_270", "escolhas", "obstrucao", "leituras_tabela"]);
    expect(pendencias.find((p) => p.alvo === "obstrucao")?.mensagem).toBe("Confirme: Obstrução sob ou junto à cobertura (decide o método).");
    expect(pendencias.find((p) => p.alvo === "escolhas")?.mensagem).toBe(
      "Confirme: Escolhas (categoria, classe, S3 e demais parâmetros do cálculo).",
    );
    expect(ROTULO_ITEM_CONFIRMAVEL_COBERTURA).toEqual(ROTULO_ITEM_CONFIRMAVEL_GALPAO);
  });

  it("tudo confirmado → zero pendências; a memória lista os confirmados na ordem fixa", () => {
    const doc = tudoConfirmado(preenchido());
    expect(calculoDoEstudo(doc).pendencias).toEqual([]);
    expect(confirmacoesValidas(doc).map((c) => c.item)).toEqual(["v0", "s1_0", "s1_90", "s1_180", "s1_270", "escolhas", "obstrucao", "leituras_tabela"]);
  });

  it("mudar a obstrução depois de confirmar → obstrucao volta a pendente (e o método muda)", () => {
    const doc = tudoConfirmado(preenchido());
    const mudado: ConteudoCobertura = { ...doc, obstrucao: true };
    expect(entradaDoEstudo(mudado).pendencias).toEqual([
      { codigo: "nao_confirmado", mensagem: "Confirme: Obstrução sob ou junto à cobertura (decide o método).", alvo: "obstrucao" },
    ]);
    expect(entradaDoEstudo(mudado).entrada?.obstrucao).toBe(true);
  });

  it("mudar a categoria ou a classe depois de confirmar → escolhas volta a pendente", () => {
    const doc = tudoConfirmado(preenchido());
    expect(entradaDoEstudo({ ...doc, categoria: "III" }).pendencias.map((p) => p.alvo)).toEqual(["escolhas"]);
    expect(entradaDoEstudo({ ...doc, classe: "C" }).pendencias.map((p) => p.alvo)).toEqual(["escolhas"]);
    expect(entradaDoEstudo({ ...doc, reduzirS3Vedacao: true }).pendencias.map((p) => p.alvo)).toEqual(["escolhas"]);
  });

  it("mudar a altura h derruba a confirmação do S1 digitado (H muda), não a das escolhas", () => {
    const base = preenchido();
    const doc = tudoConfirmado({ ...base, s1: { ...base.s1, 0: { tipo: "direto", valor: 1.1 } } });
    const alvos = entradaDoEstudo({ ...doc, geometria: { ...doc.geometria, h: 16 } }).pendencias.map((p) => p.alvo);
    expect(alvos).toEqual(["s1_0"]);
  });

  it("vazio: o que falta é pendência de entrada, com o alvo do campo, e não há entrada", () => {
    const { entrada, pendencias } = entradaDoEstudo(conteudoVazio());
    expect(entrada).toBeNull();
    const textos = pendencias.map((p) => p.mensagem);
    expect(textos).toContain("Informe a velocidade básica V0.");
    expect(textos).toContain("Escolha a categoria de rugosidade.");
    expect(textos).toContain(PENDENCIA_CLASSE);
    expect(pendencias.find((p) => p.mensagem.startsWith("A largura b"))?.alvo).toBe("b");
    expect(pendencias.find((p) => p.mensagem.startsWith("O espaçamento das terças"))?.alvo).toBe("tercas");
    expect(pendencias.find((p) => p.mensagem === PENDENCIA_CLASSE)?.alvo).toBe("classe");
  });

  it("aba negativa vai ao campo da aba, na etapa Geometria", () => {
    const base = preenchido();
    const r = entradaDoEstudo({ ...base, geometria: { ...base.geometria, abas: { longitudinal: -1, transversal: 0 } } });
    expect(r.entrada).toBeNull();
    const p = r.pendencias.find((x) => x.alvo === "abas:longitudinal");
    expect(p?.mensagem).toBe("A altura da aba longitudinal deve ser zero ou maior.");
    expect(etapaDoAlvo(p?.alvo)).toBe("geometria");
  });

  it("a frase da memória bloqueada é a mesma do edifício", () => {
    expect(MOTIVO_PENDENCIAS_NA_MEMORIA).toBe(MOTIVO_EDIFICIO);
  });
});

describe("terreno, local e confirmações da cobertura isolada", () => {
  it("a altura para a leitura do terreno é H = h + c", () => {
    const H = geometriaGalpao(paraGalpao(REF)).H;
    expect(alturaParaOTerreno(preenchido())).toBeCloseTo(H, 9);
    expect(H).toBeGreaterThan(REF.h);
    expect(alturaParaOTerreno(conteudoVazio())).toBeUndefined();
  });

  it("o contorno da planta é o retângulo a × b na origem", () => {
    expect(contornoDaCobertura(preenchido())).toEqual([
      [0, 0],
      [40, 0],
      [40, 30],
      [0, 30],
    ]);
    expect(contornoDaCobertura(conteudoVazio())).toEqual([]);
  });

  it("a obstrução é confirmável já no vazio; as escolhas só com categoria e classe", () => {
    const v = valoresConfirmaveis(conteudoVazio());
    expect(v.obstrucao).toEqual({ obstrucao: false });
    expect(v.escolhas).toBeUndefined();
    expect(v.cpi).toBeUndefined();
  });

  it("o item novo não muda as pendências do galpão: o galpão não tem obstrução", () => {
    const g = vazioDoGalpao();
    expect(valoresDoGalpao(g).obstrucao).toBeUndefined();
    expect(pendentesDeConfirmacao(valoresDoGalpao(g), g.confirmacoes)).not.toContain("obstrucao");
  });

  it("cada alvo abre a sua etapa", () => {
    expect(etapaDoAlvo("v0")).toBe("local");
    expect(etapaDoAlvo("local")).toBe("local");
    expect(etapaDoAlvo("s1_90")).toBe("terreno");
    expect(etapaDoAlvo("terreno:90")).toBe("terreno");
    expect(etapaDoAlvo("a")).toBe("geometria");
    expect(etapaDoAlvo("inclinacao")).toBe("geometria");
    expect(etapaDoAlvo("tercas")).toBe("geometria");
    expect(etapaDoAlvo("obstrucao")).toBe("geometria");
    expect(etapaDoAlvo("classe")).toBe("escolhas");
    expect(etapaDoAlvo("escolhas")).toBe("escolhas");
    expect(etapaDoAlvo(undefined)).toBe("resultado");
    expect(etapaDoAlvo("outra")).toBe("resultado");
  });
});

const JUSTIFICATIVA = "Duas águas quase plana: tratada como edificação fechada, a favor da segurança.";

/** O documento com h e a inclinação trocados (i em %). */
function comAlturaEInclinacao(h: number, porcento: number): ConteudoCobertura {
  const base = preenchido();
  return { ...base, geometria: { ...base.geometria, h, inclinacao: { modo: "porcento", valor: porcento } } };
}

describe("leituras de tabela (cobertura isolada)", () => {
  it("as leituras do estudo são as do motor; com problema de entrada, nenhuma", () => {
    expect(leiturasDoEstudo(preenchido())).toEqual(leiturasDaCobertura(REF));
    expect(leiturasDoEstudo(preenchido()).length).toBeGreaterThan(0);
    expect(leiturasDoEstudo(conteudoVazio())).toEqual([]);
    expect(leiturasDoEstudo({ ...preenchido(), classe: null })).toEqual([]);
  });

  it("documento completo sem aprovação → pendência nao_confirmado com a frase das leituras", () => {
    expect(entradaDoEstudo(tudoConfirmadoSemLeituras(preenchido())).pendencias).toEqual([
      { codigo: "nao_confirmado", alvo: "leituras_tabela", mensagem: PENDENCIA_LEITURAS },
    ]);
    expect(etapaDoAlvo("leituras_tabela")).toBe("resultado");
  });

  it("aprovar com extensão de norma e justificativa curta lança a frase da regra", () => {
    const doc = comAlturaEInclinacao(20, 5);
    expect(leiturasDoEstudo(doc).some((l) => l.tipo === "extensao")).toBe(true);
    expect(() => aprovarLeituras(doc, "Engenheira", EM, "curta")).toThrow(/justificativa/);
    expect(() => aprovarLeituras(doc, "Engenheira", EM, JUSTIFICATIVA)).not.toThrow();
  });

  it("aprovado → a pendência sai e confirmacoesValidas traz leituras_tabela", () => {
    const doc = tudoConfirmadoSemLeituras(comAlturaEInclinacao(20, 5));
    const aprovado = aprovarLeituras(doc, "Fulano", EM, JUSTIFICATIVA);
    expect(entradaDoEstudo(aprovado).pendencias).toEqual([]);
    expect(aprovado.confirmacoes.leituras_tabela).toEqual({
      assinatura: assinaturaDasLeituras(leiturasDoEstudo(doc)),
      por: "Fulano",
      em: EM,
      justificativa: JUSTIFICATIVA,
    });
    expect(confirmacoesValidas(aprovado).at(-1)).toEqual({ item: "leituras_tabela", por: "Fulano", em: EM });
  });

  it("mudar a depois de aprovar → a pendência volta", () => {
    const doc = tudoConfirmado(preenchido());
    const mudado: ConteudoCobertura = { ...doc, geometria: { ...doc.geometria, a: 50 } };
    expect(entradaDoEstudo(mudado).pendencias.map((p) => p.alvo)).toEqual(["leituras_tabela"]);
  });

  it("gravar de novo a mesma lista só com outra justificativa segue aprovado", () => {
    const doc = aprovarLeituras(tudoConfirmadoSemLeituras(comAlturaEInclinacao(20, 5)), "Fulano", EM, JUSTIFICATIVA);
    const outra = aprovarLeituras(doc, "Fulano", EM, `${JUSTIFICATIVA} Revisto.`);
    expect(outra.confirmacoes.leituras_tabela?.assinatura).toBe(doc.confirmacoes.leituras_tabela?.assinatura);
    expect(entradaDoEstudo(outra).pendencias).toEqual([]);
  });

  it("assinatura certa e justificativa vazia com extensão (documento adulterado) → a pendência segue", () => {
    const doc = tudoConfirmadoSemLeituras(comAlturaEInclinacao(20, 5));
    const adulterado: ConteudoCobertura = {
      ...doc,
      confirmacoes: {
        ...doc.confirmacoes,
        leituras_tabela: { assinatura: assinaturaDasLeituras(leiturasDoEstudo(doc)), por: "Fulano", em: EM, justificativa: "" },
      },
    };
    expect(entradaDoEstudo(adulterado).pendencias.map((p) => p.alvo)).toEqual(["leituras_tabela"]);
  });

  it("método 1 (Tabelas 24/25) → nenhuma leitura, nenhuma pendência de leituras", () => {
    const doc = tudoConfirmadoSemLeituras({ ...preenchido(), geometria: { ...preenchido().geometria, h: 16 } });
    expect(metodoDaCobertura(entradaDoEstudo(doc).entrada!).tipo).toBe("tabelas");
    expect(leiturasDoEstudo(doc)).toEqual([]);
    expect(entradaDoEstudo(doc).pendencias).toEqual([]);
  });

  it("o aviso que virou leitura (a extensão do método) não aparece de novo nos avisos do estudo", () => {
    const doc = comAlturaEInclinacao(20, 5);
    const texto = leiturasDoEstudo(doc).find((l) => l.tipo === "extensao")?.texto;
    expect(texto).toBeDefined();
    const calc = calculoDoEstudo(doc);
    expect(calc.resultado?.avisos).toContain(texto);
    expect(calc.avisos).not.toContain(texto);
    expect(calc.leituras).toEqual(leiturasDoEstudo(doc));
  });
});
