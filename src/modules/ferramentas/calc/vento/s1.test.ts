import { describe, expect, it } from "vitest";
import { s1NoPonto, type ParametrosS1 } from "./s1";

const emB = (thetaGraus: number, tipo: "talude" | "morro" = "talude"): ParametrosS1 => ({
  tipo,
  dt: 20,
  thetaGraus,
  distanciaAB: 100,
  distanciaDeB: 0,
});

describe("s1NoPonto — topo (ponto B)", () => {
  it("6° ≤ θ ≤ 17°: 1 + (2,5 − z/dt)·tg(θ − 3°)", () => {
    expect(s1NoPonto(emB(10), 10)).toBeCloseTo(1.2456, 3);
  });
  it("θ ≥ 45°: 1 + (2,5 − z/dt)·0,31", () => {
    expect(s1NoPonto(emB(45), 10)).toBeCloseTo(1.62, 3);
    expect(s1NoPonto(emB(60), 10)).toBeCloseTo(1.62, 3);
  });
  it("interpola linear em θ entre 17° e 45°", () => {
    expect(s1NoPonto(emB(30), 10)).toBeCloseTo(1.555, 3);
  });
  it("interpola linear em θ entre 3° e 6°", () => {
    expect(s1NoPonto(emB(4.5), 10)).toBeCloseTo(1.0524, 3);
  });
  it("θ ≤ 3° não tem efeito topográfico", () => {
    expect(s1NoPonto(emB(2), 10)).toBe(1);
  });
  it("nunca fica abaixo de 1,0 (z alto demais)", () => {
    expect(s1NoPonto(emB(10), 60)).toBe(1);
    expect(s1NoPonto(emB(30), 60)).toBe(1);
  });
});

describe("s1NoPonto — fora do topo", () => {
  const talude = (distanciaDeB: number): ParametrosS1 => ({
    tipo: "talude",
    dt: 20,
    thetaGraus: 10,
    distanciaAB: 100,
    distanciaDeB,
  });

  it("a barlavento interpola entre A (1,0) e B", () => {
    expect(s1NoPonto(talude(-50), 10)).toBeCloseTo(1.1228, 3);
    expect(s1NoPonto(talude(-100), 10)).toBeCloseTo(1, 6);
    expect(s1NoPonto(talude(-150), 10)).toBe(1);
  });
  it("a sotavento de talude interpola entre B e C (C a 4·dt)", () => {
    expect(s1NoPonto(talude(40), 10)).toBeCloseTo(1.1228, 3);
    expect(s1NoPonto(talude(80), 10)).toBeCloseTo(1, 6);
    expect(s1NoPonto(talude(100), 10)).toBe(1);
  });
  it("morro a sotavento mantém o valor de B", () => {
    const morro: ParametrosS1 = { tipo: "morro", dt: 20, thetaGraus: 10, distanciaAB: 100, distanciaDeB: 40 };
    expect(s1NoPonto(morro, 10)).toBeCloseTo(1.2456, 3);
  });
});

describe("s1NoPonto — outros terrenos", () => {
  it("plano 1,0, vale 0,9, direto o valor dado", () => {
    expect(s1NoPonto({ tipo: "plano" }, 10)).toBe(1);
    expect(s1NoPonto({ tipo: "vale" }, 10)).toBe(0.9);
    expect(s1NoPonto({ tipo: "direto", valor: 1.15 }, 10)).toBe(1.15);
  });
});
