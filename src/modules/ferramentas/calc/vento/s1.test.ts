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

describe("s1NoPonto — envoltória de elevações (terreno em degraus)", () => {
  // Degrau de 12 m a 25° com o topo no prédio: governa embaixo. Talude H 60 a 10° com B a 150 m: governa em cima.
  const degrau: ParametrosS1 = { tipo: "talude", dt: 12, thetaGraus: 25, distanciaAB: 26, distanciaDeB: 0 };
  const grande: ParametrosS1 = { tipo: "talude", dt: 60, thetaGraus: 10, distanciaAB: 340, distanciaDeB: 150 };
  const envoltoria: ParametrosS1 = { tipo: "envoltoria", feicoes: [grande, degrau] };

  it("em cada z vale o maior entre as elevações (z 0, 30, 60, 90)", () => {
    for (const z of [0, 30, 60, 90]) {
      const esperado = Math.max(s1NoPonto(degrau, z), s1NoPonto(grande, z));
      expect(s1NoPonto(envoltoria, z), `z = ${z}`).toBe(esperado);
    }
    // O degrau governa no chão e o talude grande nos andares altos.
    expect(s1NoPonto(envoltoria, 0)).toBe(s1NoPonto(degrau, 0));
    expect(s1NoPonto(envoltoria, 60)).toBe(s1NoPonto(grande, 60));
    expect(s1NoPonto(degrau, 0)).toBeGreaterThan(s1NoPonto(grande, 0));
    expect(s1NoPonto(grande, 60)).toBeGreaterThan(s1NoPonto(degrau, 60));
  });

  it("nunca abaixo de 1,0, nem sem elevações", () => {
    const longe: ParametrosS1 = { tipo: "talude", dt: 20, thetaGraus: 10, distanciaAB: 100, distanciaDeB: 500 };
    expect(s1NoPonto({ tipo: "envoltoria", feicoes: [longe, longe] }, 10)).toBe(1);
    expect(s1NoPonto({ tipo: "envoltoria", feicoes: [] }, 10)).toBe(1);
  });
});
