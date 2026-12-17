import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  entradaEdificioSchema,
  entradaFerramentaSchema,
  entradaPressaoSchema,
  s1Schema,
} from "./entrada";
import { calcularEdificio, type EntradaEdificio } from "./edificio";

const PLANO = { tipo: "plano" } as const;

function valida(): EntradaEdificio {
  return {
    v0: 30,
    categoria: "IV",
    grupoS3: "3",
    turbulencia: "baixa",
    vizinhanca: false,
    fv: 1,
    ct: 0.01,
    sistema: "concreto_sem_cortinas",
    cotaTerreno: 0,
    topo: 30,
    pavimentos: Array.from({ length: 10 }, (_, i) => ({ nome: `P${i + 1}`, cota: i * 3 })),
    faixas: [{ nome: "Torre", primeiro: 0, ultimo: 9, larguraU: 20, larguraV: 10 }],
    s1: { 0: PLANO, 90: PLANO, 180: PLANO, 270: PLANO },
    caManual: {},
  };
}

/** Primeira mensagem de erro do schema, ou null se passou. */
function erroDe(
  e: unknown,
  schema: { safeParse: (v: unknown) => z.ZodSafeParseResult<unknown> } = entradaEdificioSchema,
): string | null {
  const r = schema.safeParse(e);
  return r.success ? null : r.error.issues.map((i) => i.message).join(" | ");
}

describe("entradaEdificioSchema", () => {
  it("aceita a entrada válida e o resultado alimenta o motor", () => {
    const r = entradaEdificioSchema.safeParse(valida());
    expect(r.success).toBe(true);
    if (r.success) {
      const e: EntradaEdificio = r.data; // o tipo validado serve ao motor
      expect(calcularEdificio(e).pendencias).toEqual([]);
    }
  });

  it("recusa números não finitos e V0/FV não positivos", () => {
    expect(erroDe({ ...valida(), v0: NaN })).toContain("V0");
    expect(erroDe({ ...valida(), v0: Infinity })).toContain("V0");
    expect(erroDe({ ...valida(), v0: 0 })).toContain("maior que zero");
    expect(erroDe({ ...valida(), fv: -1 })).toContain("FV");
  });

  it("recusa topo abaixo do terreno e cotas que não crescem", () => {
    expect(erroDe({ ...valida(), topo: 0 })).toContain("topo deve ficar acima");
    const e = valida();
    e.pavimentos[3].cota = 3;
    expect(erroDe(e)).toContain("devem crescer");
  });

  it("a frase diferencia cota repetida de pavimento fora de ordem (M5)", () => {
    const repetida = valida();
    repetida.pavimentos[3].cota = repetida.pavimentos[2].cota;
    expect(erroDe(repetida)).toContain("mesma cota");
    const fora = valida();
    fora.pavimentos[3].cota = 1;
    expect(erroDe(fora)).toContain("abaixo");
    expect(erroDe(fora)).not.toContain("mesma cota");
  });

  it("recusa último pavimento acima do topo", () => {
    expect(erroDe({ ...valida(), topo: 20 })).toContain("acima da cota do topo");
  });

  it("recusa sem pavimento acima do terreno", () => {
    const e = { ...valida(), cotaTerreno: 100, topo: 130 };
    expect(erroDe(e)).toContain("ao menos um pavimento");
  });

  it("recusa faixa com lacuna, sobreposição, índice fora ou largura zero", () => {
    const e1 = valida();
    e1.faixas = [{ nome: "A", primeiro: 0, ultimo: 3, larguraU: 20, larguraV: 10 }];
    expect(erroDe(e1)).toContain("não chegam ao último pavimento");
    const e2 = valida();
    e2.faixas = [
      { nome: "A", primeiro: 0, ultimo: 4, larguraU: 20, larguraV: 10 },
      { nome: "B", primeiro: 4, ultimo: 9, larguraU: 20, larguraV: 10 },
    ];
    expect(erroDe(e2)).toContain("sem lacuna nem sobreposição");
    const e3 = valida();
    e3.faixas = [{ nome: "A", primeiro: 0, ultimo: 12, larguraU: 20, larguraV: 10 }];
    expect(erroDe(e3)).toContain("não existem");
    const e4 = valida();
    e4.faixas[0].larguraV = 0;
    expect(erroDe(e4)).toContain("largura V");
  });

  it("subsolo fica fora das faixas: a primeira começa no primeiro pavimento do terreno", () => {
    const e = valida();
    e.pavimentos = [{ nome: "SS", cota: -3 }, ...e.pavimentos];
    e.faixas = [{ nome: "Torre", primeiro: 1, ultimo: 10, larguraU: 20, larguraV: 10 }];
    expect(erroDe(e)).toBeNull();
  });

  it("recusa Ca manual sem justificativa ou não positivo", () => {
    const e1 = valida();
    e1.caManual = { "0:0": { valor: 1.4, justificativa: "   " } };
    expect(erroDe(e1)).toContain("Justifique");
    const e2 = valida();
    e2.caManual = { "0:0": { valor: 0, justificativa: "x" } };
    expect(erroDe(e2)).toContain("Ca manual");
    const e3 = valida();
    e3.caManual = { "5:0": { valor: 1.4, justificativa: "x" } };
    expect(erroDe(e3)).toContain("não corresponde a nenhuma faixa");
  });

  it("recusa S1 de talude com dt ≤ 0, θ negativo ou A–B ≤ 0, e S1 direto ≤ 0", () => {
    const talude = { tipo: "talude", dt: 10, thetaGraus: 20, distanciaAB: 20, distanciaDeB: 0 };
    expect(s1Schema.safeParse(talude).success).toBe(true);
    expect(s1Schema.safeParse({ ...talude, dt: 0 }).success).toBe(false);
    expect(s1Schema.safeParse({ ...talude, thetaGraus: -1 }).success).toBe(false);
    expect(s1Schema.safeParse({ ...talude, tipo: "morro", distanciaAB: 0 }).success).toBe(false);
    expect(s1Schema.safeParse({ tipo: "direto", valor: 0 }).success).toBe(false);
  });

  it("S1 pela envoltória de elevações: aceita talude/morro válidos; recusa lista vazia, outro tipo e feição inválida", () => {
    const talude = { tipo: "talude", dt: 10, thetaGraus: 20, distanciaAB: 20, distanciaDeB: 0 };
    const morro = { tipo: "morro", dt: 60, thetaGraus: 10, distanciaAB: 340, distanciaDeB: 150 };
    expect(s1Schema.safeParse({ tipo: "envoltoria", feicoes: [morro, talude] }).success).toBe(true);
    expect(s1Schema.safeParse({ tipo: "envoltoria", feicoes: [] }).success).toBe(false);
    expect(s1Schema.safeParse({ tipo: "envoltoria" }).success).toBe(false);
    expect(s1Schema.safeParse({ tipo: "envoltoria", feicoes: [talude, { tipo: "plano" }] }).success).toBe(false);
    expect(s1Schema.safeParse({ tipo: "envoltoria", feicoes: [talude, { ...morro, dt: 0 }] }).success).toBe(false);
    const aninhada = { tipo: "envoltoria", feicoes: [talude, { tipo: "envoltoria", feicoes: [talude] }] };
    expect(s1Schema.safeParse(aninhada).success).toBe(false);
  });

  it("recusa altura em que o T1 do aço sai negativo", () => {
    const e = valida();
    e.sistema = "aco_soldada";
    e.pavimentos = [{ nome: "P1", cota: 0 }];
    e.faixas = [{ nome: "Torre", primeiro: 0, ultimo: 0, larguraU: 10, larguraV: 10 }];
    e.topo = 1;
    expect(erroDe(e)).toContain("período fundamental");
    e.topo = 30;
    expect(erroDe(e)).toBeNull();
  });
});

describe("entradaPressaoSchema e entradaFerramentaSchema", () => {
  const pressao = {
    v0: 35,
    categoria: "II",
    classe: "B",
    grupoS3: "3",
    z: 10,
    s1: { tipo: "plano" },
  };

  it("pressão: válida, e recusa z negativo e face com largura zero", () => {
    expect(erroDe(pressao, entradaPressaoSchema)).toBeNull();
    expect(erroDe({ ...pressao, z: -1 }, entradaPressaoSchema)).toContain("z");
    expect(
      erroDe({ ...pressao, forca: { l1: 0, l2: 10, h: 30, turbulencia: "baixa" } }, entradaPressaoSchema),
    ).toContain("ℓ1");
  });

  it("a união escolhe o schema pelo modo", () => {
    expect(entradaFerramentaSchema.safeParse({ ...pressao, modo: "pressao" }).success).toBe(true);
    expect(entradaFerramentaSchema.safeParse({ ...valida(), modo: "edificio" }).success).toBe(true);
    expect(entradaFerramentaSchema.safeParse({ ...valida(), modo: "edificio", topo: 0 }).success).toBe(false);
    expect(entradaFerramentaSchema.safeParse({ ...pressao, modo: "outro" }).success).toBe(false);
  });
});
