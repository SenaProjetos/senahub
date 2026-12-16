import { describe, expect, it } from "vitest";
import { ISOPLETAS, v0NoPonto } from "./isopletas";

const v0 = (lat: number, lon: number) => v0NoPonto(lat, lon).v0;

describe("isopletas digitalizadas (Figura 1)", () => {
  it("têm os níveis de 30 a 50, de 5 em 5", () => {
    const niveis = [...new Set(ISOPLETAS.map((c) => c.valor))].sort((a, b) => a - b);
    expect(niveis).toEqual([30, 35, 40, 45, 50]);
  });

  it("toda curva tem ao menos 8 pontos, dentro do retângulo do mapa", () => {
    for (const curva of ISOPLETAS) {
      expect(curva.pontos.length).toBeGreaterThanOrEqual(8);
      for (const [lat, lon] of curva.pontos) {
        expect(lat).toBeGreaterThan(-36);
        expect(lat).toBeLessThan(9);
        expect(lon).toBeGreaterThan(-76);
        expect(lon).toBeLessThan(-32);
      }
    }
  });

  it("um ponto sobre a curva devolve o próprio nível", () => {
    for (const curva of ISOPLETAS) {
      const [lat, lon] = curva.pontos[Math.floor(curva.pontos.length / 2)];
      expect(Math.abs(v0(lat, lon) - curva.valor)).toBeLessThanOrEqual(0.05);
    }
  });
});

describe("v0NoPonto", () => {
  it("Recife e Salvador → 30 (área hachurada)", () => {
    expect(Math.abs(v0(-8.05, -34.9) - 30)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(v0(-12.97, -38.5) - 30)).toBeLessThanOrEqual(0.5);
  });

  it("Manaus → 30 a 31,5: fora da hachura, a ≈ 1° da isopleta de 30 e ≈ 4° da de 35", () => {
    // No desenho a estação 25 fica no lado branco, entre a isopleta de 30 (a leste) e a de 35 (Roraima);
    // a interpolação pela distância dá ≈ 30,9, não 30 exatos.
    const r = v0(-3.1, -60.02);
    expect(r).toBeGreaterThanOrEqual(30);
    expect(r).toBeLessThanOrEqual(31.5);
  });

  it("Brasília entre 33 e 37", () => {
    const r = v0(-15.79, -47.88);
    expect(r).toBeGreaterThanOrEqual(33);
    expect(r).toBeLessThanOrEqual(37);
  });

  it("Porto Alegre entre 45 e 50", () => {
    const r = v0(-30.03, -51.23);
    expect(r).toBeGreaterThanOrEqual(45);
    expect(r).toBeLessThanOrEqual(50);
  });

  it("São Paulo entre 38 e 45", () => {
    const r = v0(-23.55, -46.63);
    expect(r).toBeGreaterThanOrEqual(38);
    expect(r).toBeLessThanOrEqual(45);
  });

  it("dentro do gancho da isopleta de 45 (RS/SC) fica entre 40 e 45, aberto para a de 40", () => {
    for (const [lat, lon] of [
      [-29.17, -51.18], // Caxias do Sul
      [-28.51, -50.93], // Vacaria
      [-27.3, -50.64], // perto de Curitibanos
      [-29.69, -53.81], // Santa Maria
    ]) {
      const r = v0(lat, lon);
      expect(r).toBeGreaterThan(40);
      expect(r).toBeLessThan(45);
    }
  });

  it("sem salto no perfil da latitude −27,3 (de −52 a −49)", () => {
    let anterior = v0(-27.3, -52);
    let maiorSalto = 0;
    for (let lon = -52 + 0.0025; lon <= -49; lon += 0.0025) {
      const atual = v0(-27.3, lon);
      maiorSalto = Math.max(maiorSalto, Math.abs(atual - anterior));
      anterior = atual;
    }
    expect(maiorSalto).toBeLessThanOrEqual(0.1);
  });

  it("sem salto na reta que passa exatamente por um vértice da isopleta de 35 (lon −47,25)", () => {
    let anterior = v0(-20.4, -47.25);
    let maiorSalto = 0;
    for (let lat = -20.4 + 0.0025; lat <= -18; lat += 0.0025) {
      const atual = v0(lat, -47.25);
      maiorSalto = Math.max(maiorSalto, Math.abs(atual - anterior));
      anterior = atual;
    }
    expect(maiorSalto).toBeLessThanOrEqual(0.1);
  });

  it("sem salto onde a reta até a curva só encosta num bico de outra (lat −21,5 no RJ e −31,6 no RS)", () => {
    for (const [lat, de, ate] of [
      [-21.5, -42, -40.9],
      [-31.6, -53.6, -52.8],
    ]) {
      let anterior = v0(lat, de);
      let maiorSalto = 0;
      for (let lon = de + 0.0025; lon <= ate; lon += 0.0025) {
        const atual = v0(lat, lon);
        maiorSalto = Math.max(maiorSalto, Math.abs(atual - anterior));
        anterior = atual;
      }
      expect(maiorSalto).toBeLessThanOrEqual(0.1);
    }
  });

  it("Lisboa fica fora do Brasil", () => {
    expect(v0NoPonto(38.7, -9.1).foraDoBrasil).toBe(true);
    expect(v0NoPonto(-15.79, -47.88).foraDoBrasil).toBe(false);
  });

  it("área hachurada vale 30 exatos, também longe das curvas", () => {
    expect(v0(-8.76, -63.9)).toBe(30); // Porto Velho
    expect(v0(-10.18, -48.33)).toBe(30); // Palmas
    expect(v0(0.03, -51.07)).toBe(30); // Macapá: entre duas isopletas de 30, sem puxar para o 35 de Roraima
  });

  it("além da isopleta de 50 fica em 50 (clamp no extremo)", () => {
    expect(v0(-31.5, -60.5)).toBe(50); // Argentina, por fora da curva de 50
    expect(v0NoPonto(-31.5, -60.5).foraDoBrasil).toBe(false); // ainda dentro do retângulo do mapa
  });

  it("dentro do laço interno da estação 12 (Campinas) é 45; entre os dois laços, de 40 a 45", () => {
    expect(v0(-22.36, -47.62)).toBe(45);
    const entre = v0(-21.7, -47.4);
    expect(entre).toBeGreaterThan(40);
    expect(entre).toBeLessThan(45);
  });

  it("fora do laço de 35 da estação 6 fica abaixo de 35 (Goiânia, entre as isopletas de 30 e 35)", () => {
    const r = v0(-16.68, -49.25);
    expect(r).toBeGreaterThan(30);
    expect(r).toBeLessThan(35);
  });

  it("arredonda ao 1 m/s e nunca sai de 30 a 50", () => {
    for (let lat = -33.5; lat <= 5.5; lat += 1.5) {
      for (let lon = -73.5; lon <= -34.5; lon += 1.5) {
        const r = v0NoPonto(lat, lon);
        expect(r.v0).toBeGreaterThanOrEqual(30);
        expect(r.v0).toBeLessThanOrEqual(50);
        expect(r.arredondado).toBe(Math.round(r.v0));
      }
    }
  });

  it("coordenada não finita fica fora do Brasil", () => {
    expect(v0NoPonto(Number.NaN, -47).foraDoBrasil).toBe(true);
  });
});
