import { describe, expect, it } from "vitest";
import { caDoAbaco } from "./abaco-ca";
import { calcularEdificio, ladosDaDirecao, type EntradaEdificio } from "./edificio";
import { pressaoDinamica, s2, vk } from "./fatores";
import type { Faixa } from "./geometria";
import { predioDeReferencia } from "./predio-de-teste";
import { DIRECOES, type Direcao } from "./tipos";

const PLANO = { tipo: "plano" } as const;

function pavimentosDe(n: number, passo = 3) {
  return Array.from({ length: n }, (_, i) => ({ nome: `P${i + 1}`, cota: i * passo }));
}

/** Prédio de referência: 20 (U) × 10 (V), 10 pavimentos de 3 m, topo 30, tudo plano. */
function predio(sobre: Partial<EntradaEdificio> = {}): EntradaEdificio {
  const pavimentos = sobre.pavimentos ?? pavimentosDe(10);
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
    pavimentos,
    faixas: [
      { nome: "Torre", primeiro: 0, ultimo: pavimentos.length - 1, larguraU: 20, larguraV: 10 },
    ],
    s1: { 0: PLANO, 90: PLANO, 180: PLANO, 270: PLANO },
    caManual: {},
    ...sobre,
  };
}

const caEsperado = (turb: "baixa" | "alta", h: number, l1: number, l2: number) => {
  const r = caDoAbaco(turb, h / l1, l1 / l2);
  if (!r.ok) throw new Error(r.motivo);
  return r.ca;
};

describe("ladosDaDirecao (convenção do TQS)", () => {
  it("0/180 expõem a largura de V; 90/270 a de U", () => {
    const f = { larguraU: 20, larguraV: 10 };
    expect(ladosDaDirecao(0, f)).toEqual({ l1: 10, l2: 20 });
    expect(ladosDaDirecao(180, f)).toEqual({ l1: 10, l2: 20 });
    expect(ladosDaDirecao(90, f)).toEqual({ l1: 20, l2: 10 });
    expect(ladosDaDirecao(270, f)).toEqual({ l1: 20, l2: 10 });
  });
});

describe("calcularEdificio — prédio de referência 20×10×30", () => {
  const r = calcularEdificio(predio());

  it("altura, T1 e classe", () => {
    expect(r.h).toBe(30);
    expect(r.t1).toBeCloseTo(0.5, 10);
    expect(r.classes.map((c) => [c.faixa, c.direcao, c.classe])).toEqual([[0, 0, "B"], [0, 90, "B"]]);
    expect(r.porDirecao[0]!.every((l) => l.classe === "B")).toBe(true);
    expect(r.s3).toBe(1);
    expect(r.pendencias).toEqual([]);
    expect(r.atrito).toEqual([]);
  });

  it("Ca de 0° lê o ábaco com h/ℓ1 = 3 e ℓ1/ℓ2 = 0,5; o de 90° com 1,5 e 2", () => {
    const c0 = r.ca.find((c) => c.direcao === 0)!;
    const c90 = r.ca.find((c) => c.direcao === 90)!;
    expect([c0.hSobreL1, c0.l1SobreL2]).toEqual([3, 0.5]);
    expect([c90.hSobreL1, c90.l1SobreL2]).toEqual([1.5, 2]);
    expect(c0.ca).toBe(caEsperado("baixa", 30, 10, 20));
    expect(c90.ca).toBe(caEsperado("baixa", 30, 20, 10));
  });

  it("linha do pavimento de cota 15 na direção 0", () => {
    const linha = r.porDirecao[0]!.find((l) => l.cota === 15)!;
    const ca0 = caEsperado("baixa", 30, 10, 20);
    const s2z = s2(15, "IV", "B");
    const q = pressaoDinamica(vk(30, 1, s2z, 1));
    expect(linha.z).toBe(15);
    expect(linha.s2).toBeCloseTo(s2z, 12);
    expect(linha.q).toBeCloseTo(q, 9);
    expect(linha.area).toBeCloseTo(10 * 3, 12);
    expect(linha.forca).toBeCloseTo((q * ca0 * 30) / 1000, 9);
    expect(linha.excentricidade).toBeCloseTo(0.75, 12);
    expect(linha.momento).toBeCloseTo(linha.forca * 0.75, 12);
  });

  it("soma das áreas: 10·30 a 0° e 20·30 a 90°", () => {
    const soma = (d: Direcao) => r.porDirecao[d]!.reduce((s, l) => s + l.area, 0);
    expect(soma(0)).toBeCloseTo(300, 9);
    expect(soma(180)).toBeCloseTo(300, 9);
    expect(soma(90)).toBeCloseTo(600, 9);
    expect(soma(270)).toBeCloseTo(600, 9);
  });

  it("não lista subsolo nem linha sem pavimento: 10 linhas", () => {
    expect(r.porDirecao[0]).toHaveLength(10);
  });

  it("vizinhança dobra a excentricidade", () => {
    const v = calcularEdificio(predio({ vizinhanca: true }));
    expect(v.porDirecao[0]!.find((l) => l.cota === 15)!.excentricidade).toBeCloseTo(1.5, 12);
  });

  it("fv multiplica a força", () => {
    const f = calcularEdificio(predio({ fv: 1.1 }));
    const a = r.porDirecao[0]!.find((l) => l.cota === 15)!;
    expect(f.porDirecao[0]!.find((l) => l.cota === 15)!.forca).toBeCloseTo(a.forca * 1.1, 9);
  });
});

describe("calcularEdificio — Ca manual", () => {
  it("vence o ábaco nas linhas de 0° e 180°, e o lido continua em ca[].abaco", () => {
    const lido = caEsperado("baixa", 30, 10, 20);
    const r = calcularEdificio(predio({ caManual: { "0:0": { valor: 1.4, justificativa: "x" } } }));
    const c0 = r.ca.find((c) => c.direcao === 0)!;
    expect(c0.ca).toBe(1.4);
    expect(c0.abaco).toBe(lido);
    expect(c0.manual).toEqual({ valor: 1.4, justificativa: "x" });
    for (const d of [0, 180] as const) {
      for (const l of r.porDirecao[d]!) expect(l.forca).toBeCloseTo((l.q * 1.4 * l.area) / 1000, 9);
    }
    // 90° não mudou.
    const base = calcularEdificio(predio());
    expect(r.porDirecao[90]![3].forca).toBeCloseTo(base.porDirecao[90]![3].forca, 12);
  });
});

describe("calcularEdificio — bloqueios", () => {
  it("25 pavimentos: T1 > 1 s vira pendência, mas a tabela continua calculada", () => {
    const pavs = pavimentosDe(25);
    const r = calcularEdificio(
      predio({
        pavimentos: pavs,
        topo: 75,
        faixas: [{ nome: "Torre", primeiro: 0, ultimo: 24, larguraU: 20, larguraV: 10 }],
      }),
    );
    expect(r.h).toBe(75);
    expect(r.t1).toBeCloseTo(1.175, 10);
    expect(r.pendencias.map((p) => p.codigo)).toContain("t1_acima_de_1s");
    expect(r.porDirecao[0]).not.toBeNull();
  });

  it("h > 80 m vira pendência", () => {
    const r = calcularEdificio(
      predio({
        pavimentos: pavimentosDe(2, 3),
        topo: 85,
        faixas: [{ nome: "Torre", primeiro: 0, ultimo: 1, larguraU: 30, larguraV: 30 }],
      }),
    );
    expect(r.pendencias.map((p) => p.codigo)).toContain("altura_acima_de_80m");
  });

  it("alta turbulência com ℓ2/ℓ1 ≤ 1/3 vira pendência, com o alvo da faixa e direção", () => {
    const r = calcularEdificio(
      predio({
        turbulencia: "alta",
        faixas: [{ nome: "Torre", primeiro: 0, ultimo: 9, larguraU: 30, larguraV: 10 }],
      }),
    );
    // 90°: ℓ1 = 30, ℓ2 = 10 → ℓ2/ℓ1 = 1/3.
    const p = r.pendencias.find((x) => x.codigo === "alta_turbulencia_invalida");
    expect(p?.alvo).toBe("0:90");
  });

  it("embasamento 60×40, h 9: h/ℓ1 fora do ábaco → pendência 0:0 e direção nula", () => {
    const r = calcularEdificio(
      predio({
        pavimentos: pavimentosDe(3),
        topo: 9,
        faixas: [{ nome: "Embasamento", primeiro: 0, ultimo: 2, larguraU: 60, larguraV: 40 }],
      }),
    );
    expect(r.ca[0].abaco).toBeNull();
    expect(r.ca[0].ca).toBeNull();
    const p = r.pendencias.find((x) => x.codigo === "ca_fora_do_abaco" && x.alvo === "0:0");
    expect(p?.mensagem).toContain("Ca manual");
    expect(r.porDirecao[0]).toBeNull();
    expect(r.porDirecao[180]).toBeNull();
    // Com o Ca manual das duas faces a pendência some e a tabela volta.
    const m = calcularEdificio(
      predio({
        pavimentos: pavimentosDe(3),
        topo: 9,
        faixas: [{ nome: "Embasamento", primeiro: 0, ultimo: 2, larguraU: 60, larguraV: 40 }],
        caManual: { "0:0": { valor: 1.2, justificativa: "túnel de vento" }, "0:90": { valor: 1.1, justificativa: "idem" } },
      }),
    );
    expect(m.pendencias).toEqual([]);
    expect(m.porDirecao[0]).not.toBeNull();
    expect(m.porDirecao[90]).not.toBeNull();
  });
});

describe("calcularEdificio — atrito (6.1.5)", () => {
  it("faixa 10×60 (U×V), h 6: atrito só quando o vento corre ao longo de V (90°/270°)", () => {
    const faixas: Faixa[] = [{ nome: "Torre", primeiro: 0, ultimo: 1, larguraU: 10, larguraV: 60 }];
    const r = calcularEdificio(predio({ pavimentos: pavimentosDe(2), topo: 6, faixas }));
    expect(r.atrito.map((a) => a.direcao).sort((a, b) => a - b)).toEqual([90, 270]);
    const a = r.atrito.find((x) => x.direcao === 90)!;
    const q = pressaoDinamica(vk(30, 1, s2(6, "IV", "A"), 1));
    expect(a.forca).toBeCloseTo((0.01 * q * 10 * 36 + 0.01 * q * 12 * 36) / 1000, 9);
    expect(a.cota).toBe(6);
    expect(a.faixa).toBe(0);
  });

  it("h > ℓ1 usa 4·ℓ1 no lugar de 4·h", () => {
    // ℓ1 = 5, ℓ2 = 30, h = 12: ℓ2/ℓ1 = 6 > 4.
    const faixas: Faixa[] = [{ nome: "Torre", primeiro: 0, ultimo: 4, larguraU: 5, larguraV: 30 }];
    const r = calcularEdificio(predio({ pavimentos: pavimentosDe(5), topo: 12, faixas }));
    const a = r.atrito.find((x) => x.direcao === 90)!;
    const q = pressaoDinamica(vk(30, 1, s2(12, "IV", "A"), 1));
    expect(a.forca).toBeCloseTo((0.01 * q * 5 * (30 - 20) + 0.01 * q * 24 * (30 - 20)) / 1000, 9);
  });
});

describe("calcularEdificio — embasamento e torre", () => {
  // Embasamento 20×16 (5 pavs, cotas 0–12), torre 12×10 (cotas 15–24), topo 27.
  const pavs = pavimentosDe(9);
  const faixas: Faixa[] = [
    { nome: "Embasamento", primeiro: 0, ultimo: 4, larguraU: 20, larguraV: 16 },
    { nome: "Torre", primeiro: 5, ultimo: 8, larguraU: 12, larguraV: 10 },
  ];
  const r = calcularEdificio(predio({ pavimentos: pavs, topo: 27, faixas }));

  it("no pavimento de transição a força soma as duas parcelas, cada uma com o Ca e a largura da sua faixa", () => {
    const linha = r.porDirecao[0]!.find((l) => l.cota === 12)!;
    const caEmb = caEsperado("baixa", 12, 16, 20); // h do embasamento = 12
    const caTorre = caEsperado("baixa", 27, 10, 12);
    const q = linha.q;
    const fEmb = (q * caEmb * 16 * 1.5) / 1000;
    const fTorre = (q * caTorre * 10 * 1.5) / 1000;
    expect(linha.area).toBeCloseTo(16 * 1.5 + 10 * 1.5, 12);
    expect(linha.forca).toBeCloseTo(fEmb + fTorre, 9);
    expect(linha.momento).toBeCloseTo(fEmb * 0.075 * 16 + fTorre * 0.075 * 10, 9);
    expect(linha.excentricidade).toBeCloseTo(linha.momento / linha.forca, 12);
  });

  it("classe por faixa (Ruling 44): embasamento A (16 e 20 m sobre 12 m), torre B (27 m); transição com a menor", () => {
    expect(r.classes.map((c) => [c.faixa, c.direcao, c.l1, c.altura, c.classe])).toEqual([
      [0, 0, 16, 12, "A"],
      [0, 90, 20, 12, "A"],
      [1, 0, 10, 27, "B"],
      [1, 90, 12, 27, "B"],
    ]);
    for (const l of r.porDirecao[0]!) {
      const esperada = l.cota <= 12 ? "A" : "B"; // a 12 m o embasamento (A) encontra a torre (B): vale A
      expect(l.classe).toBe(esperada);
      expect(l.s2).toBeCloseTo(s2(l.z, "IV", esperada), 12);
    }
  });
});

describe("calcularEdificio — avisos", () => {
  it("h/d0 ≥ 6 pede investigar vórtices; S1 de talude pede conferência", () => {
    const r = calcularEdificio(
      predio({
        pavimentos: pavimentosDe(10),
        faixas: [{ nome: "Torre", primeiro: 0, ultimo: 9, larguraU: 20, larguraV: 5 }],
        s1: {
          0: { tipo: "talude", dt: 10, thetaGraus: 20, distanciaAB: 20, distanciaDeB: 5 },
          90: PLANO,
          180: PLANO,
          270: PLANO,
        },
      }),
    );
    expect(r.avisos.some((a) => a.includes("vórtices") && a.includes("0°"))).toBe(true);
    expect(r.avisos.some((a) => a.includes("primeira aproximação"))).toBe(true);
  });

  it("sem os gatilhos não há avisos", () => {
    expect(calcularEdificio(predio()).avisos).toEqual([]);
  });
});

describe("calcularEdificio — terreno acima de zero e subsolo", () => {
  it("z é relativo ao terreno e o subsolo não vira linha", () => {
    const pavs = [
      { nome: "Subsolo", cota: -3 },
      { nome: "Térreo", cota: 3 },
      { nome: "P2", cota: 6 },
      { nome: "P3", cota: 9 },
    ];
    const r = calcularEdificio(
      predio({
        cotaTerreno: 3,
        topo: 12,
        pavimentos: pavs,
        faixas: [{ nome: "Torre", primeiro: 1, ultimo: 3, larguraU: 20, larguraV: 10 }],
      }),
    );
    const linhas = r.porDirecao[0]!;
    expect(linhas.map((l) => l.nome)).toEqual(["Térreo", "P2", "P3"]);
    expect(linhas.map((l) => l.z)).toEqual([0, 3, 6]);
    expect(r.h).toBe(9);
  });
});

describe("faixa sem altura (só a laje do terreno) — Ruling 33", () => {
  // Torre 20 × 10 de 10 pavimentos; a laje do terreno ganha uma faixa própria de 60 × 60.
  const torre = predioDeReferencia();
  const comLaje = predioDeReferencia({
    faixas: [
      { nome: "Laje do térreo", primeiro: 0, ultimo: 0, larguraU: 60, larguraV: 60 },
      { nome: "Torre", primeiro: 1, ultimo: 9, larguraU: 20, larguraV: 10 },
    ],
  });

  it("a laje de 60 m no chão não muda as forças nem a classe da torre", () => {
    const a = calcularEdificio(torre);
    const b = calcularEdificio(comLaje);
    expect(a.classes.map((c) => c.classe)).toEqual(["B", "B"]);
    expect(b.classes.map((c) => c.faixa)).toEqual([1, 1]);
    expect(b.classes.map((c) => c.classe)).toEqual(a.classes.map((c) => c.classe));
    for (const d of [0, 90, 180, 270] as const) {
      expect(b.porDirecao[d]?.map((l) => l.forca)).toEqual(a.porDirecao[d]!.map((l) => l.forca));
    }
  });

  it("não pede Ca manual nem condena a alta turbulência por causa dela", () => {
    const r = calcularEdificio(comLaje);
    expect(r.pendencias).toEqual([]);
    expect(r.ca.map((c) => c.faixa)).toEqual([1, 1]);
    const fina = { ...comLaje, turbulencia: "alta" as const, faixas: [{ ...comLaje.faixas[0], larguraV: 5 }, comLaje.faixas[1]] };
    expect(calcularEdificio(fina).pendencias.filter((p) => p.alvo?.startsWith("0:"))).toEqual([]);
  });
});

describe("faixa até 0,05 m acima do terreno — N3", () => {
  // Terreno 0,02 m abaixo da laje de 60 × 60: para a proposta, ela está no chão; para o motor, também tem de estar.
  const FAIXAS = [
    { nome: "Laje do térreo", primeiro: 0, ultimo: 0, larguraU: 60, larguraV: 60 },
    { nome: "Torre", primeiro: 1, ultimo: 9, larguraU: 20, larguraV: 10 },
  ];
  const so = (cotaTerreno: number) => predioDeReferencia({ cotaTerreno });
  const comLaje = (cotaTerreno: number) => predioDeReferencia({ cotaTerreno, faixas: FAIXAS });

  it.each([-0.02, -0.05])("terreno em %f m: sem Ca, sem classe própria, e nenhuma força some da soma", (terreno) => {
    const a = calcularEdificio(so(terreno));
    const b = calcularEdificio(comLaje(terreno));
    expect(b.pendencias).toEqual([]);
    expect(b.classes.map((c) => c.faixa)).toEqual([1, 1]);
    expect(b.classes.map((c) => c.classe)).toEqual(a.classes.map((c) => c.classe));
    expect(b.ca.map((c) => c.faixa)).toEqual([1, 1]);
    for (const d of [0, 90, 180, 270] as const) {
      // O trecho da laje entra com a largura e o Ca da faixa de cima, na própria laje: pavimento a pavimento, tudo igual.
      expect(b.porDirecao[d]).toEqual(a.porDirecao[d]);
      const area = b.porDirecao[d]!.reduce((s, l) => s + l.area, 0);
      expect(area).toBeCloseTo((d === 0 || d === 180 ? 10 : 20) * (30 - terreno), 9);
    }
  });

  it("acima de 0,05 m a laje é uma faixa de verdade e pede o Ca", () => {
    const r = calcularEdificio(comLaje(-0.06));
    expect(r.ca.map((c) => c.faixa)).toContain(0);
    expect(r.pendencias.some((p) => p.codigo === "ca_fora_do_abaco" && p.alvo?.startsWith("0:"))).toBe(true);
  });

  it("a última (ou única) faixa continua do terreno ao topo, por mais baixa que seja a laje", () => {
    const unica = predioDeReferencia({ cotaTerreno: -0.02, topo: 12, pavimentos: [{ nome: "Laje", cota: 0 }], faixas: [{ nome: "Torre", primeiro: 0, ultimo: 0, larguraU: 20, larguraV: 10 }] });
    const r = calcularEdificio(unica);
    expect(r.ca.map((c) => c.h)).toEqual([12.02, 12.02]);
    expect(r.porDirecao[0]![0].area).toBeCloseTo(10 * 12.02, 9);
  });
});

describe("calcularEdificio — classe por faixa (Ruling 44, decisão do dono em 2026-12-18)", () => {
  // Base 60 × 60 até 9 m e torre 20 × 20 até 45 m: a base é C (60 m); a torre, B (45 m de altura, 20 de largura).
  const torreSobreBase = (categoria: EntradaEdificio["categoria"]) =>
    predio({
      categoria,
      pavimentos: pavimentosDe(15),
      topo: 45,
      faixas: [
        { nome: "Base", primeiro: 0, ultimo: 3, larguraU: 60, larguraV: 60 },
        { nome: "Torre", primeiro: 4, ultimo: 14, larguraU: 20, larguraV: 20 },
      ],
      caManual: { "0:0": { valor: 1.1, justificativa: "teste" }, "0:90": { valor: 1.1, justificativa: "teste" } },
    });

  it("base C, torre B; a 9 m (base encontra torre) vale B; S2 de cada linha pela classe dela", () => {
    const r = calcularEdificio(torreSobreBase("IV"));
    expect(r.classes.map((c) => [c.faixa, c.direcao, c.classe])).toEqual([
      [0, 0, "C"],
      [0, 90, "C"],
      [1, 0, "B"],
      [1, 90, "B"],
    ]);
    for (const d of DIRECOES) {
      for (const l of r.porDirecao[d]!) {
        const esperada = l.z < 9 - 1e-9 ? "C" : "B";
        expect(l.classe).toBe(esperada);
        expect(l.s2).toBeCloseTo(s2(l.z, "IV", esperada), 12);
      }
    }
    expect(r.avisos.some((a) => a.includes("classe usada"))).toBe(false);
  });

  it.each(["II", "IV"] as const)("categoria %s: nenhuma força abaixo da classe única antiga (C em tudo); a torre sobe", (cat) => {
    const e = torreSobreBase(cat);
    const r = calcularEdificio(e);
    for (const l of r.porDirecao[0]!) {
      const qC = pressaoDinamica(vk(e.v0, 1, s2(l.z, cat, "C"), 1));
      expect(l.q).toBeGreaterThanOrEqual(qC - 1e-9);
      if (l.z >= 12) expect(l.q / qC).toBeGreaterThan(1.03); // cerca de 4% (II) a 6% (IV) a mais na torre
    }
  });

  it("torre que pela própria altura já é C (60 m): tudo C, como antes", () => {
    const e = predio({
      pavimentos: pavimentosDe(20),
      topo: 60,
      faixas: [
        { nome: "Base", primeiro: 0, ultimo: 3, larguraU: 60, larguraV: 60 },
        { nome: "Torre", primeiro: 4, ultimo: 19, larguraU: 20, larguraV: 20 },
      ],
      caManual: { "0:0": { valor: 1.1, justificativa: "teste" }, "0:90": { valor: 1.1, justificativa: "teste" } },
    });
    const r = calcularEdificio(e);
    expect(new Set(r.classes.map((c) => c.classe))).toEqual(new Set(["C"]));
    expect(r.porDirecao[0]!.every((l) => l.classe === "C")).toBe(true);
  });

  it("atrito com a classe da própria faixa", () => {
    // Base 60 (U) × 20 (V), h 9 + torre 20 × 20 até 30: a 0° a base tem ℓ1 = 20, h 9 → A; atrito com S2 de A.
    const e = predio({
      pavimentos: pavimentosDe(10),
      topo: 30,
      faixas: [
        { nome: "Base", primeiro: 0, ultimo: 3, larguraU: 60, larguraV: 20 },
        { nome: "Torre", primeiro: 4, ultimo: 9, larguraU: 20, larguraV: 20 },
      ],
    });
    const r = calcularEdificio(e);
    const a = r.atrito.find((x) => x.faixa === 0 && x.direcao === 0)!;
    const q = pressaoDinamica(vk(30, 1, s2(9, "IV", "A"), 1));
    expect(a.forca).toBeCloseTo((0.01 * q * (20 + 18) * (60 - 4 * 9)) / 1000, 9);
  });
});
