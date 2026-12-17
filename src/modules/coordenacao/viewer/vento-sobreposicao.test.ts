import { describe, expect, it } from "vitest";

import { calcularEdificio, ladosDaDirecao } from "@/modules/ferramentas/calc/vento/edificio";
import { pavimentosDe, predioComEmbasamento, predioDeReferencia } from "@/modules/ferramentas/calc/vento/predio-de-teste";
import { DIRECOES } from "@/modules/ferramentas/calc/vento/tipos";
import type { PavimentoGeo, Ponto2 } from "@/modules/ferramentas/calc/vento/geometria";
import { ifcParaThree, type Vec3 } from "@/modules/coordenacao/viewer/coords";
import {
  baseDaSobreposicao,
  geometriaDaSobreposicao,
  profundidadeNoVento,
  sobreposicaoNaCena,
  sobreposicaoVento,
} from "@/modules/coordenacao/viewer/vento-sobreposicao";

const GEO_ZERO = { centro: [0, 0] as Ponto2, anguloGraus: 0 };

function perto(atual: readonly number[], esperado: readonly number[], casas = 9) {
  expect(atual.length).toBe(esperado.length);
  atual.forEach((v, i) => expect(v).toBeCloseTo(esperado[i], casas));
}

describe("sobreposicaoVento — prédio de referência (20 × 10, topo 30)", () => {
  const e = predioDeReferencia();
  const r = calcularEdificio(e);

  it("direção 0: uma seta por laje (10), no sentido +U, saindo de −U e chegando na face de barlavento", () => {
    const s = sobreposicaoVento(e, r, 0, GEO_ZERO);
    expect(s.setas).toHaveLength(10);
    const linhas = r.porDirecao[0]!;
    s.setas.forEach((seta, i) => {
      perto(seta.direcao, [1, 0, 0]);
      // A ponta encosta na face de barlavento (x = −10, a −U do centro) na cota da laje.
      const ponta = seta.origem.map((v, k) => v + seta.direcao[k] * seta.comprimento);
      perto(ponta, [-10, 0, linhas[i].cota]);
      expect(seta.origem[0]).toBeLessThan(-10);
      expect(seta.pavimento).toBe(linhas[i].pavimento);
    });
  });

  it("comprimento proporcional à força; a maior = 0,3 × a maior dimensão do prédio (a altura, 30 m)", () => {
    const s = sobreposicaoVento(e, r, 0, GEO_ZERO);
    const linhas = r.porDirecao[0]!;
    const fMax = Math.max(...linhas.map((l) => l.forca));
    expect(Math.max(...s.setas.map((x) => x.comprimento))).toBeCloseTo(0.3 * 30, 9);
    s.setas.forEach((seta, i) => expect(seta.comprimento).toBeCloseTo((linhas[i].forca / fMax) * 9, 9));
    expect(s.escala).toBe(30);
  });

  it("uma caixa por faixa, das cotas do terreno ao topo, com a largura U × V", () => {
    const s = sobreposicaoVento(e, r, 0, GEO_ZERO);
    expect(s.caixas).toHaveLength(1);
    perto(s.caixas[0].min, [-10, -5, 0]);
    perto(s.caixas[0].max, [10, 5, 30]);
    expect(s.caixas[0].anguloGraus).toBe(0);
    expect(s.caixas[0].rotulo).toBe("Torre");
  });

  it("direção 90: setas em +V, chegando na face −V (y = −5)", () => {
    const s = sobreposicaoVento(e, r, 90, GEO_ZERO);
    expect(s.setas).toHaveLength(10);
    for (const seta of s.setas) {
      perto(seta.direcao, [0, 1, 0]);
      expect(seta.origem[1] + seta.comprimento * seta.direcao[1]).toBeCloseTo(-5, 9);
    }
  });

  it("direções 180 e 270: setas em −U e −V, chegando nas faces +U e +V", () => {
    const s180 = sobreposicaoVento(e, r, 180, GEO_ZERO);
    const s270 = sobreposicaoVento(e, r, 270, GEO_ZERO);
    for (const seta of s180.setas) {
      perto(seta.direcao, [-1, 0, 0]);
      expect(seta.origem[0] - seta.comprimento).toBeCloseTo(10, 9);
    }
    for (const seta of s270.setas) {
      perto(seta.direcao, [0, -1, 0]);
      expect(seta.origem[1] - seta.comprimento).toBeCloseTo(5, 9);
    }
  });

  it("a rosa marca a direção escolhida do lado de onde o vento vem", () => {
    const s = sobreposicaoVento(e, r, 0, GEO_ZERO);
    expect(s.rosa.map((x) => x.rotulo)).toEqual(["0°", "90°", "180°", "270°"]);
    expect(s.rosa.filter((x) => x.ativa).map((x) => x.rotulo)).toEqual(["0°"]);
    expect(s.rosa[0].posicao[0]).toBeLessThan(-10); // o de 0° vem de −U
    expect(s.rosa[1].posicao[1]).toBeLessThan(-5); // o de 90° vem de −V
  });

  it("sem a tabela da direção (Ca faltando): caixas sem setas", () => {
    const s = sobreposicaoVento(e, { ...r, porDirecao: { ...r.porDirecao, 0: null } }, 0, GEO_ZERO);
    expect(s.setas).toEqual([]);
    expect(s.caixas).toHaveLength(1);
  });
});

describe("sobreposicaoVento — cotas absolutas do IFC, eixos girados, embasamento", () => {
  it("cota do terreno em +100: setas e caixa nas cotas do IFC, não relativas ao terreno", () => {
    const pavs = pavimentosDe(10).map((p) => ({ ...p, cota: p.cota + 100 }));
    const e = predioDeReferencia({ pavimentos: pavs, cotaTerreno: 100, topo: 130 });
    const r = calcularEdificio(e);
    const s = sobreposicaoVento(e, r, 0, GEO_ZERO);
    expect(s.setas.map((x) => x.origem[2])).toEqual(pavs.map((p) => p.cota));
    expect(s.caixas[0].min[2]).toBe(100);
    expect(s.caixas[0].max[2]).toBe(130);
    expect(s.eixos.origem[2]).toBe(100);
  });

  it("subsolo abaixo do terreno não ganha seta nem entra na caixa", () => {
    const pavs = [{ nome: "Subsolo", cota: -3 }, ...pavimentosDe(10)];
    const e = predioDeReferencia({
      pavimentos: pavs,
      faixas: [{ nome: "Torre", primeiro: 1, ultimo: 10, larguraU: 20, larguraV: 10 }],
    });
    const s = sobreposicaoVento(e, calcularEdificio(e), 0, GEO_ZERO);
    expect(s.setas).toHaveLength(10);
    expect(Math.min(...s.setas.map((x) => x.origem[2]))).toBe(0);
    expect(s.caixas[0].min[2]).toBe(0);
  });

  it("eixos girados 30° e centro fora da origem: a seta de 0° vai ao longo de U e chega na face", () => {
    const e = predioDeReferencia();
    const r = calcularEdificio(e);
    const a = 30;
    const rad = (a * Math.PI) / 180;
    const centro: Ponto2 = [500, 200];
    const s = sobreposicaoVento(e, r, 0, { centro, anguloGraus: a });
    const u = [Math.cos(rad), Math.sin(rad), 0];
    for (const seta of s.setas) {
      perto(seta.direcao, u);
      const ponta = seta.origem.map((v, k) => v + seta.direcao[k] * seta.comprimento);
      perto([ponta[0], ponta[1]], [centro[0] - 10 * u[0], centro[1] - 10 * u[1]]);
    }
    expect(s.caixas[0].anguloGraus).toBe(30);
    perto(s.caixas[0].min, [490, 195, 0]);
    perto(s.caixas[0].max, [510, 205, 30]);
    perto(s.eixos.u.map((v) => v / Math.hypot(...s.eixos.u)), u);
    perto(s.eixos.v.map((v) => v / Math.hypot(...s.eixos.v)), [-Math.sin(rad), Math.cos(rad), 0]);
  });

  it("embasamento e torre: duas caixas (0–12 e 12–27) e cada seta na face da faixa do pavimento", () => {
    const e = predioComEmbasamento();
    const r = calcularEdificio(e);
    const s = sobreposicaoVento(e, r, 0, GEO_ZERO);
    expect(s.caixas.map((c) => [c.rotulo, c.min[2], c.max[2]])).toEqual([
      ["Embasamento", 0, 12],
      ["Torre", 12, 27],
    ]);
    expect(s.caixas[0].cor).not.toBe(s.caixas[1].cor);
    const pontaX = (i: number) => s.setas[i].origem[0] + s.setas[i].comprimento;
    expect(pontaX(1)).toBeCloseTo(-10, 9); // cota 3: embasamento (20 m em U)
    expect(pontaX(6)).toBeCloseTo(-6, 9); // cota 18: torre (12 m em U)
    expect(s.escala).toBe(27);
  });

  it("centro próprio por faixa (torre fora do eixo do embasamento)", () => {
    const e = predioComEmbasamento();
    const s = sobreposicaoVento(e, calcularEdificio(e), 0, { ...GEO_ZERO, centrosDasFaixas: [[0, 0], [4, 3]] });
    perto(s.caixas[1].min, [-2, -2, 12]);
    perto(s.caixas[1].max, [10, 8, 27]);
    expect(s.setas[6].origem[0] + s.setas[6].comprimento).toBeCloseTo(-2, 9);
    expect(s.setas[6].origem[1]).toBeCloseTo(3, 9);
  });

  it("norte: 0 = +Y do modelo; 90 = +X (horário, como sol.ts)", () => {
    const e = predioDeReferencia();
    const r = calcularEdificio(e);
    const n0 = sobreposicaoVento(e, r, 0, { ...GEO_ZERO, norteGraus: 0 }).norte;
    const n90 = sobreposicaoVento(e, r, 0, { ...GEO_ZERO, norteGraus: 90 }).norte;
    perto(n0.map((v) => v / Math.hypot(...n0)), [0, 1, 0]);
    perto(n90.map((v) => v / Math.hypot(...n90)), [1, 0, 0]);
  });

  it("a câmera olha de lado (perpendicular ao vento), com o vento da esquerda para a direita", () => {
    const e = predioDeReferencia();
    const r = calcularEdificio(e);
    for (const d of DIRECOES) {
      const s = sobreposicaoVento(e, r, d, GEO_ZERO);
      const olhar = s.camera.target.map((v, k) => v - s.camera.position[k]);
      const sentido = s.setas[0].direcao;
      // Em planta, a direção do olhar é perpendicular ao vento.
      expect(olhar[0] * sentido[0] + olhar[1] * sentido[1]).toBeCloseTo(0, 9);
      // Direita da tela (olhar × Z) = sentido do vento.
      const direita = [olhar[1], -olhar[0]];
      expect(direita[0] * sentido[0] + direita[1] * sentido[1]).toBeGreaterThan(0);
    }
  });

  it("a profundidade no sentido do vento é o ℓ2 de ladosDaDirecao", () => {
    const f = { larguraU: 20, larguraV: 10 };
    for (const d of DIRECOES) expect(profundidadeNoVento(d, f)).toBe(ladosDaDirecao(d, f).l2);
  });
});

describe("geometriaDaSobreposicao", () => {
  const quadrado = (cx: number, cy: number, lu: number, lv: number): Ponto2[] => [
    [cx - lu / 2, cy - lv / 2],
    [cx + lu / 2, cy - lv / 2],
    [cx + lu / 2, cy + lv / 2],
    [cx - lu / 2, cy + lv / 2],
  ];

  it("centro de cada faixa pelos contornos dela (laje do terreno fora) e o geral pela união", () => {
    const pavimentos: PavimentoGeo[] = [
      { nome: "Térreo", cota: 0, contorno: quadrado(50, 50, 80, 80) },
      { nome: "P1", cota: 3, contorno: quadrado(100, 200, 20, 16) },
      { nome: "P2", cota: 6, contorno: quadrado(100, 200, 20, 16) },
      { nome: "P3", cota: 9, contorno: quadrado(104, 203, 12, 10) },
    ];
    const faixas = [
      { nome: "Embasamento", primeiro: 0, ultimo: 2, larguraU: 20, larguraV: 16 },
      { nome: "Torre", primeiro: 3, ultimo: 3, larguraU: 12, larguraV: 10 },
    ];
    const g = geometriaDaSobreposicao(pavimentos, faixas, 0, 0, 15);
    perto(g.centrosDasFaixas![0]!, [100, 200]);
    perto(g.centrosDasFaixas![1]!, [104, 203]);
    perto(g.centro, [100, 200]);
    expect(g.anguloGraus).toBe(0);
    expect(g.norteGraus).toBe(15);
  });

  it("faixa sem planta: sem centro próprio (usa o geral)", () => {
    const pavimentos: PavimentoGeo[] = [
      { nome: "P1", cota: 3, contorno: quadrado(10, 10, 4, 4) },
      { nome: "P2", cota: 6, contorno: [] },
    ];
    const faixas = [
      { nome: "A", primeiro: 0, ultimo: 0, larguraU: 4, larguraV: 4 },
      { nome: "B", primeiro: 1, ultimo: 1, larguraU: 4, larguraV: 4 },
    ];
    const g = geometriaDaSobreposicao(pavimentos, faixas, 0, 0, 0);
    expect(g.centrosDasFaixas![1]).toBeNull();
    perto(g.centro, [10, 10]);
  });

  it("centro medido nos eixos girados (retângulo girado 30° em volta de (7, −3))", () => {
    const a = (30 * Math.PI) / 180;
    const gira = ([x, y]: Ponto2): Ponto2 => [7 + x * Math.cos(a) - y * Math.sin(a), -3 + x * Math.sin(a) + y * Math.cos(a)];
    const pavimentos: PavimentoGeo[] = [{ nome: "P1", cota: 3, contorno: quadrado(0, 0, 20, 10).map(gira) }];
    const g = geometriaDaSobreposicao(pavimentos, [{ nome: "Torre", primeiro: 0, ultimo: 0, larguraU: 20, larguraV: 10 }], 0, 30, 0);
    perto(g.centro, [7, -3]);
  });
});

describe("sobreposicaoNaCena — do IFC do arquivo para o mundo do visualizador", () => {
  const e = predioDeReferencia();
  const r = calcularEdificio(e);

  it("mundo = ifcParaThree(arquivo) + base (a mesma regra do corte DXF e do solo)", () => {
    const s = sobreposicaoVento(e, r, 0, { centro: [300, -40], anguloGraus: 0 });
    const base: Vec3 = [-290, -2, 35];
    const c = sobreposicaoNaCena(s, base);
    const soma = (p: Vec3): Vec3 => {
      const t = ifcParaThree(p);
      return [t[0] + base[0], t[1] + base[1], t[2] + base[2]];
    };
    perto(c.setas[0].origem, soma(s.setas[0].origem));
    perto(c.setas[0].direcao, ifcParaThree(s.setas[0].direcao)); // direção não leva a base
    expect(c.setas[0].comprimento).toBe(s.setas[0].comprimento);
    perto(c.caixas[0].centro, soma([300, -40, 15]));
    perto(c.caixas[0].tamanho, [20, 30, 10]); // U em x, altura em y, V em z do three
    perto(c.camera.target, soma(s.camera.target));
    perto(c.eixos.origem, soma(s.eixos.origem));
    perto(c.norte, ifcParaThree(s.norte));
  });

  it("giro de U em volta do Z do IFC = giro em volta do Y do three, no mesmo ângulo", () => {
    const s = sobreposicaoVento(e, r, 0, { centro: [0, 0], anguloGraus: 30 });
    const c = sobreposicaoNaCena(s, [0, 0, 0]);
    const a = c.caixas[0].giroY;
    // O +X local da caixa girado por `giroY` no three tem de ser o U do IFC levado ao three.
    const xLocalGirado: Vec3 = [Math.cos(a), 0, -Math.sin(a)];
    perto(xLocalGirado, ifcParaThree([Math.cos(Math.PI / 6), Math.sin(Math.PI / 6), 0]));
  });

  it("sem modelo aberto (base nula): a origem dos eixos vai para o zero da cena (coordenada UTM não estoura o float)", () => {
    const s = sobreposicaoVento(e, r, 0, { centro: [712345.5, 9123456.25], anguloGraus: 0 });
    const base = baseDaSobreposicao(null, s);
    perto(sobreposicaoNaCena(s, base).eixos.origem, [0, 0, 0]);
    expect(baseDaSobreposicao([1, 2, 3], s)).toEqual([1, 2, 3]);
  });
});

describe("sobreposicaoVento — faixa no nível do terreno", () => {
  /** Faixa "Chão" (40 × 30) só com a laje de cota `cotaChao`; a torre 20 × 10 com as outras 9 (3 a 27). */
  const comChao = (cotaChao: number) =>
    predioDeReferencia({
      pavimentos: [{ nome: "Chão", cota: cotaChao }, ...pavimentosDe(10).slice(1)],
      faixas: [
        { nome: "Chão", primeiro: 0, ultimo: 0, larguraU: 40, larguraV: 30 },
        { nome: "Torre", primeiro: 1, ultimo: 9, larguraU: 20, larguraV: 10 },
      ],
    });
  const pontas = (s: ReturnType<typeof sobreposicaoVento>) => s.setas.map((x) => x.origem.map((v, k) => v + x.direcao[k] * x.comprimento));

  it("faixa de terreno (Ruling 33, laje na cota do terreno): sem caixa, e a seta da laje vai na face da faixa de cima", () => {
    const e = comChao(0);
    const s = sobreposicaoVento(e, calcularEdificio(e), 0, GEO_ZERO);
    expect(s.caixas.map((c) => c.rotulo)).toEqual(["Torre"]);
    perto(s.caixas[0].min, [-10, -5, 0]);
    const chao = s.setas.find((x) => x.pavimento === 0);
    expect(chao).toBeDefined();
    for (const p of pontas(s)) expect(p[0]).toBeCloseTo(-10, 9);
  });

  it("laje até 0,05 m acima do terreno (N3) é do chão: sem caixa da faixa, seta na cota dela com a face da faixa de cima", () => {
    const e = comChao(0.05);
    const s = sobreposicaoVento(e, calcularEdificio(e), 0, GEO_ZERO);
    expect(s.caixas.map((c) => c.rotulo)).toEqual(["Torre"]);
    const i = s.setas.findIndex((x) => x.pavimento === 0);
    expect(i).toBeGreaterThanOrEqual(0);
    perto(pontas(s)[i], [-10, 0, 0.05]);
  });

  it("laje a 0,06 m já não é do chão: a faixa ganha caixa e a seta vai na face dela", () => {
    // Faixa de 0,06 m de altura: fora do ábaco, o Ca dela é o manual (sem ele a direção não tem tabela).
    const ca = { valor: 1.2, justificativa: "teste" };
    const e = { ...comChao(0.06), caManual: { "0:0": ca, "0:90": ca } };
    const s = sobreposicaoVento(e, calcularEdificio(e), 0, GEO_ZERO);
    expect(s.caixas.map((c) => c.rotulo)).toEqual(["Chão", "Torre"]);
    const i = s.setas.findIndex((x) => x.pavimento === 0);
    perto(pontas(s)[i], [-20, 0, 0.06]);
  });
});
