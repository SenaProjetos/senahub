import { describe, expect, it } from "vitest";
import {
  alcasDaCaixa,
  caixaNoThree,
  fracaoDoPonto,
  moverLadoDaCaixa,
  parametroMaisPerto,
} from "@/modules/coordenacao/viewer/caixa-corte";
import type { Vec3 } from "@/modules/coordenacao/viewer/coords";

// Caixa dos modelos no three: X 0–10, Y (altura) 0–6, Z −20–0 (IFC Y 0–20).
const MIN: Vec3 = [0, 0, -20];
const MAX: Vec3 = [10, 6, 0];

describe("caixaNoThree", () => {
  it("caixa inteira = caixa dos modelos", () => {
    expect(caixaNoThree({ min: [0, 0, 0], max: [1, 1, 1] }, MIN, MAX)).toEqual({ min: MIN, max: MAX });
  });
  it("IFC Y cresce para −Z do three; IFC Z é a altura", () => {
    const c = caixaNoThree({ min: [0.5, 0.25, 0], max: [1, 0.75, 0.5] }, MIN, MAX);
    expect(c.min).toEqual([5, 0, -15]);
    expect(c.max).toEqual([10, 3, -5]);
  });
});

describe("alcasDaCaixa", () => {
  it("seis alças, no meio das faces", () => {
    const alcas = alcasDaCaixa({ min: [0, 0, 0], max: [1, 1, 1] }, MIN, MAX);
    expect(alcas).toHaveLength(6);
    const topo = alcas.find((a) => a.eixo === 2 && a.lado === "max")!;
    expect(topo.posicao).toEqual([5, 6, -10]);
    expect(topo.direcao).toEqual([0, 1, 0]);
    const frenteY = alcas.find((a) => a.eixo === 1 && a.lado === "max")!;
    expect(frenteY.posicao).toEqual([5, 3, -20]);
  });
});

describe("fracaoDoPonto", () => {
  it("volta a fração de cada eixo", () => {
    expect(fracaoDoPonto(0, [2.5, 0, 0], MIN, MAX)).toBe(0.25);
    expect(fracaoDoPonto(1, [0, 0, -15], MIN, MAX)).toBe(0.75);
    expect(fracaoDoPonto(2, [0, 3, 0], MIN, MAX)).toBe(0.5);
  });
  it("caixa sem espessura no eixo dá 0", () => {
    expect(fracaoDoPonto(0, [1, 0, 0], [0, 0, 0], [0, 1, 1])).toBe(0);
  });
});

describe("parametroMaisPerto", () => {
  it("raio que cruza a reta acha o ponto do cruzamento", () => {
    // Reta: eixo X a partir da origem; raio descendo em x = 3.
    expect(parametroMaisPerto([0, 0, 0], [1, 0, 0], [3, 5, 0], [0, -1, 0])).toBeCloseTo(3);
  });
  it("raio paralelo à reta: null", () => {
    expect(parametroMaisPerto([0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 0, 0])).toBeNull();
  });
});

describe("moverLadoDaCaixa", () => {
  const caixa = { min: [0.2, 0, 0] as Vec3, max: [0.8, 1, 1] as Vec3 };
  it("move só o lado pedido", () => {
    expect(moverLadoDaCaixa(caixa, 0, "max", 0.5)).toEqual({ min: [0.2, 0, 0], max: [0.5, 1, 1] });
    expect(moverLadoDaCaixa(caixa, 0, "min", 0.1)).toEqual({ min: [0.1, 0, 0], max: [0.8, 1, 1] });
  });
  it("não passa do outro lado nem sai de 0–1", () => {
    expect(moverLadoDaCaixa(caixa, 0, "min", 0.95).min[0]).toBeCloseTo(0.79);
    expect(moverLadoDaCaixa(caixa, 0, "max", 1.4).max[0]).toBe(1);
    expect(moverLadoDaCaixa(caixa, 0, "min", -3).min[0]).toBe(0);
  });
});

describe("eixo Y (cresce para −Z do three)", () => {
  it("arrastar o lado de cima do Y para o meio", () => {
    const caixa = { min: [0, 0, 0] as Vec3, max: [1, 1, 1] as Vec3 };
    const alca = alcasDaCaixa(caixa, MIN, MAX).find((a) => a.eixo === 1 && a.lado === "max")!;
    expect(alca.direcao).toEqual([0, 0, -1]);
    // O meio do Y do IFC é z = −10 no three.
    const f = fracaoDoPonto(1, [5, 3, -10], MIN, MAX);
    expect(moverLadoDaCaixa(caixa, 1, "max", f).max[1]).toBe(0.5);
  });
  it("alça do lado min fica na face de início", () => {
    const alca = alcasDaCaixa({ min: [0, 0.25, 0], max: [1, 1, 1] }, MIN, MAX).find((a) => a.eixo === 1 && a.lado === "min")!;
    expect(alca.posicao[2]).toBe(-5);
  });
});
