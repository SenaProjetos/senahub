import { describe, expect, it } from "vitest";
import { corParaNumero, EXIBICAO_PADRAO, lerExibicao } from "./exibicao";
import {
  estadoDoTeste,
  faltaParaRodar,
  juntarAchados,
  montarEnvio,
  motivoLadoVazio,
  paresDeModelos,
  regraMudou,
  type AchadoDaTela,
} from "./execucao";

const vigentes = new Map([
  ["s:ele", "up-ele-r01"],
  ["s:est", "up-est-r00"],
]);

describe("estadoDoTeste", () => {
  it("nunca rodado, desatualizado por revisão nova e em dia", () => {
    expect(estadoDoTeste({ ultimaExecucaoEm: null, modelosExecucao: null }, vigentes)).toEqual({ tipo: "nunca" });
    expect(
      estadoDoTeste(
        { ultimaExecucaoEm: "2026-12-05", modelosExecucao: [{ serie: "s:ele", uploadId: "up-ele-r00" }, { serie: "s:est", uploadId: "up-est-r00" }] },
        vigentes,
      ),
    ).toEqual({ tipo: "desatualizado", series: ["s:ele"] });
    expect(
      estadoDoTeste({ ultimaExecucaoEm: "2026-12-05", modelosExecucao: [{ serie: "s:est", uploadId: "up-est-r00" }] }, vigentes),
    ).toEqual({ tipo: "em_dia" });
  });
  it("arquivo que saiu do projeto também desatualiza", () => {
    expect(
      estadoDoTeste({ ultimaExecucaoEm: "2026-12-05", modelosExecucao: [{ serie: "s:hid", uploadId: "up-hid" }] }, vigentes).tipo,
    ).toBe("desatualizado");
  });
});

describe("faltaParaRodar", () => {
  const a = [{ serie: "s:ele" }];
  const b = [{ serie: "s:est", classe: "IFCBEAM" }];
  it("sem seleção, fora do projeto, descarregado e pronto", () => {
    expect(faltaParaRodar([], b, vigentes, new Set())).toEqual({ tipo: "sem_selecao" });
    expect(faltaParaRodar([{ serie: "s:hid" }], b, vigentes, new Set())).toEqual({ tipo: "fora_do_projeto", series: ["s:hid"] });
    expect(faltaParaRodar(a, b, vigentes, new Set(["up-ele-r01"]))).toEqual({ tipo: "descarregados", uploadIds: ["up-est-r00"] });
    expect(faltaParaRodar(a, b, vigentes, new Set(["up-ele-r01", "up-est-r00"]))).toBeNull();
  });
});

describe("pares e junção", () => {
  it("cada modelo de A com cada um de B; lado vazio fica de fora", () => {
    const pares = paresDeModelos(
      new Map([
        ["ele", [1, 2]],
        ["hid", []],
      ]),
      new Map([["est", [9]]]),
    );
    expect(pares).toEqual([{ uploadIdA: "ele", localIdsA: [1, 2], uploadIdB: "est", localIdsB: [9] }]);
  });

  const base: AchadoDaTela = {
    guidA: "g1",
    guidB: "g2",
    uploadIdA: "ele",
    uploadIdB: "est",
    nomeA: "Eletroduto",
    nomeB: "Viga",
    classeA: "IFCFLOWSEGMENT",
    classeB: "IFCBEAM",
    pavimento: "Térreo",
    profundidade: 0.01,
    soPelaCaixa: false,
  };

  it("o mesmo par nos dois sentidos vira um, no primeiro sentido, com a maior penetração", () => {
    const invertido: AchadoDaTela = { ...base, guidA: "g2", guidB: "g1", uploadIdA: "est", uploadIdB: "ele", profundidade: 0.05 };
    const r = juntarAchados([[base], [invertido]]);
    expect(r).toHaveLength(1);
    expect(r[0].uploadIdA).toBe("ele");
    expect(r[0].profundidade).toBe(0.05);
  });

  it("elemento com ele mesmo não entra", () => {
    expect(juntarAchados([[{ ...base, guidB: "g1", uploadIdB: "ele" }]])).toEqual([]);
  });

  it("envio cita textos repetidos pelo índice", () => {
    const modelos = [
      { serie: "s:est", uploadId: "est" },
      { serie: "s:ele", uploadId: "ele" },
    ];
    const e = montarEnvio([base, { ...base, guidA: "g3", nomeA: null }], modelos);
    expect(e.nomes).toEqual(["Eletroduto", "Viga", "IFCFLOWSEGMENT", "IFCBEAM", "Térreo"]);
    expect(e.itens[1]).toMatchObject({ a: "g3", ua: 1, ub: 0, na: -1, nb: 1, ca: 2, cb: 3, pav: 4, caixa: false });
    expect(() => montarEnvio([{ ...base, uploadIdA: "hid" }], modelos)).toThrow();
  });
});


describe("exibição", () => {
  it("lê o guardado, troca o estragado pelo padrão e converte a cor", () => {
    expect(lerExibicao(null)).toEqual(EXIBICAO_PADRAO);
    expect(lerExibicao('{"corA":"#00FF00","isolamento":"ocultar","cameraAcompanha":false,"corB":"azul"}')).toEqual({
      corA: "#00ff00",
      corB: EXIBICAO_PADRAO.corB,
      isolamento: "ocultar",
      cameraAcompanha: false,
    });
    expect(corParaNumero("#dc2626")).toBe(0xdc2626);
  });
});

describe("regraMudou", () => {
  const r = { selecaoA: [{ serie: "a" }, { serie: "b", classe: "IFCWALL" }], selecaoB: [{ serie: "c" }], toleranciaMm: 1, refinarPorMalha: true };
  it("ordem dos critérios não conta; critério, tolerância e malha contam", () => {
    expect(regraMudou(r, { ...r, selecaoA: [...r.selecaoA].reverse() })).toBe(false);
    expect(regraMudou(r, { ...r, selecaoB: [{ serie: "d" }] })).toBe(true);
    expect(regraMudou(r, { ...r, toleranciaMm: 2 })).toBe(true);
    expect(regraMudou(r, { ...r, refinarPorMalha: false })).toBe(true);
  });
});

describe("motivoLadoVazio", () => {
  it("recusa o lado que não achou nenhum elemento (senão tudo viraria Resolvido)", () => {
    const cheio = new Map([["up-ele", [1, 2]]]);
    expect(motivoLadoVazio(new Map([["up-ele", []]]), cheio)).toMatch(/Seleção A/);
    expect(motivoLadoVazio(cheio, new Map())).toMatch(/Seleção B/);
  });
  it("basta um modelo com elementos em cada lado", () => {
    const a = new Map([
      ["up-ele", []],
      ["up-est", [7]],
    ]);
    expect(motivoLadoVazio(a, new Map([["up-ele", [1]]]))).toBeNull();
  });
});
