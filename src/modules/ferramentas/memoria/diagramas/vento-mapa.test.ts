import { describe, expect, it } from "vitest";
import { dentroDoPoligono, ISOPLETAS } from "../../calc/vento/isopletas";
import { CONTORNO_BRASIL } from "./brasil-contorno";
import { coresForaDaPaleta } from "./vento-comum";
import { pontoDoMapa, projetarMapa, svgMapa } from "./vento-mapa";

const RECIFE = { lat: -8.05, lon: -34.9 };
const PORTO_ALEGRE = { lat: -30.03, lon: -51.23 };
const AZIMUTES = { 0: 270, 90: 180, 180: 90, 270: 0 } as const;

describe("svgMapa", () => {
  it("contém o ponto da obra na posição projetada", () => {
    const svg = svgMapa(RECIFE, null);
    expect(svg.startsWith("<svg")).toBe(true);
    const [x, y] = projetarMapa(RECIFE.lat, RECIFE.lon);
    expect(svg).toContain(`<circle data-obra cx="${x.toFixed(1)}" cy="${y.toFixed(1)}"`);
    expect(svg).not.toMatch(/NaN|Infinity/);
  });

  it("com azimutes, 4 linhas rotuladas 0°, 90°, 180° e 270°; sem azimutes, nenhuma", () => {
    const com = svgMapa(PORTO_ALEGRE, AZIMUTES);
    const grupos = [...com.matchAll(/<g data-direcao="(\d+)">([\s\S]*?)<\/g>/g)];
    expect(grupos.map((g) => g[1])).toEqual(["0", "90", "180", "270"]);
    for (const g of grupos) {
      expect(g[2]).toContain("<line");
      expect(g[2]).toContain(`>${g[1]}°</text>`);
    }
    expect(svgMapa(PORTO_ALEGRE, null)).not.toContain("data-direcao=");
  });

  it("a linha de cada direção sai do ponto no rumo do azimute (0 = norte, para cima; 90 = leste)", () => {
    const svg = svgMapa(RECIFE, { 0: 0, 90: 90, 180: 180, 270: 270 });
    const [px, py] = projetarMapa(RECIFE.lat, RECIFE.lon);
    const linha = (d: number) => {
      const m = new RegExp(`<g data-direcao="${d}"><line x1="([-\\d.]+)" y1="([-\\d.]+)" x2="([-\\d.]+)" y2="([-\\d.]+)"`).exec(svg);
      if (!m) throw new Error(`sem a linha ${d}`);
      return m.slice(1).map(Number);
    };
    const [x1, y1, x2n, y2n] = linha(0);
    expect([x1, y1]).toEqual([Number(px.toFixed(1)), Number(py.toFixed(1))]);
    expect(Math.abs(x2n - x1)).toBeLessThan(0.2);
    expect(y2n).toBeLessThan(y1);
    const [, , x2l, y2l] = linha(90);
    expect(x2l).toBeGreaterThan(x1);
    expect(Math.abs(y2l - y1)).toBeLessThan(0.2);
  });

  it("desenha o contorno, uma linha por isopleta e a graticula; toda cor vem da paleta", () => {
    const svg = svgMapa(RECIFE, AZIMUTES);
    expect(svg.match(/data-isopleta=/g)).toHaveLength(ISOPLETAS.length);
    expect(svg).toContain("data-contorno");
    expect(svg).toContain(">35°<");
    expect(coresForaDaPaleta(svg)).toEqual([]);
  });

  it("as isopletas ficam recortadas pelo contorno do Brasil, com o rótulo dentro do país", () => {
    const svg = svgMapa(RECIFE, null);
    const grupo = /<g clip-path="url\(#mapa-brasil\)">((?:<path data-isopleta[^>]*\/>)+)<\/g>/.exec(svg);
    expect(grupo).not.toBeNull();
    expect(grupo![1].match(/data-isopleta=/g)).toHaveLength(ISOPLETAS.length);
    expect(svg.match(/data-isopleta=/g)).toHaveLength(ISOPLETAS.length);
    const rotulos = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="middle" font-size="11"[^>]*>(\d+)<\/text>/g)];
    expect(rotulos).toHaveLength(ISOPLETAS.length);
    ISOPLETAS.forEach((curva, i) => {
      const m = rotulos[i];
      expect(m[3]).toBe(String(curva.valor));
      const [x, y] = [Number(m![1]), Number(m![2]) - 4];
      const ancora = curva.pontos.find((p) => {
        const [px, py] = projetarMapa(p[0], p[1]);
        return Math.abs(px - x) < 0.11 && Math.abs(py - y) < 0.11;
      });
      expect(ancora, `rótulo ${curva.valor} sobre a curva`).toBeDefined();
      expect(dentroDoPoligono(ancora!, CONTORNO_BRASIL), `rótulo ${curva.valor} dentro do país`).toBe(true);
    });
  });
});

describe("CONTORNO_BRASIL", () => {
  it("fecha, fica dentro do retângulo do mapa e tem os extremos do país perto do real", () => {
    const [primeiro, ultimo] = [CONTORNO_BRASIL[0], CONTORNO_BRASIL[CONTORNO_BRASIL.length - 1]];
    expect(primeiro).toEqual(ultimo);
    const lats = CONTORNO_BRASIL.map((p) => p[0]);
    const lons = CONTORNO_BRASIL.map((p) => p[1]);
    // Extremos reais: N 5,27 (Caburaí), S −33,75 (Chuí), O −73,99 (Serra do Divisor), L −34,79 (Ponta do Seixas).
    expect(Math.max(...lats)).toBeCloseTo(5.27, 0);
    expect(Math.min(...lats)).toBeGreaterThan(-34.6);
    expect(Math.min(...lats)).toBeLessThan(-33);
    expect(Math.min(...lons)).toBeGreaterThan(-74.8);
    expect(Math.min(...lons)).toBeLessThan(-73);
    expect(Math.max(...lons)).toBeGreaterThan(-35.5);
    expect(Math.max(...lons)).toBeLessThan(-34);
    expect(CONTORNO_BRASIL.length).toBeGreaterThan(150);
  });
});

describe("pontoDoMapa", () => {
  it("desfaz projetarMapa", () => {
    for (const p of [RECIFE, PORTO_ALEGRE]) {
      const [x, y] = projetarMapa(p.lat, p.lon);
      const volta = pontoDoMapa(x, y);
      expect(volta?.lat).toBeCloseTo(p.lat, 9);
      expect(volta?.lon).toBeCloseTo(p.lon, 9);
    }
  });

  it("devolve nulo fora do quadro do mapa", () => {
    expect(pontoDoMapa(0, 0)).toBeNull();
    const [x, y] = projetarMapa(-36, -50);
    expect(pontoDoMapa(x, y)).toBeNull();
  });

  it("sem ponto, desenha o mapa sem a obra nem as direções", () => {
    const svg = svgMapa(null, AZIMUTES);
    expect(svg).toContain("data-contorno");
    expect(svg).not.toContain("data-obra");
    expect(svg).not.toContain("data-direcao=");
  });
});
