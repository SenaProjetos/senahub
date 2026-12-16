import { describe, expect, it } from "vitest";

import {
  aproveitamentoDoRetangulo,
  retanguloMinimo,
  type Ponto2,
} from "@/modules/ferramentas/calc/vento/geometria";

import { AVISO_FECHO_CONVEXO, contornoDaPlanta } from "./contorno-planta";

/** Dois triângulos de um retângulo [x0, x1] × [y0, y1], no formato plano [ax, ay, bx, by, cx, cy, …]. */
function retangulo(x0: number, y0: number, x1: number, y1: number): number[] {
  return [x0, y0, x1, y0, x1, y1, x0, y0, x1, y1, x0, y1];
}

/** Retângulo girado `graus` em torno da origem. */
function girado(tri: number[], graus: number): number[] {
  const c = Math.cos((graus * Math.PI) / 180);
  const s = Math.sin((graus * Math.PI) / 180);
  const out: number[] = [];
  for (let i = 0; i < tri.length; i += 2) out.push(tri[i] * c - tri[i + 1] * s, tri[i] * s + tri[i + 1] * c);
  return out;
}

function areaComSinal(p: Ponto2[]): number {
  let soma = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    soma += x1 * y2 - x2 * y1;
  }
  return soma / 2;
}

describe("contornoDaPlanta", () => {
  it("planta em L de 20 × 20 sem o quadrado de 10 × 10: área ≈ 300 e aproveitamento < 0,85", () => {
    const tri = [...retangulo(0, 0, 20, 10), ...retangulo(0, 10, 10, 20)];
    const { contorno, avisos } = contornoDaPlanta(tri);
    const area = areaComSinal(contorno);
    expect(area).toBeGreaterThan(300 * 0.98);
    expect(area).toBeLessThan(300 * 1.02);
    expect(contorno).toHaveLength(6);
    expect(aproveitamentoDoRetangulo(contorno, retanguloMinimo(contorno))).toBeLessThan(0.85);
    expect(avisos).toEqual([]);
  });

  it("retângulo de 30 × 15: 4 vértices e área ≈ 450", () => {
    const { contorno, passo } = contornoDaPlanta(retangulo(0, 0, 30, 15));
    expect(passo).toBe(0.1);
    expect(contorno).toHaveLength(4);
    expect(areaComSinal(contorno)).toBeCloseTo(450, 0);
    const xs = contorno.map((p) => p[0]);
    const ys = contorno.map((p) => p[1]);
    expect(Math.min(...xs)).toBeCloseTo(0, 6);
    expect(Math.max(...xs)).toBeCloseTo(30, 6);
    expect(Math.min(...ys)).toBeCloseTo(0, 6);
    expect(Math.max(...ys)).toBeCloseTo(15, 6);
  });

  it("polígono simples, anti-horário e sem o primeiro ponto repetido no fim", () => {
    const { contorno } = contornoDaPlanta([...retangulo(0, 0, 20, 10), ...retangulo(0, 10, 10, 20)]);
    expect(areaComSinal(contorno)).toBeGreaterThan(0);
    expect(contorno[0]).not.toEqual(contorno[contorno.length - 1]);
  });

  it("triângulos de dois blocos separados: fica o maior e avisa a parte de fora", () => {
    const tri = [...retangulo(0, 0, 20, 10), ...retangulo(50, 50, 55, 55)];
    const { contorno, avisos } = contornoDaPlanta(tri);
    expect(areaComSinal(contorno)).toBeCloseTo(200, 0);
    expect(Math.max(...contorno.map((p) => p[0]))).toBeCloseTo(20, 6);
    expect(avisos.some((a) => a.includes("partes separadas"))).toBe(true);
  });

  it("junta de dilatação de 20 cm entre duas lajes: uma planta só (fechamento de 0,30 m)", () => {
    const tri = [...retangulo(0, 0, 10, 10), ...retangulo(10.2, 0, 20.2, 10)];
    const { contorno, avisos } = contornoDaPlanta(tri);
    expect(contorno).toHaveLength(4);
    expect(areaComSinal(contorno)).toBeCloseTo(202, 0);
    expect(avisos).toEqual([]);
    // Sem o fechamento a junta separa as lajes e metade do prédio sairia do contorno.
    expect(areaComSinal(contornoDaPlanta(tri, { fechamento: 0 }).contorno)).toBeCloseTo(100, 0);
  });

  it("vão de 1 m entre dois blocos não é fresta: continuam separados", () => {
    const { contorno } = contornoDaPlanta([...retangulo(0, 0, 10, 10), ...retangulo(11, 0, 15, 10)]);
    expect(areaComSinal(contorno)).toBeCloseTo(100, 0);
  });

  it("entalhe estreito (20 cm) aberto para fora some; recorte largo fica", () => {
    // 30 × 15 com um rasgo de 0,2 × 5 m vindo da fachada de baixo.
    const tri = [...retangulo(0, 0, 15, 15), ...retangulo(15.2, 0, 30, 15), ...retangulo(15, 5, 15.2, 15)];
    expect(areaComSinal(contornoDaPlanta(tri).contorno)).toBeCloseTo(450, 0);
  });

  it("entrada vazia devolve contorno vazio", () => {
    expect(contornoDaPlanta([]).contorno).toEqual([]);
    expect(contornoDaPlanta(new Float64Array(0)).avisos).toEqual([]);
  });

  it("pátio interno (furo) é ignorado: conta a borda externa", () => {
    const tri = [
      ...retangulo(0, 0, 30, 10),
      ...retangulo(0, 20, 30, 30),
      ...retangulo(0, 10, 10, 20),
      ...retangulo(20, 10, 30, 20),
    ];
    const { contorno } = contornoDaPlanta(tri);
    expect(contorno).toHaveLength(4);
    expect(areaComSinal(contorno)).toBeCloseTo(900, 0);
  });

  it.each([10, 30, 45, 60])("planta girada %i°: poucos vértices (a escada da grade some) e área ≈ 450", (graus) => {
    const { contorno } = contornoDaPlanta(girado(retangulo(0, 0, 30, 15), graus));
    const area = areaComSinal(contorno);
    expect(area).toBeGreaterThan(450 * 0.99);
    expect(area).toBeLessThan(450 * 1.01);
    expect(contorno.length).toBeLessThanOrEqual(6);
    const ret = retanguloMinimo(contorno);
    expect(Math.max(ret.larguraU, ret.larguraV)).toBeCloseTo(30, 0);
    expect(Math.min(ret.larguraU, ret.larguraV)).toBeCloseTo(15, 0);
  });

  it("peça fina (vidro de 3 cm) presa à planta não some", () => {
    const tri = [...retangulo(0, 0, 10, 10), ...retangulo(10, 5, 15, 5.03)];
    const { contorno } = contornoDaPlanta(tri);
    expect(Math.max(...contorno.map((p) => p[0]))).toBeGreaterThan(14.8);
  });

  it("coordenadas absolutas grandes (UTM) não perdem precisão", () => {
    const x = 285_000;
    const y = 9_110_000;
    const { contorno } = contornoDaPlanta(retangulo(x, y, x + 30, y + 15));
    expect(contorno).toHaveLength(4);
    expect(areaComSinal(contorno.map(([a, b]) => [a - x, b - y] as Ponto2))).toBeCloseTo(450, 0);
  });

  it("planta grande demais para a grade de 0,10 m: aumenta o passo e avisa", () => {
    const { contorno, passo, avisos } = contornoDaPlanta(retangulo(0, 0, 400, 300));
    expect(passo).toBeGreaterThan(0.1);
    expect(avisos.some((a) => a.includes("grade"))).toBe(true);
    expect(areaComSinal(contorno)).toBeCloseTo(120_000, -2);
  });

  it("só faces verticais (sem área em planta): reserva pelo fecho convexo, com aviso", () => {
    // Quatro paredes de espessura zero: cada triângulo projeta num segmento.
    const parede = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y1, x1, y1, x0, y0, x0, y0, x1, y1];
    const tri = [...parede(0, 0, 10, 0), ...parede(10, 0, 10, 10), ...parede(10, 10, 0, 10), ...parede(0, 10, 0, 0)];
    const { contorno, avisos } = contornoDaPlanta(tri);
    expect(avisos).toContain(AVISO_FECHO_CONVEXO);
    expect(areaComSinal(contorno)).toBeCloseTo(100, 6);
  });
});
