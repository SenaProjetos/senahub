import { describe, expect, it } from "vitest";
import { s1NoPonto } from "@/modules/ferramentas/calc/vento/s1";
import { svgPerfil } from "@/modules/ferramentas/memoria/diagramas/vento-perfil";
import {
  type AmostraPerfil,
  AVISO_MAR,
  classificarPerfil,
  DISTANCIAS_PERFIL,
  montarPerfil,
  montarPerfilDoTerreno,
  SEM_DADO,
  suavizarPerfil,
} from "./perfil";

/** O perfil como o serviço monta: cotas nas distâncias de amostragem (30 em 30 m), depois a média móvel de 90 m. */
function perfilDe(cota: (x: number) => number): AmostraPerfil[] {
  const r = montarPerfil(DISTANCIAS_PERFIL.map(cota));
  if (!r.ok) throw new Error("perfil sem dado");
  return r.perfil;
}

/** Rampa de 0 a 40 m entre −400 e −173 (θ ≈ 10°), platô a 40 m até +1000. */
const talude = (x: number) => (x <= -400 ? 0 : x >= -173 ? 40 : (40 * (x + 400)) / 227);

describe("amostragem do perfil", () => {
  it("de −3000 a +1000 m, de 30 em 30 m, com o prédio em 0", () => {
    expect(DISTANCIAS_PERFIL[0]).toBe(-3000);
    expect(DISTANCIAS_PERFIL.at(-1)).toBe(990);
    expect(DISTANCIAS_PERFIL).toContain(0);
    expect(DISTANCIAS_PERFIL[1] - DISTANCIAS_PERFIL[0]).toBe(30);
  });
  it("média móvel de 90 m: três amostras centradas; nas pontas, as que existem", () => {
    const s = suavizarPerfil([
      { distancia: -30, cota: 0 },
      { distancia: 0, cota: 30 },
      { distancia: 30, cota: 60 },
    ]);
    expect(s.map((a) => a.cota)).toEqual([15, 30, 45]);
  });
  it("amostra sem dado (−9999 ou NaN) → ok: false, nunca um perfil com buraco", () => {
    const cotas = DISTANCIAS_PERFIL.map(() => 10);
    cotas[5] = SEM_DADO;
    expect(montarPerfil(cotas)).toEqual({ ok: false });
    cotas[5] = Number.NaN;
    expect(montarPerfil(cotas)).toEqual({ ok: false });
  });
  it("o perfil montado vai direto para o desenho, com a sugestão do S1", () => {
    const p = perfilDe(talude);
    const svg = svgPerfil(p, classificarPerfil(p).params, { titulo: "Vento a 0°" });
    expect(svg).toMatch(/^<svg/);
  });
});

describe("classificarPerfil", () => {
  it("terreno plano → plano (S1 = 1,0)", () => {
    const r = classificarPerfil(perfilDe(() => 12));
    expect(r.params).toEqual({ tipo: "plano" });
    expect(s1NoPonto(r.params, 30)).toBe(1);
    expect(r.descricao).toMatch(/plano/i);
  });

  it("desnível pequeno (< 10 m) → plano", () => {
    const r = classificarPerfil(perfilDe((x) => (x < -300 ? 0 : 8)));
    expect(r.params.tipo).toBe("plano");
  });

  it("rampa de 40 m com θ ≈ 10° e platô a sotavento → talude, prédio a ~173 m de B", () => {
    const r = classificarPerfil(perfilDe(talude));
    expect(r.params.tipo).toBe("talude");
    if (r.params.tipo !== "talude") return;
    expect(r.params.dt).toBeGreaterThanOrEqual(38);
    expect(r.params.dt).toBeLessThanOrEqual(42);
    expect(Math.abs(r.params.thetaGraus - 10)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.params.distanciaDeB - 173)).toBeLessThanOrEqual(15);
    expect(Math.abs(r.params.distanciaAB - 227)).toBeLessThanOrEqual(25);
    expect(r.descricao).toMatch(/talude/i);
    // O resultado é exatamente o que o motor do S1 espera: a 173 m de B o prédio já passou de C (4·dt = 160 m) → 1,0;
    // no topo o mesmo terreno daria S1 > 1.
    expect(s1NoPonto(r.params, 10)).toBe(1);
    expect(s1NoPonto({ ...r.params, distanciaDeB: 0 }, 10)).toBeGreaterThan(1.1);
  });

  it("o mesmo, com queda de 40 m depois de +100 → morro", () => {
    const r = classificarPerfil(perfilDe((x) => (x > 100 ? 0 : talude(x))));
    expect(r.params.tipo).toBe("morro");
    if (r.params.tipo !== "morro") return;
    expect(Math.abs(r.params.thetaGraus - 10)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.params.distanciaDeB - 173)).toBeLessThanOrEqual(15);
  });

  it("encosta suave (θ ≤ 3°) → plano", () => {
    // 40 m em 1000 m: θ ≈ 2,3°.
    const r = classificarPerfil(perfilDe((x) => (x <= -1000 ? 0 : x >= 0 ? 40 : (40 * (x + 1000)) / 1000)));
    expect(r.params.tipo).toBe("plano");
    expect(r.descricao).toMatch(/3°/);
  });

  it("prédio no fundo de um vale → plano, com a sugestão de conferir vale profundo", () => {
    const r = classificarPerfil(perfilDe((x) => Math.min(60, Math.abs(x) / 5)));
    expect(r.params).toEqual({ tipo: "plano" });
    expect(r.descricao).toMatch(/vale profundo/i);
  });

  it("perfil fora de ordem é ordenado antes; sem amostra em 0 é erro", () => {
    const p = perfilDe(talude);
    expect(classificarPerfil([...p].reverse())).toEqual(classificarPerfil(p));
    expect(() => classificarPerfil(p.filter((a) => a.distancia !== 0))).toThrow();
  });
});

describe("mar sem dado (Ruling 24)", () => {
  const cotas = (f: (x: number) => number) => DISTANCIAS_PERFIL.map(f);

  it("mar a barlavento (−9999) vira cota 0 com aviso, e o perfil sai", () => {
    const r = montarPerfilDoTerreno(cotas((x) => (x < -1200 ? SEM_DADO : x < -1000 ? Number.NaN : 8)));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.aviso).toBe(AVISO_MAR);
    expect(r.perfil.find((a) => a.distancia === -2010)?.cota).toBe(0);
    expect(r.perfil.find((a) => a.distancia === 0)?.cota).toBe(8);
  });

  it("sem trecho sem dado não há aviso", () => {
    const r = montarPerfilDoTerreno(cotas(() => 8));
    expect(r).toMatchObject({ ok: true, aviso: null });
  });

  it("o prédio sem dado (cota bruta em 0) → ok: false, mesmo com terra em volta", () => {
    expect(montarPerfilDoTerreno(cotas((x) => (x === 0 ? SEM_DADO : 8)))).toEqual({ ok: false });
    expect(montarPerfilDoTerreno(cotas((x) => (x === 0 ? Number.NaN : 8)))).toEqual({ ok: false });
  });
});

/**
 * S1 no prédio pela 5.2, calculado aqui à parte do motor: S1 em B pela fórmula de 6° a 17° (os casos de prova ficam
 * nessa faixa), 1,0 em A e no fim do trecho a sotavento (C do talude, a 4·dt, ou o pé do morro), linear entre eles.
 * `x` = posição do prédio em relação a B (negativa a barlavento).
 */
function s1Norma(caso: { H: number; theta: number; AB: number; sotavento: number }, x: number, z: number): number {
  const b = Math.max(1, 1 + (2.5 - z / caso.H) * Math.tan(((caso.theta - 3) * Math.PI) / 180));
  const fator = x <= 0 ? Math.max(0, 1 + x / caso.AB) : Math.max(0, 1 - x / caso.sotavento);
  return 1 + (b - 1) * fator;
}

const tg = (g: number) => Math.tan((g * Math.PI) / 180);
/** Rampa de 0 a H entre x0 e x0 + L, platô depois. */
const rampa = (x0: number, L: number, H: number) => (x: number) => (x <= x0 ? 0 : x >= x0 + L ? H : (H * (x - x0)) / L);
/** Morro simétrico de 40 m, θ = 10°: pé a barlavento em −400, topo em −173, pé a sotavento em +54 (antes do deslocamento). */
const morro = (x: number) =>
  x <= -400 ? 0 : x <= -173 ? (40 * (x + 400)) / 227 : x <= 54 ? 40 - (40 * (x + 173)) / 227 : 0;

describe("S1 sugerido × 5.2 (nunca abaixo da norma)", () => {
  const casos: {
    nome: string;
    f: (x: number) => number;
    H: number;
    theta: number;
    AB: number;
    sotavento: number;
    x: number;
    zs: number[];
  }[] = [
    {
      nome: "talude H 40, θ 10°: prédio no platô a 173 m de B (já passou de C)",
      f: talude,
      H: 40,
      theta: 10,
      AB: 227,
      sotavento: 160,
      x: 173,
      zs: [0, 30, 60, 90],
    },
    {
      nome: "talude H 60, θ 17°: prédio no meio da encosta a barlavento",
      f: rampa(-60 / tg(17) / 2, 60 / tg(17), 60),
      H: 60,
      theta: 17,
      AB: 60 / tg(17),
      sotavento: 240,
      x: -60 / tg(17) / 2,
      zs: [0, 30, 60, 90],
    },
    {
      nome: "talude H 40, θ 10°: prédio no meio da encosta a barlavento",
      f: rampa(-113.5, 227, 40),
      H: 40,
      theta: 10,
      AB: 227,
      sotavento: 160,
      x: -113.5,
      zs: [0, 30, 60, 90],
    },
    {
      nome: "morro H 40, θ 10°: prédio 73 m depois de B",
      f: (x) => morro(x - 100),
      H: 40,
      theta: 10,
      AB: 227,
      sotavento: 227,
      x: 73,
      zs: [0, 30, 60, 90],
    },
    {
      nome: "morro H 40, θ 10°: prédio 123 m depois de B",
      f: (x) => morro(x - 50),
      H: 40,
      theta: 10,
      AB: 227,
      sotavento: 227,
      x: 123,
      zs: [0, 30, 60, 90],
    },
    {
      // Pico em quina: a média de 90 m o baixa ~4 m; o topo é refeito pelo encontro das encostas.
      nome: "morro H 40, θ 10°: prédio no meio da encosta a barlavento",
      f: (x) => morro(x - 286.5),
      H: 40,
      theta: 10,
      AB: 227,
      sotavento: 227,
      x: -113.5,
      zs: [0, 30, 60, 90],
    },
  ];
  for (const c of casos) {
    it(c.nome, () => {
      const r = classificarPerfil(perfilDe(c.f));
      for (const z of c.zs) {
        expect(s1NoPonto(r.params, z), `z = ${z}`).toBeGreaterThanOrEqual(s1Norma(c, c.x, z) - 0.005);
      }
    });
  }

  it("prédio a meia encosta: dt é o do topo (não o do prédio), B fica a sotavento e a descrição diz encosta", () => {
    const r = classificarPerfil(perfilDe(rampa(-60 / tg(17) / 2, 60 / tg(17), 60)));
    expect(r.params.tipo).toBe("talude");
    if (r.params.tipo !== "talude") return;
    expect(r.params.dt).toBeCloseTo(60, 0);
    expect(Math.abs(r.params.thetaGraus - 17)).toBeLessThanOrEqual(0.5);
    expect(r.params.distanciaDeB).toBeLessThan(-80);
    expect(r.descricao).toMatch(/na encosta/);
    expect(r.descricao).not.toMatch(/prédio no topo/);
  });

  it("prédio na encosta a sotavento de um morro: dt é a altura do morro", () => {
    const r = classificarPerfil(perfilDe((x) => morro(x - 100)));
    expect(r.params.tipo).toBe("morro");
    if (r.params.tipo !== "morro") return;
    expect(r.params.dt).toBeGreaterThan(35);
    expect(r.params.distanciaDeB).toBeGreaterThan(0);
  });
});
