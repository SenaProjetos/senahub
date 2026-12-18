import { describe, expect, it } from "vitest";
import type { MemoriaDoc, MemoriaSecao } from "../../memoria";
import { calcularEdificio, type EntradaEdificio } from "./edificio";
import { memoriaEdificio, memoriaPressao, type ContextoMemoriaVento } from "./memoria";
import { predioComEmbasamento, predioDeReferencia } from "./predio-de-teste";
import { NOTA_COT_INI_TQS, notaDoAtritoNaDirecao } from "./tqs";
import { NOTA_TERRENO_GRADE } from "./s1";
import { DIRECOES } from "./tipos";

const BASE = {
  ferramenta: "vento-nbr6123-2023",
  titulo: "Vento — Edifício teste",
  geradoEm: "2026-12-16T12:00:00.000Z",
  autor: "Eng. Teste",
};

const CTX: ContextoMemoriaVento = {
  origem: { v0: "Isopleta da Figura 1, conferido", pavimentos: "IFC estrutural EST-01 v3" },
  confirmacoes: [{ item: "v0", por: "Eng. Teste", em: "2026-12-16T11:00:00.000Z" }],
};

const memoria = (e: EntradaEdificio, ctx: ContextoMemoriaVento = CTX) =>
  memoriaEdificio(e, calcularEdificio(e), ctx, BASE);

const titulos = (doc: MemoriaDoc) => doc.secoes.map((s) => s.titulo);
const secao = (doc: MemoriaDoc, trecho: string): MemoriaSecao => {
  const s = doc.secoes.find((x) => x.titulo.includes(trecho));
  if (!s) throw new Error(`sem a seção "${trecho}": ${titulos(doc).join(" | ")}`);
  return s;
};
/** Todo o texto da seção (parágrafos, valores, tabelas, notas), para procurar trechos. */
const texto = (s: MemoriaSecao) =>
  [
    ...(s.paragrafos ?? []),
    ...(s.valores ?? []).flatMap((v) => [v.descricao, String(v.valor), v.formula ?? "", v.substituicao ?? ""]),
    ...(s.tabelas ?? []).flatMap((t) => [t.titulo ?? "", ...t.colunas, ...t.linhas.flat().map(String)]),
    ...(s.notas ?? []),
  ].join("\n");

describe("memoriaEdificio — prédio de referência", () => {
  const doc = memoria(predioDeReferencia());

  it("seções na ordem, com a referência da norma, e o TQS logo depois das forças", () => {
    const ordem = [
      "Identificação e dados de entrada",
      "Velocidade básica V0 (5.1)",
      "Fator topográfico S1 (5.2)",
      "Rugosidade do terreno, classe e S2 (5.3)",
      "Fator estatístico S3 (5.4",
      "Coeficiente de arrasto Ca (6.1.2)",
      "Forças por pavimento e excentricidade (6.1.4)",
      "Lançar no TQS",
      "Verificações",
      "Itens confirmados pelo engenheiro",
    ];
    const t = titulos(doc);
    expect(t).toHaveLength(ordem.length);
    ordem.forEach((trecho, i) => expect(t[i]).toContain(trecho));
    t.forEach((titulo, i) => expect(titulo.startsWith(`${i + 1}. `)).toBe(true));
  });

  it("a seção de forças tem uma tabela de 10 linhas por direção e a elevação de cada direção", () => {
    const s = secao(doc, "Forças por pavimento");
    expect(s.tabelas).toHaveLength(4);
    for (const t of s.tabelas!) expect(t.linhas).toHaveLength(10);
    expect(s.imagens).toHaveLength(4);
    DIRECOES.forEach((d, i) => {
      expect(s.imagens![i].titulo).toContain(`${d}°`);
      expect(s.imagens![i].svg).toContain("data-pavimento=");
    });
  });

  it("sem atrito não há seção de atrito", () => {
    expect(titulos(doc).some((t) => t.includes("Atrito"))).toBe(false);
  });

  it("dados de entrada com a origem; ausente = Digitado", () => {
    const s = texto(secao(doc, "Identificação"));
    expect(s).toContain("Isopleta da Figura 1, conferido");
    expect(s).toContain("IFC estrutural EST-01 v3");
    expect(s).toContain("Digitado");
  });

  it("os itens confirmados dizem quem e quando", () => {
    const s = texto(secao(doc, "Itens confirmados"));
    expect(s).toContain("Velocidade básica V0");
    expect(s).toContain("Eng. Teste");
    expect(s).toContain("16/12/2026");
  });

  it("valores com vírgula decimal, fórmula e substituição", () => {
    const s = secao(doc, "Forças por pavimento");
    const q = s.valores!.find((v) => v.formula?.includes("0,613"));
    expect(q?.substituicao).toMatch(/0,613 · \d+,\d+²/);
    expect(JSON.stringify(doc)).not.toMatch(/\d\.\d+ (m|kN|N\/m²)/);
  });

  it("verificações citam T1 (Tabela 31), 80 m e o desprendimento de vórtices (10.2)", () => {
    const s = texto(secao(doc, "Verificações"));
    expect(s).toContain("Tabela 31");
    expect(s).toContain("80 m");
    expect(s).toContain("10.2");
  });
});

describe("memoriaEdificio — variações", () => {
  it("Ca manual: a seção de Ca mostra o manual, o do ábaco e a justificativa", () => {
    const e = predioDeReferencia({ caManual: { "0:0": { valor: 1.4, justificativa: "Ensaio em túnel de vento" } } });
    const r = calcularEdificio(e);
    const lido = r.ca.find((c) => c.faixa === 0 && c.direcao === 0)!.abaco!;
    const s = texto(secao(memoriaEdificio(e, r, CTX, BASE), "Coeficiente de arrasto"));
    expect(s).toContain("1,4");
    expect(s).toContain(String(lido).replace(".", ","));
    expect(s).toContain("Ensaio em túnel de vento");
  });

  it("com faixa de atrito, a seção de atrito existe e diz que não leva FV", () => {
    const e = predioDeReferencia({
      pavimentos: [
        { nome: "Térreo", cota: 0 },
        { nome: "Cobertura", cota: 3 },
      ],
      topo: 6,
      faixas: [{ nome: "Galpão", primeiro: 0, ultimo: 1, larguraU: 10, larguraV: 60 }],
    });
    const doc = memoria(e);
    const t = titulos(doc);
    const i = t.findIndex((x) => x.includes("Atrito (6.1.5)"));
    expect(i).toBeGreaterThan(t.findIndex((x) => x.includes("Lançar no TQS")));
    expect(texto(doc.secoes[i])).toMatch(/não leva o fator de vizinhança FV/);
  });

  it("vizinhança: a excentricidade de 0,15 vai para todos os pavimentos, e a memória diz isso", () => {
    const s = texto(secao(memoria(predioDeReferencia({ vizinhanca: true })), "Forças por pavimento"));
    expect(s).toContain("0,15");
    expect(s).toMatch(/todos os pavimentos/);
  });

  it("talude: S1 é primeira aproximação; morro a sotavento usa o valor de B", () => {
    const morro = { tipo: "morro", dt: 20, thetaGraus: 10, distanciaAB: 100, distanciaDeB: 30 } as const;
    const talude = { tipo: "talude", dt: 10, thetaGraus: 20, distanciaAB: 30, distanciaDeB: 5 } as const;
    const plano = { tipo: "plano" } as const;
    const e = predioDeReferencia({ s1: { 0: talude, 90: morro, 180: plano, 270: plano } });
    const s = texto(secao(memoria(e), "Fator topográfico"));
    expect(s).toContain("primeira aproximação");
    expect(s).toMatch(/sotavento.*valor de B/);
  });

  it("envoltória: a memória cita cada elevação (dt, θ, posição), diz que vale o maior por altura e desenha A/B/C de cada uma", () => {
    const grande = { tipo: "talude", dt: 60, thetaGraus: 10, distanciaAB: 340, distanciaDeB: 150 } as const;
    const degrau = { tipo: "morro", dt: 12, thetaGraus: 25, distanciaAB: 26, distanciaDeB: -3 } as const;
    const plano = { tipo: "plano" } as const;
    const envoltoria = { tipo: "envoltoria" as const, feicoes: [grande, degrau] };
    const e = predioDeReferencia({ s1: { 0: envoltoria, 90: plano, 180: plano, 270: plano } });
    const perfil = [
      { distancia: -600, cota: 0 },
      { distancia: -150, cota: 60 },
      { distancia: -30, cota: 60 },
      { distancia: 0, cota: 72 },
      { distancia: 300, cota: 72 },
    ];
    const doc = memoria(e, { ...CTX, perfis: { 0: perfil, 90: perfil, 180: perfil, 270: perfil } });
    const sec = secao(doc, "Fator topográfico");
    const s = texto(sec);
    expect(s).toMatch(/envoltória/i);
    expect(s).toContain("S1 de cada altura = o maior entre as elevações");
    expect(s).toMatch(/talude: dt = 60 m, θ = 10°/);
    expect(s).toMatch(/morro: dt = 12 m, θ = 25°/);
    // Valores em B de cada elevação, na altura do prédio.
    expect(sec.valores?.filter((v) => v.simbolo === "S1,B")).toHaveLength(2);
    expect(s).toContain("primeira aproximação");
    expect(s).toMatch(/sotavento.*valor de B/);
    const svg = sec.imagens?.[0]?.svg ?? "";
    for (const marco of [">A1<", ">B1<", ">C1<", ">A2<", ">B2<"]) expect(svg).toContain(marco);
    expect(svg).not.toContain(">C2<");
    expect(svg).toContain("S1 de cada altura = o maior entre as elevações");
    // O motor usa o máximo por z: o S1 do térreo é o do degrau e o do topo, o do talude grande.
    expect(JSON.stringify(doc)).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("pressão numa altura com S1 de envoltória cita as elevações", () => {
    const grande = { tipo: "talude", dt: 60, thetaGraus: 10, distanciaAB: 340, distanciaDeB: 150 } as const;
    const degrau = { tipo: "talude", dt: 12, thetaGraus: 25, distanciaAB: 26, distanciaDeB: 0 } as const;
    const doc = memoriaPressao(
      { v0: 30, categoria: "IV", classe: "B", grupoS3: "2", z: 10, s1: { tipo: "envoltoria", feicoes: [grande, degrau] } },
      BASE,
    );
    const tudo = doc.secoes.map(texto).join("\n");
    expect(tudo).toMatch(/envoltória/i);
    expect(tudo).toMatch(/dt = 60 m/);
    expect(tudo).toMatch(/dt = 12 m/);
  });

  it("perfis e planta do contexto viram desenhos; planta em L avisa o retângulo envolvente", () => {
    const perfil = [
      { distancia: -300, cota: 10 },
      { distancia: -100, cota: 12 },
      { distancia: 0, cota: 30 },
      { distancia: 200, cota: 31 },
    ];
    const ctx: ContextoMemoriaVento = {
      ...CTX,
      perfis: { 0: perfil, 90: perfil, 180: perfil, 270: perfil },
      planta: {
        contorno: [[0, 0], [20, 0], [20, 4], [4, 4], [4, 10], [0, 10]],
        anguloGraus: 0,
        norteGraus: 30,
      },
    };
    const doc = memoria(predioDeReferencia(), ctx);
    expect(secao(doc, "Fator topográfico").imagens).toHaveLength(4);
    const id = secao(doc, "Identificação");
    expect(id.imagens?.some((i) => i.svg.startsWith("<svg"))).toBe(true);
    expect(texto(id)).toMatch(/não retangular/);
    expect(texto(secao(doc, "Fator topográfico"))).toMatch(/azimute/i);
  });

  it("embasamento e torre: o TQS tem a torre com Def Cot Sim e Cot ini no topo do embasamento (convenção confirmada)", () => {
    const s = secao(memoria(predioComEmbasamento()), "Lançar no TQS");
    const tabela = s.tabelas!.find((t) => t.colunas.includes("Cot ini"))!;
    expect(tabela.linhas).toHaveLength(8);
    expect(tabela.linhas[1]).toEqual(["90", expect.any(String), "Sim", "12"]);
    expect(s.notas).toContain(NOTA_COT_INI_TQS);
    expect(texto(s)).not.toMatch(/em confirmação/);
  });

  it("direção sem Ca: a tabela dela sai com o motivo, sem quebrar", () => {
    const e = predioDeReferencia({
      pavimentos: [
        { nome: "Térreo", cota: 0 },
        { nome: "P2", cota: 3 },
        { nome: "P3", cota: 6 },
      ],
      topo: 9,
      faixas: [{ nome: "Embasamento", primeiro: 0, ultimo: 2, larguraU: 60, larguraV: 40 }],
    });
    const s = texto(secao(memoria(e), "Forças por pavimento"));
    expect(s).toContain("fora do ábaco");
  });
});

describe("memoriaPressao", () => {
  it("pressão numa altura com a força numa face", () => {
    const doc = memoriaPressao(
      {
        v0: 30,
        categoria: "IV",
        classe: "B",
        grupoS3: "3",
        z: 20,
        s1: { tipo: "plano" },
        forca: { l1: 10, l2: 20, h: 30, turbulencia: "baixa" },
      },
      BASE,
    );
    const tudo = doc.secoes.map(texto).join("\n");
    expect(tudo).toContain("0,613");
    expect(doc.secoes.some((s) => s.imagens?.some((i) => i.svg.includes("<circle")))).toBe(true);
    expect(JSON.stringify(doc)).not.toMatch(/NaN|Infinity/);
  });
});

describe("memoriaEdificio — o que a revisão da Task 12 pediu", () => {
  it("rótulo do Ct conforme 6.1.5", () => {
    const linha = (ct: 0.01 | 0.02 | 0.04) => texto(secao(memoria(predioDeReferencia({ ct })), "Identificação"));
    expect(linha(0.01)).toMatch(/0,01 — superfície lisa/);
    expect(linha(0.02)).toMatch(/0,02 — nervuras arredondadas/);
    expect(linha(0.04)).toMatch(/0,04 — nervuras retangulares/);
  });

  it("arquivos IFC lidos, avisos da leitura e avisos do terreno entram na memória", () => {
    const doc = memoria(predioDeReferencia(), {
      ...CTX,
      modelos: [{ papel: "Estrutura", arquivo: "EST-01.ifc", versao: 3, lidoEm: "2026-12-16T15:00:00.000Z" }],
      avisosModelos: ["Sem modelo de arquitetura: usados os contornos da estrutura."],
      avisosTerreno: { 90: "trecho sem dado tratado como mar (cota 0 m)" },
    });
    const id = secao(doc, "Identificação");
    const tabela = id.tabelas!.find((t) => t.titulo?.includes("Modelos IFC"));
    expect(tabela?.linhas[0]).toEqual(["Estrutura", "EST-01.ifc", "v3", expect.stringMatching(/16\/12\/2026/)]);
    expect(texto(id)).toMatch(/Sem modelo de arquitetura/);
    expect(texto(secao(doc, "Fator topográfico"))).toMatch(/Vento a 90°: trecho sem dado tratado como mar/);
  });

  it("faixa sem altura não entra na largura frontal da classe nem no Ca", () => {
    const doc = memoria(
      predioDeReferencia({
        faixas: [
          { nome: "Laje do térreo", primeiro: 0, ultimo: 0, larguraU: 60, larguraV: 60 },
          { nome: "Torre", primeiro: 1, ultimo: 9, larguraU: 20, larguraV: 10 },
        ],
      }),
    );
    expect(texto(secao(doc, "classe e S2"))).not.toMatch(/60,00/);
    expect(texto(secao(doc, "Coeficiente de arrasto"))).not.toMatch(/Laje do térreo/);
    const faixas = secao(doc, "Identificação").tabelas!.find((t) => t.titulo?.startsWith("Faixas"))!;
    expect(faixas.linhas[0].join(" | ")).toMatch(/Laje do térreo.*não recebe força/);
  });
});

describe("memoriaEdificio — onda final (atrito, classe por faixa, terreno de 30 m)", () => {
  it("atrito: a seção diz que F' NÃO está na tabela, e a seção de forças traz a linha da direção", () => {
    const e = predioDeReferencia({
      pavimentos: [
        { nome: "Térreo", cota: 0 },
        { nome: "Cobertura", cota: 3 },
      ],
      topo: 6,
      faixas: [{ nome: "Galpão", primeiro: 0, ultimo: 1, larguraU: 10, larguraV: 60 }],
    });
    const r = calcularEdificio(e);
    const doc = memoriaEdificio(e, r, CTX, BASE);
    expect(texto(secao(doc, "Atrito (6.1.5)"))).toMatch(/NÃO está incluída nas forças da tabela nem no bloco do TQS/);
    expect(texto(secao(doc, "Atrito (6.1.5)"))).not.toMatch(/somada à tabela/);
    const forcas = texto(secao(doc, "Forças por pavimento"));
    for (const d of DIRECOES) {
      const nota = notaDoAtritoNaDirecao(e, r, d);
      if (nota) expect(forcas).toContain(`Vento a ${d}°: ${nota}`);
    }
    expect(DIRECOES.some((d) => notaDoAtritoNaDirecao(e, r, d) !== null)).toBe(true);
  });

  it("classe por faixa: a seção do S2 dá a de cada faixa e a tabela de forças, a de cada pavimento", () => {
    const e = predioDeReferencia({
      pavimentos: Array.from({ length: 15 }, (_, i) => ({ nome: `P${i + 1}`, cota: i * 3 })),
      topo: 45,
      faixas: [
        { nome: "Base", primeiro: 0, ultimo: 3, larguraU: 60, larguraV: 60 },
        { nome: "Torre", primeiro: 4, ultimo: 14, larguraU: 20, larguraV: 20 },
      ],
      caManual: { "0:0": { valor: 1.1, justificativa: "t" }, "0:90": { valor: 1.1, justificativa: "t" } },
    });
    const r = calcularEdificio(e);
    const doc = memoriaEdificio(e, r, CTX, BASE);
    const s2 = secao(doc, "classe e S2");
    const valor = (trecho: string) => s2.valores!.find((v) => v.descricao.includes(trecho))!;
    expect(valor('faixa "Base", vento a 0° e 180°').valor).toBe("C");
    expect(valor('faixa "Torre", vento a 90° e 270°').valor).toBe("B");
    expect(valor('faixa "Torre", vento a 90° e 270°').substituicao).toBe("max(20,00; 45,00) = 45,00 m");
    expect(s2.notas!.some((n) => n.includes("vale a menor das duas classes"))).toBe(true);
    const tabela = secao(doc, "Forças por pavimento").tabelas!.find((t) => t.titulo === "Forças por pavimento — vento a 0°")!;
    const col = tabela.colunas.indexOf("Classe");
    expect(tabela.linhas.find((l) => l[0] === "P4")![col]).toBe("B"); // 9 m: base encontra torre
    expect(tabela.linhas.find((l) => l[0] === "P3")![col]).toBe("C");
    expect(tabela.linhas.find((l) => l[0] === "P15")![col]).toBe("B");
  });

  it("terreno lido (perfis): a nota da grade de 30 m sai no S1, também com terreno plano", () => {
    const plano = [-300, -100, 0, 200].map((distancia) => ({ distancia, cota: 10 }));
    const doc = memoria(predioDeReferencia(), { ...CTX, perfis: { 0: plano, 90: plano, 180: plano, 270: plano } });
    expect(secao(doc, "Fator topográfico").notas).toContain(NOTA_TERRENO_GRADE);
    expect(secao(memoria(predioDeReferencia()), "Fator topográfico").notas ?? []).not.toContain(NOTA_TERRENO_GRADE);
  });
});
