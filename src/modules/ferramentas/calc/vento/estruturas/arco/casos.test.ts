import { describe, expect, it } from "vitest";
import { assinaturaDasLeituras } from "../leituras";
import { ARCO_ABERTO_DE_TESTE, ARCO_DE_TESTE, arcoDeReferencia } from "./arco-de-teste";
import { avisosDoCarregamento2, casosDaCobertura, type CasoArco } from "./casos";
import type { EntradaArco } from "./entrada";
import { geometriaArco } from "./geometria";

const calcular = (e: EntradaArco) => casosDaCobertura(e, geometriaArco(e.a, e.b, e.h, e.f));
const caso = (casos: CasoArco[], id: string) => {
  const c = casos.find((x) => x.id === id);
  if (!c) throw new Error(`caso ${id} não saiu`);
  return c;
};
const cDasPartes = (c: CasoArco) => [1, 2, 3, 4, 5, 6].map((p) => c.panos.find((pano) => pano.parte === p)!.c);

const TEXTO_EXTENSAO =
  "Extensão interpretativa do item 7.2 da NBR 6123:2023: a norma não apresenta coeficientes para cobertura em arco sem " +
  "fechamento lateral. Adotou-se a abóbada de 6.2.3 (Tab. 15 a 17) como a 'edificação fechada de mesma cobertura' de " +
  "7.2.1, com cpi = +0,8 e cpi = −0,3 como casos independentes.";

describe("casosDaCobertura — fechado (memorial vento2)", () => {
  const r = calcular(ARCO_DE_TESTE);

  it("q no topo ≈ 520 N/m²", () => {
    expect(caso(r.casos, "90|0").q).toBeGreaterThan(515);
    expect(caso(r.casos, "90|0").q).toBeLessThan(525);
  });

  it("os casos são direção × cpi de 6.3.2, com o rótulo de casosDeCpi e sem caso para baixo", () => {
    expect(r.casos.map((c) => c.id)).toEqual(["0|-0.3", "0|0", "90|-0.3", "90|0", "180|-0.3", "180|0", "270|-0.3", "270|0"]);
    expect(caso(r.casos, "90|0").rotulo).toBe("cpi +0,00 (quatro faces permeáveis)");
    expect(r.casos.every((c) => c.tipo === "cpi")).toBe(true);
    expect(r.pendencias).toEqual([]);
  });

  it("90°, cpi 0: c = Tab. 15 em f/b 0,1 e h/b 0,2, seis panos de 0 a a", () => {
    const c = caso(r.casos, "90|0");
    expect(c.panos).toHaveLength(6);
    expect(c.panos.every((p) => p.x0 === 0 && p.x1 === 40)).toBe(true);
    const cs = cDasPartes(c);
    [-1.12, -0.46, -0.4, -0.4, -0.4, -0.3].forEach((v, i) => expect(cs[i]).toBeCloseTo(v, 9));
    expect(c.panos[0]!.pressao).toBeCloseTo(-1.12 * c.q, 9);
  });

  it("90°, cpi −0,3: c = cpe + 0,3", () => {
    expect(cDasPartes(caso(r.casos, "90|-0.3"))[0]).toBeCloseTo(-0.82, 9);
  });

  it("270° espelha 90°: a parte 1 de 270° é a parte 6 de 90°", () => {
    const c90 = cDasPartes(caso(r.casos, "90|0"));
    const c270 = cDasPartes(caso(r.casos, "270|0"));
    c270.forEach((v, i) => expect(v).toBeCloseTo(c90[5 - i]!, 9));
  });

  it("0°, cpi 0: as quatro faixas da Tab. 16 a partir de x = 0, 24 panos", () => {
    const c = caso(r.casos, "0|0");
    expect(c.panos).toHaveLength(24);
    const faixa = (x: number) => c.panos.filter((p) => p.x0 <= x && x < p.x1).map((p) => p.c);
    expect(faixa(5)).toEqual(Array(6).fill(-0.8));
    expect(faixa(15)).toEqual(Array(6).fill(-0.6));
    expect(faixa(25)).toEqual(Array(6).fill(-0.3));
    expect(faixa(35)).toEqual(Array(6).fill(-0.2));
  });

  it("180°: a faixa A fica em x = a", () => {
    const c = caso(r.casos, "180|0");
    expect(c.panos.filter((p) => p.x0 >= 30).every((p) => p.c === -0.8)).toBe(true);
    expect(c.panos.filter((p) => p.x1 <= 10).every((p) => p.c === -0.2)).toBe(true);
  });

  it("leituras: a Tab. 15 por parte, sem ext.72 nem baixo", () => {
    const chaves = r.leituras.map((l) => l.chave);
    expect(chaves).toContain("tab15.p1");
    expect(chaves).not.toContain("ext.72");
    expect(chaves).not.toContain("baixo");
  });
});

describe("casosDaCobertura — aberto", () => {
  const r = calcular(ARCO_ABERTO_DE_TESTE);

  it("cpi +0,8 e −0,3 em cada direção, com os rótulos do aberto, e o caso para baixo só em 90° e 270°", () => {
    expect(r.casos.map((c) => c.id)).toEqual([
      "0|0.8",
      "0|-0.3",
      "90|0.8",
      "90|-0.3",
      "90|baixo",
      "180|0.8",
      "180|-0.3",
      "270|0.8",
      "270|-0.3",
      "270|baixo",
    ]);
    expect(caso(r.casos, "90|0.8").rotulo).toBe("+0,8 — obstrução na borda de sotavento");
    expect(caso(r.casos, "90|-0.3").rotulo).toBe("−0,3 — obstrução na borda de barlavento");
    expect(caso(r.casos, "90|baixo").rotulo).toBe("Para baixo — Tab. 25 equivalente");
    expect(caso(r.casos, "90|baixo").tipo).toBe("para_baixo");
    expect(caso(r.casos, "90|baixo").cpi).toBeNull();
  });

  it("90°, cpi +0,8 e −0,3: os valores da página de validação", () => {
    const mais = cDasPartes(caso(r.casos, "90|0.8"));
    [-1.92, -1.26, -1.2, -1.2, -1.2, -1.1].forEach((v, i) => expect(mais[i]).toBeCloseTo(v, 9));
    const menos = cDasPartes(caso(r.casos, "90|-0.3"));
    [-0.82, -0.16, -0.1, -0.1, -0.1, 0].forEach((v, i) => expect(menos[i]).toBeCloseTo(v, 9));
  });

  it("caso para baixo tab25 (tgθeq = 0,2): +1,08 nas partes 1–3 e +0,10 nas 4–6; espelhado em 270°", () => {
    const c90 = cDasPartes(caso(r.casos, "90|baixo"));
    [1.08, 1.08, 1.08, 0.1, 0.1, 0.1].forEach((v, i) => expect(c90[i]).toBeCloseTo(v, 9));
    const c270 = cDasPartes(caso(r.casos, "270|baixo"));
    [0.1, 0.1, 0.1, 1.08, 1.08, 1.08].forEach((v, i) => expect(c270[i]).toBeCloseTo(v, 9));
  });

  it("leituras: ext.72 com o texto da extensão e baixo fora do campo da Tab. 25 (h < 0,5·ℓ2)", () => {
    const ext = r.leituras.find((l) => l.chave === "ext.72");
    expect(ext?.tipo).toBe("extensao");
    expect(ext?.texto).toBe(TEXTO_EXTENSAO);
    const baixo = r.leituras.find((l) => l.chave === "baixo");
    expect(baixo?.tipo).toBe("extensao");
    expect(baixo?.texto).toBe("fora do campo da Tab. 25 (h < 0,5·ℓ2): critério alternativo justificado pelo RT");
    expect(r.leituras.map((l) => l.chave)).toContain("tab15.p1");
  });

  it("tab25 dentro do campo (h ≥ 0,5·b): arco tratado como duas águas equivalente", () => {
    const d = calcular(arcoDeReferencia({ condicao: "aberto", h: 15 }));
    expect(d.leituras.find((l) => l.chave === "baixo")?.texto).toBe("arco tratado como duas águas equivalente");
  });

  it("sem aviso do carregamento 2 quando o cpi +0,8 já envolve a sucção", () => {
    expect(r.avisos).toEqual([]);
  });

  it("na borda (f/b 0,2, h 0, tgθeq 0,4) o cpi +0,8 empata com o carregamento 2 na parte 1: sem aviso", () => {
    // Tab. 15 parte 1 = +0,3 → −0,5 com cpi +0,8; carregamento 2: cpb = 0,6·0,4 − 0,74 = −0,5.
    const d = calcular(arcoDeReferencia({ condicao: "aberto", h: 0, f: 6 }));
    expect(d.avisos).toEqual([]);
  });

  it("aviso do carregamento 2, por parte, quando o cpi +0,8 não envolve a sucção", () => {
    // tgθeq 0,2: carregamento 2 = cpb −0,62 (partes 1–3) e cps −1,0 (4–6).
    const avisos = avisosDoCarregamento2([-0.5, -1.26, -1.2, -0.9, -1.2, -1.1], 0.2);
    expect(avisos).toHaveLength(2);
    expect(avisos[0]).toContain("parte 1, contada a partir do barlavento");
    expect(avisos[0]).toContain("−0,50");
    expect(avisos[0]).toContain("−0,62");
    expect(avisos[1]).toContain("parte 4, contada a partir do barlavento");
    expect(avisos[1]).toContain("−1,00");
    // Carregamento 2 que comprime (tgθeq 0,6: cpb +0,8, cps 0) não é sucção: sem aviso.
    expect(avisosDoCarregamento2([0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 0.6)).toEqual([]);
  });

  it("informado 0,5 / 0,2: pressões +0,26 / +0,104 kN/m² com q ≈ 520", () => {
    const d = calcular(arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.2 } }));
    const c = caso(d.casos, "90|baixo");
    expect(c.rotulo).toBe("Para baixo — coeficientes informados");
    expect(c.panos[0]!.pressao / 1000).toBeCloseTo(0.26, 2);
    expect(c.panos[5]!.pressao / 1000).toBeCloseTo(0.104, 2);
    expect(c.panos[0]!.pressao).toBeCloseTo(0.5 * c.q, 9);
    expect(d.leituras.find((l) => l.chave === "baixo")?.texto).toBe(
      "coeficientes informados pelo RT: partes 1–3 = 0,50, partes 4–6 = 0,20",
    );
    expect(d.avisos).toEqual([]);
  });

  it("nenhum: sem caso para baixo, e a leitura diz que é decisão do RT", () => {
    const d = calcular(arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "nenhum" } }));
    expect(d.casos.some((c) => c.tipo === "para_baixo")).toBe(false);
    const baixo = d.leituras.find((l) => l.chave === "baixo");
    expect(baixo?.tipo).toBe("extensao");
    expect(baixo?.texto).toBe("sem caso para baixo, por decisão do RT");
  });

  it("a opção e os coeficientes mudam a leitura baixo (derrubam a aprovação)", () => {
    const um = calcular(arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.2 } }));
    const outro = calcular(arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "informado", partes1a3: 0.6, partes4a6: 0.2 } }));
    const chave = (x: typeof um) => {
      const l = x.leituras.find((y) => y.chave === "baixo")!;
      return `${l.entrada}|${l.resultado}`;
    };
    expect(chave(um)).not.toBe(chave(outro));
    expect(chave(um)).not.toBe(chave(r));
  });

  it("informado: coeficientes que só diferem na 3ª casa mudam a assinatura das leituras", () => {
    const com = (x: number) =>
      calcular(arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "informado", partes1a3: x, partes4a6: 0.2 } }));
    expect(assinaturaDasLeituras(com(0.5).leituras)).not.toBe(assinaturaDasLeituras(com(0.504).leituras));
    // A entrada da leitura sai com vírgula decimal e a precisão digitada.
    expect(com(0.504).leituras.find((l) => l.chave === "baixo")!.entrada).toBe(
      "coeficientes informados pelo RT: partes 1–3 = 0,504; partes 4–6 = 0,2",
    );
  });

  it("tab25 com tgθeq fora de 0,07–0,6 (f = 0,9, tg 0,06): pendência, sem caso para baixo", () => {
    const d = calcular(arcoDeReferencia({ condicao: "aberto", f: 0.9 }));
    expect(d.casos.some((c) => c.tipo === "para_baixo")).toBe(false);
    expect(d.pendencias).toHaveLength(1);
    expect(d.pendencias[0]!.codigo).toBe("entrada_incompleta");
    expect(d.pendencias[0]!.alvo).toBe("casoParaBaixo");
    expect(d.pendencias[0]!.mensagem).toContain("a Tab. 25 não se aplica com tgθeq = 0,060");
    expect(d.pendencias[0]!.mensagem).toContain("escolha coeficientes informados ou sem caso para baixo");
  });
});
