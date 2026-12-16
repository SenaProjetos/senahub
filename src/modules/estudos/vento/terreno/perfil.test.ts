import { describe, expect, it } from "vitest";
import { s1NoPonto } from "@/modules/ferramentas/calc/vento/s1";
import { svgPerfil } from "@/modules/ferramentas/memoria/diagramas/vento-perfil";
import {
  type AmostraPerfil,
  classificarPerfil,
  DISTANCIAS_PERFIL,
  montarPerfil,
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
