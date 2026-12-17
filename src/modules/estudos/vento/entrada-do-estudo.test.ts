import { describe, expect, it } from "vitest";

import { calcularEdificio } from "@/modules/ferramentas/calc/vento/edificio";

import { conteudoVazio, type ConteudoVento } from "./conteudo";
import {
  aplicarLeituraDosModelos,
  aplicarTerreno,
  calculoDoEstudo,
  confirmarItem,
  encadearFaixas,
  etapaDoAlvo,
  entradaDoEstudo,
  geometriaDoDocumento,
  lugarDaLeitura,
  modeloMudou,
  perfisValidos,
  PENDENCIA_CATEGORIA,
  PENDENCIA_LER_MODELOS,
  sugestaoDoS1,
  valoresConfirmaveis,
} from "./entrada-do-estudo";
import type { GeometriaIfc, PavimentoIfc } from "./geometria-ifc";

const RET: [number, number][] = [
  [0, 0],
  [20, 0],
  [20, 10],
  [0, 10],
];

function pavimentos(n: number, deslocamento = 0, prefixo = "E"): PavimentoIfc[] {
  return Array.from({ length: n }, (_, i) => ({
    globalId: `${prefixo}${i}`,
    nome: i === 0 ? "Térreo" : `Pavimento ${i}`,
    cota: i * 3 + deslocamento,
    contorno: RET,
    zMin: i * 3,
    zMax: i * 3 + 3,
    avisosCota: [],
    avisosContorno: [],
  }));
}

const estrutural: GeometriaIfc = {
  uploadId: "up-est",
  predios: [{ globalId: "B1", nome: "Torre A", pavimentos: pavimentos(10), topo: 30 }],
};
const arquitetura: GeometriaIfc = {
  uploadId: "up-arq",
  predios: [{ globalId: "B9", nome: "Torre A", pavimentos: pavimentos(10, 0.02, "A"), topo: 30.5 }],
};

const EM = "2026-12-17T12:00:00.000Z";

function lido(): ConteudoVento {
  const c = aplicarLeituraDosModelos(conteudoVazio(), {
    geometrias: [estrutural, arquitetura],
    estruturalUploadId: "up-est",
    arquiteturaUploadId: "up-arq",
    lidoEm: EM,
  });
  return { ...c, v0: { sugerido: 30, valor: 30 }, categoria: "IV" };
}

function tudoConfirmado(c: ConteudoVento): ConteudoVento {
  let doc = c;
  for (const item of Object.keys(valoresConfirmaveis(doc)) as (keyof ReturnType<typeof valoresConfirmaveis>)[]) {
    doc = confirmarItem(doc, item, "Engenheira", EM);
  }
  return doc;
}

describe("entradaDoEstudo", () => {
  it("documento com geometria e tudo confirmado → zero pendências e a entrada do motor", () => {
    const doc = tudoConfirmado(lido());
    const { entrada, pendencias } = entradaDoEstudo(doc);
    expect(pendencias).toEqual([]);
    expect(entrada).not.toBeNull();
    expect(entrada!.pavimentos).toHaveLength(10);
    expect(entrada!.topo).toBe(30.5); // o maior topo dos modelos usados
    expect(entrada!.cotaTerreno).toBe(0); // térreo pelo nome
    expect(entrada!.faixas).toEqual([{ nome: "Torre", primeiro: 0, ultimo: 9, larguraU: 20, larguraV: 10 }]);
    // O cálculo do estudo é o do motor sobre essa entrada.
    const calc = calculoDoEstudo(doc);
    expect(calc.resultado).toEqual(calcularEdificio(entrada!));
    expect(calc.pendencias).toEqual([]);
  });

  it("mudar o V0 depois de confirmar volta a pendente (nao_confirmado, alvo v0)", () => {
    const doc = tudoConfirmado(lido());
    const mudado = { ...doc, v0: { ...doc.v0, valor: 32 } };
    const { pendencias } = entradaDoEstudo(mudado);
    expect(pendencias).toHaveLength(1);
    expect(pendencias[0]).toMatchObject({ codigo: "nao_confirmado", alvo: "v0" });
  });

  it("sem geometria → entrada nula e a pendência de ler os modelos", () => {
    const { entrada, pendencias } = entradaDoEstudo({ ...conteudoVazio(), v0: { sugerido: null, valor: 30 }, categoria: "IV" });
    expect(entrada).toBeNull();
    expect(pendencias.map((p) => p.mensagem)).toContain(PENDENCIA_LER_MODELOS);
  });

  it("sem categoria → pendência e entrada nula", () => {
    const doc = tudoConfirmado({ ...lido(), categoria: null });
    const { entrada, pendencias } = entradaDoEstudo(doc);
    expect(entrada).toBeNull();
    expect(pendencias.map((p) => p.mensagem)).toEqual([PENDENCIA_CATEGORIA]);
  });

  it("modelos em origens diferentes: pendência cotas_nao_batem", () => {
    const longe: GeometriaIfc = { ...arquitetura, predios: [{ ...arquitetura.predios[0], pavimentos: pavimentos(10, 50, "A") }] };
    const c = aplicarLeituraDosModelos(conteudoVazio(), {
      geometrias: [estrutural, longe],
      estruturalUploadId: "up-est",
      arquiteturaUploadId: "up-arq",
      lidoEm: EM,
    });
    const doc = tudoConfirmado({ ...c, v0: { sugerido: 30, valor: 30 }, categoria: "IV" });
    const r = entradaDoEstudo(doc);
    expect(r.pendencias.map((p) => p.codigo)).toContain("cotas_nao_batem");
    // Spec 5.3: avisa e não calcula.
    expect(r.entrada).toBeNull();
  });

  it("Ca manual sem justificativa vira pendência", () => {
    const doc = tudoConfirmado(lido());
    const { pendencias } = entradaDoEstudo({ ...doc, caManual: { "0:0": { valor: 1.2, justificativa: "" } } });
    expect(pendencias.map((p) => p.codigo)).toEqual(["entrada_incompleta"]);
  });

  it("a confirmação do S1 caduca quando o terreno lido muda", () => {
    const doc = tudoConfirmado(lido());
    const plano = Array.from({ length: 11 }, (_, i) => ({ distancia: (i - 5) * 30, cota: 10 }));
    const comTerreno = aplicarTerreno(doc, { 0: plano, 90: plano, 180: plano, 270: plano }, EM, lugarDaLeitura(doc));
    const itens = entradaDoEstudo(comTerreno).pendencias.map((p) => p.alvo);
    expect(itens).toEqual(["s1_0", "s1_90", "s1_180", "s1_270"]);
    expect(sugestaoDoS1(comTerreno, 0)?.params).toEqual({ tipo: "plano" });
  });

  it("a geometria do documento pareia os pavimentos e avisa o que precisa", () => {
    const g = geometriaDoDocumento(lido());
    expect(g.ok).toBe(true);
    if (g.ok) {
      expect(g.pareamento?.every((p) => p.arquitetura !== null)).toBe(true);
      expect(g.origensDiferentes).toBe(false);
    }
  });
});

describe("modeloMudou", () => {
  it("o upload lido não é mais o vigente da série → true", () => {
    const doc = lido();
    expect(modeloMudou(doc, { estrutural: "up-est", arquitetura: "up-arq" })).toBe(false);
    expect(modeloMudou(doc, { estrutural: "up-est-v2", arquitetura: "up-arq" })).toBe(true);
    expect(modeloMudou(doc, { estrutural: "up-est", arquitetura: null })).toBe(true);
    expect(modeloMudou(conteudoVazio(), { estrutural: null, arquitetura: null })).toBe(false);
  });
});

describe("encadearFaixas", () => {
  const f = (nome: string, primeiro: number, ultimo: number) => ({ nome, primeiro, ultimo, larguraU: 20, larguraV: 10 });

  it("cada faixa começa logo depois da de baixo; a primeira no primeiro pavimento acima do terreno; a última vai ao topo", () => {
    const r = encadearFaixas([f("Embasamento", 0, 2), f("Torre", 7, 5)], 1, 10);
    expect(r.map((x) => [x.primeiro, x.ultimo])).toEqual([
      [1, 2],
      [3, 9],
    ]);
  });

  it("o último de uma faixa nunca come o pavimento que as de cima precisam", () => {
    const r = encadearFaixas([f("A", 0, 9), f("B", 0, 0), f("C", 0, 0)], 0, 10);
    expect(r.map((x) => [x.primeiro, x.ultimo])).toEqual([
      [0, 7],
      [8, 8],
      [9, 9],
    ]);
  });

  it("sem pavimento acima do terreno, devolve as faixas como vieram", () => {
    const faixas = [f("A", 0, 3)];
    expect(encadearFaixas(faixas, -1, 10)).toEqual(faixas);
  });
});

describe("etapaDoAlvo", () => {
  it("leva cada alvo de pendência à etapa onde se corrige", () => {
    expect(etapaDoAlvo("v0")).toBe("local");
    expect(etapaDoAlvo("local")).toBe("local");
    expect(etapaDoAlvo("modelos")).toBe("modelos");
    expect(etapaDoAlvo("faixas")).toBe("modelos");
    expect(etapaDoAlvo("pareamento")).toBe("modelos");
    expect(etapaDoAlvo("cota_terreno")).toBe("modelos");
    expect(etapaDoAlvo("s1_90")).toBe("terreno");
    expect(etapaDoAlvo("terreno:180")).toBe("terreno");
    expect(etapaDoAlvo("escolhas")).toBe("escolhas");
    expect(etapaDoAlvo("ca:0:90")).toBe("resultado");
    expect(etapaDoAlvo("1:0")).toBe("resultado");
    expect(etapaDoAlvo(undefined)).toBe("resultado");
  });
});

describe("sugestaoDoS1", () => {
  it("sugere medidas ao centímetro e ângulo ao centésimo de grau (o que o engenheiro lê no campo é o que entra na conta)", () => {
    // Encosta de 40 m em 150 m, com o topo 100 m a barlavento do prédio.
    const perfil = Array.from({ length: 121 }, (_, i) => {
      const x = -3000 + i * 33.3333;
      return { distancia: x, cota: x < -250 ? 0.123456 : x > -100 ? 40.987654 : 0.123456 + ((x + 250) / 150) * 40.864198 };
    });
    perfil.push({ distancia: 0, cota: 40.987654 });
    perfil.sort((a, b) => a.distancia - b.distancia);
    const base = lido();
    const doc: ConteudoVento = { ...base, terreno: { perfis: { 0: perfil, 90: perfil, 180: perfil, 270: perfil }, lidoEm: EM, lidoPara: lugarDaLeitura(base) } };
    const s = sugestaoDoS1(doc, 0);
    expect(s?.params.tipo).toBe("talude");
    if (s?.params.tipo !== "talude") return;
    for (const v of [s.params.dt, s.params.thetaGraus, s.params.distanciaAB, s.params.distanciaDeB]) {
      expect(v).toBe(Math.round(v * 100) / 100);
    }
  });
});

describe("terreno lido para outro lugar ou outro giro", () => {
  const plano = Array.from({ length: 11 }, (_, i) => ({ distancia: (i - 5) * 30, cota: 10 }));
  const perfis = { 0: plano, 90: plano, 180: plano, 270: plano };
  const S1 = ["s1_0", "s1_90", "s1_180", "s1_270"];
  const pronto = () => {
    const base = lido();
    return tudoConfirmado(aplicarTerreno(base, perfis, EM, lugarDaLeitura(base)));
  };

  it("enquanto o local, o norte e os eixos são os da leitura, os perfis valem", () => {
    expect(perfisValidos(pronto())).toEqual(perfis);
    expect(entradaDoEstudo(pronto()).pendencias).toEqual([]);
  });

  it.each([
    ["latitude", (d: ConteudoVento) => ({ ...d, local: { ...d.local, latitude: -9.65, longitude: -35.73 } })],
    ["norte", (d: ConteudoVento) => ({ ...d, local: { ...d.local, norteGraus: 30 } })],
    ["eixos", (d: ConteudoVento) => ({ ...d, eixos: { anguloGraus: 20.6 } })],
  ])("mudou %s: o perfil deixa de valer e o S1 das quatro direções pede nova confirmação", (_, mudar) => {
    const doc = mudar(pronto());
    expect(perfisValidos(doc)).toBeNull();
    expect(sugestaoDoS1(doc, 0)).toBeNull();
    expect(entradaDoEstudo(doc).pendencias.map((p) => p.alvo)).toEqual(expect.arrayContaining(S1));
  });

  it("sem perfil lido, girar os eixos também caduca o S1 informado à mão", () => {
    const doc = { ...tudoConfirmado(lido()), eixos: { anguloGraus: 45 } };
    expect(entradaDoEstudo(doc).pendencias.map((p) => p.alvo)).toEqual(expect.arrayContaining(S1));
  });
});
