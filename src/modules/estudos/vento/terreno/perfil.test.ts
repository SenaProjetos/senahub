import { describe, expect, it } from "vitest";
import {
  FRASE_ENVOLTORIA,
  type ParametrosS1,
  type ParametrosS1Feicao,
  s1NoPonto,
} from "@/modules/ferramentas/calc/vento/s1";
import { svgPerfil } from "@/modules/ferramentas/memoria/diagramas/vento-perfil";
import {
  type AmostraPerfil,
  AVISO_DEGRAU_FUNDIDO,
  AVISO_ENCOSTA_CURTA,
  AVISO_MAR,
  classificarPerfil,
  DISTANCIAS_PERFIL,
  montarPerfil,
  montarPerfilDoTerreno,
  s1Medio,
  SEM_DADO,
  suavizarPerfil,
} from "./perfil";

/** O perfil como o serviço monta: as cotas lidas nas distâncias de amostragem (30 em 30 m). */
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
/** Escarpa de 20 m com θ = 10° (comprimento ≈ 113 m). */
const L20 = 20 / tg(10);
/** Escarpa de 20 m, θ = 10°, com o topo (B) em `xB`; depois um platô que sobe `subida` m em 990 m. */
const escarpa = (xB: number, subida: number) => (x: number) =>
  x <= xB - L20 ? 0 : x <= xB ? (20 * (x - xB + L20)) / L20 : 20 + (subida * (x - xB)) / 990;
/** Rampa suave de 30 m em ~1,9 km (0,9°) a barlavento e, no fim dela, a escarpa de 20 m (θ = 10°) até o prédio. */
const aproximacaoSuave = (x: number) =>
  x <= -2000 ? 0 : x <= -L20 ? (30 * (x + 2000)) / (2000 - L20) : x <= 0 ? 30 + (20 * (x + L20)) / L20 : 50;
/** Talude H 40, θ = 10°, com B em `xB` e depois um platô que sobe com `graus` de inclinação até o fim do perfil. */
const taludeComPlato = (xB: number, graus: number) => (x: number) =>
  x <= xB - 40 / tg(10) ? 0 : x <= xB ? 40 + (x - xB) * tg(10) : 40 + (x - xB) * tg(graus);
/** Pico agudo de 13 m, θ = 15° dos dois lados, com o topo em −15: as amostras de 30 m caem 15 m de cada lado (≈ 9 m). */
const picoAgudo = (x: number) => Math.max(0, 13 - Math.abs(x + 15) * tg(15));
/** Cuesta: encosta a barlavento com θ até a crista em `c` (quina), face de 45° a sotavento até o pé. */
const cuesta = (c: number, theta: number, H: number) => (x: number) => {
  const L = H / tg(theta);
  return x <= c - L ? 0 : x <= c ? (H * (x - (c - L))) / L : x <= c + H ? H - (x - c) : 0;
};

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
      // Pico em quina: a média de 90 m o baixaria ~4 m; o topo sai das amostras lidas, no encontro das encostas.
      nome: "morro H 40, θ 10°: prédio no meio da encosta a barlavento",
      f: (x) => morro(x - 286.5),
      H: 40,
      theta: 10,
      AB: 227,
      sotavento: 227,
      x: -113.5,
      zs: [0, 30, 60, 90],
    },
    {
      nome: "escarpa H 20, θ 10°, prédio no topo; platô que sobe 10 m em 990 m (0,6°)",
      f: escarpa(0, 10),
      H: 20,
      theta: 10,
      AB: L20,
      sotavento: 80,
      x: 0,
      zs: [0, 30, 60, 90],
    },
    {
      nome: "escarpa H 20, θ 10°, prédio no topo; platô que sobe 30 m em 990 m (1,7°)",
      f: escarpa(0, 30),
      H: 20,
      theta: 10,
      AB: L20,
      sotavento: 80,
      x: 0,
      zs: [0, 30, 60, 90],
    },
    {
      nome: "escarpa H 20, θ 10°, prédio 50 m depois de B no platô de 1,7°",
      f: escarpa(-50, 30),
      H: 20,
      theta: 10,
      AB: L20,
      sotavento: 80,
      x: 50,
      zs: [0, 30, 60, 90],
    },
    {
      nome: "aproximação suave (30 m em 1,9 km) e escarpa H 20, θ 10°: prédio no topo",
      f: aproximacaoSuave,
      H: 20,
      theta: 10,
      AB: L20,
      sotavento: 80,
      x: 0,
      zs: [0, 30, 60, 90],
    },
    // Prédio no platô que sobe devagar além da escarpa (Rodada 3): B fora da grade, prédio a 107 e 137 m dele.
    ...[1, 2].flatMap((graus) =>
      [107, 137].map((depois) => ({
        nome: `talude H 40, θ 10°, platô de ${graus}° depois de B: prédio a ${depois} m de B`,
        f: taludeComPlato(-depois, graus),
        H: 40,
        theta: 10,
        AB: 40 / tg(10),
        sotavento: 160,
        x: depois,
        zs: [0, 30, 60, 90],
      })),
    ),
    {
      nome: "pico agudo de 13 m (θ 15°) com as amostras 15 m ao lado do topo: prédio 15 m depois de B",
      f: picoAgudo,
      H: 13,
      theta: 15,
      AB: 13 / tg(15),
      sotavento: 13 / tg(15),
      x: 15,
      zs: [0, 30, 60, 90],
    },
    // Cuestas (face de 45° a sotavento) em quatro posições do prédio na encosta a barlavento.
    ...([
      [8, 70],
      [6.5, 40],
      [10, 40],
    ] as const).flatMap(([theta, H]) =>
      [0.8, 0.5, 0.2, 0.05].map((antes) => ({
        nome: `cuesta H ${H}, θ ${theta}°, face de 45°: prédio a ${antes}·AB antes da crista`,
        f: cuesta(antes * (H / tg(theta)), theta, H),
        H,
        theta,
        AB: H / tg(theta),
        sotavento: H,
        x: -antes * (H / tg(theta)),
        zs: [0, 30, 60, 90],
      })),
    ),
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

  it("platô em leve subida depois da escarpa não entra na encosta: dt e θ são os da escarpa", () => {
    for (const subida of [10, 30]) {
      const r = classificarPerfil(perfilDe(escarpa(0, subida)));
      expect(r.params.tipo).toBe("talude");
      if (r.params.tipo !== "talude") return;
      expect(r.params.dt).toBeCloseTo(20, 0);
      expect(Math.abs(r.params.thetaGraus - 10)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(r.params.distanciaDeB)).toBeLessThan(1);
      expect(r.descricao).toMatch(/prédio no topo/);
    }
  });

  it("prédio longe de B num platô que sobe 1° ou 2°: a crista é o fim da escarpa, não o prédio", () => {
    for (const graus of [1, 2]) {
      for (const depois of [107, 137]) {
        const r = classificarPerfil(perfilDe(taludeComPlato(-depois, graus)));
        expect(r.params.tipo).toBe("talude");
        if (r.params.tipo !== "talude") return;
        expect(r.params.dt).toBeCloseTo(40, 0);
        expect(Math.abs(r.params.thetaGraus - 10)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(r.params.distanciaDeB - depois)).toBeLessThanOrEqual(2);
      }
    }
  });

  it("pico agudo de 13 m lido abaixo de 10 m: o limiar vale para o dt refeito, não sai plano", () => {
    const r = classificarPerfil(perfilDe(picoAgudo));
    expect(r.params.tipo).toBe("morro");
    if (r.params.tipo !== "morro") return;
    expect(r.params.dt).toBeGreaterThanOrEqual(13);
  });

  it("encosta curta (AB < 100 m) leva o aviso de conferir θ e B; encosta longa não", () => {
    expect(classificarPerfil(perfilDe(picoAgudo)).descricao).toContain(AVISO_ENCOSTA_CURTA);
    expect(classificarPerfil(perfilDe(talude)).descricao).not.toContain(AVISO_ENCOSTA_CURTA);
  });

  it("aproximação suave a barlavento não entra no desnível: a base é o pé da escarpa", () => {
    const r = classificarPerfil(perfilDe(aproximacaoSuave));
    expect(r.params.tipo).toBe("talude");
    if (r.params.tipo !== "talude") return;
    expect(r.params.dt).toBeGreaterThanOrEqual(19.5);
    expect(r.params.dt).toBeLessThanOrEqual(22);
    expect(Math.abs(r.params.thetaGraus - 10)).toBeLessThanOrEqual(0.5);
  });

  it("cuesta: a face íngreme a sotavento não baixa o topo (dt ≥ H)", () => {
    const r = classificarPerfil(perfilDe(cuesta(0.2 * (40 / tg(10)), 10, 40)));
    expect(r.params.tipo).toBe("morro");
    if (r.params.tipo !== "morro") return;
    expect(r.params.dt).toBeGreaterThanOrEqual(40);
    expect(Math.abs(r.params.thetaGraus - 10)).toBeLessThanOrEqual(0.5);
    expect(r.params.distanciaDeB).toBeLessThan(0);
  });

  it("prédio na encosta a sotavento de um morro: dt é a altura do morro", () => {
    const r = classificarPerfil(perfilDe((x) => morro(x - 100)));
    expect(r.params.tipo).toBe("morro");
    if (r.params.tipo !== "morro") return;
    expect(r.params.dt).toBeGreaterThan(35);
    expect(r.params.distanciaDeB).toBeGreaterThan(0);
  });
});

/** Perfil por pontos (distância, cota), linear entre eles e constante fora deles. */
const poligonal =
  (pts: readonly (readonly [number, number])[]) =>
  (x: number): number => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return pts[pts.length - 1][1];
  };

/** S1 em B pela 5.2 em toda a faixa de θ (interpolação linear em 3–6° e 17–45°), à parte do motor. */
function s1EmBNorma(theta: number, z: number, dt: number): number {
  const formula = (t: number) => Math.max(1, 1 + (2.5 - z / dt) * (t >= 45 ? 0.31 : tg(t - 3)));
  if (theta <= 3) return 1;
  if (theta < 6) return 1 + ((theta - 3) / 3) * (formula(6) - 1);
  if (theta <= 17) return formula(theta);
  if (theta < 45) return formula(17) + ((theta - 17) / 28) * (formula(45) - formula(17));
  return formula(45);
}
/** S1 de um talude (C a 4·dt) no prédio pela 5.2, `x` = prédio − B. */
const s1TaludeNorma = (H: number, theta: number, x: number, z: number) => {
  const fator = x <= 0 ? Math.max(0, 1 + x / (H / tg(theta))) : Math.max(0, 1 - x / (4 * H));
  return 1 + (s1EmBNorma(theta, z, H) - 1) * fator;
};
/** Média de `f(z)` de z = 0 até `ate`, de 5 em 5 m. */
function mediaPorZ(f: (z: number) => number, ate: number): number {
  let soma = 0;
  let n = 0;
  for (let z = 0; z <= ate; z += 5) {
    soma += f(z);
    n += 1;
  }
  return soma / n;
}

/** Alturas (m) em que a envoltória é conferida: de 0 a 90 m, de 5 em 5 m. */
const ZS = Array.from({ length: 19 }, (_, i) => 5 * i);

/** As elevações da sugestão: as da envoltória, a única, ou nenhuma (plano). */
function feicoesDe(p: ParametrosS1): ParametrosS1Feicao[] {
  if (p.tipo === "envoltoria") return p.feicoes;
  if (p.tipo === "talude" || p.tipo === "morro") return [p];
  return [];
}

/** Uma elevação verdadeira do perfil de prova: S1 no prédio pela 5.2 e se é encosta curta (AB < 100 m). */
type Elevacao = { nome: string; norma: (z: number) => number; curta: boolean };
const taludeDeProva = (nome: string, H: number, theta: number, xB: number): Elevacao => ({
  nome,
  norma: (z) => s1TaludeNorma(H, theta, -xB, z),
  curta: H / tg(theta) < 100,
});

/**
 * Em cada z de 0 a 90 m, S1 sugerido ≥ o maior entre as elevações pela 5.2 − 0,005. Exceção conhecida: na altura em que
 * governa uma encosta curta (AB < 100 m), o S1 sugerido só precisa alcançar as elevações longas, e a descrição tem de levar
 * o aviso de encosta curta.
 */
function falhasDaEnvoltoria(perfil: AmostraPerfil[], elevacoes: readonly Elevacao[]): string[] {
  const r = classificarPerfil(perfil);
  const falhas: string[] = [];
  for (const z of ZS) {
    const valores = elevacoes.map((e) => e.norma(z));
    const governa = Math.max(...valores);
    const longas = elevacoes.filter((e) => !e.curta).map((e) => e.norma(z));
    const v = s1NoPonto(r.params, z);
    if (v >= governa - 0.005) continue;
    const curtaGoverna = elevacoes.some((e, i) => e.curta && valores[i] === governa);
    if (curtaGoverna && r.descricao.includes(AVISO_ENCOSTA_CURTA) && v >= Math.max(1, ...longas) - 0.005) continue;
    falhas.push(`z ${z}: ${v.toFixed(4)} × ${governa.toFixed(4)} — ${r.descricao}`);
  }
  return falhas;
}

describe("terreno em degraus: a envoltória das elevações que alcançam o prédio (Rulings 28 a 30)", () => {
  /** Topo do degrau 7 m antes do prédio (fora da grade de 30 m). */
  const XB_DEGRAU = -7;

  /**
   * Talude H 60, θ 10°; terraço de `terraco` m na cota 60; degrau de `hDegrau` m com θ 20° e o topo 7 m antes do prédio;
   * platô depois. Devolve o perfil e a posição de B do talude grande.
   */
  function degraus(terraco: number, hDegrau: number) {
    const peDegrau = XB_DEGRAU - hDegrau / tg(20);
    const xB = peDegrau - terraco;
    const xA = xB - 60 / tg(10);
    const f = poligonal([
      [-3100, 0],
      [xA, 0],
      [xB, 60],
      [peDegrau, 60],
      [XB_DEGRAU, 60 + hDegrau],
      [1100, 60 + hDegrau],
    ]);
    return { f, xB };
  }

  it("talude H 60 (B a ~135 m), terraço de 100 m e degrau de 10 m: envoltória das duas, o talude primeiro", () => {
    const { f, xB } = degraus(100, 10);
    const r = classificarPerfil(perfilDe(f));
    expect(r.params.tipo).toBe("envoltoria");
    const [primeira, segunda] = feicoesDe(r.params);
    expect(primeira.dt).toBeCloseTo(60, 0);
    expect(segunda.dt).toBeGreaterThan(9);
    expect(segunda.dt).toBeLessThan(12);
    const elevacoes = [taludeDeProva("talude", 60, 10, xB), taludeDeProva("degrau", 10, 20, XB_DEGRAU)];
    expect(falhasDaEnvoltoria(perfilDe(f), elevacoes)).toEqual([]);
    // A descrição nomeia as duas e a regra da envoltória; o degrau (AB < 100 m) leva o aviso de encosta curta.
    expect(r.descricao).toContain(FRASE_ENVOLTORIA);
    expect(r.descricao).toMatch(/dt = 60,0 m/);
    expect(r.descricao).toMatch(/dt = (9|10|11),\d m/);
    expect(r.descricao).toContain(AVISO_ENCOSTA_CURTA);
  });

  it("terraço de 140 m (talude a ~175 m, perto da borda da zona): o degrau de 10 m tem S1 médio maior e vem primeiro", () => {
    const { f, xB } = degraus(140, 10);
    const r = classificarPerfil(perfilDe(f));
    expect(r.params.tipo).toBe("envoltoria");
    const [primeira, segunda] = feicoesDe(r.params);
    expect(primeira.dt).toBeLessThan(12);
    expect(segunda.dt).toBeCloseTo(60, 0);
    // Pela própria 5.2, o degrau tem o S1 médio maior de 0 a 90 m que o talude a 175 m.
    const grande = mediaPorZ((z) => s1TaludeNorma(60, 10, -xB, z), 90);
    const degrau = mediaPorZ((z) => s1TaludeNorma(10, 20, -XB_DEGRAU, z), 90);
    expect(degrau).toBeGreaterThan(grande);
    const elevacoes = [taludeDeProva("talude", 60, 10, xB), taludeDeProva("degrau", 10, 20, XB_DEGRAU)];
    expect(falhasDaEnvoltoria(perfilDe(f), elevacoes)).toEqual([]);
  });

  it("degrau abaixo de 10 m perto do prédio (plano sozinho) não esconde o talude grande a barlavento", () => {
    const { f, xB } = degraus(120, 6);
    const r = classificarPerfil(perfilDe(f));
    expect(r.params.tipo).toBe("talude");
    if (r.params.tipo !== "talude") return;
    expect(r.params.dt).toBeCloseTo(60, 0);
    expect(falhasDaEnvoltoria(perfilDe(f), [taludeDeProva("talude", 60, 10, xB)])).toEqual([]);
    // O degrau de 6 m não é elevação (dt < 10 m): sem envoltória.
    expect(r.descricao).not.toContain(FRASE_ENVOLTORIA);
  });

  it("inverso: escarpa grande no prédio e talude menor longe → envoltória, a escarpa primeiro", () => {
    // Talude H 55, θ 10°; terraço de 100 m; escarpa de 80 m a 45° com o topo 7 m antes do prédio.
    // B do talude a 187 m do prédio, C a 4·55 = 220 m dele: a zona do talude também alcança o prédio.
    const peEscarpa = XB_DEGRAU - 80;
    const xB = peEscarpa - 100;
    const f = poligonal([
      [-3100, 0],
      [xB - 55 / tg(10), 0],
      [xB, 55],
      [peEscarpa, 55],
      [XB_DEGRAU, 135],
      [1100, 135],
    ]);
    const r = classificarPerfil(perfilDe(f));
    expect(r.params.tipo).toBe("envoltoria");
    const [primeira, segunda] = feicoesDe(r.params);
    expect(primeira.dt).toBeGreaterThan(75);
    expect(primeira.distanciaDeB).toBeLessThan(30);
    expect(segunda.dt).toBeGreaterThan(50);
    expect(segunda.dt).toBeLessThan(60);
    const elevacoes = [taludeDeProva("talude", 55, 10, xB), taludeDeProva("escarpa", 80, 45, XB_DEGRAU)];
    expect(falhasDaEnvoltoria(perfilDe(f), elevacoes)).toEqual([]);
  });

  it("talude grande cuja zona (C = B + 4·dt) não alcança o prédio fica fora", () => {
    // Talude H 20 (C a 80 m de B), terraço de 150 m, degrau de 30 m: B do talude a ~240 m do prédio.
    const peDegrau = XB_DEGRAU - 30 / tg(20);
    const xB = peDegrau - 150;
    const f = poligonal([
      [-3100, 0],
      [xB - 20 / tg(10), 0],
      [xB, 20],
      [peDegrau, 20],
      [XB_DEGRAU, 50],
      [1100, 50],
    ]);
    const r = classificarPerfil(perfilDe(f));
    expect(r.params.tipo).toBe("talude");
    if (r.params.tipo !== "talude") return;
    expect(r.params.dt).toBeGreaterThan(25);
    expect(r.params.dt).toBeLessThan(35);
    expect(r.descricao).not.toContain(FRASE_ENVOLTORIA);
  });

  it("morro grande cujo pé a sotavento fica antes do prédio não entra (mesmo com B + 4·dt depois dele)", () => {
    // Morro H 80, θ 12°, pico a 300 m do prédio, face de 30° até a cota 10 (pé a ~179 m); degrau de 12 m no prédio.
    const pico = -300;
    const peDegrau = XB_DEGRAU - 12 / tg(20);
    const f = poligonal([
      [-3100, 0],
      [pico - 80 / tg(12), 0],
      [pico, 80],
      [pico + 70 / tg(30), 10],
      [peDegrau, 10],
      [XB_DEGRAU, 22],
      [1100, 22],
    ]);
    const r = classificarPerfil(perfilDe(f));
    expect(r.params.tipo).toBe("talude");
    if (r.params.tipo !== "talude") return;
    expect(r.params.dt).toBeLessThan(15);
    expect(r.descricao).not.toContain(FRASE_ENVOLTORIA);
  });
});

describe("envoltória por altura (Ruling 30)", () => {
  /** Talude H, θ com B a `dist` m do prédio; terraço; degrau de `h` m com θ2 e o topo 7 m antes do prédio. */
  function doisDegraus(H: number, theta: number, dist: number, h: number, theta2: number) {
    const peDegrau = -7 - h / tg(theta2);
    return perfilDe(
      poligonal([
        [-3100, 0],
        [-dist - H / tg(theta), 0],
        [-dist, H],
        [peDegrau, H],
        [-7, H + h],
        [1100, H + h],
      ]),
    );
  }

  for (const dist of [200, 225, 235]) {
    it(`talude H 60 na borda da zona (B a ${dist} m, C a 240 m) e degrau de 20 m no prédio: as duas na envoltória`, () => {
      const p = doisDegraus(60, 10, dist, 20, 20);
      const r = classificarPerfil(p);
      expect(r.params.tipo).toBe("envoltoria");
      const dts = feicoesDe(r.params).map((f) => f.dt);
      expect(dts[0]).toBeCloseTo(20, 0);
      expect(dts[1]).toBeCloseTo(60, 0);
      const elevacoes = [taludeDeProva("talude", 60, 10, -dist), taludeDeProva("degrau", 20, 20, -7)];
      expect(falhasDaEnvoltoria(p, elevacoes)).toEqual([]);
      // O degrau é lido bem o bastante para valer sem a exceção no chão e em z 30.
      for (const z of [0, 30]) {
        expect(s1NoPonto(r.params, z), `z = ${z}`).toBeGreaterThanOrEqual(s1TaludeNorma(20, 20, 7, z) - 0.005);
      }
    });

    it(`idem com degrau de 30 m a 35° (B do talude a ${dist} m): o degrau entra lido como se estivesse sozinho`, () => {
      const r = classificarPerfil(doisDegraus(60, 10, dist, 30, 35));
      // Sozinho = o mesmo degrau com o talude grande fora da zona (B a 400 m).
      const sozinho = classificarPerfil(doisDegraus(60, 10, 400, 30, 35));
      expect(feicoesDe(r.params)).toContainEqual(sozinho.params);
      expect(feicoesDe(r.params).map((f) => f.dt)).toContainEqual(expect.closeTo(60, 0));
      // Encosta curta (AB ≈ 43 m, com aviso): θ sai de duas amostras de 30 m e fica abaixo dos 35° (exceção conhecida).
      expect(r.descricao).toContain(AVISO_ENCOSTA_CURTA);
      for (const z of [0, 30]) {
        expect(s1NoPonto(r.params, z), `z = ${z}`).toBeGreaterThanOrEqual(s1TaludeNorma(30, 35, 7, z) - 0.03);
      }
    });
  }

  for (const [h, theta2, de] of [
    [10, 20, 130],
    [12, 20, 200],
    [20, 20, 200],
    [30, 35, 200],
  ] as const) {
    it(`continuidade: talude H 60 de B a ${de}–260 m e degrau de ${h} m (θ ${theta2}°), sem salto em C (passo de 5 m)`, () => {
      let anterior: number | null = null;
      for (let dist = de; dist <= 260; dist += 5) {
        const m = s1Medio(classificarPerfil(doisDegraus(60, 10, dist, h, theta2)).params, 90);
        if (anterior !== null) expect(Math.abs(anterior - m), `B a ${dist} m`).toBeLessThanOrEqual(0.02);
        anterior = m;
      }
    });
  }

  it("alturaRef só ordena: prédio de 20 m põe o degrau primeiro, torre de 90 m o talude; o S1 por z é o mesmo", () => {
    // Talude H 100, θ 15° com B a 150 m; terraço de ~117 m; degrau de 12 m a 25° no prédio.
    const p = doisDegraus(100, 15, 150, 12, 25);
    const baixo = classificarPerfil(p, 20);
    const torre = classificarPerfil(p, 90);
    expect(feicoesDe(baixo.params).map((f) => Math.round(f.dt))).toEqual([12, 100]);
    expect(feicoesDe(torre.params).map((f) => Math.round(f.dt))).toEqual([100, 12]);
    for (const z of ZS) expect(s1NoPonto(baixo.params, z)).toBe(s1NoPonto(torre.params, z));
    // Pela 5.2, a mesma ordem: até 20 m o degrau tem média maior; até 90 m, o talude.
    const grande = (z: number) => s1TaludeNorma(100, 15, 150, z);
    const degrau = (z: number) => s1TaludeNorma(12, 25, 7, z);
    expect(mediaPorZ(degrau, 20)).toBeGreaterThan(mediaPorZ(grande, 20));
    expect(mediaPorZ(grande, 90)).toBeGreaterThan(mediaPorZ(degrau, 90));
    // Sem alturaRef, ou com uma que não serve (NaN, infinita, zero, negativa), vale 90 m.
    expect(classificarPerfil(p)).toEqual(torre);
    for (const ruim of [Number.NaN, Infinity, 0, -5]) expect(classificarPerfil(p, ruim)).toEqual(torre);
  });

  describe("casos das sondagens da revisão (probe-dois): em cada z, o maior entre as elevações", () => {
    /** Fora da grade de 30 m. */
    const off = 7;
    const casos: { nome: string; pts: [number, number][]; elevacoes: Elevacao[] }[] = [];
    {
      const L1 = 60 / tg(10);
      const xB1 = -150 - off;
      const L2 = 10 / tg(20);
      const xB2 = -13 - off;
      casos.push({
        nome: "talude H 60 θ 10° (B 157 m antes) + degrau de 10 m θ 20° (B 20 m antes)",
        pts: [[-3100, 0], [xB1 - L1, 0], [xB1, 60], [xB2 - L2, 60], [xB2, 70], [1100, 70]],
        elevacoes: [taludeDeProva("talude", 60, 10, xB1), taludeDeProva("degrau", 10, 20, xB2)],
      });
    }
    {
      const L1 = 60 / tg(10);
      const xB1 = -100 - off;
      const L2 = 15 / tg(30);
      const xB2 = -off;
      casos.push({
        nome: "talude H 60 θ 10° (B 107 m antes) + degrau de 15 m θ 30° no prédio",
        pts: [[-3100, 0], [xB1 - L1, 0], [xB1, 60], [xB2 - L2, 60], [xB2, 75], [1100, 75]],
        elevacoes: [taludeDeProva("talude", 60, 10, xB1), taludeDeProva("degrau", 15, 30, xB2)],
      });
    }
    for (const patamar of [30, 100]) {
      const L1 = 50 / tg(8);
      const L2 = 12 / tg(25);
      const xB2 = -off;
      const xTopo = xB2 - L2 - patamar;
      casos.push({
        nome: `encosta 8° H 50, patamar de ${patamar} m, degrau de 12 m θ 25° no prédio`,
        pts: [[-3100, 0], [xTopo - L1, 0], [xTopo, 50], [xB2 - L2, 50], [xB2, 62], [1100, 62]],
        elevacoes: [taludeDeProva("encosta", 50, 8, xTopo), taludeDeProva("degrau", 12, 25, xB2)],
      });
    }
    for (const [pico, patamar] of [
      [-600, 20],
      [-250, 40],
    ] as const) {
      const Lw = 80 / tg(12);
      const xP = pico - off;
      const L2 = 12 / tg(20);
      const xB2 = -off;
      const xBaixo = xP + (80 - patamar) / tg(12);
      casos.push({
        nome: `morro H 80 θ 12° (pico ${-xP} m antes) desce a patamar de ${patamar} m, degrau de 12 m θ 20° no prédio`,
        pts: [[-3100, 0], [xP - Lw, 0], [xP, 80], [xBaixo, patamar], [xB2 - L2, patamar], [xB2, patamar + 12], [1100, patamar + 12]],
        // Referência da sondagem: o morro a barlavento com o trecho de sotavento do talude (4·dt).
        elevacoes: [taludeDeProva("morro", 80, 12, xP), taludeDeProva("degrau", 12, 20, xB2)],
      });
    }
    for (const c of casos) {
      it(c.nome, () => {
        expect(falhasDaEnvoltoria(perfilDe(poligonal(c.pts)), c.elevacoes)).toEqual([]);
      });
    }
  });

  it("talude H 60 na borda da zona e degrau no prédio (probe-r4-borda): em cada z, o maior entre as elevações", () => {
    const falhas: string[] = [];
    for (const h of [12, 20, 30]) {
      for (const theta2 of [20, 35]) {
        for (const dist of [200, 225, 235, 245, 260]) {
          const elevacoes = [taludeDeProva("talude", 60, 10, -dist), taludeDeProva("degrau", h, theta2, -7)];
          for (const f of falhasDaEnvoltoria(doisDegraus(60, 10, dist, h, theta2), elevacoes)) {
            falhas.push(`degrau ${h} m θ2 ${theta2}° B a ${dist} m, ${f}`);
          }
        }
      }
    }
    expect(falhas).toEqual([]);
  });

  describe("terraço curto que a leitura de 90 m atravessa: o degrau junto ao prédio entra na envoltória", () => {
    /** Talude H, θ com B a `dist`; terraço de `terraco` m; degrau de `h` m a θ2 com o topo `depois` m antes do prédio. */
    function terracoCurto(H: number, theta: number, terraco: number, h: number, theta2: number, depois: number) {
      const L2 = h / tg(theta2);
      const pe2 = -depois - L2;
      const xB = pe2 - terraco;
      const pts: [number, number][] = [[-3100, 0], [xB - H / tg(theta), 0], [xB, H], [pe2, H], [-depois, H + h], [1100, H + h]];
      return {
        perfil: perfilDe(poligonal(pts)),
        elevacoes: [taludeDeProva("talude", H, theta, xB), taludeDeProva("degrau", h, theta2, -depois)],
      };
    }

    it("talude H 58 θ 9,5°, terraço de 92 m, degrau de 29,7 m a 14,4° (AB 116 m): em cada z, o maior das duas", () => {
      const { perfil, elevacoes } = terracoCurto(58, 9.5, 92, 29.7, 14.4, 2.1);
      const r = classificarPerfil(perfil);
      const degrau = feicoesDe(r.params).find((f) => f.dt < 35);
      expect(degrau, r.descricao).toBeDefined();
      expect(degrau!.dt).toBeGreaterThan(28);
      expect(Math.abs(degrau!.thetaGraus - 14.4)).toBeLessThan(1.5);
      expect(r.descricao).toContain(AVISO_DEGRAU_FUNDIDO);
      expect(falhasDaEnvoltoria(perfil, elevacoes)).toEqual([]);
    });

    it("talude H 30 θ 7,5°, terraço de 65 m, degrau íngreme de 11,3 m a 34,5°: o degrau aparece, com o aviso de encosta curta", () => {
      const { perfil, elevacoes } = terracoCurto(30, 7.5, 65, 11.3, 34.5, 0.6);
      const r = classificarPerfil(perfil);
      const degrau = feicoesDe(r.params).find((f) => f.dt < 15);
      expect(degrau, r.descricao).toBeDefined();
      expect(r.descricao).toContain(AVISO_DEGRAU_FUNDIDO);
      expect(r.descricao).toContain(AVISO_ENCOSTA_CURTA);
      expect(falhasDaEnvoltoria(perfil, elevacoes)).toEqual([]);
    });

    it("terraço de 35 m entre amostras (nenhum trecho de 30 m inteiro nele): o degrau de 12,8 m a 22° ainda aparece", () => {
      const { perfil, elevacoes } = terracoCurto(54, 7.2, 35, 12.8, 22, 8);
      const r = classificarPerfil(perfil);
      expect(feicoesDe(r.params).find((f) => f.dt < 20), r.descricao).toBeDefined();
      expect(r.descricao).toContain(AVISO_DEGRAU_FUNDIDO);
      expect(falhasDaEnvoltoria(perfil, elevacoes)).toEqual([]);
    });

    it("talude de trás suave (5–9°), terraço de 30–45 m, degrau curto íngreme: em cada z a norma, ou o aviso de encosta curta", () => {
      const falhas: string[] = [];
      for (const H of [35, 45, 60])
        for (const theta of [5, 6, 7, 8, 9])
          for (const terraco of [30, 35, 40, 45])
            for (const h of [11, 12.5, 14])
              for (const theta2 of [18, 24, 30])
                for (const depois of [0, 8, 16]) {
                  const { perfil, elevacoes } = terracoCurto(H, theta, terraco, h, theta2, depois);
                  const r = classificarPerfil(perfil);
                  if (r.descricao.includes(AVISO_ENCOSTA_CURTA)) continue;
                  const pior = Math.min(
                    ...ZS.map((z) => s1NoPonto(r.params, z) - Math.max(...elevacoes.map((e) => e.norma(z)))),
                  );
                  if (pior < -0.005)
                    falhas.push(`H ${H} θ ${theta} terraço ${terraco} h ${h} θ2 ${theta2} depois ${depois}: ${pior.toFixed(3)}`);
                }
      expect(falhas).toEqual([]);
    });

    it("patamar só inferido entre amostras (nenhum trecho de 30 m abaixo de 3°): a descrição diz que foi inferido", () => {
      const { perfil } = terracoCurto(54, 7.2, 35, 12.8, 22, 8);
      const r = classificarPerfil(perfil);
      expect(r.descricao).toContain(AVISO_DEGRAU_FUNDIDO);
      expect(r.descricao).toContain("patamar inferido entre amostras");
      expect(r.descricao).not.toContain("separado dela por um patamar");
    });
  });

  describe("encosta côncava lisa, sem patamar: nenhum degrau fundido", () => {
    /** Cota = H·t^k de A (t = 0) a B (t = 1, `off` m antes do prédio): a inclinação só diminui a barlavento. */
    function concava(H: number, k: number, L: number, off: number) {
      const xB = -off;
      const xA = xB - L;
      return perfilDe((x) => (x <= xA ? 0 : x >= xB ? H : H * Math.pow((x - xA) / L, k)));
    }

    it("H de 20 a 80, k de 1,2 a 3, A–B de 200 a 800 m: a encosta inteira, sem envoltória nem aviso de patamar", () => {
      const falhas: string[] = [];
      for (const H of [20, 35, 50, 65, 80])
        for (const k of [1.2, 1.5, 2, 2.5, 3])
          for (const L of [200, 350, 500, 800])
            for (const off of [0, 10, 25]) {
              const r = classificarPerfil(concava(H, k, L, off));
              if (r.descricao.includes(AVISO_DEGRAU_FUNDIDO) || r.params.tipo === "envoltoria")
                falhas.push(`H ${H} k ${k} L ${L} off ${off}: ${r.descricao}`);
            }
      expect(falhas).toEqual([]);
    });

    it("o S1 sugerido é o de antes da envoltória (valores fixos da leitura anterior)", () => {
      const casos: [number, number, number, number, ParametrosS1][] = [
        [35, 3, 350, 0, { tipo: "talude", dt: 33.9134693877551, thetaGraus: 10.4164504268582, distanciaAB: 184.48162986918084, distanciaDeB: -22.174764736439776 }],
        [50, 2, 350, 0, { tipo: "talude", dt: 49.83673469387755, thetaGraus: 11.063736522993487, distanciaAB: 254.87372618520158, distanciaDeB: -24.885842684437513 }],
        [80, 1.2, 800, 10, { tipo: "talude", dt: 80, thetaGraus: 6.03783120066913, distanciaAB: 756.3448726026513, distanciaDeB: -17.16681719070607 }],
      ];
      for (const [H, k, L, off, antes] of casos) {
        const r = classificarPerfil(concava(H, k, L, off));
        for (const z of ZS) expect(s1NoPonto(r.params, z), `H ${H} k ${k} z ${z}`).toBeCloseTo(s1NoPonto(antes, z), 9);
      }
    });
  });
});
