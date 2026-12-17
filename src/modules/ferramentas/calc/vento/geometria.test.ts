import { describe, expect, it } from "vitest";
import {
  aproveitamentoDoRetangulo,
  alturaDaFaixa,
  influencias,
  propostaDeFaixas,
  retanguloMinimo,
  type PavimentoGeo,
  type Ponto2,
} from "./geometria";

/** Retângulo `l × c` centrado em (cx, cy), girado `graus` em torno do centro. */
function retanguloGirado(l: number, c: number, graus: number, cx = 0, cy = 0): Ponto2[] {
  const r = (graus * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return ([[-l / 2, -c / 2], [l / 2, -c / 2], [l / 2, c / 2], [-l / 2, c / 2]] as Ponto2[]).map(
    ([x, y]) => [cx + x * cos - y * sin, cy + x * sin + y * cos] as Ponto2,
  );
}

const pavimentos = (cotas: number[], contorno: (i: number) => Ponto2[]): PavimentoGeo[] =>
  cotas.map((cota, i) => ({ nome: `P${i}`, cota, contorno: contorno(i) }));

describe("retanguloMinimo", () => {
  it("acha o eixo e as larguras de um retângulo 30×12 girado 25°", () => {
    const ret = retanguloMinimo(retanguloGirado(30, 12, 25, 100, 50));
    expect(ret.anguloGraus).toBeCloseTo(25, 1);
    expect(ret.larguraU).toBeCloseTo(30, 2);
    expect(ret.larguraV).toBeCloseTo(12, 2);
    expect(ret.centro[0]).toBeCloseTo(100, 6);
    expect(ret.centro[1]).toBeCloseTo(50, 6);
  });

  it("mantém U no lado longo mesmo quando o ângulo está acima de 90°", () => {
    // 30×12 girado 115°: o lado longo está a 115° = 25° + 90°; U fica a 25° e pega o lado curto.
    const ret = retanguloMinimo(retanguloGirado(30, 12, 115));
    expect(ret.anguloGraus).toBeCloseTo(25, 1);
    expect(ret.larguraU).toBeCloseTo(12, 2);
    expect(ret.larguraV).toBeCloseTo(30, 2);
  });

  it("retângulo alinhado aos eixos dá ângulo 0, nunca 90", () => {
    const ret = retanguloMinimo([[0, 0], [20, 0], [20, 10], [0, 10]]);
    expect(ret.anguloGraus).toBe(0);
    expect(ret.larguraU).toBeCloseTo(20, 9);
    expect(ret.larguraV).toBeCloseTo(10, 9);
    expect(ret.centro).toEqual([10, 5]);
  });

  it("escolhe a menor área entre os lados do fecho (losango/paralelogramo)", () => {
    const ret = retanguloMinimo([[0, 0], [40, 0], [50, 10], [10, 10]]);
    expect(ret.larguraU * ret.larguraV).toBeLessThanOrEqual(50 * 10 + 1e-6);
  });

  it("é total com contorno degenerado", () => {
    expect(retanguloMinimo([])).toEqual({ anguloGraus: 0, larguraU: 0, larguraV: 0, centro: [0, 0] });
    expect(retanguloMinimo([[3, 4]])).toEqual({ anguloGraus: 0, larguraU: 0, larguraV: 0, centro: [3, 4] });
    const reta = retanguloMinimo([[0, 0], [3, 4], [6, 8]]);
    expect(reta.larguraU * reta.larguraV).toBeCloseTo(0, 9);
    expect(Math.max(reta.larguraU, reta.larguraV)).toBeCloseTo(10, 9);
  });
});

describe("aproveitamentoDoRetangulo", () => {
  it("é 1 para planta retangular", () => {
    const contorno = retanguloGirado(30, 12, 25);
    expect(aproveitamentoDoRetangulo(contorno, retanguloMinimo(contorno))).toBeCloseTo(1, 6);
  });

  it("um L de dois retângulos 20×10 fica abaixo de 0,85", () => {
    const l: Ponto2[] = [[0, 0], [20, 0], [20, 10], [10, 10], [10, 20], [0, 20]];
    const a = aproveitamentoDoRetangulo(l, retanguloMinimo(l));
    expect(a).toBeCloseTo(0.75, 6);
    expect(a).toBeLessThan(0.85);
  });

  it("contorno degenerado devolve 1 (sem aviso a dar)", () => {
    const ret = retanguloMinimo([]);
    expect(aproveitamentoDoRetangulo([], ret)).toBe(1);
  });
});

describe("propostaDeFaixas", () => {
  const cotas = Array.from({ length: 13 }, (_, i) => i * 3);
  const comEmbasamento = pavimentos(cotas, (i) =>
    i < 3 ? retanguloGirado(40, 30, 0) : retanguloGirado(20, 15, 0),
  );

  it("separa 3 pavimentos de embasamento 40×30 de 10 de torre 20×15", () => {
    const faixas = propostaDeFaixas(comEmbasamento, 0);
    expect(faixas).toHaveLength(2);
    expect(faixas[0]).toMatchObject({ nome: "Embasamento", primeiro: 0, ultimo: 2 });
    expect(faixas[0].larguraU).toBeCloseTo(40, 6);
    expect(faixas[0].larguraV).toBeCloseTo(30, 6);
    expect(faixas[1]).toMatchObject({ nome: "Torre", primeiro: 3, ultimo: 12 });
    expect(faixas[1].larguraU).toBeCloseTo(20, 6);
  });

  it("torre única dá uma faixa só, chamada Torre", () => {
    const so = pavimentos([0, 3, 6], () => retanguloGirado(20, 15, 0));
    expect(propostaDeFaixas(so, 0)).toEqual([
      expect.objectContaining({ nome: "Torre", primeiro: 0, ultimo: 2 }),
    ]);
  });

  it("variação de até 10% não abre faixa; acima disso abre", () => {
    const dentro = pavimentos([0, 3], (i) => retanguloGirado(i === 0 ? 20 : 21.9, 15, 0));
    expect(propostaDeFaixas(dentro, 0)).toHaveLength(1);
    const fora = pavimentos([0, 3], (i) => retanguloGirado(i === 0 ? 20 : 22.5, 15, 0));
    expect(propostaDeFaixas(fora, 0)).toHaveLength(2);
    const sóV = pavimentos([0, 3], (i) => retanguloGirado(20, i === 0 ? 15 : 17, 0));
    expect(propostaDeFaixas(sóV, 0)).toHaveLength(2);
  });

  it("com 3 ou mais faixas nomeia Faixa 1, Faixa 2 e Torre", () => {
    const tres = pavimentos([0, 3, 6], (i) => retanguloGirado(60 - i * 20, 30, 0));
    expect(propostaDeFaixas(tres, 0).map((f) => f.nome)).toEqual(["Faixa 1", "Faixa 2", "Torre"]);
  });

  it("mede as larguras nos eixos dados por anguloGraus", () => {
    const giradas = pavimentos([0, 3], () => retanguloGirado(30, 12, 25));
    const [faixa] = propostaDeFaixas(giradas, 25);
    expect(faixa.larguraU).toBeCloseTo(30, 6);
    expect(faixa.larguraV).toBeCloseTo(12, 6);
  });

  it("subsolos ficam fora e os índices seguem o array recebido", () => {
    const cs = [-6, -3, 0, 3, 6];
    const pavs = pavimentos(cs, (i) => (i < 4 ? retanguloGirado(40, 30, 0) : retanguloGirado(20, 15, 0)));
    const faixas = propostaDeFaixas(pavs, 0, 0);
    expect(faixas).toEqual([
      expect.objectContaining({ nome: "Embasamento", primeiro: 2, ultimo: 3 }),
      expect.objectContaining({ nome: "Torre", primeiro: 4, ultimo: 4 }),
    ]);
  });

  it("a laje na cota do terreno entra na faixa seguinte sem emprestar a largura (Ruling 33)", () => {
    const pavs = pavimentos([0.03, 3, 6, 9], (i) => (i === 0 ? retanguloGirado(60, 40, 0) : retanguloGirado(20, 10, 0)));
    const faixas = propostaDeFaixas(pavs, 0, 0);
    expect(faixas).toHaveLength(1);
    expect(faixas[0]).toMatchObject({ nome: "Torre", primeiro: 0, ultimo: 3 });
    expect(faixas[0].larguraU).toBeCloseTo(20, 6);
    expect(faixas[0].larguraV).toBeCloseTo(10, 6);
    // Só a laje do terreno: ela é a planta que existe.
    const so = propostaDeFaixas(pavs.slice(0, 1), 0, 0);
    expect(so).toHaveLength(1);
    expect(so[0].larguraU).toBeCloseTo(60, 6);
  });

  it("pavimento sem planta não abre faixa: fica na vizinha, com a largura dela (I2)", () => {
    const vazios = [0, 4, 9, 15];
    const pavs = pavimentos(
      Array.from({ length: 16 }, (_, i) => (i + 1) * 3),
      (i) => (vazios.includes(i) ? [] : retanguloGirado(20, 10, 0)),
    );
    const faixas = propostaDeFaixas(pavs, 0, 0);
    expect(faixas).toHaveLength(1);
    expect(faixas[0]).toMatchObject({ primeiro: 0, ultimo: 15 });
    expect(faixas[0].larguraU).toBeCloseTo(20, 6);
  });

  it("sem pavimento acima do terreno devolve lista vazia", () => {
    expect(propostaDeFaixas([], 0)).toEqual([]);
    expect(propostaDeFaixas(pavimentos([-3], () => retanguloGirado(10, 10, 0)), 0, 0)).toEqual([]);
  });
});

describe("influencias", () => {
  const umaFaixa = [{ nome: "Torre", primeiro: 0, ultimo: 2, larguraU: 20, larguraV: 15 }];

  it("divide a fachada nos pontos médios e a soma fecha com topo − terreno", () => {
    const r = influencias([3, 6, 9], 3, 10.5, umaFaixa);
    expect(r.map((x) => x.z)).toEqual([0, 3, 6]);
    expect(r[0].abaixo).toBeNull();
    expect(r[0].acima).toEqual({ faixa: 0, altura: 1.5 });
    expect(r[1].abaixo).toEqual({ faixa: 0, altura: 1.5 });
    expect(r[1].acima).toEqual({ faixa: 0, altura: 1.5 });
    expect(r[2].abaixo).toEqual({ faixa: 0, altura: 1.5 });
    expect(r[2].acima).toEqual({ faixa: 0, altura: 1.5 });
    const soma = r.reduce((s, x) => s + (x.abaixo?.altura ?? 0) + (x.acima?.altura ?? 0), 0);
    expect(soma).toBeCloseTo(7.5, 9);
  });

  it("o primeiro pavimento acima do terreno leva a fachada desde o terreno", () => {
    const r = influencias([3, 6], 0, 9, umaFaixa);
    expect(r[0].abaixo).toEqual({ faixa: 0, altura: 3 });
    expect(r[0].acima).toEqual({ faixa: 0, altura: 1.5 });
    expect(r[1].acima).toEqual({ faixa: 0, altura: 3 });
  });

  it("subsolos não geram influência e o índice é o do array recebido", () => {
    const faixaAcima = [{ nome: "Torre", primeiro: 2, ultimo: 3, larguraU: 20, larguraV: 15 }];
    const r = influencias([-6, -3, 0, 3], 0, 6, faixaAcima);
    expect(r.map((x) => x.pavimento)).toEqual([2, 3]);
    expect(r.map((x) => x.z)).toEqual([0, 3]);
    const soma = r.reduce((s, x) => s + (x.abaixo?.altura ?? 0) + (x.acima?.altura ?? 0), 0);
    expect(soma).toBeCloseTo(6, 9);
  });

  it("térreo acima do zero: z relativo ao terreno", () => {
    const r = influencias([3, 6, 9], 3, 12, umaFaixa);
    expect(r.map((x) => x.z)).toEqual([0, 3, 6]);
  });

  it("cada vão é da faixa do pavimento de cima (Ruling 9)", () => {
    const faixas = [
      { nome: "Embasamento", primeiro: 0, ultimo: 2, larguraU: 40, larguraV: 30 },
      { nome: "Torre", primeiro: 3, ultimo: 4, larguraU: 20, larguraV: 15 },
    ];
    const r = influencias([4.5, 8, 11.5, 14.5, 17.5], 0, 19, faixas);
    // Do terreno ao meio do 1º vão: faixa do 1º pavimento.
    expect(r[0].abaixo).toEqual({ faixa: 0, altura: 4.5 });
    expect(r[0].acima).toEqual({ faixa: 0, altura: 1.75 });
    // Lazer (11,5): metade de baixo do vão 8 → 11,5 é do embasamento; o vão até 14,5 é da torre.
    expect(r[2].abaixo).toEqual({ faixa: 0, altura: 1.75 });
    expect(r[2].acima).toEqual({ faixa: 1, altura: 1.5 });
    // Tipo 1 (14,5): a parte de baixo já é fachada da torre.
    expect(r[3].abaixo).toEqual({ faixa: 1, altura: 1.5 });
    expect(r[3].acima).toEqual({ faixa: 1, altura: 1.5 });
    // O último pavimento usa a própria faixa e vai até o topo.
    expect(r[4].acima).toEqual({ faixa: 1, altura: 1.5 });
    const soma = r.reduce((t, x) => t + (x.abaixo?.altura ?? 0) + (x.acima?.altura ?? 0), 0);
    expect(soma).toBeCloseTo(19, 9);
  });

  it("topo abaixo do último pavimento zera a parte de cima, sem altura negativa", () => {
    const r = influencias([0, 3], 0, 2, umaFaixa);
    expect(r[1].acima).toBeNull();
  });

  it("sem faixas, ou pavimento fora delas, não inventa faixa", () => {
    const r = influencias([0, 3], 0, 6, []);
    expect(r.every((x) => x.abaixo === null && x.acima === null)).toBe(true);
  });
});

describe("alturaDaFaixa", () => {
  const cotas = [0, 3, 6, 9, 12];
  const faixas = [
    { nome: "Embasamento", primeiro: 0, ultimo: 1, larguraU: 40, larguraV: 30 },
    { nome: "Torre", primeiro: 2, ultimo: 4, larguraU: 20, larguraV: 15 },
  ];

  it("embasamento vai até a cota do seu último pavimento; a torre até o topo", () => {
    expect(alturaDaFaixa(0, faixas, cotas, 0, 15)).toBe(3);
    expect(alturaDaFaixa(1, faixas, cotas, 0, 15)).toBe(15);
  });

  it("exemplo da Ruling 9: embasamento até o Lazer (11,5)", () => {
    const fx = [
      { nome: "Embasamento", primeiro: 0, ultimo: 2, larguraU: 40, larguraV: 30 },
      { nome: "Torre", primeiro: 3, ultimo: 4, larguraU: 20, larguraV: 15 },
    ];
    expect(alturaDaFaixa(0, fx, [4.5, 8, 11.5, 14.5, 17.5], 0, 19)).toBe(11.5);
  });

  it("desconta a cota do terreno", () => {
    expect(alturaDaFaixa(0, faixas, cotas, 1, 15)).toBe(2);
    expect(alturaDaFaixa(1, faixas, cotas, 1, 15)).toBe(14);
  });

  it("índice inexistente devolve 0", () => {
    expect(alturaDaFaixa(2, faixas, cotas, 0, 15)).toBe(0);
    expect(alturaDaFaixa(-1, faixas, cotas, 0, 15)).toBe(0);
  });
});
