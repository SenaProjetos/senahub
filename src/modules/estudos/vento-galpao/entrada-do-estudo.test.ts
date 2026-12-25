import { describe, expect, it } from "vitest";

import { calcularGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/calcular";
import { entradaGalpaoSchema } from "@/modules/ferramentas/calc/vento/estruturas/galpao/entrada-schema";
import { geometriaGalpao, alturaDeReferencia as alturaDoQ } from "@/modules/ferramentas/calc/vento/estruturas/galpao/geometria";
import { galpaoDeReferencia } from "@/modules/ferramentas/calc/vento/estruturas/galpao/galpao-de-teste";
import { leiturasDoGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/leituras";
import { assinaturaDasLeituras, PENDENCIA_LEITURAS } from "@/modules/ferramentas/calc/vento/estruturas/leituras";

import { aplicarTerreno, lugarDaLeitura, MOTIVO_PENDENCIAS_NA_MEMORIA as MOTIVO_EDIFICIO } from "../vento/entrada-do-estudo";
import { conteudoVazio, type ConteudoGalpao } from "./conteudo";
import {
  alturaParaOTerreno,
  aprovarLeituras,
  calculoDoEstudo,
  confirmacoesValidas,
  confirmarItem,
  contornoDoGalpao,
  entradaDoEstudo,
  etapaDoAlvo,
  leiturasDoEstudo,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
  PENDENCIA_CLASSE,
  valoresConfirmaveis,
} from "./entrada-do-estudo";

const EM = "2026-12-22T12:00:00.000Z";
const REF = galpaoDeReferencia();

/** O vazio com o V0, a categoria, a classe e a geometria do galpão de referência (40 × 30 × 6 m, θ = 8°). */
function preenchido(): ConteudoGalpao {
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
      platibanda: 0,
      inclinacao: { modo: "graus", valor: 8 },
      espacamentoPorticos: REF.espacamentoPorticos,
      tercasCobertura: REF.tercasCobertura,
      tercasFechamento: REF.tercasFechamento,
    },
  };
}

function tudoConfirmado(c: ConteudoGalpao): ConteudoGalpao {
  let doc = c;
  for (const item of Object.keys(valoresConfirmaveis(doc)) as (keyof ReturnType<typeof valoresConfirmaveis>)[]) {
    doc = confirmarItem(doc, item, "Engenheira", EM);
  }
  return aprovarLeituras(doc, "Engenheira", EM, "");
}

describe("entradaDoEstudo (galpão)", () => {
  it("vazio + V0 + categoria (+ classe e geometria) → a entrada do motor, igual à da calculadora, e o mesmo resultado", () => {
    const { entrada, pendencias } = entradaDoEstudo(preenchido());
    expect(entrada).toEqual(REF);
    expect(entradaGalpaoSchema.safeParse(entrada).success).toBe(true);
    // Sem confirmar nada: só pendências de confirmação, que não impedem a conta.
    expect(pendencias.every((p) => p.codigo === "nao_confirmado")).toBe(true);
    const calc = calculoDoEstudo(preenchido());
    expect(calc.resultado).toEqual(calcularGalpao(REF));
  });

  it("sem confirmar: V0, S1 das quatro direções, escolhas e cpi, com os rótulos do galpão", () => {
    const { pendencias } = entradaDoEstudo(preenchido());
    expect(pendencias.map((p) => p.alvo)).toEqual(["v0", "s1_0", "s1_90", "s1_180", "s1_270", "escolhas", "cpi", "leituras_tabela"]);
    expect(pendencias.find((p) => p.alvo === "escolhas")?.mensagem).toBe(
      "Confirme: Escolhas (categoria, classe, S3 e demais parâmetros do cálculo).",
    );
    expect(pendencias.find((p) => p.alvo === "cpi")?.mensagem).toBe("Confirme: Pressão interna (cpi).");
  });

  it("tudo confirmado → zero pendências; a memória lista os confirmados", () => {
    const doc = tudoConfirmado(preenchido());
    expect(calculoDoEstudo(doc).pendencias).toEqual([]);
    expect(confirmacoesValidas(doc).map((c) => c.item)).toEqual(["v0", "s1_0", "s1_90", "s1_180", "s1_270", "escolhas", "cpi", "leituras_tabela"]);
  });

  it("vazio: o que falta é pendência de entrada e não há entrada", () => {
    const { entrada, pendencias } = entradaDoEstudo(conteudoVazio());
    expect(entrada).toBeNull();
    const textos = pendencias.map((p) => p.mensagem);
    expect(textos).toContain("Informe a velocidade básica V0.");
    expect(textos).toContain("Escolha a categoria de rugosidade.");
    expect(textos).toContain(PENDENCIA_CLASSE);
    expect(textos).toContain("O comprimento a deve ser maior que zero.");
    expect(pendencias.find((p) => p.mensagem.startsWith("O comprimento a"))?.alvo).toBe("a");
    expect(pendencias.find((p) => p.mensagem === PENDENCIA_CLASSE)?.alvo).toBe("classe");
  });

  it("mudar o cpi depois de confirmar → cpi volta a pendente", () => {
    const doc = tudoConfirmado(preenchido());
    const mudado: ConteudoGalpao = { ...doc, cpi: { tipo: "duas_faces", facesPermeaveis: "laterais" } };
    const { pendencias } = entradaDoEstudo(mudado);
    expect(pendencias).toEqual([{ codigo: "nao_confirmado", mensagem: "Confirme: Pressão interna (cpi).", alvo: "cpi" }]);
  });

  it("mudar a categoria depois de confirmar → escolhas volta a pendente", () => {
    const doc = tudoConfirmado(preenchido());
    const { pendencias } = entradaDoEstudo({ ...doc, categoria: "III" });
    expect(pendencias.map((p) => p.alvo)).toEqual(["escolhas"]);
  });

  it("com alta turbulência, mudar o pé-direito derruba a confirmação das escolhas (6.1.3.1 compara a altura)", () => {
    const doc = tudoConfirmado({ ...preenchido(), altaTurbulencia: true });
    expect(entradaDoEstudo(doc).pendencias).toEqual([]);
    const alvos = entradaDoEstudo({ ...doc, geometria: { ...doc.geometria, h: doc.geometria.h! + 1 } }).pendencias.map((p) => p.alvo);
    expect(alvos).toContain("escolhas");
  });

  it("sem alta turbulência, mudar o pé-direito não derruba a confirmação das escolhas", () => {
    const doc = tudoConfirmado(preenchido());
    const alvos = entradaDoEstudo({ ...doc, geometria: { ...doc.geometria, h: doc.geometria.h! + 1 } }).pendencias.map((p) => p.alvo);
    expect(alvos).not.toContain("escolhas");
  });

  it("a frase da memória bloqueada é a mesma do edifício", () => {
    expect(MOTIVO_PENDENCIAS_NA_MEMORIA).toBe(MOTIVO_EDIFICIO);
  });

  it("mudar o V0 ou o ponto da obra derruba a confirmação do V0", () => {
    const doc = tudoConfirmado(preenchido());
    expect(entradaDoEstudo({ ...doc, v0: { ...doc.v0, valor: 32 } }).pendencias.map((p) => p.alvo)).toEqual(["v0"]);
  });

  it("problema da regra do motor vai para o campo certo (a < b, cpi informado sem justificativa)", () => {
    const base = preenchido();
    const trocado = entradaDoEstudo({ ...base, geometria: { ...base.geometria, a: 20 } });
    expect(trocado.entrada).toBeNull();
    expect(trocado.pendencias).toContainEqual({
      codigo: "entrada_incompleta",
      mensagem: "a é o comprimento (a ≥ b): troque os valores.",
      alvo: "a",
    });
    const cpi = entradaDoEstudo({ ...base, cpi: { tipo: "informado", valores: [0.2], justificativa: "" } });
    expect(cpi.pendencias.some((p) => p.alvo === "cpi:justificativa")).toBe(true);
  });

  it("cortes só valem no q por faixas", () => {
    const base = preenchido();
    expect(entradaDoEstudo({ ...base, modoQ: "topo", cortes: [3] }).entrada?.cortes).toEqual([]);
    expect(entradaDoEstudo({ ...base, modoQ: "faixas", cortes: [3] }).entrada?.cortes).toEqual([3]);
  });
});

const JUSTIFICATIVA = "Galpão longo: a linha de a/b de 2 a 4 vale a favor da segurança.";

/** O documento com a geometria trocada (a, b e θ em graus). */
function comGeometria(a: number, b: number, theta: number): ConteudoGalpao {
  const base = preenchido();
  return { ...base, geometria: { ...base.geometria, a, b, inclinacao: { modo: "graus", valor: theta } } };
}

describe("leituras de tabela (galpão)", () => {
  it("as leituras do estudo são as do motor; com problema de entrada, nenhuma", () => {
    expect(leiturasDoEstudo(preenchido())).toEqual(leiturasDoGalpao(REF));
    expect(leiturasDoEstudo(preenchido()).length).toBeGreaterThan(0);
    expect(leiturasDoEstudo(conteudoVazio())).toEqual([]);
    expect(leiturasDoEstudo({ ...preenchido(), classe: null })).toEqual([]);
  });

  it("documento completo sem aprovação → pendência nao_confirmado com a frase das leituras", () => {
    const semAprovacao = tudoConfirmadoSemLeituras(preenchido());
    expect(entradaDoEstudo(semAprovacao).pendencias).toEqual([
      { codigo: "nao_confirmado", alvo: "leituras_tabela", mensagem: PENDENCIA_LEITURAS },
    ]);
    expect(etapaDoAlvo("leituras_tabela")).toBe("resultado");
  });

  it("aprovar com extrapolação e justificativa curta lança a frase da regra", () => {
    const doc = comGeometria(150, 30, 8);
    expect(leiturasDoEstudo(doc).some((l) => l.tipo === "extrapolacao")).toBe(true);
    expect(() => aprovarLeituras(doc, "Engenheira", EM, "curta")).toThrow(/justificativa/);
    expect(() => aprovarLeituras(doc, "Engenheira", EM, JUSTIFICATIVA)).not.toThrow();
  });

  it("aprovado → a pendência sai e confirmacoesValidas traz leituras_tabela, com quem e quando", () => {
    const longo = tudoConfirmadoSemLeituras(comGeometria(150, 30, 8));
    const aprovado = aprovarLeituras(longo, "Fulano", EM, `  ${JUSTIFICATIVA}  `);
    expect(entradaDoEstudo(aprovado).pendencias).toEqual([]);
    expect(aprovado.confirmacoes.leituras_tabela).toEqual({
      assinatura: assinaturaDasLeituras(leiturasDoEstudo(longo)),
      por: "Fulano",
      em: EM,
      justificativa: JUSTIFICATIVA,
    });
    expect(confirmacoesValidas(aprovado).at(-1)).toEqual({ item: "leituras_tabela", por: "Fulano", em: EM });
  });

  it("mudar a depois de aprovar → a pendência volta", () => {
    const doc = tudoConfirmado(preenchido());
    const mudado: ConteudoGalpao = { ...doc, geometria: { ...doc.geometria, a: 50 } };
    expect(entradaDoEstudo(mudado).pendencias.map((p) => p.alvo)).toEqual(["leituras_tabela"]);
    expect(confirmacoesValidas(mudado).map((c) => c.item)).not.toContain("leituras_tabela");
  });

  it("gravar de novo a mesma lista só com outra justificativa segue aprovado", () => {
    const doc = aprovarLeituras(tudoConfirmadoSemLeituras(comGeometria(150, 30, 8)), "Fulano", EM, JUSTIFICATIVA);
    const outra = aprovarLeituras(doc, "Fulano", EM, `${JUSTIFICATIVA} Revisto.`);
    expect(outra.confirmacoes.leituras_tabela?.assinatura).toBe(doc.confirmacoes.leituras_tabela?.assinatura);
    expect(outra.confirmacoes.leituras_tabela?.justificativa).toBe(`${JUSTIFICATIVA} Revisto.`);
    expect(entradaDoEstudo(outra).pendencias).toEqual([]);
  });

  it("assinatura certa e justificativa vazia com extrapolação (documento adulterado) → a pendência segue", () => {
    const doc = tudoConfirmadoSemLeituras(comGeometria(150, 30, 8));
    const adulterado: ConteudoGalpao = {
      ...doc,
      confirmacoes: {
        ...doc.confirmacoes,
        leituras_tabela: { assinatura: assinaturaDasLeituras(leiturasDoEstudo(doc)), por: "Fulano", em: EM, justificativa: "" },
      },
    };
    expect(entradaDoEstudo(adulterado).pendencias.map((p) => p.alvo)).toEqual(["leituras_tabela"]);
    expect(confirmacoesValidas(adulterado).map((c) => c.item)).not.toContain("leituras_tabela");
  });

  it("galpão sem leituras (a/b 2, θ 10°) → nenhuma pendência de leituras", () => {
    const doc = tudoConfirmadoSemLeituras(comGeometria(60, 30, 10));
    expect(leiturasDoEstudo(doc)).toEqual([]);
    expect(entradaDoEstudo(doc).pendencias).toEqual([]);
    expect(confirmacoesValidas(doc).map((c) => c.item)).not.toContain("leituras_tabela");
    // Sem leituras, aprovar não grava nada.
    expect(aprovarLeituras(doc, "Fulano", EM, "")).toBe(doc);
  });

  it("o aviso que virou leitura não aparece de novo nos avisos do estudo", () => {
    const doc = comGeometria(150, 30, 8);
    const texto = leiturasDoEstudo(doc).find((l) => l.tipo === "extrapolacao")?.texto;
    expect(texto).toBeDefined();
    const calc = calculoDoEstudo(doc);
    expect(calc.resultado?.avisos).toContain(texto);
    expect(calc.avisos).not.toContain(texto);
    expect(calc.leituras).toEqual(leiturasDoEstudo(doc));
  });
});

/** Confirma os itens sem aprovar as leituras. */
function tudoConfirmadoSemLeituras(c: ConteudoGalpao): ConteudoGalpao {
  let doc = c;
  for (const item of Object.keys(valoresConfirmaveis(doc)) as (keyof ReturnType<typeof valoresConfirmaveis>)[]) {
    doc = confirmarItem(doc, item, "Engenheira", EM);
  }
  return doc;
}

describe("terreno e local do galpão", () => {
  it("a altura para a leitura do terreno é H (o ponto mais alto), não a altura do q do motor", () => {
    const g = geometriaGalpao(REF);
    expect(alturaParaOTerreno(preenchido())).toBeCloseTo(g.H, 9);
    expect(alturaDoQ(g, "duas_aguas").cobertura).toBe(g.H); // nas duas águas coincidem
    // Na calha a do q é o beiral h; a do terreno segue o topo H (h + platibanda).
    const calha = preenchido();
    const doc: ConteudoGalpao = { ...calha, geometria: { ...calha.geometria, cobertura: "calha_central", platibanda: 1, inclinacao: { modo: "graus", valor: -12 } } };
    expect(alturaParaOTerreno(doc)).toBeCloseTo(7, 9);
    expect(alturaParaOTerreno(conteudoVazio())).toBeUndefined();
  });

  it("o S1 confirmado leva a altura do galpão: mudar o pé-direito derruba a confirmação do S1 digitado como número", () => {
    const base = preenchido();
    const direto: ConteudoGalpao = { ...base, s1: { ...base.s1, 0: { tipo: "direto", valor: 1.1 } } };
    const doc = tudoConfirmado(direto);
    const mudado: ConteudoGalpao = { ...doc, geometria: { ...doc.geometria, h: 7 } };
    expect(entradaDoEstudo(mudado).pendencias.map((p) => p.alvo)).toEqual(["s1_0"]);
  });

  it("a leitura do terreno grava os perfis no documento do galpão e sugere o S1 plano", () => {
    const base = preenchido();
    const plano = [-200, -100, 0, 100].map((distancia) => ({ distancia, cota: 10 }));
    const doc = aplicarTerreno(base, { perfis: { 0: plano, 90: plano, 180: plano, 270: plano }, avisos: {} }, EM, lugarDaLeitura(base), alturaParaOTerreno(base));
    expect(doc.terreno.perfis?.[0]).toEqual(plano);
    expect(doc.terreno.lidoPara).toEqual({ latitude: -8.05, longitude: -34.9, norteGraus: 0, anguloEixoUGraus: 0 });
    expect(doc.s1[0]).toEqual({ tipo: "plano" });
    expect(doc.geometria).toEqual(base.geometria);
  });

  it("o contorno da planta é o retângulo a × b na origem (X ao longo de a)", () => {
    expect(contornoDoGalpao(preenchido())).toEqual([
      [0, 0],
      [40, 0],
      [40, 30],
      [0, 30],
    ]);
    expect(contornoDoGalpao(conteudoVazio())).toEqual([]);
  });

  it("cada alvo abre a sua etapa", () => {
    expect(etapaDoAlvo("v0")).toBe("local");
    expect(etapaDoAlvo("local")).toBe("local");
    expect(etapaDoAlvo("s1_90")).toBe("terreno");
    expect(etapaDoAlvo("terreno:90")).toBe("terreno");
    expect(etapaDoAlvo("a")).toBe("geometria");
    expect(etapaDoAlvo("inclinacao")).toBe("geometria");
    expect(etapaDoAlvo("classe")).toBe("escolhas");
    expect(etapaDoAlvo("cpi")).toBe("escolhas");
    expect(etapaDoAlvo("cpi:justificativa")).toBe("escolhas");
    expect(etapaDoAlvo("escolhas")).toBe("escolhas");
    expect(etapaDoAlvo(undefined)).toBe("resultado");
    expect(etapaDoAlvo("outra")).toBe("resultado");
  });
});
