import { describe, expect, it } from "vitest";
import { calcularEdificio } from "../../calc/vento/edificio";
import { esforcosAcumulados } from "../../calc/vento/esforcos";
import { pavimentosDe, predioComEmbasamento, predioDeReferencia } from "../../calc/vento/predio-de-teste";
import { DIRECOES } from "../../calc/vento/tipos";
import { fmtNum } from "../index";
import { coresForaDaPaleta, larguraDoTexto } from "./vento-comum";
import { LARGURA_ELEVACAO, svgElevacao } from "./vento-elevacao";

/** Comprimento da seta de cada `<g data-pavimento>`: a linha da seta tem `data-seta`. */
function setas(svg: string): Map<number, number> {
  const saida = new Map<number, number>();
  const re = /<g data-pavimento="(\d+)"[^>]*>([\s\S]*?)<\/g>/g;
  for (let m = re.exec(svg); m; m = re.exec(svg)) {
    const linha = /<line data-seta x1="([-\d.]+)" y1="[-\d.]+" x2="([-\d.]+)"/.exec(m[2]);
    if (!linha) throw new Error(`grupo ${m[1]} sem a linha da seta`);
    saida.set(Number(m[1]), Math.abs(Number(linha[2]) - Number(linha[1])));
  }
  return saida;
}

describe("svgElevacao — prédio de referência", () => {
  const e = predioDeReferencia();
  const r = calcularEdificio(e);

  it("um <g data-pavimento=…> por linha da direção, e a maior seta é a da maior força", () => {
    for (const d of DIRECOES) {
      const svg = svgElevacao(e, r, d);
      expect(svg.startsWith("<svg")).toBe(true);
      const linhas = r.porDirecao[d]!;
      const comp = setas(svg);
      expect([...comp.keys()].sort((a, b) => a - b)).toEqual(linhas.map((l) => l.pavimento));
      const maiorForca = linhas.reduce((a, b) => (b.forca > a.forca ? b : a));
      const maiorSeta = [...comp.entries()].reduce((a, b) => (b[1] > a[1] ? b : a));
      expect(maiorSeta[0]).toBe(maiorForca.pavimento);
      expect(svg).not.toMatch(/NaN|Infinity/);
    }
  });

  it("escreve a cortante e o momento na base", () => {
    const svg = svgElevacao(e, r, 0);
    const base = esforcosAcumulados(r.porDirecao[0]!).at(-1)!;
    expect(svg).toContain(fmtNum(base.cortante, 1));
    expect(svg).toContain(fmtNum(base.momento, 0));
  });

  it("destacar marca só o grupo pedido", () => {
    const svg = svgElevacao(e, r, 0, { destacar: 4 });
    expect(svg).toMatch(/<g data-pavimento="4" data-destaque/);
    expect(svg.match(/data-destaque/g)).toHaveLength(1);
  });

  it("toda cor vem da paleta do vento", () => {
    expect(coresForaDaPaleta(svgElevacao(e, r, 90, { destacar: 2 }))).toEqual([]);
  });
});

describe("svgElevacao — embasamento e torre, nomes do usuário", () => {
  it("desenha as duas faixas e escapa os nomes", () => {
    const base = predioComEmbasamento();
    const e = {
      ...base,
      pavimentos: base.pavimentos.map((p, i) => (i === 3 ? { ...p, nome: "<Lazer & cia>" } : p)),
      faixas: base.faixas.map((f, i) => (i === 1 ? { ...f, nome: "Torre <A>" } : f)),
    };
    const svg = svgElevacao(e, calcularEdificio(e), 0);
    expect(svg).toContain("&lt;Lazer &amp; cia&gt;");
    expect(svg).toContain("Torre &lt;A&gt;");
    expect(svg).not.toContain("<Lazer");
    expect(svg.match(/data-faixa=/g)).toHaveLength(2);
    expect(coresForaDaPaleta(svg)).toEqual([]);
  });
});

describe("svgElevacao — direção sem tabela", () => {
  it("silhueta e a frase do motivo, sem setas", () => {
    const e = predioDeReferencia({
      pavimentos: pavimentosDe(3),
      topo: 9,
      faixas: [{ nome: "Embasamento", primeiro: 0, ultimo: 2, larguraU: 60, larguraV: 40 }],
    });
    const r = calcularEdificio(e);
    expect(r.porDirecao[0]).toBeNull();
    const svg = svgElevacao(e, r, 0);
    const texto = svg
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&");
    expect(texto).toContain(r.pendencias.find((p) => p.alvo === "0:0")!.mensagem.slice(0, 40));
    expect(texto).toContain("fora do ábaco");
    expect(svg).toContain("data-faixa=");
    expect(svg).not.toContain("data-pavimento=");
    expect(svg).not.toMatch(/NaN|Infinity/);
  });
});

describe("svgElevacao — torre alta (h = 76 m, pé-direito de 3 m)", () => {
  const e = predioDeReferencia({
    pavimentos: pavimentosDe(25).map((p, i) => ({ ...p, nome: i === 0 ? "Térreo" : `Pavimento tipo ${i}` })),
    topo: 76,
    faixas: [{ nome: "Torre", primeiro: 0, ultimo: 24, larguraU: 30, larguraV: 18 }],
  });
  const r = calcularEdificio(e);
  const svg = svgElevacao(e, r, 0);
  const yBase = Number(/<line x1="16" y1="([\d.]+)"/.exec(svg)![1]);

  it("o momento na base passa de 10⁴ e o cabeçalho dos gráficos cabe na largura do desenho", () => {
    const base = esforcosAcumulados(r.porDirecao[0]!).at(-1)!;
    expect(base.momento).toBeGreaterThan(1e4);
    const cabecalhos = [...svg.matchAll(/<text x="([\d.]+)" y="52" font-size="10"[^>]*>([^<]*)<\/text>/g)];
    expect(cabecalhos.filter(([, x]) => Number(x) > 500)).toHaveLength(3);
    for (const [, x, texto] of cabecalhos) {
      expect(Number(x) + larguraDoTexto(texto.replace(/&[a-z]+;/g, "x"), 10), texto).toBeLessThanOrEqual(LARGURA_ELEVACAO);
    }
  });

  it("rótulos dos pavimentos e valores das setas não se sobrepõem", () => {
    const ysRotulos = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="10.5" fill="#1c2d58">[^<]*<tspan/g)].map((m) => Number(m[2]));
    const ysValores = [...svg.matchAll(/<text x="[\d.]+" y="([\d.]+)" text-anchor="end" font-size="10.5"/g)].map((m) => Number(m[1]));
    expect(ysRotulos.length).toBeGreaterThan(10);
    expect(ysValores.length).toBeGreaterThan(10);
    for (const ys of [ysRotulos, ysValores]) {
      const ordenados = [...ys].sort((a, b) => a - b);
      for (let i = 1; i < ordenados.length; i++) expect(ordenados[i] - ordenados[i - 1]).toBeGreaterThanOrEqual(10.5);
    }
    expect(svg).toContain("Térreo");
  });

  it("a seta do térreo fica acima da hachura do terreno", () => {
    const grupo = /<g data-pavimento="0"[^>]*>([\s\S]*?)<\/g>/.exec(svg)![1];
    const ponta = /<polygon points="([^"]+)"/.exec(grupo)![1];
    const ys = ponta.split(" ").map((p) => Number(p.split(",")[1]));
    expect(Math.max(...ys)).toBeLessThanOrEqual(yBase);
  });
});
