import { describe, expect, it } from "vitest";

import { calcularEdificio, type EntradaEdificio } from "@/modules/ferramentas/calc/vento/edificio";
import { entradaEdificioSchema } from "@/modules/ferramentas/calc/vento/entrada";
import { NOTA_TERRENO_GRADE } from "@/modules/ferramentas/calc/vento/s1";

import { conteudoSchema, conteudoVazio, MAX_FAIXAS, type ConteudoVento } from "./conteudo";
import {
  avisoDasLarguras,
  avisoDoTerrenoNasFaixas,
  caManualAtual,
  caVencidos,
  definirCaManual,
  descartarCaManual,
  escolherPredio,
  inserirFaixaEmbaixo,
  montarEntrada,
  mudarCotaTerreno,
  mudarFaixa,
  PENDENCIA_PREDIO,
  remedirLarguras,
  removerFaixa,
  reproporFaixas,
  reusarCaManual,
  aplicarLeituraDosModelos,
  alturaDeReferencia,
  aplicarTerreno,
  calculoDoEstudo,
  confirmacoesValidas,
  confirmarItem,
  encadearFaixas,
  etapaDoAlvo,
  entradaDoEstudo,
  geometriaDoDocumento,
  lugarDaLeitura,
  desvioDaLeitura,
  fraseDoDesvioDaLeitura,
  diferencaDeAngulo,
  distanciaNoChao,
  modeloMudou,
  perfisValidos,
  PENDENCIA_CATEGORIA,
  PENDENCIA_LER_MODELOS,
  sugestaoDoS1,
  fraseDosCaVencidos,
  valoresConfirmaveis,
} from "./entrada-do-estudo";
import type { GeometriaIfc, PavimentoIfc } from "./geometria-ifc";

const RET: [number, number][] = [
  [0, 0],
  [20, 0],
  [20, 10],
  [0, 10],
];

function pavimentos(n: number, deslocamento = 0, prefixo = "E"): PavimentoIfc[] {
  return Array.from({ length: n }, (_, i) => ({
    globalId: `${prefixo}${i}`,
    nome: i === 0 ? "Térreo" : `Pavimento ${i}`,
    cota: i * 3 + deslocamento,
    contorno: RET,
    zMin: i * 3,
    zMax: i * 3 + 3,
    avisosCota: [],
    avisosContorno: [],
  }));
}

const estrutural: GeometriaIfc = {
  uploadId: "up-est",
  predios: [{ globalId: "B1", nome: "Torre A", pavimentos: pavimentos(10), topo: 30 }],
};
const arquitetura: GeometriaIfc = {
  uploadId: "up-arq",
  predios: [{ globalId: "B9", nome: "Torre A", pavimentos: pavimentos(10, 0.02, "A"), topo: 30.5 }],
};

const EM = "2026-12-17T12:00:00.000Z";

function lido(): ConteudoVento {
  const c = aplicarLeituraDosModelos(conteudoVazio(), {
    geometrias: [estrutural, arquitetura],
    estruturalUploadId: "up-est",
    arquiteturaUploadId: "up-arq",
    lidoEm: EM,
  });
  return { ...c, v0: { sugerido: 30, valor: 30 }, categoria: "IV" };
}

function tudoConfirmado(c: ConteudoVento): ConteudoVento {
  let doc = c;
  for (const item of Object.keys(valoresConfirmaveis(doc)) as (keyof ReturnType<typeof valoresConfirmaveis>)[]) {
    doc = confirmarItem(doc, item, "Engenheira", EM);
  }
  return doc;
}

describe("entradaDoEstudo", () => {
  it("documento com geometria e tudo confirmado → zero pendências e a entrada do motor", () => {
    const doc = tudoConfirmado(lido());
    const { entrada, pendencias } = entradaDoEstudo(doc);
    expect(pendencias).toEqual([]);
    expect(entrada).not.toBeNull();
    expect(entrada!.pavimentos).toHaveLength(10);
    expect(entrada!.topo).toBe(30.5); // o maior topo dos modelos usados
    expect(entrada!.cotaTerreno).toBe(0); // térreo pelo nome
    expect(entrada!.faixas).toEqual([{ nome: "Torre", primeiro: 0, ultimo: 9, larguraU: 20, larguraV: 10 }]);
    // O cálculo do estudo é o do motor sobre essa entrada.
    const calc = calculoDoEstudo(doc);
    expect(calc.resultado).toEqual(calcularEdificio(entrada!));
    expect(calc.pendencias).toEqual([]);
  });

  it("mudar o V0 depois de confirmar volta a pendente (nao_confirmado, alvo v0)", () => {
    const doc = tudoConfirmado(lido());
    const mudado = { ...doc, v0: { ...doc.v0, valor: 32 } };
    const { pendencias } = entradaDoEstudo(mudado);
    expect(pendencias).toHaveLength(1);
    expect(pendencias[0]).toMatchObject({ codigo: "nao_confirmado", alvo: "v0" });
  });

  it("sem geometria → entrada nula e a pendência de ler os modelos", () => {
    const { entrada, pendencias } = entradaDoEstudo({ ...conteudoVazio(), v0: { sugerido: null, valor: 30 }, categoria: "IV" });
    expect(entrada).toBeNull();
    expect(pendencias.map((p) => p.mensagem)).toContain(PENDENCIA_LER_MODELOS);
  });

  it("sem categoria → pendência e entrada nula", () => {
    const doc = tudoConfirmado({ ...lido(), categoria: null });
    const { entrada, pendencias } = entradaDoEstudo(doc);
    expect(entrada).toBeNull();
    expect(pendencias.map((p) => p.mensagem)).toEqual([PENDENCIA_CATEGORIA]);
  });

  it("modelos em origens diferentes: pendência cotas_nao_batem", () => {
    const longe: GeometriaIfc = { ...arquitetura, predios: [{ ...arquitetura.predios[0], pavimentos: pavimentos(10, 50, "A") }] };
    const c = aplicarLeituraDosModelos(conteudoVazio(), {
      geometrias: [estrutural, longe],
      estruturalUploadId: "up-est",
      arquiteturaUploadId: "up-arq",
      lidoEm: EM,
    });
    const doc = tudoConfirmado({ ...c, v0: { sugerido: 30, valor: 30 }, categoria: "IV" });
    const r = entradaDoEstudo(doc);
    expect(r.pendencias.map((p) => p.codigo)).toContain("cotas_nao_batem");
    // Spec 5.3: avisa e não calcula.
    expect(r.entrada).toBeNull();
  });

  it("Ca manual sem justificativa vira pendência", () => {
    const doc = tudoConfirmado(lido());
    const { pendencias } = entradaDoEstudo(definirCaManual(doc, "0:0", { valor: 1.2, justificativa: "" }));
    expect(pendencias.map((p) => p.codigo)).toEqual(["entrada_incompleta"]);
  });

  it("a confirmação do S1 caduca quando o terreno lido muda", () => {
    const doc = tudoConfirmado(lido());
    const plano = Array.from({ length: 11 }, (_, i) => ({ distancia: (i - 5) * 30, cota: 10 }));
    const comTerreno = aplicarTerreno(doc, { perfis: { 0: plano, 90: plano, 180: plano, 270: plano }, avisos: {} }, EM, lugarDaLeitura(doc), alturaDeReferencia(doc));
    const itens = entradaDoEstudo(comTerreno).pendencias.map((p) => p.alvo);
    expect(itens).toEqual(["s1_0", "s1_90", "s1_180", "s1_270"]);
    expect(sugestaoDoS1(comTerreno, 0, alturaDeReferencia(comTerreno))?.params).toEqual({ tipo: "plano" });
  });

  it("toda sugestão do terreno, também a de plano, leva a nota da grade de 30 m", () => {
    const plano = Array.from({ length: 11 }, (_, i) => ({ distancia: (i - 5) * 30, cota: 10 }));
    const comTerreno = aplicarTerreno(lido(), { perfis: { 0: plano, 90: plano, 180: plano, 270: plano }, avisos: {} }, EM, lugarDaLeitura(lido()), alturaDeReferencia(lido()));
    expect(sugestaoDoS1(comTerreno, 0, alturaDeReferencia(comTerreno))?.nota).toBe(NOTA_TERRENO_GRADE);
  });

  it("a geometria do documento pareia os pavimentos e avisa o que precisa", () => {
    const g = geometriaDoDocumento(lido());
    expect(g.ok).toBe(true);
    if (g.ok) {
      expect(g.pareamento?.every((p) => p.arquitetura !== null)).toBe(true);
      expect(g.origensDiferentes).toBe(false);
    }
  });
});

describe("modeloMudou", () => {
  it("o upload lido não é mais o vigente da série → true", () => {
    const doc = lido();
    expect(modeloMudou(doc, { estrutural: "up-est", arquitetura: "up-arq" })).toBe(false);
    expect(modeloMudou(doc, { estrutural: "up-est-v2", arquitetura: "up-arq" })).toBe(true);
    expect(modeloMudou(doc, { estrutural: "up-est", arquitetura: null })).toBe(true);
    expect(modeloMudou(conteudoVazio(), { estrutural: null, arquitetura: null })).toBe(false);
  });
});

describe("encadearFaixas", () => {
  const f = (nome: string, primeiro: number, ultimo: number) => ({ nome, primeiro, ultimo, larguraU: 20, larguraV: 10 });

  it("cada faixa começa logo depois da de baixo; a primeira no primeiro pavimento acima do terreno; a última vai ao topo", () => {
    const r = encadearFaixas([f("Embasamento", 0, 2), f("Torre", 7, 5)], 1, 10);
    expect(r.map((x) => [x.primeiro, x.ultimo])).toEqual([
      [1, 2],
      [3, 9],
    ]);
  });

  it("o último de uma faixa nunca come o pavimento que as de cima precisam", () => {
    const r = encadearFaixas([f("A", 0, 9), f("B", 0, 0), f("C", 0, 0)], 0, 10);
    expect(r.map((x) => [x.primeiro, x.ultimo])).toEqual([
      [0, 7],
      [8, 8],
      [9, 9],
    ]);
  });

  it("sem pavimento acima do terreno, devolve as faixas como vieram", () => {
    const faixas = [f("A", 0, 3)];
    expect(encadearFaixas(faixas, -1, 10)).toEqual(faixas);
  });
});

describe("etapaDoAlvo", () => {
  it("leva cada alvo de pendência à etapa onde se corrige", () => {
    expect(etapaDoAlvo("v0")).toBe("local");
    expect(etapaDoAlvo("local")).toBe("local");
    expect(etapaDoAlvo("modelos")).toBe("modelos");
    expect(etapaDoAlvo("faixas")).toBe("modelos");
    expect(etapaDoAlvo("pareamento")).toBe("modelos");
    expect(etapaDoAlvo("cota_terreno")).toBe("modelos");
    expect(etapaDoAlvo("s1_90")).toBe("terreno");
    expect(etapaDoAlvo("terreno:180")).toBe("terreno");
    expect(etapaDoAlvo("escolhas")).toBe("escolhas");
    expect(etapaDoAlvo("ca:0:90")).toBe("resultado");
    expect(etapaDoAlvo("1:0")).toBe("resultado");
    expect(etapaDoAlvo(undefined)).toBe("resultado");
  });
});

describe("sugestaoDoS1", () => {
  it("sugere medidas ao centímetro e ângulo ao centésimo de grau (o que o engenheiro lê no campo é o que entra na conta)", () => {
    // Encosta de 40 m em 150 m, com o topo 100 m a barlavento do prédio.
    const perfil = Array.from({ length: 121 }, (_, i) => {
      const x = -3000 + i * 33.3333;
      return { distancia: x, cota: x < -250 ? 0.123456 : x > -100 ? 40.987654 : 0.123456 + ((x + 250) / 150) * 40.864198 };
    });
    perfil.push({ distancia: 0, cota: 40.987654 });
    perfil.sort((a, b) => a.distancia - b.distancia);
    const base = lido();
    const doc: ConteudoVento = { ...base, terreno: { perfis: { 0: perfil, 90: perfil, 180: perfil, 270: perfil }, lidoEm: EM, lidoPara: lugarDaLeitura(base), avisos: {} } };
    const s = sugestaoDoS1(doc, 0, alturaDeReferencia(doc));
    expect(s?.params.tipo).toBe("talude");
    if (s?.params.tipo !== "talude") return;
    for (const v of [s.params.dt, s.params.thetaGraus, s.params.distanciaAB, s.params.distanciaDeB]) {
      expect(v).toBe(Math.round(v * 100) / 100);
    }
  });
});

describe("tolerância da leitura do terreno", () => {
  const plano = Array.from({ length: 11 }, (_, i) => ({ distancia: (i - 5) * 30, cota: 10 }));
  const perfis = { 0: plano, 90: plano, 180: plano, 270: plano };
  const lidoEm = (local: ConteudoVento["local"]) => {
    const base = { ...lido(), local };
    return aplicarTerreno(base, { perfis, avisos: {} }, EM, lugarDaLeitura(base), alturaDeReferencia(base));
  };
  const LOCAL = { latitude: -9.65, longitude: -35.73, norteGraus: 0, deOndeVeio: "digitado" as const };
  /** Longitude deslocada `m` metros para leste na latitude do ponto. */
  const lonMais = (m: number) => LOCAL.longitude + m / (111_195 * Math.cos((LOCAL.latitude * Math.PI) / 180));

  it("distância no chão e diferença de ângulo", () => {
    expect(distanciaNoChao({ latitude: -8, longitude: -35 }, { latitude: -8, longitude: -34.999 })).toBeCloseTo(110.1, 0);
    expect(diferencaDeAngulo(359, 1)).toBe(2);
    expect(diferencaDeAngulo(-90, 270)).toBe(0);
  });
  it("ponto a 99 m: os perfis valem; a 101 m, não", () => {
    const doc = lidoEm(LOCAL);
    expect(perfisValidos({ ...doc, local: { ...doc.local, longitude: lonMais(99) } })).toEqual(perfis);
    expect(perfisValidos({ ...doc, local: { ...doc.local, longitude: lonMais(101) } })).toBeNull();
  });
  it("norte a 1,9°: vale; a 2,1°: não; −1 lido como 359: vale", () => {
    const doc = lidoEm(LOCAL);
    expect(perfisValidos({ ...doc, local: { ...doc.local, norteGraus: 1.9 } })).toEqual(perfis);
    expect(perfisValidos({ ...doc, local: { ...doc.local, norteGraus: 2.1 } })).toBeNull();
    const d359 = lidoEm({ ...LOCAL, norteGraus: 359 });
    expect(perfisValidos({ ...d359, local: { ...d359.local, norteGraus: -1 } })).toEqual(perfis);
  });
  it("eixos U/V seguem exatos; latitude apagada derruba a leitura", () => {
    const doc = lidoEm(LOCAL);
    expect(perfisValidos({ ...doc, eixos: { anguloGraus: doc.eixos.anguloGraus + 0.1 } })).toBeNull();
    expect(perfisValidos({ ...doc, local: { ...doc.local, latitude: null } })).toBeNull();
  });
  it("desvio da leitura: metros e graus entre o ponto lido e o atual", () => {
    const doc = lidoEm(LOCAL);
    expect(desvioDaLeitura(doc)).toEqual({ metros: 0, graus: 0 });
    const d = desvioDaLeitura({ ...doc, local: { ...doc.local, longitude: lonMais(50), norteGraus: 1 } });
    expect(d?.metros).toBeCloseTo(50, 0);
    expect(d?.graus).toBeCloseTo(1, 9);
    expect(desvioDaLeitura({ ...doc, local: { ...doc.local, norteGraus: 5 } })).toBeNull();
  });
  it("ajuste fino depois de confirmar: os S1 continuam confirmados; mais que a tolerância, voltam a pedir", () => {
    const doc = tudoConfirmado(lidoEm(LOCAL));
    const s1 = ["s1_0", "s1_90", "s1_180", "s1_270"];
    const perto = alvos({ ...doc, local: { ...doc.local, longitude: lonMais(30), norteGraus: 1 } });
    for (const item of s1) expect(perto).not.toContain(item);
    const longe = alvos({ ...doc, local: { ...doc.local, longitude: lonMais(150) } });
    for (const item of s1) expect(longe).toContain(item);
  });
  it("frase do desvio: nula no mesmo ponto; com metros e graus quando a leitura veio de perto", () => {
    const doc = lidoEm(LOCAL);
    expect(fraseDoDesvioDaLeitura(doc)).toBeNull();
    expect(fraseDoDesvioDaLeitura({ ...doc, local: { ...doc.local, longitude: lonMais(50), norteGraus: 1 } })).toBe(
      "Terreno lido a 50 m do ponto atual e com o norte 1° diferente do atual; a leitura vale até 100 m e 2°.",
    );
    expect(fraseDoDesvioDaLeitura({ ...doc, local: { ...doc.local, norteGraus: 1 } })).toBe(
      "Terreno lido com o norte 1° diferente do atual; a leitura vale até 100 m e 2°.",
    );
  });
});

describe("terreno lido para outro lugar ou outro giro", () => {
  const plano = Array.from({ length: 11 }, (_, i) => ({ distancia: (i - 5) * 30, cota: 10 }));
  const perfis = { 0: plano, 90: plano, 180: plano, 270: plano };
  const S1 = ["s1_0", "s1_90", "s1_180", "s1_270"];
  const pronto = () => {
    const base = lido();
    return tudoConfirmado(aplicarTerreno(base, { perfis, avisos: {} }, EM, lugarDaLeitura(base), alturaDeReferencia(base)));
  };

  it("enquanto o local, o norte e os eixos são os da leitura, os perfis valem", () => {
    expect(perfisValidos(pronto())).toEqual(perfis);
    expect(entradaDoEstudo(pronto()).pendencias).toEqual([]);
  });

  it.each([
    ["latitude", (d: ConteudoVento) => ({ ...d, local: { ...d.local, latitude: -9.65, longitude: -35.73 } })],
    ["norte", (d: ConteudoVento) => ({ ...d, local: { ...d.local, norteGraus: 30 } })],
    ["eixos", (d: ConteudoVento) => ({ ...d, eixos: { anguloGraus: 20.6 } })],
  ])("mudou %s: o perfil deixa de valer e o S1 das quatro direções pede nova confirmação", (_, mudar) => {
    const doc = mudar(pronto());
    expect(perfisValidos(doc)).toBeNull();
    expect(sugestaoDoS1(doc, 0, alturaDeReferencia(doc))).toBeNull();
    expect(entradaDoEstudo(doc).pendencias.map((p) => p.alvo)).toEqual(expect.arrayContaining(S1));
  });

  it("sem perfil lido, girar os eixos também caduca o S1 informado à mão", () => {
    const doc = { ...tudoConfirmado(lido()), eixos: { anguloGraus: 45 } };
    expect(entradaDoEstudo(doc).pendencias.map((p) => p.alvo)).toEqual(expect.arrayContaining(S1));
  });
});

// ─── Rodada de correção 1 (revisão da Task 12) ───────────────────────────────────────────────────────────────────

const alvos = (doc: ConteudoVento) => entradaDoEstudo(doc).pendencias.map((p) => p.alvo);
const retangulo = (u: number, v: number): [number, number][] => [[0, 0], [u, 0], [u, v], [0, v]];

/** Pavimentos a cada `passo` m, com a planta dada. */
function torre(n: number, passo: number, planta = RET, prefixo = "E"): PavimentoIfc[] {
  return pavimentos(n, 0, prefixo).map((p, i) => ({ ...p, cota: i * passo, zMin: i * passo, zMax: (i + 1) * passo, contorno: planta }));
}

/** Estudo só com a estrutura, V0 e categoria preenchidos, tudo confirmado. */
function soEstrutura(predios: GeometriaIfc["predios"], base: ConteudoVento = conteudoVazio()): ConteudoVento {
  const c = aplicarLeituraDosModelos(base, {
    geometrias: [{ uploadId: "up-est", predios }],
    estruturalUploadId: "up-est",
    arquiteturaUploadId: null,
    lidoEm: EM,
  });
  return { ...c, v0: { ...c.v0, valor: c.v0.valor || 30 }, categoria: c.categoria ?? "IV" };
}
const predioA = (over: Partial<GeometriaIfc["predios"][number]> = {}) => ({ globalId: "A", nome: "Torre A", pavimentos: torre(10, 2.8), topo: 29, ...over });
const forcaTotal = (doc: ConteudoVento) => calculoDoEstudo(doc).resultado!.porDirecao[0]!.reduce((s, l) => s + l.forca, 0);

describe("C1 — o V0 confirmado vale para o local", () => {
  it("Maceió com V0 30 confirmado; coordenadas de Porto Alegre: o V0 pede nova confirmação", () => {
    const maceio = tudoConfirmado({ ...lido(), local: { latitude: -9.65, longitude: -35.73, norteGraus: 0, deOndeVeio: "digitado" } });
    expect(entradaDoEstudo(maceio).pendencias).toEqual([]);
    let poa: ConteudoVento = { ...maceio, v0: { ...maceio.v0, sugerido: 45 }, local: { ...maceio.local, latitude: -30.03, longitude: -51.23 } };
    for (const d of [0, 90, 180, 270] as const) poa = confirmarItem(poa, `s1_${d}`, "Eng.", EM);
    expect(alvos(poa)).toEqual(["v0", "escolhas"]); // a rugosidade e a vizinhança também são do lugar
  });
});

describe("C2 — reler os modelos ou trocar de prédio caduca o que depende da geometria", () => {
  it("só estrutura, pé-direito 2,80 → 3,40 m: faixas e cota do terreno pedem nova confirmação", () => {
    const antes = tudoConfirmado(soEstrutura([predioA()]));
    expect(entradaDoEstudo(antes).pendencias).toEqual([]);
    const depois = soEstrutura([predioA({ pavimentos: torre(10, 3.4), topo: 35 })], antes);
    expect(forcaTotal(depois)).toBeGreaterThan(forcaTotal(antes) * 1.2);
    expect(alvos(depois)).toEqual(expect.arrayContaining(["faixas", "cota_terreno"]));
  });

  it("só o topo muda (+4 m): pede nova confirmação, com e sem arquitetura", () => {
    const antes = tudoConfirmado(soEstrutura([predioA()]));
    expect(alvos(soEstrutura([predioA({ topo: 33 })], antes))).toEqual(expect.arrayContaining(["faixas", "cota_terreno"]));

    const comArq = tudoConfirmado(lido());
    const reservatorio = aplicarLeituraDosModelos(comArq, {
      geometrias: [estrutural, { ...arquitetura, predios: [{ ...arquitetura.predios[0], topo: 34.5 }] }],
      estruturalUploadId: "up-est",
      arquiteturaUploadId: "up-arq",
      lidoEm: EM,
    });
    expect(alvos(reservatorio)).toEqual(expect.arrayContaining(["pareamento", "faixas", "cota_terreno"]));
  });

  it("IFC com duas torres: nada é escolhido sozinho, e trocar de torre caduca as confirmações", () => {
    const b = predioA({ globalId: "B", nome: "Torre B", pavimentos: torre(13, 2.8), topo: 37.4 });
    const duas = soEstrutura([predioA(), b]);
    expect(duas.modelos.predioGlobalId).toBeNull();
    expect(entradaDoEstudo(duas).pendencias.map((p) => p.mensagem)).toContain(PENDENCIA_PREDIO);
    expect(entradaDoEstudo(duas).entrada).toBeNull();

    const naA = tudoConfirmado(escolherPredio(duas, "A"));
    expect(entradaDoEstudo(naA).pendencias).toEqual([]);
    expect(alvos(escolherPredio(naA, "B"))).toEqual(expect.arrayContaining(["faixas", "cota_terreno"]));
    // Torres idênticas: só o prédio muda, e mesmo assim pede conferência.
    const gemeas = tudoConfirmado(escolherPredio(soEstrutura([predioA(), predioA({ globalId: "B" })]), "A"));
    expect(alvos(escolherPredio(gemeas, "B"))).toEqual(expect.arrayContaining(["faixas", "cota_terreno"]));
    // Reler com a escolha feita a mantém; um prédio só é escolhido.
    expect(soEstrutura([predioA(), b], naA).modelos.predioGlobalId).toBe("A");
    expect(soEstrutura([predioA()]).modelos.predioGlobalId).toBe("A");
  });
});

describe("C3 — as larguras das faixas valem para o giro em que foram medidas", () => {
  const planta = retangulo(20, 12);
  const base = () => tudoConfirmado(soEstrutura([predioA({ pavimentos: torre(10, 2.8, planta) })]));

  it("girar os eixos a 90°: as faixas caducam, a tela avisa e só remede se pedirem", () => {
    let girado: ConteudoVento = { ...base(), eixos: { anguloGraus: 90 } };
    for (const i of ["eixos", "s1_0", "s1_90", "s1_180", "s1_270"] as const) girado = confirmarItem(girado, i, "Eng.", EM);
    expect(alvos(girado)).toEqual(["faixas"]);
    expect(girado.faixas[0]).toMatchObject({ larguraU: 20, larguraV: 12 }); // nada recalculado em silêncio
    expect(avisoDasLarguras(girado)).toEqual({ medidas: 0, agora: 90 });
    const remedido = remedirLarguras(girado);
    expect(remedido.faixas[0]).toMatchObject({ larguraU: 12, larguraV: 20, nome: "Torre", primeiro: 0, ultimo: 9 });
    expect(avisoDasLarguras(remedido)).toBeNull();
  });

  it("confirmar as larguras digitadas no giro novo também encerra o aviso", () => {
    const girado: ConteudoVento = { ...base(), eixos: { anguloGraus: 90 } };
    expect(avisoDasLarguras(confirmarItem(girado, "faixas", "Eng.", EM))).toBeNull();
  });
});

describe("toda entrada do motor tem confirmação ou pendência que a cobre", () => {
  const comTudo = () => tudoConfirmado(lido());
  // Uma mudança no documento por campo de EntradaEdificio. `Record` sobre as chaves: campo novo não compila sem caso.
  const MUDANCAS: Record<keyof EntradaEdificio, (d: ConteudoVento) => ConteudoVento> = {
    v0: (d) => ({ ...d, v0: { ...d.v0, valor: 31 } }),
    categoria: (d) => ({ ...d, categoria: "II" }),
    grupoS3: (d) => ({ ...d, grupoS3: "1" }),
    turbulencia: (d) => ({ ...d, turbulencia: "alta" }),
    vizinhanca: (d) => ({ ...d, vizinhanca: true }),
    fv: (d) => ({ ...d, fv: 1.3 }),
    ct: (d) => ({ ...d, ct: 0.04 }),
    sistema: (d) => ({ ...d, sistema: "concreto_com_cortinas" }),
    cotaTerreno: (d) => ({ ...d, cotaTerreno: -1 }),
    topo: (d) => ({ ...d, modelos: { ...d.modelos, geometria: d.modelos.geometria.map((g) => ({ ...g, predios: g.predios.map((p) => ({ ...p, topo: p.topo + 2 })) })) } }),
    pavimentos: (d) => ({
      ...d,
      modelos: {
        ...d.modelos,
        geometria: d.modelos.geometria.map((g) => ({ ...g, predios: g.predios.map((p) => ({ ...p, pavimentos: p.pavimentos.map((x, i) => (i === 5 ? { ...x, cota: x.cota + 0.3 } : x)) })) })),
      },
    }),
    faixas: (d) => ({ ...d, faixas: d.faixas.map((f) => ({ ...f, larguraU: f.larguraU + 1 })) }),
    s1: (d) => ({ ...d, s1: { ...d.s1, 90: { tipo: "direto", valor: 1.1 } } }),
    caManual: (d) => ({ ...d, caManual: { "0:0": { valor: 1.3, justificativa: "Ensaio", base: null, rotulo: "" } } }),
  };

  it.each(Object.keys(MUDANCAS) as (keyof EntradaEdificio)[])("%s", (campo) => {
    const antes = comTudo();
    expect(entradaDoEstudo(antes).pendencias).toEqual([]);
    const depois = MUDANCAS[campo](antes);
    expect(entradaDoEstudo(depois).pendencias.length).toBeGreaterThan(0);
  });

  it("alta turbulência, vizinhança e fv dependem da altura: mudou o prédio, as escolhas caducam", () => {
    const alta = tudoConfirmado({ ...soEstrutura([predioA()]), turbulencia: "alta" });
    expect(alvos(soEstrutura([predioA({ topo: 33 })], alta))).toContain("escolhas");
    const padrao = tudoConfirmado(soEstrutura([predioA()]));
    expect(alvos(soEstrutura([predioA({ topo: 33 })], padrao))).not.toContain("escolhas");
  });
});

describe("I1 — o estudo recusa exatamente o que o servidor recusa", () => {
  const comPavs = (pavs: PavimentoIfc[], topo: number) => soEstrutura([predioA({ pavimentos: pavs, topo })]);
  const trocar = (i: number, cota: number) => torre(10, 2.8).map((p, k) => (k === i ? { ...p, cota } : p));
  const faixa = (primeiro: number, ultimo: number, u = 20) => ({ nome: "F", primeiro, ultimo, larguraU: u, larguraV: 10 });
  const feicao = { tipo: "talude", dt: 10, thetaGraus: 20, distanciaAB: 20, distanciaDeB: 0 } as const;
  const bom = () => soEstrutura([predioA()]);
  const CASOS: [string, () => ConteudoVento][] = [
    ["válido", bom],
    ["laje superior em 28 m, topo em 27 m", () => comPavs(torre(11, 2.8), 27)],
    ["duas cotas iguais longe uma da outra na lista", () => comPavs(trocar(6, 5.6), 29)],
    ["pavimento fora de ordem", () => comPavs(trocar(6, 1), 29)],
    ["terreno acima do topo", () => ({ ...bom(), cotaTerreno: 100 })],
    ["terreno acima de todos os pavimentos", () => ({ ...bom(), cotaTerreno: 28 })],
    ["sem faixa", () => ({ ...bom(), faixas: [] })],
    ["faixa com lacuna", () => ({ ...bom(), faixas: [faixa(0, 3), faixa(5, 9)] })],
    ["faixa sobreposta", () => ({ ...bom(), faixas: [faixa(0, 4), faixa(4, 9)] })],
    ["faixa além do último pavimento", () => ({ ...bom(), faixas: [faixa(0, 12)] })],
    ["faixas que param antes do topo", () => ({ ...bom(), faixas: [faixa(0, 5)] })],
    ["largura zero", () => ({ ...bom(), faixas: [faixa(0, 9, 0)] })],
    ["largura negativa", () => ({ ...bom(), faixas: [faixa(0, 9, -2)] })],
    ["V0 zero", () => ({ ...bom(), v0: { sugerido: null, valor: 0 } })],
    ["fv zero", () => ({ ...bom(), fv: 0 })],
    ["S1 direto zero", () => ({ ...bom(), s1: { ...bom().s1, 90: { tipo: "direto", valor: 0 } } })],
    ["talude com dt negativo", () => ({ ...bom(), s1: { ...bom().s1, 0: { ...feicao, dt: -1 } } })],
    ["envoltória com inclinação negativa", () => ({ ...bom(), s1: { ...bom().s1, 0: { tipo: "envoltoria", feicoes: [{ ...feicao, thetaGraus: -1 }] } } })],
    ["aço baixo demais (T1 negativo)", () => ({ ...comPavs(torre(1, 1), 1), sistema: "aco_soldada" })],
  ];

  it.each(CASOS)("%s", (nome, montar) => {
    const doc = montar();
    const geo = geometriaDoDocumento(doc);
    if (!geo.ok) throw new Error(geo.motivo);
    const noServidor = entradaEdificioSchema.safeParse(montarEntrada(doc, geo));
    const { entrada, pendencias } = entradaDoEstudo(doc);
    expect(noServidor.success).toBe(nome === "válido");
    expect(entrada !== null).toBe(noServidor.success);
    expect(pendencias.some((p) => p.codigo === "entrada_incompleta")).toBe(!noServidor.success);
  });

  it("M5: cota repetida e fora de ordem têm frases diferentes", () => {
    const msg = (d: ConteudoVento) => entradaDoEstudo(d).pendencias.map((p) => p.mensagem).join(" ");
    expect(msg(comPavs(trocar(6, 1), 29))).not.toContain("mesma cota");
    expect(msg(comPavs(trocar(6, 1), 29))).toContain("abaixo");
  });
});

describe("I2 — a proposta de faixas sempre cabe no documento", () => {
  it("16 pavimentos com 4 sem planta: uma faixa, com aviso", () => {
    const pavs = torre(16, 3).map((p, i) => ([3, 6, 9, 12].includes(i) ? { ...p, contorno: [] } : p));
    const doc = soEstrutura([predioA({ pavimentos: pavs, topo: 48 })]);
    expect(doc.faixas).toHaveLength(1);
    expect(calculoDoEstudo(doc).avisos.filter((a) => a.includes("faixa vizinha"))).toHaveLength(4);
    expect(conteudoSchema.safeParse(doc).success).toBe(true);
  });

  it("torre que muda de planta em todo pavimento: as menores mudanças se juntam até caber no limite", () => {
    const pavs = torre(60, 3).map((p, i) => ({ ...p, contorno: retangulo(i % 2 ? 20 : 30 + i, 12) }));
    const doc = soEstrutura([predioA({ pavimentos: pavs, topo: 180 })]);
    expect(doc.faixas.length).toBeLessThanOrEqual(MAX_FAIXAS);
    expect(conteudoSchema.safeParse(doc).success).toBe(true);
    expect(entradaDoEstudo(doc).entrada).not.toBeNull();
  });
});

describe("I4 — o Ca manual vale só para a faixa em que foi justificado", () => {
  const JUST = "Ensaio em túnel de vento, relatório 12/2026";
  const base = () =>
    tudoConfirmado(
      definirCaManual(soEstrutura([predioA({ pavimentos: torre(10, 2.8, retangulo(40, 20)) })]), "0:90", { valor: 1.3, justificativa: JUST }),
    );
  const largura = (d: ConteudoVento, u: number): ConteudoVento => ({ ...d, faixas: d.faixas.map((f) => ({ ...f, larguraU: u })) });

  it("largura 40 → 20 m: o 1,30 sai da conta, vira pendência e a justificativa fica à mão", () => {
    const doc = base();
    expect(entradaDoEstudo(doc).entrada!.caManual).toEqual({ "0:90": { valor: 1.3, justificativa: JUST } });
    const mudado = confirmarItem(largura(doc, 20), "faixas", "Eng.", EM);
    const r = entradaDoEstudo(mudado);
    expect(r.entrada!.caManual).toEqual({});
    expect(r.pendencias.map((p) => p.alvo)).toEqual(["ca:0:90"]);
    expect(caVencidos(mudado)).toEqual([expect.objectContaining({ chave: "0:90", valor: 1.3, justificativa: JUST, podeUsar: true })]);

    expect(entradaDoEstudo(descartarCaManual(mudado, "0:90")).pendencias).toEqual([]);
    const reusado = reusarCaManual(mudado, "0:90");
    expect(entradaDoEstudo(reusado).entrada!.caManual["0:90"]).toEqual({ valor: 1.3, justificativa: JUST });
    expect(caVencidos(largura(mudado, 40))).toEqual([]); // voltou ao que foi justificado
  });

  it.each([
    ["cota do terreno", (d: ConteudoVento) => ({ ...d, cotaTerreno: -1 })],
    ["altura (releitura)", (d: ConteudoVento) => soEstrutura([predioA({ pavimentos: torre(10, 2.8, retangulo(40, 20)), topo: 33 })], d)],
    ["turbulência", (d: ConteudoVento) => ({ ...d, turbulencia: "alta" as const })],
  ])("também vence ao mudar: %s", (_, mudar) => {
    expect(caVencidos(mudar(base()))).toHaveLength(1);
  });

  it("digitar por cima de um vencido, incluir faixa e remover faixa não perdem o texto", () => {
    const vencido = largura(base(), 20);
    const porCima = definirCaManual(vencido, "0:90", { valor: 1.1, justificativa: "Novo" });
    expect(entradaDoEstudo(porCima).entrada!.caManual).toEqual({ "0:90": { valor: 1.1, justificativa: "Novo" } });
    expect(caVencidos(porCima).map((c) => [c.justificativa, c.podeUsar])).toEqual([[JUST, false]]);

    const comEmbasamento = inserirFaixaEmbaixo(base());
    expect(comEmbasamento.faixas).toHaveLength(2);
    expect(Object.keys(comEmbasamento.caManual)).toEqual(["1:90"]); // seguiu a faixa dele
    const semTorre = removerFaixa(comEmbasamento, 1);
    expect(caVencidos(semTorre).map((c) => c.justificativa)).toEqual([JUST]);
  });

  it("reler o mesmo modelo não apaga o Ca manual", () => {
    const doc = base();
    const relido = soEstrutura([predioA({ pavimentos: torre(10, 2.8, retangulo(40, 20)) })], doc);
    expect(entradaDoEstudo(relido).entrada!.caManual).toEqual({ "0:90": { valor: 1.3, justificativa: JUST } });
  });
});

describe("I5 — o aviso do terreno fica no documento", () => {
  const MAR = "trecho sem dado tratado como mar (cota 0 m)";
  const plano = Array.from({ length: 11 }, (_, i) => ({ distancia: (i - 5) * 30, cota: 10 }));

  it("sobrevive a salvar e reabrir e aparece nos avisos do estudo, enquanto os perfis valem", () => {
    const base = lido();
    const doc = aplicarTerreno(base, { perfis: { 0: plano, 90: plano, 180: plano, 270: plano }, avisos: { 90: MAR } }, EM, lugarDaLeitura(base), alturaDeReferencia(base));
    const reaberto = conteudoSchema.parse(JSON.parse(JSON.stringify(doc)));
    expect(reaberto.terreno.avisos).toEqual({ 90: MAR });
    expect(calculoDoEstudo(reaberto).avisos).toContain(`Terreno, vento a 90°: ${MAR}.`);
    const girado = { ...reaberto, eixos: { anguloGraus: 30 } };
    expect(calculoDoEstudo(girado).avisos.join()).not.toContain(MAR);
    // Documento gravado antes deste campo continua abrindo.
    const { perfis, lidoEm, lidoPara } = doc.terreno;
    expect(conteudoSchema.safeParse({ ...doc, terreno: { perfis, lidoEm, lidoPara } }).success).toBe(true);
  });
});

// ─── Rodada de correção 2 ────────────────────────────────────────────────────────────────────────────────────────

describe("N1 — as faixas dependem da cota do terreno", () => {
  // Térreo 60 × 60 m na cota 0 e torre 20 × 12 m: no chão, a planta do térreo não é fachada.
  const pavs = () => torre(10, 2.8, retangulo(20, 12)).map((p, i) => (i === 0 ? { ...p, contorno: retangulo(60, 60) } : p));
  const base = () => tudoConfirmado(soEstrutura([predioA({ pavimentos: pavs() })]));

  it("terreno de 0 para −3,00 m: confirmar só a cota não basta, as faixas pedem conferência", () => {
    const antes = base();
    expect(antes.faixas).toEqual([{ nome: "Torre", primeiro: 0, ultimo: 9, larguraU: 20, larguraV: 12 }]);
    expect(entradaDoEstudo(antes).pendencias).toEqual([]);
    const depois = confirmarItem(mudarCotaTerreno(antes, -3), "cota_terreno", "Eng.", EM);
    expect(alvos(depois)).toEqual(["faixas"]);
    expect(depois.faixas).toEqual(antes.faixas); // nada recalculado em silêncio
  });

  it("avisa e, se pedirem, propõe de novo: o térreo ganha a faixa dele e a força sobe", () => {
    const baixado = mudarCotaTerreno(base(), -3);
    expect(avisoDoTerrenoNasFaixas(baixado)).toEqual({ medidas: 0, agora: -3 });
    // Medir as larguras não separa o térreo: o aviso fica.
    expect(avisoDoTerrenoNasFaixas(remedirLarguras(baixado))).not.toBeNull();
    const proposto = reproporFaixas(baixado);
    expect(avisoDoTerrenoNasFaixas(proposto)).toBeNull();
    expect(proposto.faixas.map((f) => [f.nome, f.larguraU, f.larguraV])).toEqual([["Embasamento", 60, 60], ["Torre", 20, 12]]);
    const comCa = (["0:0", "0:90"] as const).reduce((d, c) => definirCaManual(d, c, { valor: 1.1, justificativa: "Teste" }), proposto);
    expect(forcaTotal(comCa)).toBeGreaterThan(forcaTotal(baixado) * 1.15);
  });

  it("conferir as faixas à mão também encerra o aviso, e voltar à cota de antes volta ao confirmado", () => {
    const baixado = mudarCotaTerreno(base(), -3);
    expect(avisoDoTerrenoNasFaixas(confirmarItem(baixado, "faixas", "Eng.", EM))).toBeNull();
    expect(entradaDoEstudo(mudarCotaTerreno(baixado, 0)).pendencias).toEqual([]);
    expect(avisoDoTerrenoNasFaixas(base())).toBeNull();
  });
});

describe("dependências indiretas dos itens confirmados", () => {
  const base = () => tudoConfirmado(soEstrutura([predioA()]));
  const comGeometria = (d: ConteudoVento, pavs: PavimentoIfc[]): ConteudoVento => ({
    ...d,
    modelos: { ...d.modelos, geometria: [{ uploadId: "up-est", predios: [predioA({ pavimentos: pavs })] }] },
  });

  it("a planta de um pavimento muda sem mudar nome nem cota: as faixas caducam", () => {
    const antes = base();
    const depois = comGeometria(antes, torre(10, 2.8).map((p, i) => (i === 2 ? { ...p, contorno: retangulo(40, 10) } : p)));
    expect(alvos(depois)).toEqual(["faixas"]);
  });

  it("as escolhas são do lugar: outra obra pede a conferência da rugosidade e da vizinhança", () => {
    const maceio = tudoConfirmado({ ...base(), local: { latitude: -9.65, longitude: -35.73, norteGraus: 0, deOndeVeio: "digitado" } });
    expect(alvos({ ...maceio, local: { ...maceio.local, latitude: -30.03, longitude: -51.23 } })).toContain("escolhas");
    expect(alvos({ ...maceio, local: { ...maceio.local, norteGraus: 30 } })).not.toContain("escolhas");
  });

  it("o S1 digitado como número vale para a altura em que foi julgado; plano não depende dela", () => {
    const direto = tudoConfirmado({ ...base(), s1: { ...base().s1, 90: { tipo: "direto", valor: 1.1 } } });
    const mais = mudarCotaTerreno(direto, -3);
    expect(alvos(mais)).toContain("s1_90");
    expect(alvos(mais)).not.toContain("s1_0");
  });
});

describe("N2 — reusar o Ca manual só na mesma faixa", () => {
  const JUST = "Ensaio em túnel, relatório 12/2026";
  const planta = (u: number) => retangulo(u, 12);
  const duasFaixas = () => torre(10, 2.8).map((p, i) => ({ ...p, contorno: planta(i <= 2 ? 40 : 20) }));
  const tresFaixas = () => torre(10, 2.8).map((p, i) => ({ ...p, contorno: planta(i <= 2 ? 40 : i <= 5 ? 30 : 20) }));
  const comCa = () => {
    const d = soEstrutura([predioA({ pavimentos: duasFaixas() })]);
    expect(d.faixas.map((f) => f.nome)).toEqual(["Embasamento", "Torre"]);
    return tudoConfirmado(definirCaManual(d, "1:90", { valor: 2, justificativa: JUST }));
  };

  it("revisão do IFC com três faixas: o Ca da Torre não vai para a Faixa 2 e a pendência fica", () => {
    const relido = soEstrutura([predioA({ pavimentos: tresFaixas() })], comCa());
    expect(relido.faixas.map((f) => f.nome)).toEqual(["Faixa 1", "Faixa 2", "Torre"]);
    expect(caVencidos(relido)).toEqual([expect.objectContaining({ chave: "1:90", valor: 2, justificativa: JUST, podeUsar: false })]);
    expect(caVencidos(relido)[0].rotulo).toContain("Torre");
    expect(alvos(relido)).toContain("ca:1:90");
    expect(reusarCaManual(relido, "1:90")).toBe(relido);
    expect(alvos(descartarCaManual(relido, "1:90"))).not.toContain("ca:1:90");
  });

  it("revisão com uma faixa só: a faixa da chave sumiu, e a pendência continua até a pessoa decidir", () => {
    const relido = soEstrutura([predioA({ pavimentos: torre(10, 2.8, planta(20)) })], comCa());
    expect(relido.faixas).toHaveLength(1);
    expect(caVencidos(relido)).toEqual([expect.objectContaining({ chave: "1:90", podeUsar: false })]);
    expect(alvos(relido)).toContain("ca:1:90");
  });

  it.each([
    ["nome", (d: ConteudoVento) => ({ ...d, faixas: d.faixas.map((f, i) => (i === 1 ? { ...f, nome: "Outra", larguraU: 22 } : f)) })],
    ["limites", (d: ConteudoVento) => ({ ...d, faixas: [{ ...d.faixas[0], ultimo: 3 }, { ...d.faixas[1], primeiro: 4 }] })],
  ])("mudou %s: sem reuso com um clique", (_, mudar) => {
    const doc = mudar(comCa());
    expect(caVencidos(doc)).toEqual([expect.objectContaining({ podeUsar: false })]);
    expect(alvos(doc)).toContain("ca:1:90");
  });

  it("digitar o valor no campo resolve: o antigo fica guardado, sem pendência", () => {
    const relido = soEstrutura([predioA({ pavimentos: tresFaixas() })], comCa());
    const novo = definirCaManual(relido, "1:90", { valor: 1.4, justificativa: "Faixa do meio" });
    expect(alvos(novo)).not.toContain("ca:1:90");
    expect(caVencidos(novo).map((c) => c.justificativa)).toEqual([JUST]);
  });
});

describe("N4 — o Ca manual vale para o giro em que foi justificado", () => {
  it("planta 20 × 20 girada a 90°: o Ca de 0° é de outra face e sai da conta", () => {
    const quadrada = tudoConfirmado(
      definirCaManual(soEstrutura([predioA({ pavimentos: torre(10, 2.8, retangulo(20, 20)) })]), "0:0", { valor: 1.3, justificativa: "Teste" }),
    );
    expect(entradaDoEstudo(quadrada).pendencias).toEqual([]);
    const girado = { ...quadrada, eixos: { anguloGraus: 90 } };
    expect(entradaDoEstudo(girado).entrada!.caManual).toEqual({});
    expect(alvos(girado)).toContain("ca:0:0");
    expect(caVencidos(girado)).toEqual([expect.objectContaining({ podeUsar: false })]);
  });
});

// ─── Task 12C ────────────────────────────────────────────────────────────────────────────────────────────────────

const reabrir = (d: ConteudoVento): ConteudoVento => conteudoSchema.parse(JSON.parse(JSON.stringify(d)));

describe("R1 — espaço no fim do nome da faixa", () => {
  it('"Torre " confirmada, salva e reaberta: nenhuma pendência', () => {
    const base = soEstrutura([predioA()]);
    const digitado = mudarFaixa(base, 0, { nome: "Torre " });
    expect(digitado.faixas[0].nome).toBe("Torre");
    // Mesmo que o espaço chegue ao documento por outro caminho, a assinatura não o vê.
    const direto = { ...base, faixas: base.faixas.map((f) => ({ ...f, nome: "Torre " })) };
    for (const doc of [digitado, direto]) expect(entradaDoEstudo(reabrir(tudoConfirmado(doc))).pendencias).toEqual([]);
  });
});

describe("R2 — Ca manual de antes desta versão do estudo", () => {
  const JUST = "Ensaio em túnel, relatório 12/2026";
  const atual = () => tudoConfirmado(definirCaManual(soEstrutura([predioA()]), "0:90", { valor: 1.3, justificativa: JUST }));
  const comBase = (base: string | null, d = atual()): ConteudoVento => ({ ...d, caManual: { "0:90": { ...d.caManual["0:90"], base } } });
  /** Base gravada antes do giro dos eixos entrar nela. */
  const antiga = (primeira = 0) => JSON.stringify(["A", 20, 10, 29, primeira, 25.2, 0, "baixa"]);
  const mensagem = (d: ConteudoVento) => entradaDoEstudo(d).pendencias.find((p) => p.alvo === "ca:0:90")?.mensagem ?? "";

  it("sem base: frase própria, sem botão, e a pendência continua", () => {
    const doc = comBase(null);
    expect(caVencidos(doc)).toEqual([expect.objectContaining({ antigo: true, podeUsar: false })]);
    expect(mensagem(doc)).toContain("antes desta versão do estudo");
    expect(mensagem(doc)).not.toContain("são outros");
    expect(reusarCaManual(doc, "0:90")).toBe(doc);
  });

  it.each(["não é JSON", "5", "{}", "[]"])("base ilegível (%s) conta como sem base, sem quebrar a tela", (base) => {
    expect(caVencidos(comBase(base))).toEqual([expect.objectContaining({ podeUsar: false })]);
  });

  it("base antiga com o nome e os limites da faixa de hoje: confere e usa de novo com um clique", () => {
    const doc = comBase(antiga());
    expect(entradaDoEstudo(doc).entrada!.caManual).toEqual({});
    expect(caVencidos(doc)).toEqual([expect.objectContaining({ antigo: true, podeUsar: true })]);
    expect(mensagem(doc)).toContain("antes desta versão do estudo");
    expect(entradaDoEstudo(reusarCaManual(doc, "0:90")).pendencias).toEqual([]);
  });

  it("base antiga de outros limites ou de outro nome: sem botão", () => {
    expect(caVencidos(comBase(antiga(2.8)))).toEqual([expect.objectContaining({ antigo: false, podeUsar: false })]);
    const outroNome = mudarFaixa(comBase(antiga()), 0, { nome: "Lâmina" });
    expect(caVencidos(outroNome)).toEqual([expect.objectContaining({ podeUsar: false })]);
  });

  it("m1: base antiga sem giro com as larguras trocadas (sinal de giro de 90°): sem botão, e não é 'antigo'", () => {
    const trocada = JSON.stringify(["A", 10, 20, 29, 0, 25.2, 0, "baixa"]);
    const doc = comBase(trocada);
    expect(caVencidos(doc)).toEqual([expect.objectContaining({ antigo: false, podeUsar: false })]);
    expect(reusarCaManual(doc, "0:90")).toBe(doc);
  });

  it("base da rodada anterior (com o giro, sem os nomes dos pavimentos) continua valendo", () => {
    const doc = comBase(JSON.stringify(["A", 20, 10, 29, 0, 25.2, 0, "baixa", 0]));
    expect(entradaDoEstudo(doc).pendencias).toEqual([]);
  });
});

describe("R3 — o Ca manual segue a faixa dele", () => {
  const planta = (u: number) => retangulo(u, 12);
  const pavs = (largura: (i: number) => number) => torre(10, 2.8).map((p, i) => ({ ...p, contorno: planta(largura(i)) }));
  const tres = (i: number) => (i <= 2 ? 40 : i <= 5 ? 30 : 20);
  /** Faixas 0–2, 3–5 e 6–9; Ca 1,1 / 1,2 / 1,3 a 90°, de baixo para cima. */
  const comCa = () =>
    [1.1, 1.2, 1.3].reduce(
      (d, valor, k) => definirCaManual(d, `${k}:90`, { valor, justificativa: `Ca ${valor}` }),
      soEstrutura([predioA({ pavimentos: pavs(tres) })]),
    );
  const valendo = (d: ConteudoVento) => Object.fromEntries(Object.entries(caManualAtual(d)).map(([k, c]) => [k, c.valor]));

  it("faixa incluída embaixo: o Ca das que continuam iguais vai para o índice novo delas", () => {
    expect(valendo(comCa())).toEqual({ "0:90": 1.1, "1:90": 1.2, "2:90": 1.3 });
    const doc = inserirFaixaEmbaixo(comCa());
    expect(doc.faixas.map((f) => [f.primeiro, f.ultimo])).toEqual([[0, 0], [1, 2], [3, 5], [6, 9]]);
    expect(valendo(doc)).toEqual({ "2:90": 1.2, "3:90": 1.3 });
    expect(caVencidos(doc).map((c) => [c.chave, c.podeUsar])).toEqual([["1:90", false]]); // perdeu o primeiro pavimento
    expect(valendo(removerFaixa(doc, 0))).toEqual({ "0:90": 1.1, "1:90": 1.2, "2:90": 1.3 }); // desfez: tudo volta
  });

  it("faixa incluída em cima: o Ca das de baixo continua valendo", () => {
    const d = comCa();
    const topo = d.faixas[2];
    const doc = { ...d, faixas: [...d.faixas.slice(0, 2), { ...topo, ultimo: 7 }, { ...topo, nome: "Cobertura", primeiro: 8 }] };
    expect(valendo(doc)).toEqual({ "0:90": 1.1, "1:90": 1.2 });
  });

  it("revisão do IFC divide o embasamento: o Ca das faixas iguais anda com elas, mesmo com outro nome", () => {
    const doc = soEstrutura([predioA({ pavimentos: pavs((i) => (i <= 1 ? 60 : tres(i))) })], comCa());
    expect(doc.faixas.map((f) => [f.primeiro, f.ultimo])).toEqual([[0, 1], [2, 2], [3, 5], [6, 9]]);
    expect(valendo(doc)).toEqual({ "2:90": 1.2, "3:90": 1.3 });
    expect(alvos(doc)).toContain("ca:0:90");
  });

  it("faixas propostas de novo depois de juntadas à mão: o Ca que cai em chave ocupada não apaga o outro", () => {
    const doc = soEstrutura([predioA({ pavimentos: pavs((i) => (i <= 5 ? 40 : 20)) })], comCa());
    expect(doc.faixas.map((f) => [f.primeiro, f.ultimo])).toEqual([[0, 5], [6, 9]]);
    expect(valendo(doc)).toEqual({ "1:90": 1.3 });
    const vencidos = caVencidos(doc);
    expect(vencidos.map((c) => [c.valor, c.podeUsar, c.guardado]).sort()).toEqual([[1.1, false, false], [1.2, false, false]]);
    for (const c of vencidos) expect(alvos(doc)).toContain(`ca:${c.chave}`);
    expect(conteudoSchema.safeParse(doc).success).toBe(true);
  });

  it("mesma cota com outro nome de pavimento é outro limite", () => {
    const renomeado = pavs(tres).map((p, i) => (i === 3 ? { ...p, nome: "Mezanino" } : p));
    expect(valendo(soEstrutura([predioA({ pavimentos: renomeado })], comCa()))).toEqual({ "0:90": 1.1, "2:90": 1.3 });
  });

  it.each([
    [0, 0.8, true],
    [0, 1, true],
    [9.1, 10.1, true],
    [0, 1.2, false],
    [359.5, 0.3, true],
    [0.2, 359.6, true],
    [0, -1.2, false],
    [0, 180, false],
  ])("eixos de %s° para %s°: continua valendo = %s", (de, para, vale) => {
    const d = { ...soEstrutura([predioA()]), eixos: { anguloGraus: de } };
    const girado = { ...definirCaManual(d, "0:90", { valor: 1.3, justificativa: "x" }), eixos: { anguloGraus: para } };
    expect(valendo(girado)).toEqual(vale ? { "0:90": 1.3 } : {});
    expect(alvos(girado).includes("ca:0:90")).toBe(!vale);
  });

  it("m3: corrigir só a justificativa mantém a base gravada; giros pequenos com edições seguidas não somam", () => {
    const d = definirCaManual(soEstrutura([predioA()]), "0:90", { valor: 1.3, justificativa: "x" });
    const base = d.caManual["0:90"].base;
    let atual = d;
    for (const anguloGraus of [0.9, 1.8]) {
      atual = { ...atual, eixos: { anguloGraus } };
      if (valendo(atual)["0:90"] === undefined) break;
      atual = definirCaManual(atual, "0:90", { valor: 1.3, justificativa: `x ${anguloGraus}` });
      expect(atual.caManual["0:90"].base).toBe(base);
    }
    expect(valendo({ ...atual, eixos: { anguloGraus: 1.8 } })).toEqual({});
    // Trocar o valor regrava a base com a faixa de agora.
    const girado = { ...d, eixos: { anguloGraus: 0.9 } };
    expect(definirCaManual(girado, "0:90", { valor: 1.4, justificativa: "x" }).caManual["0:90"].base).not.toBe(base);
  });

  it("giros pequenos seguidos não somam: a conta é sempre com o giro em que o Ca foi justificado", () => {
    const d = definirCaManual(soEstrutura([predioA()]), "0:90", { valor: 1.3, justificativa: "x" });
    const doisPassos = [0.8, 1.6].reduce((a, anguloGraus) => ({ ...a, eixos: { anguloGraus } }), d);
    expect(valendo(doisPassos)).toEqual({});
  });
});

describe("m2 — frase do cartão de Ca fora da conta", () => {
  const v = (antigo: boolean) => ({ chave: "0:0", rotulo: "", valor: 1, justificativa: "", podeUsar: false, antigo, guardado: false });
  it("todos antigos, nenhum antigo e mistura têm frases próprias", () => {
    expect(fraseDosCaVencidos([v(true), v(true)])).toBe(
      "Estes valores foram digitados antes desta versão do estudo e precisam de conferência.",
    );
    expect(fraseDosCaVencidos([v(false)])).toBe(
      "A faixa, os eixos, a cota do terreno ou a turbulência mudaram depois que estes valores foram justificados.",
    );
    expect(fraseDosCaVencidos([v(true), v(false)])).toBe(
      "Parte destes valores foi digitada antes desta versão do estudo e precisa de conferência; nos outros, a faixa, os " +
        "eixos, a cota do terreno ou a turbulência mudaram depois que foram justificados.",
    );
  });
});

describe("o estudo do edifício não tem cpi", () => {
  it("o cpi não é item confirmável nem pendência do edifício, nem com uma confirmação de cpi esquecida no documento", () => {
    const doc = tudoConfirmado(lido());
    expect(valoresConfirmaveis(doc)).not.toHaveProperty("cpi");
    expect(confirmacoesValidas(doc).map((c) => c.item)).not.toContain("cpi");
    expect(entradaDoEstudo(doc).pendencias).toEqual([]);
    const comCpi: ConteudoVento = { ...doc, confirmacoes: { ...doc.confirmacoes, cpi: { assinatura: "cpi:{}", por: "X", em: EM } } };
    expect(entradaDoEstudo(comCpi).pendencias).toEqual([]);
    expect(confirmacoesValidas(comCpi).map((c) => c.item)).not.toContain("cpi");
    expect(confirmarItem(doc, "cpi", "Engenheira", EM)).toBe(doc);
  });
});
