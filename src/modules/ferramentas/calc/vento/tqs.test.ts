import { describe, expect, it } from "vitest";
import { calcularEdificio, type EntradaEdificio } from "./edificio";
import { pavimentosDe, predioComEmbasamento, predioDeReferencia } from "./predio-de-teste";
import { s1NoPonto } from "./s1";
import { avisoDoAtrito, blocoTqs, notaDoAtritoNaDirecao } from "./tqs";
import { fmtFixo } from "../../memoria";

const PLANO = { tipo: "plano" } as const;
const predio = predioDeReferencia;

const bloco = (e: EntradaEdificio, angulo?: number) => blocoTqs(e, calcularEdificio(e), angulo);

describe("blocoTqs — prédio de referência", () => {
  const e = predio();
  const r = calcularEdificio(e);
  const b = blocoTqs(e, r);

  it("parâmetros gerais", () => {
    expect(b).toMatchObject({
      v0: 30,
      s1: 1,
      s1VariaComAltura: false,
      categoria: "IV",
      classe: "B",
      s3: 1,
      fv: 1,
      excentricidadePercent: 7.5,
      turbulencia: "baixa",
    });
    expect(b.avisos).toEqual([]);
  });

  it("uma linha por ângulo na ordem 90, 270, 0, 180, com o Ca do eixo", () => {
    expect(b.linhas.map((l) => l.angulo)).toEqual([90, 270, 0, 180]);
    const ca0 = r.ca.find((c) => c.direcao === 0)!.ca;
    const ca90 = r.ca.find((c) => c.direcao === 90)!.ca;
    expect(b.linhas.map((l) => l.ca)).toEqual([ca90, ca90, ca0, ca0]);
    for (const l of b.linhas) expect([l.defCot, l.cotIni]).toEqual([false, 0]);
  });

  it("vizinhança: excentricidade de 15%", () => {
    expect(bloco(predio({ vizinhanca: true })).excentricidadePercent).toBe(15);
  });
});

describe("blocoTqs — embasamento e torre", () => {
  // Embasamento 20×16 (cotas 0–12), torre 12×10 (cotas 15–24), topo 27: topo do embasamento = 12.
  const e = predioComEmbasamento();
  const r = calcularEdificio(e);
  const b = blocoTqs(e, r);

  it("duas linhas por ângulo: embasamento desde 0, torre com Def Cot e Cot ini no topo do embasamento", () => {
    expect(b.linhas.map((l) => l.angulo)).toEqual([90, 90, 270, 270, 0, 0, 180, 180]);
    const [emb, torre] = b.linhas;
    expect(emb).toMatchObject({ defCot: false, cotIni: 0, ca: r.ca.find((c) => c.faixa === 0 && c.direcao === 90)!.ca });
    expect(torre).toMatchObject({ defCot: true, cotIni: 12, ca: r.ca.find((c) => c.faixa === 1 && c.direcao === 90)!.ca });
  });

  it("Cot ini é relativa ao terreno (terreno em +3)", () => {
    const t = predio({
      cotaTerreno: 3,
      pavimentos: pavimentosDe(9).map((p) => ({ ...p, cota: p.cota + 3 })),
      topo: 30,
      faixas: e.faixas,
    });
    expect(bloco(t).linhas[1].cotIni).toBe(12);
  });
});

describe("blocoTqs — S1 e eixos", () => {
  it("S1 de talude que varia: o maior e s1VariaComAltura, com aviso", () => {
    const talude = { tipo: "talude", dt: 10, thetaGraus: 20, distanciaAB: 20, distanciaDeB: 0 } as const;
    const e = predio({ s1: { 0: talude, 90: PLANO, 180: PLANO, 270: PLANO } });
    const b = bloco(e);
    expect(b.s1).toBeCloseTo(s1NoPonto(talude, 0), 12);
    expect(b.s1).toBeGreaterThan(s1NoPonto(talude, 27));
    expect(b.s1VariaComAltura).toBe(true);
    expect(b.avisos.some((a) => a.includes("S1"))).toBe(true);
  });

  it("S1 de envoltória: o maior de cada altura entre as elevações entra na comparação", () => {
    const degrau = { tipo: "talude", dt: 12, thetaGraus: 25, distanciaAB: 26, distanciaDeB: 0 } as const;
    const grande = { tipo: "talude", dt: 60, thetaGraus: 10, distanciaAB: 340, distanciaDeB: 150 } as const;
    const envoltoria = { tipo: "envoltoria" as const, feicoes: [grande, degrau] };
    const e = predio({ s1: { 0: envoltoria, 90: PLANO, 180: PLANO, 270: PLANO } });
    const b = bloco(e);
    // No térreo o degrau governa; o maior de todos é o dele, e o S1 varia com a altura.
    expect(b.s1).toBeCloseTo(Math.max(s1NoPonto(degrau, 0), s1NoPonto(grande, 0)), 12);
    expect(b.s1VariaComAltura).toBe(true);
  });

  it("anguloEixoUGraus = 20: aviso dos eixos girados", () => {
    const b = bloco(predio(), 20);
    expect(b.avisos).toContain(
      "Os eixos usados (U/V) estão girados 20° em relação ao X/Y do modelo: no TQS, o 0° é o +X do modelo.",
    );
  });

  it("Ca fora do ábaco sem manual: C.A. vazio", () => {
    const e = predio({
      pavimentos: pavimentosDe(3),
      topo: 9,
      faixas: [{ nome: "Embasamento", primeiro: 0, ultimo: 2, larguraU: 60, larguraV: 40 }],
    });
    expect(bloco(e).linhas.find((l) => l.angulo === 0)!.ca).toBeNull();
  });
});

describe("blocoTqs — faixa sem altura (laje do terreno)", () => {
  it("fica fora da tabela; a torre começa na cota 0, sem Def Cot", () => {
    const b = bloco(
      predio({
        faixas: [
          { nome: "Laje do térreo", primeiro: 0, ultimo: 0, larguraU: 60, larguraV: 60 },
          { nome: "Torre", primeiro: 1, ultimo: 9, larguraU: 20, larguraV: 10 },
        ],
      }),
    );
    expect(b.linhas.map((l) => [l.angulo, l.defCot, l.cotIni])).toEqual([
      [90, false, 0],
      [270, false, 0],
      [0, false, 0],
      [180, false, 0],
    ]);
    expect(b.avisos).toEqual([]);
  });
});

describe("blocoTqs — classe (Rulings 41 e 44: a menor classe entre faixas e direções, a de mais vento)", () => {
  // 60 (U) × 15 (V), h 45: a 0°/180° a face tem 15 m (classe pela altura, B); a 90°/270°, 60 m (C).
  const largo = predio({
    pavimentos: pavimentosDe(15),
    topo: 45,
    faixas: [{ nome: "Torre", primeiro: 0, ultimo: 14, larguraU: 60, larguraV: 15 }],
  });

  it("60 × 15 m, h 45: classes B/C por direção; o TQS recebe B, com aviso de cada direção", () => {
    const r = calcularEdificio(largo);
    expect(r.classes.map((c) => [c.direcao, c.classe])).toEqual([[0, "B"], [90, "C"]]);
    const b = blocoTqs(largo, r);
    expect(b.classe).toBe("B");
    expect(b.avisos).toContain(
      "A classe muda com a faixa ou a direção (0° e 180° B, 90° e 270° C): o TQS recebe uma só, e vai a menor (B), a " +
        "de mais vento. Com ela, o TQS dá forças maiores que as da tabela onde a classe é outra; para a classe de cada " +
        "faixa e direção, lance as forças da tabela por pavimento.",
    );
  });

  it("55 × 18 m, h 18: A a 0°/180° e C a 90°/270°; o TQS recebe A", () => {
    const e = predio({
      pavimentos: pavimentosDe(6),
      topo: 18,
      faixas: [{ nome: "Torre", primeiro: 0, ultimo: 5, larguraU: 55, larguraV: 18 }],
    });
    const r = calcularEdificio(e);
    expect(r.classes.map((c) => [c.direcao, c.classe])).toEqual([[0, "A"], [90, "C"]]);
    const b = blocoTqs(e, r);
    expect(b.classe).toBe("A");
    expect(b.avisos.some((a) => a.startsWith("A classe muda com a faixa ou a direção (0° e 180° A, 90° e 270° C)"))).toBe(true);
  });

  it("base 60 × 60 (C) e torre 20 × 20 até 45 m (B): o TQS recebe B, com a classe de cada faixa no aviso", () => {
    const e = predio({
      pavimentos: pavimentosDe(15),
      topo: 45,
      faixas: [
        { nome: "Base", primeiro: 0, ultimo: 3, larguraU: 60, larguraV: 60 },
        { nome: "Torre", primeiro: 4, ultimo: 14, larguraU: 20, larguraV: 20 },
      ],
      caManual: { "0:0": { valor: 1.1, justificativa: "t" }, "0:90": { valor: 1.1, justificativa: "t" } },
    });
    const b = blocoTqs(e, calcularEdificio(e));
    expect(b.classe).toBe("B");
    expect(
      b.avisos.some((a) =>
        a.startsWith("A classe muda com a faixa ou a direção (Base: C nas quatro direções; Torre: B nas quatro direções)"),
      ),
    ).toBe(true);
  });

  it("mesma classe nas quatro direções: sem aviso de classe", () => {
    expect(bloco(predio()).avisos.some((a) => a.includes("classe"))).toBe(false);
  });
});

describe("blocoTqs — atrito (6.1.5) fora da tabela", () => {
  // Base 60 (U) × 20 (V), h 9: a 0°, ℓ2/h = 60/9 > 4 → atrito.
  const base = predio({
    pavimentos: pavimentosDe(3),
    topo: 9,
    faixas: [{ nome: "Base", primeiro: 0, ultimo: 2, larguraU: 60, larguraV: 20 }],
    caManual: { "0:0": { valor: 1.2, justificativa: "teste" }, "0:90": { valor: 0.8, justificativa: "teste" } },
  });

  it("avisa com os valores de F' e diz que não estão nas forças da tabela", () => {
    const r = calcularEdificio(base);
    expect(r.atrito.length).toBeGreaterThan(0);
    const b = blocoTqs(base, r);
    const aviso = avisoDoAtrito(base, r)!;
    expect(b.avisos).toContain(aviso);
    expect(aviso).toMatch(/^O atrito \(6\.1\.5\) NÃO está incluído nas forças da tabela nem no bloco do TQS/);
    for (const a of r.atrito) expect(aviso).toContain(`${fmtFixo(a.forca, 2)} kN`);
  });

  it("nota por direção só onde há F' > 0", () => {
    const r = calcularEdificio(base);
    const com = r.atrito[0].direcao;
    expect(notaDoAtritoNaDirecao(base, r, com)).toContain("não incluído nesta tabela");
    const sem = ([0, 90, 180, 270] as const).find((d) => !r.atrito.some((a) => a.direcao === d))!;
    expect(notaDoAtritoNaDirecao(base, r, sem)).toBeNull();
  });

  it("sem atrito: nenhum aviso de atrito", () => {
    const e = predio();
    const r = calcularEdificio(e);
    expect(r.atrito).toEqual([]);
    expect(avisoDoAtrito(e, r)).toBeNull();
  });
});
