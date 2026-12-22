import { describe, expect, it } from "vitest";
import { DIRECOES } from "../../tipos";
import { ceDuasAguas, ceUmaAgua } from "../coeficientes";
import type { Cobertura, GeometriaGalpao } from "./entrada";
import { galpaoDeReferencia } from "./galpao-de-teste";
import { geometriaGalpao } from "./geometria";
import { areaDaZona, zonasDaDirecao, zonasDiagonaisUmaAgua, type Superficie, type Zona } from "./zonas";

const memorial = () => geometriaGalpao(galpaoDeReferencia());

const zona = (zonas: Zona[], superficie: Superficie, nome: string) => {
  const achada = zonas.filter((z) => z.superficie === superficie && z.nome === nome);
  expect(achada, `${superficie} ${nome}`).toHaveLength(1);
  return achada[0]!;
};

describe("zonasDaDirecao — duas águas (memorial: a 40, b 30, h 6, θ 8°)", () => {
  it("a 0°: paredes pela Tabela 6 com os recortes x1 e a/2", () => {
    const { zonas, pendencias, avisos } = zonasDaDirecao(memorial(), "duas_aguas", 0, false);
    expect(pendencias).toEqual([]);
    expect(avisos).toEqual([]);
    const a1 = zona(zonas, "parede_y0", "A1");
    expect(a1.ce).toBeCloseTo(-0.8, 6);
    expect(a1.ret).toEqual({ u0: 0, u1: 10, v0: 0, v1: 6 });
    expect(a1.origem).toBe("Tab. 6 — h/b = 0,20, a/b = 1,33");
    const a2 = zona(zonas, "parede_y0", "A2");
    expect(a2.ce).toBeCloseTo(-0.5, 6);
    expect(a2.ret).toMatchObject({ u0: 10, u1: 20 });
    const a3 = zona(zonas, "parede_y0", "A3");
    expect(a3.ce).toBeCloseTo(-0.5 + (1 / 3) * 0.3, 6);
    expect(a3.ret).toMatchObject({ u0: 20, u1: 40 });
    expect(zona(zonas, "parede_yb", "B1").ce).toBeCloseTo(-0.8, 6);
    expect(zona(zonas, "empena_x0", "C").ce).toBeCloseTo(0.7, 6);
    expect(zona(zonas, "empena_xa", "D").ce).toBeCloseTo(-0.4, 6);
  });

  it("a 0°: empenas são retângulos envolventes até a cumeeira, marcados para recorte", () => {
    const g = memorial();
    const { zonas } = zonasDaDirecao(g, "duas_aguas", 0, false);
    const c = zona(zonas, "empena_x0", "C");
    expect(c.recorteTelhado).toBe(true);
    expect(c.ret.u0).toBe(0);
    expect(c.ret.u1).toBe(30);
    expect(c.ret.v1).toBeCloseTo(g.H, 10);
    expect(areaDaZona(c, g, "duas_aguas")).toBeCloseTo(30 * 6 + (30 * g.c) / 2, 6);
  });

  it("a 0°: cobertura E/G, F/H e I/J pela Tabela 7 (I/J pela Nota 3)", () => {
    const g = memorial();
    const ce = ceDuasAguas(g.hb, g.theta, g.ab)!;
    const { zonas } = zonasDaDirecao(g, "duas_aguas", 0, false);
    const e = zona(zonas, "agua_1", "E");
    expect(e.ce).toBeCloseTo(-0.8, 6);
    expect(e.ret).toEqual({ u0: 0, u1: 10, v0: 0, v1: 15 });
    expect(e.origem).toBe("Tab. 7 — θ = 8,0°, h/b = 0,20");
    expect(zona(zonas, "agua_2", "G").ret).toEqual({ u0: 0, u1: 10, v0: 15, v1: 30 });
    expect(zona(zonas, "agua_2", "G").ce).toBeCloseTo(-0.8, 6);
    // FH em θ = 8° interpola entre −0,4 (5°) e −0,6 (10°).
    expect(zona(zonas, "agua_1", "F").ce).toBeCloseTo(-0.52, 6);
    expect(zona(zonas, "agua_2", "H").ce).toBeCloseTo(ce.a0.FH, 6);
    expect(zona(zonas, "agua_1", "I").ce).toBeCloseTo(ce.a0.IJ, 6);
    expect(zona(zonas, "agua_2", "J").ret).toMatchObject({ u0: 20, u1: 40 });
  });

  it("a 90°: EFI e GHJ na cobertura, A e B nas paredes, C1/C2 nas empenas a partir de y = 0", () => {
    const { zonas } = zonasDaDirecao(memorial(), "duas_aguas", 90, false);
    expect(zona(zonas, "agua_1", "EFI").ce).toBeCloseTo(-1.08, 6);
    expect(zona(zonas, "agua_2", "GHJ").ce).toBeCloseTo(-0.4, 6);
    expect(zona(zonas, "parede_y0", "A").ce).toBeCloseTo(0.7, 6);
    expect(zona(zonas, "parede_yb", "B").ce).toBeCloseTo(-0.4, 6);
    const c1 = zona(zonas, "empena_x0", "C1");
    expect(c1.ce).toBeCloseTo(-0.8, 6);
    expect(c1.ret).toMatchObject({ u0: 0, u1: 12 });
    expect(zona(zonas, "empena_x0", "C2").ret).toMatchObject({ u0: 12, u1: 30 });
    expect(zona(zonas, "empena_xa", "D1").ce).toBeCloseTo(-0.8, 6);
    expect(zona(zonas, "empena_xa", "D2").ce).toBeCloseTo(-0.4, 6);
  });

  it("180° espelha 0° em x", () => {
    const { zonas } = zonasDaDirecao(memorial(), "duas_aguas", 180, false);
    expect(zona(zonas, "parede_y0", "A1").ret).toMatchObject({ u0: 30, u1: 40 });
    expect(zona(zonas, "parede_y0", "A3").ret).toMatchObject({ u0: 0, u1: 20 });
    expect(zona(zonas, "empena_xa", "C").ce).toBeCloseTo(0.7, 6);
    expect(zona(zonas, "empena_x0", "D").ce).toBeCloseTo(-0.4, 6);
    expect(zona(zonas, "agua_1", "E").ret).toMatchObject({ u0: 30, u1: 40 });
  });

  it("270° espelha 90° em y", () => {
    const { zonas } = zonasDaDirecao(memorial(), "duas_aguas", 270, false);
    expect(zona(zonas, "parede_yb", "A").ce).toBeCloseTo(0.7, 6);
    expect(zona(zonas, "parede_y0", "B").ce).toBeCloseTo(-0.4, 6);
    expect(zona(zonas, "empena_x0", "C1").ret).toMatchObject({ u0: 18, u1: 30 });
    expect(zona(zonas, "agua_2", "EFI").ce).toBeCloseTo(-1.08, 6);
    expect(zona(zonas, "agua_1", "GHJ").ce).toBeCloseTo(-0.4, 6);
  });

  it("alta turbulência: a parede de sotavento inteira × 2/3 (D a 0°, B a 90°)", () => {
    const a0 = zonasDaDirecao(memorial(), "duas_aguas", 0, true).zonas;
    expect(zona(a0, "empena_xa", "D").ce).toBeCloseTo((-0.4 * 2) / 3, 6);
    expect(zona(a0, "empena_x0", "C").ce).toBeCloseTo(0.7, 6);
    expect(zona(a0, "parede_y0", "A1").ce).toBeCloseTo(-0.8, 6);
    const a90 = zonasDaDirecao(memorial(), "duas_aguas", 90, true).zonas;
    expect(zona(a90, "parede_yb", "B").ce).toBeCloseTo((-0.4 * 2) / 3, 6);
    expect(zona(a90, "parede_y0", "A").ce).toBeCloseTo(0.7, 6);
    const a270 = zonasDaDirecao(memorial(), "duas_aguas", 270, true).zonas;
    expect(zona(a270, "parede_y0", "B").ce).toBeCloseTo((-0.4 * 2) / 3, 6);
  });
});

/** Área de cada superfície, calculada à parte. */
function areasDasSuperficies(g: GeometriaGalpao, cobertura: Cobertura): Partial<Record<Superficie, number>> {
  const empena = g.b * g.h + (g.b * g.c) / 2;
  if (cobertura === "duas_aguas") {
    return { parede_y0: g.a * g.h, parede_yb: g.a * g.h, empena_x0: empena, empena_xa: empena, agua_1: (g.a * g.b) / 2, agua_2: (g.a * g.b) / 2 };
  }
  if (cobertura === "uma_agua") {
    return { parede_y0: g.a * g.H, parede_yb: g.a * g.h, empena_x0: empena, empena_xa: empena, agua_1: g.a * g.b };
  }
  // Calha: paredes até o beiral h (a platibanda fica fora); o oitão desce em V até h − c no meio.
  const oitaoCalha = g.b * g.h - (g.b * g.c) / 2;
  return { parede_y0: g.a * g.h, parede_yb: g.a * g.h, empena_x0: oitaoCalha, empena_xa: oitaoCalha, agua_1: (g.a * g.b) / 2, agua_2: (g.a * g.b) / 2 };
}

describe("soma das áreas das zonas = área da superfície", () => {
  const casos: [string, Cobertura, GeometriaGalpao][] = [
    ["duas águas", "duas_aguas", memorial()],
    ["uma água 15°", "uma_agua", geometriaGalpao(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 15 } }))],
    ["uma água 3° (Tab. 7)", "uma_agua", geometriaGalpao(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 3 } }))],
    ["calha", "calha_central", geometriaGalpao(galpaoDeReferencia({ cobertura: "calha_central", a: 45, h: 15, platibanda: 0.75, inclinacao: { modo: "graus", valor: 10 } }))],
  ];
  for (const [rotulo, cobertura, g] of casos) {
    for (const d of DIRECOES) {
      it(`${rotulo} a ${d}°`, () => {
        const { zonas, pendencias } = zonasDaDirecao(g, cobertura, d, false);
        expect(pendencias).toEqual([]);
        const esperadas = areasDasSuperficies(g, cobertura);
        const somas: Partial<Record<Superficie, number>> = {};
        for (const z of zonas) somas[z.superficie] = (somas[z.superficie] ?? 0) + areaDaZona(z, g, cobertura);
        expect(Object.keys(somas).sort()).toEqual(Object.keys(esperadas).sort());
        for (const [s, area] of Object.entries(esperadas)) expect(somas[s as Superficie], s).toBeCloseTo(area, 6);
      });
    }
  }
});

describe("zonasDaDirecao — uma água", () => {
  const umaAgua = (theta: number) =>
    geometriaGalpao(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: theta } }));

  it("θ 15° a 90° (vento do lado alto): HI em y 0–15 com −0,9 e LJ em 15–30 com −0,5", () => {
    const { zonas, pendencias } = zonasDaDirecao(umaAgua(15), "uma_agua", 90, false);
    expect(pendencias).toEqual([]);
    const hi = zona(zonas, "agua_1", "HI");
    expect(hi.ce).toBeCloseTo(-0.9, 6);
    expect(hi.ret).toEqual({ u0: 0, u1: 40, v0: 0, v1: 15 });
    expect(hi.origem).toBe("Tab. 8 — θ = 15,0°, a/b = 1,33");
    const lj = zona(zonas, "agua_1", "LJ");
    expect(lj.ce).toBeCloseTo(-0.5, 6);
    expect(lj.ret).toEqual({ u0: 0, u1: 40, v0: 15, v1: 30 });
  });

  it("θ 15° a 270°: α = −90°", () => {
    const { zonas } = zonasDaDirecao(umaAgua(15), "uma_agua", 270, false);
    expect(zona(zonas, "agua_1", "HI").ce).toBeCloseTo(-0.3, 6);
    expect(zona(zonas, "agua_1", "LJ").ce).toBeCloseTo(-1.0, 6);
  });

  it("θ 15° a 0°: H e L ᵃ até b/2, ᵇ até a/2, I e J o resto; 180° espelha", () => {
    const ce = ceUmaAgua(15, 40 / 30)!;
    const { zonas } = zonasDaDirecao(umaAgua(15), "uma_agua", 0, false);
    expect(zona(zonas, "agua_1", "Hᵃ").ret).toEqual({ u0: 0, u1: 15, v0: 0, v1: 15 });
    expect(zona(zonas, "agua_1", "Lᵃ").ret).toEqual({ u0: 0, u1: 15, v0: 15, v1: 30 });
    expect(zona(zonas, "agua_1", "Hᵃ").ce).toBeCloseTo(-1.0, 6);
    expect(zona(zonas, "agua_1", "Hᵇ").ret).toMatchObject({ u0: 15, u1: 20 });
    expect(zona(zonas, "agua_1", "Lᵇ").ce).toBeCloseTo(-0.5, 6);
    expect(zona(zonas, "agua_1", "I").ce).toBeCloseTo(ce.a0.IJ, 6);
    expect(zona(zonas, "agua_1", "J").ret).toEqual({ u0: 20, u1: 40, v0: 15, v1: 30 });
    const a180 = zonasDaDirecao(umaAgua(15), "uma_agua", 180, false).zonas;
    expect(zona(a180, "agua_1", "Hᵃ").ret).toMatchObject({ u0: 25, u1: 40 });
    expect(zona(a180, "agua_1", "I").ret).toMatchObject({ u0: 0, u1: 20 });
  });

  it("paredes: a do beiral alto (y = 0) vai até H, a do baixo até h", () => {
    const g = umaAgua(15);
    const { zonas } = zonasDaDirecao(g, "uma_agua", 0, false);
    expect(zona(zonas, "parede_y0", "A1").ret.v1).toBeCloseTo(g.H, 10);
    expect(zona(zonas, "parede_yb", "B1").ret.v1).toBe(6);
  });

  it("θ 35° é pendência e a cobertura fica sem zonas", () => {
    const { zonas, pendencias } = zonasDaDirecao(umaAgua(35), "uma_agua", 0, false);
    expect(pendencias).toHaveLength(1);
    expect(pendencias[0]!.codigo).toBe("fora_da_tabela");
    expect(pendencias[0]!.mensagem).toContain("Tabela 8");
    expect(zonas.some((z) => z.superficie === "agua_1")).toBe(false);
    expect(zonas.some((z) => z.superficie === "parede_y0")).toBe(true);
  });

  it("h/b ≥ 2 é pendência da Tabela 8", () => {
    const g = geometriaGalpao(galpaoDeReferencia({ cobertura: "uma_agua", b: 30, h: 60, inclinacao: { modo: "graus", valor: 15 } }));
    const { pendencias } = zonasDaDirecao(g, "uma_agua", 90, false);
    expect(pendencias.map((p) => p.mensagem).join(" ")).toContain("Tabela 8");
  });

  it("θ 3° usa a Tabela 7 pela Nota 2, com aviso", () => {
    const g = umaAgua(3);
    const ce = ceDuasAguas(g.hb, 3, g.ab)!;
    const { zonas, pendencias, avisos } = zonasDaDirecao(g, "uma_agua", 0, false);
    expect(pendencias).toEqual([]);
    expect(avisos).toEqual(["Nota 2 da Tabela 8: telhado de uma água com θ < 5° calculado pela Tabela 7"]);
    const e = zona(zonas, "agua_1", "E");
    expect(e.ce).toBeCloseTo(ce.a0.EG, 6);
    expect(e.origem).toBe("Tab. 7 — θ = 3,0°, h/b = 0,20");
    expect(zona(zonas, "agua_1", "G").ret).toEqual({ u0: 0, u1: 10, v0: 15, v1: 30 });
    const a90 = zonasDaDirecao(g, "uma_agua", 90, false).zonas;
    expect(zona(a90, "agua_1", "EFI").ce).toBeCloseTo(ce.a90.EFI, 6);
    expect(zona(a90, "agua_1", "EFI").ret).toMatchObject({ v0: 0, v1: 15 });
  });

  it("zonasDiagonaisUmaAgua: α 45° e −45° da Tabela 8", () => {
    expect(zonasDiagonaisUmaAgua(umaAgua(15))).toEqual([
      { direcao: 45, H: -1.0, L: -0.7 },
      { direcao: -45, H: -0.6, L: -1.0 },
    ]);
    expect(zonasDiagonaisUmaAgua(umaAgua(35))).toEqual([]);
  });
});

describe("zonasDaDirecao — calha central", () => {
  const calha = (sobre: Parameters<typeof galpaoDeReferencia>[0] = {}, platibanda = 0.75) =>
    geometriaGalpao(
      galpaoDeReferencia({ cobertura: "calha_central", a: 45, h: 15, platibanda, inclinacao: { modo: "graus", valor: 10 }, ...sobre }),
    );
  const AVISO_PLATIBANDA = "Platibanda (h'p) fora desta análise: calcule-a como platibanda (7.1).";

  it("a/b 1,5, h/b 0,5, h'p/h 0,05: EF −0,7 (média de −0,6 e −0,8) a 90°", () => {
    const { zonas, pendencias, avisos } = zonasDaDirecao(calha(), "calha_central", 90, false);
    expect(pendencias).toEqual([]);
    expect(avisos).toEqual([AVISO_PLATIBANDA]);
    const ef = zona(zonas, "agua_1", "EF");
    expect(ef.ce).toBeCloseTo(-0.7, 6);
    expect(ef.ret).toEqual({ u0: 0, u1: 45, v0: 0, v1: 15 });
    expect(ef.origem).toBe("Tab. 9 — a/b = 1,50, h'p/h = 0,05");
    expect(zona(zonas, "agua_2", "GH").ce).toBeCloseTo(-0.25, 6);
    const a270 = zonasDaDirecao(calha(), "calha_central", 270, false).zonas;
    expect(zona(a270, "agua_2", "EF").ce).toBeCloseTo(-0.7, 6);
  });

  it("a 0°: E/G até a/2, F/H o resto; 180° espelha", () => {
    const { zonas } = zonasDaDirecao(calha(), "calha_central", 0, false);
    expect(zona(zonas, "agua_1", "E").ret).toEqual({ u0: 0, u1: 22.5, v0: 0, v1: 15 });
    expect(zona(zonas, "agua_2", "G").ce).toBeCloseTo(-0.55, 6);
    expect(zona(zonas, "agua_1", "F").ce).toBeCloseTo(0.05, 6);
    const a180 = zonasDaDirecao(calha(), "calha_central", 180, false).zonas;
    expect(zona(a180, "agua_2", "G").ret).toMatchObject({ u0: 22.5, u1: 45 });
  });

  it("paredes longas até o beiral h (platibanda fora), Tab. 6 com o h do beiral; oitão em V", () => {
    const g = calha();
    const { zonas } = zonasDaDirecao(g, "calha_central", 0, false);
    expect(zona(zonas, "parede_y0", "A1").ret.v1).toBe(15);
    expect(zona(zonas, "parede_yb", "B1").ret.v1).toBe(15);
    const c = zona(zonas, "empena_x0", "C");
    expect(c.ret.v1).toBe(15);
    expect(areaDaZona(c, g, "calha_central")).toBeCloseTo(30 * 15 - (30 * g.c) / 2, 6);
    expect(zona(zonas, "parede_y0", "A1").origem).toBe("Tab. 6 — h/b = 0,50, a/b = 1,50");
  });

  it("h/b perto de 0,5 vale como 0,5 com aviso; longe é pendência", () => {
    const perto = zonasDaDirecao(calha({ h: 16 }, 0.8), "calha_central", 90, false);
    expect(perto.pendencias).toEqual([]);
    expect(perto.avisos).toEqual(["Tabela 9 (h/b = 0,5) usada com h/b = 0,53", AVISO_PLATIBANDA]);
    const longe = zonasDaDirecao(calha({ h: 18 }, 0.9), "calha_central", 90, false);
    expect(longe.pendencias.map((p) => p.codigo)).toEqual(["fora_da_tabela"]);
    expect(longe.zonas.some((z) => z.superficie === "agua_1")).toBe(false);
  });

  it("a/b fora de 1–2 e h'p/h > 0,2 são pendência", () => {
    expect(zonasDaDirecao(calha({ a: 70 }, 0.75), "calha_central", 0, false).pendencias).toHaveLength(1);
    expect(zonasDaDirecao(calha({}, 4), "calha_central", 0, false).pendencias).toHaveLength(1);
  });

  it("sem platibanda: h'p/h = 0 (linha até 0,05) e sem aviso", () => {
    const { zonas, avisos } = zonasDaDirecao(calha({}, 0), "calha_central", 90, false);
    expect(avisos).toEqual([]);
    expect(zona(zonas, "agua_1", "EF").origem).toBe("Tab. 9 — a/b = 1,50, h'p/h = 0,00");
    expect(zona(zonas, "agua_1", "EF").ce).toBeCloseTo(-0.7, 6);
  });

  it("h'p/h entre 0,05 e 0,2 usa a linha 0,1 a 0,2", () => {
    const { zonas } = zonasDaDirecao(calha({}, 1.5), "calha_central", 90, false);
    expect(zona(zonas, "agua_1", "EF").ce).toBeCloseTo(-0.75, 6);
  });
});

describe("zonasDaDirecao — campo das tabelas", () => {
  it("a/b > 4: aviso da Tabela 6 (linha 2 ≤ a/b ≤ 4)", () => {
    const g = geometriaGalpao(galpaoDeReferencia({ a: 130 }));
    const { avisos, pendencias } = zonasDaDirecao(g, "duas_aguas", 0, false);
    expect(pendencias).toEqual([]);
    expect(avisos).toEqual(["Tabela 6 com a/b > 4: usada a linha 2 ≤ a/b ≤ 4"]);
  });

  it("h/b > 6: pendência das paredes e da cobertura, sem zonas, sem repetir", () => {
    const g = geometriaGalpao(galpaoDeReferencia({ h: 200 }));
    const { zonas, pendencias } = zonasDaDirecao(g, "duas_aguas", 0, false);
    expect(zonas).toEqual([]);
    expect(pendencias).toHaveLength(2);
    expect(new Set(pendencias.map((p) => p.mensagem)).size).toBe(2);
    expect(pendencias.map((p) => p.mensagem).join(" ")).toContain("Tabela 6");
    expect(pendencias.map((p) => p.mensagem).join(" ")).toContain("Tabela 7");
  });
});
