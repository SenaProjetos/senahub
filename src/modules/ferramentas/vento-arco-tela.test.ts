import { describe, expect, it } from "vitest";
import { ARCO_ABERTO_DE_TESTE, ARCO_DE_TESTE } from "./calc/vento/estruturas/arco/arco-de-teste";
import { calcularArco } from "./calc/vento/estruturas/arco/calcular";
import { entradaArcoSchema } from "./calc/vento/estruturas/arco/entrada-schema";
import { assinaturaDasLeituras, PENDENCIA_LEITURAS } from "./calc/vento/estruturas/leituras";
import {
  aprovarLeiturasArco,
  calcularArcoDaTela,
  entradaArcoDaTela,
  entradasSalvasArco,
  estadoDeEntradasArco,
  estadoInicialArco,
  geometriaLigadaArco,
  tituloSugeridoArco,
  type EstadoArco,
} from "./vento-arco-tela";
import { ID_CARTAO_LEITURAS, MENSAGEM_SEM_CLASSE } from "./vento-galpao-tela";
import { idCampo } from "./vento-tela";

const EM = "2026-12-25T14:30:00.000Z";
const JUSTIFICATIVA = "Leituras conferidas com o memorial vento2 e a Fig. 7 da norma.";

/** O memorial vento2 (fechado) digitado na tela. */
function digitado(sobre: Partial<EstadoArco> = {}): EstadoArco {
  return {
    ...estadoInicialArco(),
    v0: "30",
    categoria: "II",
    classe: "B",
    a: "40",
    b: "30",
    h: "6",
    f: "3",
    espacamentoPorticos: "5",
    tercasCobertura: "2,5",
    tercasFechamento: "2",
    ...sobre,
  };
}

describe("tela do arco", () => {
  it("estado vazio: só pendências, e a entrada leva o caso para baixo tab25", () => {
    const st = estadoInicialArco();
    expect(entradaArcoDaTela(st).casoParaBaixo).toEqual({ tipo: "tab25" });
    const t = calcularArcoDaTela(st);
    expect(t.entrada).toBeNull();
    expect(t.resultado).toBeNull();
    expect(t.pendencias.map((p) => p.texto)).toContain(MENSAGEM_SEM_CLASSE);
  });

  it("o vento2 fechado digitado dá a entrada do teste e passa no esquema do servidor", () => {
    const e = entradaArcoDaTela(digitado());
    expect(e).toEqual(ARCO_DE_TESTE);
    expect(entradaArcoSchema.safeParse(e).success).toBe(true);
    const t = calcularArcoDaTela(digitado());
    expect(t.resultado).toEqual(calcularArco(ARCO_DE_TESTE));
  });

  it("no fechado, as abas e o caso para baixo digitados não vão para a entrada", () => {
    const st = digitado({ abaLongitudinal: "1,5", abaTransversal: "0,5", casoParaBaixo: "informado", baixoPartes1a3: "0,5" });
    const e = entradaArcoDaTela(st);
    expect(e.abas).toEqual({ longitudinal: 0, transversal: 0 });
    expect(e.casoParaBaixo).toEqual({ tipo: "tab25" });
  });

  it("trocar para fechado tira as abas; voltar para aberto as devolve", () => {
    const aberto = digitado({ condicao: "aberto", abaLongitudinal: "1,5" });
    expect(entradaArcoDaTela(aberto).abas).toEqual({ longitudinal: 1.5, transversal: 0 });
    const fechado = { ...aberto, condicao: "fechado" as const };
    expect(entradaArcoDaTela(fechado).abas).toEqual({ longitudinal: 0, transversal: 0 });
    expect(entradaArcoDaTela({ ...fechado, condicao: "aberto" }).abas).toEqual({ longitudinal: 1.5, transversal: 0 });
  });

  it("no aberto, cpi, Ct e terças de fechamento não vão para a entrada", () => {
    const st = digitado({
      condicao: "aberto",
      ct: "0.04",
      cpi: { tipo: "informado", faces: "empenas", proporcao: "", valores: "-0,5", justificativa: "x" },
    });
    const e = entradaArcoDaTela(st);
    expect(e).toEqual({ ...ARCO_ABERTO_DE_TESTE, tercasFechamento: 0 });
    expect(entradaArcoSchema.safeParse(e).success).toBe(true);
  });

  it("caso para baixo informado: os dois números, com vírgula", () => {
    const st = digitado({ condicao: "aberto", casoParaBaixo: "informado", baixoPartes1a3: "0,5", baixoPartes4a6: "0,2" });
    expect(entradaArcoDaTela(st).casoParaBaixo).toEqual({ tipo: "informado", partes1a3: 0.5, partes4a6: 0.2 });
    const t = calcularArcoDaTela(st);
    expect(t.resultado?.casos.find((c) => c.id === "90|baixo")?.rotulo).toBe("Para baixo — coeficientes informados");
  });

  it("informado em branco: a pendência leva ao campo do coeficiente", () => {
    const t = calcularArcoDaTela(digitado({ condicao: "aberto", casoParaBaixo: "informado", baixoPartes4a6: "0,2" }));
    expect(t.entrada).toBeNull();
    expect(t.pendencias.find((p) => p.texto.includes("coeficiente para baixo"))?.campo).toBe(
      idCampo.geral("casoParaBaixo-partes1a3"),
    );
  });

  it("as pendências levam ao campo, também nas abas", () => {
    const t = calcularArcoDaTela(digitado({ condicao: "aberto", f: "", abaTransversal: "-1" }));
    expect(t.pendencias.find((p) => p.texto.includes("flecha"))?.campo).toBe(idCampo.geral("f"));
    expect(t.pendencias.find((p) => p.texto.includes("aba transversal"))?.campo).toBe(idCampo.geral("abas-transversal"));
  });

  it("as entradas salvas voltam ao mesmo estado (ida e volta), fechado e aberto", () => {
    for (const st of [
      digitado({ cpi: { tipo: "barlavento", faces: "empenas", proporcao: "4", valores: "", justificativa: "" }, ct: "0.02" }),
      digitado({
        condicao: "aberto",
        tercasFechamento: "",
        abaLongitudinal: "0,5",
        abaTransversal: "0,3",
        casoParaBaixo: "informado",
        baixoPartes1a3: "0,5",
        baixoPartes4a6: "0,2",
      }),
    ]) {
      const de = estadoDeEntradasArco(JSON.parse(JSON.stringify(entradasSalvasArco(st))));
      expect(entradaArcoDaTela(de)).toEqual(entradaArcoDaTela(st));
    }
  });

  it("leitura tolerante: lixo vira o estado inicial", () => {
    expect(estadoDeEntradasArco({ condicao: "meio", a: "x", abas: 3, casoParaBaixo: { tipo: "outro" } })).toEqual(
      estadoInicialArco(),
    );
  });

  it("geometria derivada e título sugerido", () => {
    const g = geometriaLigadaArco(digitado());
    expect(g.R).toBeCloseTo((15 * 15 + 9) / 6, 9);
    expect(g.fb).toBeCloseTo(0.1, 9);
    expect(g.hb).toBeCloseTo(0.2, 9);
    expect(Number.isNaN(geometriaLigadaArco(digitado({ f: "20" })).R)).toBe(true);
    expect(tituloSugeridoArco(digitado())).toBe("Vento — cobertura em arco fechada 40 × 30 m");
    expect(tituloSugeridoArco(digitado({ condicao: "aberto" }))).toBe("Vento — cobertura em arco aberta 40 × 30 m");
  });
});

describe("leituras de tabela na tela do arco", () => {
  it("as leituras do motor viram uma pendência que leva ao cartão; aprovar com justificativa tira", () => {
    const st = digitado({ condicao: "aberto" });
    const t = calcularArcoDaTela(st);
    expect(t.leituras).toEqual(t.resultado!.leituras);
    expect(t.pendencias).toEqual([{ texto: PENDENCIA_LEITURAS, campo: ID_CARTAO_LEITURAS }]);
    expect(() => aprovarLeiturasArco(st, "Fulano", EM, "")).toThrow();
    const ok = aprovarLeiturasArco(st, "Fulano", EM, JUSTIFICATIVA);
    expect(ok.aprovacaoLeituras?.assinatura).toBe(assinaturaDasLeituras(t.leituras));
    expect(calcularArcoDaTela(ok).pendencias).toEqual([]);
  });

  it("mudar o coeficiente informado derruba a aprovação", () => {
    const st = digitado({ condicao: "aberto", casoParaBaixo: "informado", baixoPartes1a3: "0,5", baixoPartes4a6: "0,2" });
    const ok = aprovarLeiturasArco(st, "Fulano", EM, JUSTIFICATIVA);
    expect(calcularArcoDaTela(ok).pendencias).toEqual([]);
    expect(calcularArcoDaTela({ ...ok, baixoPartes1a3: "0,55" }).pendencias.map((p) => p.texto)).toContain(PENDENCIA_LEITURAS);
    expect(calcularArcoDaTela({ ...ok, casoParaBaixo: "nenhum" }).pendencias.map((p) => p.texto)).toContain(PENDENCIA_LEITURAS);
  });

  it("a aprovação entra no JSON salvo, volta para quem aprovou e cai para outra pessoa; o esquema a descarta", () => {
    const st = aprovarLeiturasArco(digitado({ condicao: "aberto" }), "Fulano", EM, JUSTIFICATIVA);
    const salvo = JSON.parse(JSON.stringify(entradasSalvasArco(st))) as Record<string, unknown>;
    expect(estadoDeEntradasArco(salvo, "Fulano").aprovacaoLeituras).toEqual(st.aprovacaoLeituras);
    expect(estadoDeEntradasArco(salvo, "Beltrano").aprovacaoLeituras).toBeNull();
    expect(entradaArcoSchema.parse(salvo)).toEqual(entradaArcoDaTela(st));
    expect(entradasSalvasArco(digitado())).not.toHaveProperty("aprovacaoLeituras");
  });
});
