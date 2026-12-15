import { describe, expect, it } from "vitest";
import { ZG } from "./tabelas";
import type { Categoria } from "./tipos";
import {
  classePelaDimensao,
  periodoFundamental,
  pressaoDinamica,
  s2,
  s3,
  vk,
} from "./fatores";

describe("S2 (Tabela 3 da NBR 6123:2023)", () => {
  it("confere os valores tabelados", () => {
    expect(s2(30, "IV", "B")).toBeCloseTo(0.96, 2);
    expect(s2(10, "II", "B")).toBeCloseTo(0.98, 2);
    expect(s2(60, "III", "C")).toBeCloseTo(1.09, 2);
  });

  it("abaixo de 5 m vale o valor de 5 m", () => {
    expect(s2(3, "I", "A")).toBeCloseTo(1.06, 2);
    expect(s2(4, "IV", "A")).toBeCloseTo(0.79, 2);
    expect(s2(3, "I", "A")).toBe(s2(5, "I", "A"));
  });

  it("categoria V é constante até 10 m", () => {
    expect(s2(8, "V", "A")).toBeCloseTo(0.74, 2);
    expect(s2(8, "V", "A")).toBe(s2(10, "V", "A"));
  });

  it("acima de zg usa zg", () => {
    expect(s2(500, "II", "A")).toBe(s2(300, "II", "A"));
    for (const cat of ["I", "II", "III", "IV", "V"] as Categoria[]) {
      expect(s2(ZG[cat] + 100, cat, "B")).toBe(s2(ZG[cat], cat, "B"));
    }
  });
});

describe("classePelaDimensao", () => {
  it("separa A, B e C nos limites 20 m e 50 m", () => {
    expect(classePelaDimensao(20)).toBe("A");
    expect(classePelaDimensao(20.01)).toBe("B");
    expect(classePelaDimensao(50)).toBe("B");
    expect(classePelaDimensao(50.1)).toBe("C");
  });
});

describe("S3, Vk e q", () => {
  it("S3 da Tabela 4", () => {
    expect(s3("1")).toBe(1.11);
    expect(s3("2")).toBe(1.06);
    expect(s3("3")).toBe(1.0);
    expect(s3("4")).toBe(0.95);
    expect(s3("5")).toBe(0.83);
  });

  it("Vk = V0·S1·S2·S3", () => {
    expect(vk(30, 1, 1, 1)).toBe(30);
    expect(vk(30, 0.9, 1.1, 1.0)).toBeCloseTo(29.7, 6);
  });

  it("q = 0,613·Vk²", () => {
    expect(pressaoDinamica(40)).toBeCloseTo(980.8, 1);
  });
});

describe("T1 (Tabela 31)", () => {
  it("concreto sem cortinas", () => {
    expect(periodoFundamental("concreto_sem_cortinas", 60)).toBeCloseTo(0.95, 2);
  });
  it("concreto com cortinas", () => {
    expect(periodoFundamental("concreto_com_cortinas", 60)).toBeCloseTo(0.77, 2);
  });
  it("aço soldado", () => {
    expect(periodoFundamental("aco_soldada", 60)).toBeCloseTo(1.846, 3);
  });
});
