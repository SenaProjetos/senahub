import { describe, expect, it } from "vitest";
import { calcularGalpao } from "../../calc/vento/estruturas/galpao/calcular";
import { GALPAO_DE_TESTE, galpaoDeReferencia } from "../../calc/vento/estruturas/galpao/galpao-de-teste";
import { coresForaDaPaleta } from "./vento-comum";
import { svgGalpaoPlanta } from "./vento-galpao-planta";

const r = calcularGalpao(GALPAO_DE_TESTE);
const caso = (id: string) => r.casos.find((c) => c.id === id)!;

describe("svgGalpaoPlanta — galpão do memorial", () => {
  const svg = svgGalpaoPlanta(caso("0|-0.3"), r.geometria);

  it("é um <svg> com um grupo por zona do caso, sem NaN", () => {
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.match(/data-zona=/g)).toHaveLength(caso("0|-0.3").zonas.length);
    expect(svg).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("escreve o nome da zona e a pressão com sinal", () => {
    expect(svg).toContain("A1");
    expect(svg).toContain("−0,26");
    expect(svg).toContain("0°");
  });

  it("toda cor vem da paleta do vento", () => {
    expect(coresForaDaPaleta(svg)).toEqual([]);
  });
});

describe("svgGalpaoPlanta — as outras direções e coberturas", () => {
  it("as oito combinações do galpão de teste, sem cor fora da paleta nem NaN", () => {
    for (const c of r.casos) {
      const s = svgGalpaoPlanta(c, r.geometria);
      expect(coresForaDaPaleta(s), c.id).toEqual([]);
      expect(s, c.id).not.toMatch(/NaN|Infinity|undefined/);
    }
  });

  it("uma água e calha central desenham sem lançar", () => {
    const casos = [
      galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } }),
      galpaoDeReferencia({ cobertura: "calha_central", h: 15, platibanda: 1.5, inclinacao: { modo: "graus", valor: 12 } }),
    ];
    for (const e of casos) {
      const res = calcularGalpao(e);
      expect(res.casos.length).toBeGreaterThan(0);
      for (const c of res.casos) {
        const s = svgGalpaoPlanta(c, res.geometria);
        expect(coresForaDaPaleta(s)).toEqual([]);
        expect(s).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });

  it("caso sem zonas desenha só o contorno", () => {
    const vazio = { ...caso("0|-0.3"), zonas: [] };
    const s = svgGalpaoPlanta(vazio, r.geometria);
    expect(s.startsWith("<svg")).toBe(true);
    expect(s).not.toMatch(/NaN|Infinity/);
  });
});

type Segmento = [number, number, number, number];

/** Segmento de uma tag `<line …>` com o atributo dado (ou o primeiro `<line>` dentro do grupo da direção). */
const atributo = (tag: string, nome: string) => Number(new RegExp(`${nome}="([-\\d.]+)"`).exec(tag)![1]);
const segmentoDe = (tag: string): Segmento => [atributo(tag, "x1"), atributo(tag, "y1"), atributo(tag, "x2"), atributo(tag, "y2")];

/** Interseção própria de dois segmentos (inclui o toque). */
function seCruzam([ax, ay, bx, by]: Segmento, [cx, cy, dx, dy]: Segmento): boolean {
  const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));
  const noSegmento = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
    Math.min(px, qx) <= rx && rx <= Math.max(px, qx) && Math.min(py, qy) <= ry && ry <= Math.max(py, qy);
  const o1 = o(ax, ay, bx, by, cx, cy);
  const o2 = o(ax, ay, bx, by, dx, dy);
  const o3 = o(cx, cy, dx, dy, ax, ay);
  const o4 = o(cx, cy, dx, dy, bx, by);
  if (o1 !== o2 && o3 !== o4) return true;
  return (
    (o1 === 0 && noSegmento(ax, ay, bx, by, cx, cy)) ||
    (o2 === 0 && noSegmento(ax, ay, bx, by, dx, dy)) ||
    (o3 === 0 && noSegmento(cx, cy, dx, dy, ax, ay)) ||
    (o4 === 0 && noSegmento(cx, cy, dx, dy, bx, by))
  );
}

describe("svgGalpaoPlanta — seta do vento fora das cotas", () => {
  const entradas = [
    GALPAO_DE_TESTE,
    galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } }),
    galpaoDeReferencia({ cobertura: "calha_central", h: 15, platibanda: 1.5, inclinacao: { modo: "graus", valor: 12 } }),
  ];

  it("a seta não cruza nenhuma cota, nem o rótulo encosta na nota, nas quatro direções", () => {
    for (const e of entradas) {
      const res = calcularGalpao(e);
      for (const direcao of [0, 90, 180, 270] as const) {
        const c = res.casos.find((x) => x.direcao === direcao)!;
        const svg = svgGalpaoPlanta(c, res.geometria);
        const altura = Number(/viewBox="0 0 [\d.]+ ([\d.]+)"/.exec(svg)![1]);
        const largura = Number(/viewBox="0 0 ([\d.]+) /.exec(svg)![1]);
        const grupo = new RegExp(`<g data-direcao="${direcao}">(<line [^>]*/>)`).exec(svg);
        expect(grupo, `seta ${direcao}°`).not.toBeNull();
        const seta = segmentoDe(grupo![1]!);
        const cotas = [...svg.matchAll(/<line data-cota="[ab]"[^>]*\/>/g)].map((m) => segmentoDe(m[0]));
        expect(cotas).toHaveLength(2);
        for (const cota of cotas) expect(seCruzam(seta, cota), `${direcao}° cruza cota`).toBe(false);
        // Dentro do desenho, e o rótulo "N°" acima da nota da convenção (y da nota é a linha de base).
        for (const v of seta) expect(v).toBeGreaterThanOrEqual(0);
        expect(Math.max(seta[0], seta[2])).toBeLessThanOrEqual(largura);
        expect(Math.max(seta[1], seta[3])).toBeLessThanOrEqual(altura);
        const rotulo = /<text data-rotulo-vento x="[-\d.]+" y="([-\d.]+)"/.exec(svg)!;
        const nota = /<text data-nota x="[-\d.]+" y="([-\d.]+)"/.exec(svg)!;
        expect(Number(rotulo[1]) + 4).toBeLessThan(Number(nota[1]) - 11);
      }
    }
  });

  it("a ponta fica além da cota do lado de onde o vento vem", () => {
    const c0 = r.casos.find((x) => x.direcao === 0)!;
    const svg0 = svgGalpaoPlanta(c0, r.geometria);
    const cotaB = segmentoDe(/<line data-cota="b"[^>]*\/>/.exec(svg0)![0]);
    const seta0 = segmentoDe(/<g data-direcao="0">(<line [^>]*\/>)/.exec(svg0)![1]!);
    expect(Math.max(seta0[0], seta0[2])).toBeLessThan(cotaB[0]);
    const c90 = r.casos.find((x) => x.direcao === 90)!;
    const svg90 = svgGalpaoPlanta(c90, r.geometria);
    const cotaA = segmentoDe(/<line data-cota="a"[^>]*\/>/.exec(svg90)![0]);
    const seta90 = segmentoDe(/<g data-direcao="90">(<line [^>]*\/>)/.exec(svg90)![1]!);
    expect(Math.min(seta90[1], seta90[3])).toBeGreaterThan(cotaA[1]);
  });
});
