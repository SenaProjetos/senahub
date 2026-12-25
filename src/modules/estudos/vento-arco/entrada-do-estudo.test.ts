import { describe, expect, it } from "vitest";

import { ROTULO_ITEM_CONFIRMAVEL_GALPAO } from "@/modules/ferramentas/calc/vento/confirmacoes";
import { ARCO_DE_TESTE, arcoDeReferencia } from "@/modules/ferramentas/calc/vento/estruturas/arco/arco-de-teste";
import { calcularArco } from "@/modules/ferramentas/calc/vento/estruturas/arco/calcular";
import { entradaArcoSchema } from "@/modules/ferramentas/calc/vento/estruturas/arco/entrada-schema";
import { assinaturaDasLeituras, PENDENCIA_LEITURAS } from "@/modules/ferramentas/calc/vento/estruturas/leituras";

import { MOTIVO_PENDENCIAS_NA_MEMORIA as MOTIVO_EDIFICIO } from "../vento/entrada-do-estudo";
import { conteudoVazio, type ConteudoArco } from "./conteudo";
import {
  alturaParaOTerreno,
  aprovarLeituras,
  calculoDoEstudo,
  confirmacoesValidas,
  confirmarItem,
  contornoDoArco,
  entradaDoEstudo,
  etapaDoAlvo,
  geometriaLigada,
  leiturasDoEstudo,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
  PENDENCIA_CLASSE,
  valoresConfirmaveis,
} from "./entrada-do-estudo";

const EM = "2026-12-25T12:00:00.000Z";
const JUSTIFICATIVA = "Arco aberto tratado pela extensão de 7.2, a favor da segurança, conforme o parecer.";

/** O vazio com o V0, a categoria, a classe e a geometria do memorial `vento2` (fechado, 40 × 30, h 6, f 3). */
function preenchido(condicao: ConteudoArco["condicao"] = "fechado"): ConteudoArco {
  const c = conteudoVazio();
  const R = ARCO_DE_TESTE;
  return {
    ...c,
    local: { ...c.local, latitude: -8.05, longitude: -34.9 },
    v0: { sugerido: 30, valor: 30 },
    categoria: "II",
    classe: "B",
    condicao,
    geometria: {
      a: R.a,
      b: R.b,
      h: R.h,
      f: R.f,
      espacamentoPorticos: R.espacamentoPorticos,
      tercasCobertura: R.tercasCobertura,
      tercasFechamento: R.tercasFechamento,
      abas: { longitudinal: 0, transversal: 0 },
    },
  };
}

/** O aberto com o caso para baixo informado pelo RT. */
function abertoInformado(partes1a3: number, partes4a6: number): ConteudoArco {
  return { ...preenchido("aberto"), casoParaBaixo: { tipo: "informado", partes1a3, partes4a6 } };
}

/** Confirma os itens sem aprovar as leituras. */
function tudoConfirmadoSemLeituras(c: ConteudoArco): ConteudoArco {
  let doc = c;
  for (const item of Object.keys(valoresConfirmaveis(doc)) as (keyof ReturnType<typeof valoresConfirmaveis>)[]) {
    doc = confirmarItem(doc, item, "Engenheira", EM);
  }
  return doc;
}

function tudoConfirmado(c: ConteudoArco): ConteudoArco {
  return aprovarLeituras(tudoConfirmadoSemLeituras(c), "Engenheira", EM, JUSTIFICATIVA);
}

const alvos = (doc: ConteudoArco) => entradaDoEstudo(doc).pendencias.map((p) => p.alvo);

describe("entradaDoEstudo (cobertura em arco)", () => {
  it("vazio + categoria + classe + V0 + geometria → a entrada do motor, igual à de referência, e o mesmo resultado", () => {
    const { entrada, pendencias } = entradaDoEstudo(preenchido());
    expect(entrada).toEqual(ARCO_DE_TESTE);
    expect(entradaArcoSchema.safeParse(entrada).success).toBe(true);
    // Sem confirmar nada: só pendências de confirmação, que não impedem a conta.
    expect(pendencias.every((p) => p.codigo === "nao_confirmado")).toBe(true);
    expect(calculoDoEstudo(preenchido()).resultado).toEqual(calcularArco(ARCO_DE_TESTE));
  });

  it("aberto: a entrada leva as abas e o caso para baixo; cpi, Ct e terças de fechamento no padrão (o motor não os lê)", () => {
    const doc: ConteudoArco = {
      ...abertoInformado(0.5, 0.3),
      cpi: { tipo: "estanque" },
      ct: 0.04,
      geometria: { ...preenchido().geometria, abas: { longitudinal: 1, transversal: 0.5 } },
    };
    const { entrada } = entradaDoEstudo(doc);
    expect(entrada).toEqual(
      arcoDeReferencia({
        condicao: "aberto",
        tercasFechamento: 0,
        abas: { longitudinal: 1, transversal: 0.5 },
        casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.3 },
      }),
    );
    expect(entradaArcoSchema.safeParse(entrada).success).toBe(true);
  });

  it("fechado: abas e caso para baixo gravados não vão ao motor", () => {
    const doc: ConteudoArco = {
      ...preenchido(),
      casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.3 },
      geometria: { ...preenchido().geometria, abas: { longitudinal: 1, transversal: 1 } },
    };
    expect(entradaDoEstudo(doc).entrada).toEqual(ARCO_DE_TESTE);
  });

  it("sem confirmar, fechado: V0, S1 das quatro direções, escolhas, cpi e as leituras, com os rótulos do galpão", () => {
    const { pendencias } = entradaDoEstudo(preenchido());
    expect(pendencias.map((p) => p.alvo)).toEqual(["v0", "s1_0", "s1_90", "s1_180", "s1_270", "escolhas", "cpi", "leituras_tabela"]);
    expect(pendencias.find((p) => p.alvo === "escolhas")?.mensagem).toBe(`Confirme: ${ROTULO_ITEM_CONFIRMAVEL_GALPAO.escolhas}.`);
    expect(pendencias.find((p) => p.alvo === "cpi")?.mensagem).toBe("Confirme: Pressão interna (cpi).");
  });

  it("sem confirmar, aberto: sem o cpi (fixo +0,8 e −0,3)", () => {
    expect(alvos(preenchido("aberto"))).toEqual(["v0", "s1_0", "s1_90", "s1_180", "s1_270", "escolhas", "leituras_tabela"]);
    expect(valoresConfirmaveis(preenchido("aberto")).cpi).toBeUndefined();
  });

  it("tudo confirmado → zero pendências; a memória lista os confirmados na ordem fixa, leituras no fim", () => {
    const fechado = tudoConfirmado(preenchido());
    expect(calculoDoEstudo(fechado).pendencias).toEqual([]);
    expect(confirmacoesValidas(fechado).map((c) => c.item)).toEqual(["v0", "s1_0", "s1_90", "s1_180", "s1_270", "escolhas", "cpi", "leituras_tabela"]);
    const aberto = tudoConfirmado(abertoInformado(0.5, 0.3));
    expect(calculoDoEstudo(aberto).pendencias).toEqual([]);
    expect(confirmacoesValidas(aberto).map((c) => c.item)).toEqual(["v0", "s1_0", "s1_90", "s1_180", "s1_270", "escolhas", "leituras_tabela"]);
  });

  it("trocar o informado de 0,5 para 0,6 depois de aprovar → escolhas e leituras_tabela voltam a pendente", () => {
    const doc = tudoConfirmado(abertoInformado(0.5, 0.3));
    expect(entradaDoEstudo(doc).pendencias).toEqual([]);
    const mudado: ConteudoArco = { ...doc, casoParaBaixo: { tipo: "informado", partes1a3: 0.6, partes4a6: 0.3 } };
    expect(alvos(mudado)).toEqual(["escolhas", "leituras_tabela"]);
    expect(entradaDoEstudo(mudado).pendencias.at(-1)).toEqual({ codigo: "nao_confirmado", alvo: "leituras_tabela", mensagem: PENDENCIA_LEITURAS });
  });

  it("trocar a opção do caso para baixo no aberto derruba as escolhas", () => {
    const doc = tudoConfirmado(abertoInformado(0.5, 0.3));
    expect(alvos({ ...doc, casoParaBaixo: { tipo: "nenhum" } })).toEqual(["escolhas", "leituras_tabela"]);
  });

  it("fechado não confirma o caso para baixo: mudá-lo não derruba nada", () => {
    const doc = tudoConfirmado(preenchido());
    const mudado: ConteudoArco = { ...doc, casoParaBaixo: { tipo: "informado", partes1a3: 0.6, partes4a6: 0.3 } };
    expect(valoresConfirmaveis(mudado).escolhas).toEqual(valoresConfirmaveis(doc).escolhas);
    expect(entradaDoEstudo(mudado).pendencias).toEqual([]);
    expect(entradaDoEstudo(mudado).entrada?.casoParaBaixo).toEqual({ tipo: "tab25" });
  });

  it("aberto não confirma o cpi nem o Ct: mudá-los não derruba nada", () => {
    const doc = tudoConfirmado(abertoInformado(0.5, 0.3));
    expect(entradaDoEstudo({ ...doc, cpi: { tipo: "estanque" }, ct: 0.04 }).pendencias).toEqual([]);
  });

  it("trocar a condição derruba as escolhas (e as leituras mudam)", () => {
    const doc = tudoConfirmado(preenchido());
    expect(alvos({ ...doc, condicao: "aberto" })).toEqual(["escolhas", "leituras_tabela"]);
  });

  it("mudar a categoria, a classe, o S3, a redução ou o Ct (fechado) depois de confirmar → escolhas volta a pendente", () => {
    const doc = tudoConfirmado(preenchido());
    expect(alvos({ ...doc, categoria: "III" })).toEqual(["escolhas"]);
    expect(alvos({ ...doc, classe: "C" })).toEqual(["escolhas"]);
    expect(alvos({ ...doc, grupoS3: "2" })).toEqual(["escolhas"]);
    expect(alvos({ ...doc, reduzirS3Vedacao: true })).toEqual(["escolhas"]);
    expect(alvos({ ...doc, ct: 0.04 })).toEqual(["escolhas"]);
  });

  it("mudar o cpi no fechado → cpi volta a pendente", () => {
    const doc = tudoConfirmado(preenchido());
    expect(alvos({ ...doc, cpi: { tipo: "estanque" } })).toContain("cpi");
  });

  it("mudar a flecha depois de aprovar → as leituras voltam a pendente", () => {
    const doc = tudoConfirmado(preenchido());
    expect(alvos({ ...doc, geometria: { ...doc.geometria, f: 4 } })).toContain("leituras_tabela");
  });

  it("vazio: o que falta é pendência de entrada, com o alvo do campo, e não há entrada", () => {
    const { entrada, pendencias } = entradaDoEstudo(conteudoVazio());
    expect(entrada).toBeNull();
    const textos = pendencias.map((p) => p.mensagem);
    expect(textos).toContain("Informe a velocidade básica V0.");
    expect(textos).toContain("Escolha a categoria de rugosidade.");
    expect(textos).toContain(PENDENCIA_CLASSE);
    expect(pendencias.find((p) => p.mensagem.startsWith("A flecha f"))?.alvo).toBe("f");
    expect(pendencias.find((p) => p.mensagem.startsWith("O espaçamento das terças de fechamento"))?.alvo).toBe("tercasFechamento");
    expect(pendencias.find((p) => p.mensagem === PENDENCIA_CLASSE)?.alvo).toBe("classe");
  });

  it("aberto: aba negativa vai ao campo da aba (Geometria) e o coeficiente fora da faixa ao seu campo (Escolhas)", () => {
    const base = abertoInformado(3.5, 0.3);
    const r = entradaDoEstudo({ ...base, geometria: { ...base.geometria, abas: { longitudinal: -1, transversal: 0 } } });
    expect(r.entrada).toBeNull();
    const aba = r.pendencias.find((x) => x.alvo === "abas:longitudinal");
    expect(aba?.mensagem).toBe("A altura da aba longitudinal deve ser zero ou maior.");
    expect(etapaDoAlvo(aba?.alvo)).toBe("geometria");
    const coef = r.pendencias.find((x) => x.alvo === "casoParaBaixo:partes1a3");
    expect(coef?.mensagem).toBe("O coeficiente para baixo deve ficar entre 0 e 3,0.");
    expect(etapaDoAlvo(coef?.alvo)).toBe("escolhas");
  });

  it("aberto: coeficiente informado em branco é pendência do campo", () => {
    const doc: ConteudoArco = { ...preenchido("aberto"), casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: null } };
    expect(entradaDoEstudo(doc).pendencias.find((p) => p.alvo === "casoParaBaixo:partes4a6")).toBeDefined();
  });

  it("a frase da memória bloqueada é a mesma do edifício", () => {
    expect(MOTIVO_PENDENCIAS_NA_MEMORIA).toBe(MOTIVO_EDIFICIO);
  });
});

describe("terreno, local e geometria do arco", () => {
  it("a altura para a leitura do terreno é h + f", () => {
    expect(alturaParaOTerreno(preenchido())).toBe(9);
    expect(alturaParaOTerreno({ ...preenchido(), geometria: { ...preenchido().geometria, h: 0 } })).toBe(3);
    expect(alturaParaOTerreno(conteudoVazio())).toBeUndefined();
  });

  it("mudar h derruba a confirmação do S1 digitado (a altura muda), não a das escolhas", () => {
    const base = preenchido();
    const doc = tudoConfirmado({ ...base, s1: { ...base.s1, 0: { tipo: "direto", valor: 1.1 } } });
    expect(alvos({ ...doc, geometria: { ...doc.geometria, h: 7 } })).toEqual(["s1_0", "leituras_tabela"]);
  });

  it("raio, comprimento do arco, f/b e h/b; NaN sem arco", () => {
    const g = geometriaLigada(preenchido());
    expect(g.R).toBeCloseTo((30 * 30) / 4 / 6 + 1.5, 9);
    expect(g.fb).toBeCloseTo(0.1, 9);
    expect(g.hb).toBeCloseTo(0.2, 9);
    expect(g.comprimento).toBeGreaterThan(30);
    expect(Number.isNaN(geometriaLigada(conteudoVazio()).R)).toBe(true);
  });

  it("o contorno da planta é o retângulo a × b na origem", () => {
    expect(contornoDoArco(preenchido())).toEqual([
      [0, 0],
      [40, 0],
      [40, 30],
      [0, 30],
    ]);
    expect(contornoDoArco(conteudoVazio())).toEqual([]);
  });

  it("as escolhas só existem com categoria e classe; o cpi só no fechado", () => {
    const v = valoresConfirmaveis(conteudoVazio());
    expect(v.escolhas).toBeUndefined();
    expect(v.cpi).toEqual({ cpi: { tipo: "quatro_faces" } });
    expect(v.obstrucao).toBeUndefined();
  });

  it("cada alvo abre a sua etapa", () => {
    expect(etapaDoAlvo("v0")).toBe("local");
    expect(etapaDoAlvo("local")).toBe("local");
    expect(etapaDoAlvo("s1_90")).toBe("terreno");
    expect(etapaDoAlvo("terreno:90")).toBe("terreno");
    for (const g of ["condicao", "a", "b", "h", "f", "espacamentoPorticos", "tercasCobertura", "tercasFechamento", "abas:transversal"]) {
      expect(etapaDoAlvo(g)).toBe("geometria");
    }
    for (const e of ["escolhas", "categoria", "classe", "grupoS3", "cpi", "cpi:proporcao", "ct", "casoParaBaixo", "casoParaBaixo:partes4a6"]) {
      expect(etapaDoAlvo(e)).toBe("escolhas");
    }
    expect(etapaDoAlvo("leituras_tabela")).toBe("resultado");
    expect(etapaDoAlvo(undefined)).toBe("resultado");
    expect(etapaDoAlvo("outra")).toBe("resultado");
  });
});

describe("leituras de tabela (cobertura em arco)", () => {
  it("as leituras do estudo são as do motor; com problema de entrada, nenhuma", () => {
    expect(leiturasDoEstudo(preenchido())).toEqual(calcularArco(ARCO_DE_TESTE).leituras);
    expect(leiturasDoEstudo(preenchido()).length).toBeGreaterThan(0);
    expect(leiturasDoEstudo(conteudoVazio())).toEqual([]);
    expect(leiturasDoEstudo({ ...preenchido(), classe: null })).toEqual([]);
  });

  it("documento completo sem aprovação → pendência nao_confirmado com a frase das leituras", () => {
    expect(entradaDoEstudo(tudoConfirmadoSemLeituras(preenchido())).pendencias).toEqual([
      { codigo: "nao_confirmado", alvo: "leituras_tabela", mensagem: PENDENCIA_LEITURAS },
    ]);
  });

  it("aberto (extensão de 7.2): aprovar com justificativa curta lança a frase da regra", () => {
    const doc = preenchido("aberto");
    expect(leiturasDoEstudo(doc).some((l) => l.tipo === "extensao")).toBe(true);
    expect(() => aprovarLeituras(doc, "Engenheira", EM, "curta")).toThrow(/justificativa/);
    expect(() => aprovarLeituras(doc, "Engenheira", EM, JUSTIFICATIVA)).not.toThrow();
  });

  it("aprovado → a pendência sai e confirmacoesValidas traz leituras_tabela com quem aprovou", () => {
    const doc = tudoConfirmadoSemLeituras(preenchido("aberto"));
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

  it("os avisos do estudo trazem os do motor e os do terreno; o calculo leva as leituras", () => {
    const calc = calculoDoEstudo(preenchido());
    expect(calc.leituras).toEqual(leiturasDoEstudo(preenchido()));
    for (const a of calcularArco(ARCO_DE_TESTE).avisos) expect(calc.avisos).toContain(a);
  });
});
