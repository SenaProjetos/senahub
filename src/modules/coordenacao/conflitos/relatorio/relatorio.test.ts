import { strFromU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { AJUSTES_PADRAO } from "@/modules/coordenacao/conflitos/relatorio/ajustes";
import { ajustesSchema, lerAjustes } from "@/modules/coordenacao/conflitos/relatorio/ajustes-schema";
import { montarFichas } from "@/modules/coordenacao/conflitos/relatorio/agrupamento";
import { arquivosBcfDosConflitos, guidDoTexto } from "@/modules/coordenacao/conflitos/relatorio/bcf";
import { lerElemento } from "@/modules/coordenacao/conflitos/relatorio/elemento";
import { faixaCm, formatarCm, gravidadeDe, piorGravidade } from "@/modules/coordenacao/conflitos/relatorio/gravidade";
import { montarRelatorioHtml, numerosCompactos } from "@/modules/coordenacao/conflitos/relatorio/html";
import { abasDaPlanilha, arquivosDaPlanilha, COLUNAS_CONFLITOS } from "@/modules/coordenacao/conflitos/relatorio/planilha";
import { resumoDoRelatorio } from "@/modules/coordenacao/conflitos/relatorio/resumo";
import { OPCOES_PADRAO, type ConflitoDoRelatorio, type MetaRelatorio } from "@/modules/coordenacao/conflitos/relatorio/tipos";
import { letraDaColuna, nomeDeAba, serialDoExcel } from "@/modules/coordenacao/conflitos/relatorio/xlsx-simples";

function conflito(numero: number, x: Partial<ConflitoDoRelatorio> = {}): ConflitoDoRelatorio {
  return {
    id: `c${numero}`,
    numero,
    guidA: `GA${numero}`,
    guidB: `GB${numero}`,
    nomeA: `Parede básica:Parede 15cm - Arqgreat:${8942600 + numero}`,
    nomeB: `Viga de concreto:15x30:${2540900 + numero}`,
    classeA: "IFCWALL",
    classeB: "IFCBEAM",
    arquivoA: "Arquitetura · ARQ.ifc",
    arquivoB: "Estrutural · EST.ifc",
    profundidade: 0.15,
    soPelaCaixa: false,
    situacao: "novo",
    responsavel: "Arquitetura",
    secao: null,
    comentario: null,
    pavimento: "Térreo",
    link: `https://hub.exemplo/projetos/p1/coordenacao?teste=t1&conflito=${numero}`,
    foto: "data:image/jpeg;base64,AAAA",
    planta: { imagem: "data:image/jpeg;base64,BBBB", zoom: "data:image/jpeg;base64,CCCC", pavimento: "Térreo" },
    encontradoEm: "2026-12-06T13:31:00.000Z",
    ...x,
  };
}

const meta: MetaRelatorio = {
  projetoCodigo: "260004",
  projetoNome: "Ed. Comercial",
  geradoEm: "06/12/2026 às 10:44",
  autor: "Helena",
  teste: "ARQ × CON",
  selecaoA: "Arquitetura · ARQ.ifc",
  selecaoB: "Estrutural · EST.ifc",
  regra: "tolerância 1 mm, conferido pela malha",
  ultimaExecucao: "06/12/2026 às 10:31 · 40 conflitos no teste",
  situacoes: "Novos, Ativos e Revisados",
  soMarcados: false,
  responsavel: null,
  ajustes: AJUSTES_PADRAO,
  logo: null,
  opcoes: OPCOES_PADRAO,
};

describe("ajustes", () => {
  it("valor ilegível volta ao padrão; válido passa", () => {
    expect(lerAjustes(null)).toEqual(AJUSTES_PADRAO);
    expect(lerAjustes({ leveAteCm: 5, mediaAteCm: 3, logo: "sena" })).toEqual(AJUSTES_PADRAO);
    expect(lerAjustes({ leveAteCm: 1, mediaAteCm: 5, logo: "sena" })).toEqual({ leveAteCm: 1, mediaAteCm: 5, logo: "sena" });
  });
  it("a média tem de passar da leve", () => {
    expect(ajustesSchema.safeParse({ leveAteCm: 2, mediaAteCm: 2, logo: "senahub" }).success).toBe(false);
    expect(ajustesSchema.safeParse({ leveAteCm: 0, mediaAteCm: 2, logo: "senahub" }).success).toBe(false);
  });
});

describe("gravidade", () => {
  it("limites inclusivos, sem erro de ponto flutuante", () => {
    expect(gravidadeDe(0.02, AJUSTES_PADRAO)).toBe("leve");
    expect(gravidadeDe(0.0201, AJUSTES_PADRAO)).toBe("media");
    expect(gravidadeDe(0.1, AJUSTES_PADRAO)).toBe("media");
    expect(gravidadeDe(0.1001, AJUSTES_PADRAO)).toBe("grave");
    expect(gravidadeDe(0.03, { leveAteCm: 5, mediaAteCm: 20 })).toBe("leve");
  });
  it("pior da lista e textos em cm", () => {
    expect(piorGravidade(["leve", "media"])).toBe("media");
    expect(formatarCm(0.15)).toBe("15 cm");
    expect(formatarCm(0.0125)).toBe("1,3 cm");
    expect(formatarCm(0.0004)).toBe("< 0,1 cm");
    expect(faixaCm([0.05, 0.09, 0.05])).toBe("5–9 cm");
    expect(faixaCm([0.09, 0.09])).toBe("9 cm");
  });
});

describe("lerElemento", () => {
  it("Família:Tipo:ID do Revit", () => {
    expect(lerElemento("Parede básica:Parede 15cm - Arqgreat:8942676", "IFCWALL")).toEqual({
      nome: "Parede 15cm - Arqgreat",
      familia: "Parede básica",
      idRevit: "8942676",
      categoria: "Parede",
    });
  });
  it("tipo que é só medida ou palavra solta leva a família no nome", () => {
    expect(lerElemento("Viga de concreto:15x30:2540932", "IFCBEAM").nome).toBe("Viga de concreto 15x30");
    expect(lerElemento("Cobogó Triângulos F01059PT:Único:9573297", null).nome).toBe("Cobogó Triângulos F01059PT Único");
  });
  it("nome de outro programa fica inteiro; sem nome vira a categoria", () => {
    expect(lerElemento("Eletroduto 25", "IFCFLOWSEGMENT")).toMatchObject({ nome: "Eletroduto 25", idRevit: null });
    expect(lerElemento("Hora: 10:30", null)).toMatchObject({ nome: "Hora: 10:30", idRevit: null });
    expect(lerElemento(null, "IFCCOLUMN")).toMatchObject({ nome: "Pilar", idRevit: null });
  });
});

describe("montarFichas", () => {
  // Pilar P (lado B) bate em 4 paredes; parede W (lado A) bate em 3 vigas; um solto.
  const lista = [
    conflito(1, { guidB: "P", classeB: "IFCCOLUMN", guidA: "W1" }),
    conflito(2, { guidB: "P", classeB: "IFCCOLUMN", guidA: "W2" }),
    conflito(3, { guidA: "W", guidB: "V1" }),
    conflito(4, { guidB: "P", classeB: "IFCCOLUMN", guidA: "W3" }),
    conflito(5, { guidA: "W", guidB: "V2" }),
    conflito(6, { guidB: "P", classeB: "IFCCOLUMN", guidA: "W4" }),
    conflito(7, { guidA: "W", guidB: "V3" }),
    conflito(8, { guidA: "X", guidB: "Y" }),
  ];

  it("sem agrupar: uma ficha por conflito, em ordem", () => {
    expect(montarFichas(lista, false).map((f) => f.conflitos.map((c) => c.numero))).toEqual([[1], [2], [3], [4], [5], [6], [7], [8]]);
  });

  it("agrupa o elemento que se repete (3 ou mais), a maior primeiro, cada conflito numa ficha só", () => {
    const fichas = montarFichas(lista, true);
    expect(fichas.map((f) => [f.lado, f.conflitos.map((c) => c.numero)])).toEqual([
      ["b", [1, 2, 4, 6]],
      ["a", [3, 5, 7]],
      [null, [8]],
    ]);
  });

  it("mesmo elemento com tipos diferentes do outro lado não agrupa", () => {
    const misto = [
      conflito(1, { guidA: "W", classeB: "IFCBEAM" }),
      conflito(2, { guidA: "W", classeB: "IFCCOLUMN" }),
      conflito(3, { guidA: "W", classeB: "IFCSLAB" }),
    ];
    expect(montarFichas(misto, true).every((f) => f.lado === null)).toBe(true);
  });

  it("disputa: quem perde conflitos para a maior e fica abaixo do mínimo vira solto", () => {
    // W (lado A) bate em 3 vigas; uma delas (V) também é o lado B de 4 conflitos — V ganha.
    const disputa = [
      conflito(1, { guidA: "A1", guidB: "V" }),
      conflito(2, { guidA: "A2", guidB: "V" }),
      conflito(3, { guidA: "W", guidB: "V" }),
      conflito(4, { guidA: "A4", guidB: "V" }),
      conflito(5, { guidA: "W", guidB: "V5" }),
      conflito(6, { guidA: "W", guidB: "V6" }),
    ];
    expect(montarFichas(disputa, true).map((f) => f.conflitos.map((c) => c.numero))).toEqual([[1, 2, 3, 4], [5], [6]]);
  });
});

describe("resumoDoRelatorio", () => {
  it("conta gravidade, situação e barras com o primeiro número", () => {
    const r = resumoDoRelatorio(
      [
        conflito(3, { profundidade: 0.01, situacao: "ativo", pavimento: null }),
        conflito(1),
        conflito(2, { profundidade: 0.05, responsavel: null }),
      ],
      AJUSTES_PADRAO,
    );
    expect(r.total).toBe(3);
    expect(r.porGravidade).toEqual({ grave: 1, media: 1, leve: 1 });
    expect(r.porSituacao).toEqual([
      { situacao: "novo", total: 2 },
      { situacao: "ativo", total: 1 },
    ]);
    expect(r.porPavimento).toEqual([
      { rotulo: "Térreo", total: 2, primeiro: 1 },
      { rotulo: "Sem pavimento", total: 1, primeiro: 3 },
    ]);
    expect(r.porTipo).toEqual([{ rotulo: "Parede × Viga", total: 3, primeiro: 1 }]);
    expect(r.porResponsavel.map((b) => b.rotulo)).toEqual(["Arquitetura", "Sem responsável"]);
  });

  it("acima do máximo de barras junta o resto em Outros", () => {
    const r = resumoDoRelatorio([1, 2, 3, 4].map((n) => conflito(n, { pavimento: `P${n}` })), AJUSTES_PADRAO, 3);
    expect(r.porPavimento.map((b) => b.rotulo)).toEqual(["P1", "P2", "Outros (2)"]);
    expect(r.porPavimento[2]).toMatchObject({ total: 2, primeiro: null });
  });
});

describe("montarRelatorioHtml", () => {
  it("sem conflitos: documento válido com o aviso", () => {
    const html = montarRelatorioHtml([], meta);
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("Nenhum conflito selecionado.");
    expect(html).toContain("página 1 de 1");
  });

  it("capa, índice e fichas com página contada; ID do Revit, gravidade, planta com zoom e QR", () => {
    const html = montarRelatorioHtml([conflito(1), conflito(2, { profundidade: 0.01 })], meta);
    expect(html).toContain("<h1>ARQ × CON</h1>");
    expect(html).toContain("conflitos neste relatório");
    expect(html).toContain("página 4 de 4");
    expect(html).toContain('<td class="pg">3</td>');
    expect(html).toContain('<h2 id="c1">Conflito #1</h2>');
    expect(html).toContain('ID do Revit <b class="mono">8942601</b>');
    expect(html).toContain("Grave · 15 cm");
    expect(html).toContain("Leve · 1 cm");
    expect(html).toContain("Planta · Térreo (corte a 1,20 m do piso)");
    expect(html).toContain('<div class="zoom"><img src="data:image/jpeg;base64,CCCC"');
    expect(html).toContain('aria-label="QR para abrir o conflito 1 no SenaHub"');
    expect(html).toContain("Ação combinada");
  });

  it("grupo com famílias diferentes do outro lado usa o tipo do elemento", () => {
    const lista = [1, 2, 3].map((n) => conflito(n, { guidB: "PILAR", nomeA: `Família ${n}:Tipo de parede:${9000 + n}` }));
    expect(montarRelatorioHtml(lista, meta)).toContain("bate em 3 elementos do tipo Parede");
  });

  it("sem capa, sem reunião e sem link: só as fichas", () => {
    const html = montarRelatorioHtml([conflito(1)], { ...meta, opcoes: { capa: false, agrupar: false, reuniao: false, link: false } });
    expect(html).not.toContain("conflitos neste relatório");
    expect(html).not.toContain("Ação combinada");
    expect(html).not.toContain("Abrir no SenaHub");
    expect(html).toContain("página 1 de 1");
  });

  it("ficha agrupada com título, lista e folha de continuação", () => {
    const lista = Array.from({ length: 15 }, (_, i) => conflito(i + 1, { guidB: "PILAR", classeB: "IFCCOLUMN", classeA: "IFCWALL" }));
    const html = montarRelatorioHtml(lista, meta);
    expect(html).toContain("Viga de concreto 15x30 bate em 15 × Parede básica");
    expect(html).toContain("Continua na próxima folha (3 conflitos).");
    expect(html).toContain("continuação");
    // capa + índice + ficha + continuação
    expect(html).toContain("página 4 de 4");
    expect(html).toContain('<tr id="c15">');
  });

  it("escapa o texto vindo do modelo e do comentário", () => {
    const html = montarRelatorioHtml([conflito(1, { nomeA: '<script>alert("x")</script>', comentario: "a < b & c" })], meta);
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("a &lt; b &amp; c");
  });

  it("seções do teste viram linhas no índice e a ficha diz o grupo", () => {
    const html = montarRelatorioHtml([conflito(1, { secao: "Shaft" }), conflito(2, { secao: "Sem grupo" })], meta);
    expect(html).toContain('<tr class="secao"><td colspan="8">Shaft</td></tr>');
    expect(html).toContain("Grupo: <b>Shaft</b>");
  });

  it("números compactos", () => {
    expect(numerosCompactos([3, 5, 7, 9])).toBe("3, 5, 7, 9");
    expect(numerosCompactos([11, 13, 15, 16, 17])).toBe("11, 13, 15–17");
    expect(numerosCompactos([18, 19])).toBe("18, 19");
    expect(numerosCompactos(Array.from({ length: 30 }, (_, i) => i * 2 + 1))).toBe("1 … 59 (30)");
  });
});

describe("BCF dos conflitos", () => {
  it("um tópico por conflito com status, prioridade, responsável, cores e foto JPEG", () => {
    const arquivos = arquivosBcfDosConflitos(
      [
        { conflito: conflito(1, { situacao: "resolvido" }), camera: { position: [10, 10, 10], target: [0, 0, 0] }, foto: new Uint8Array([1, 2]) },
        { conflito: conflito(2), camera: null, foto: null },
      ],
      { teste: "ARQ × CON", autor: "Helena", ajustes: AJUSTES_PADRAO },
    );
    const g1 = guidDoTexto("topico:c1");
    const markup = strFromU8(arquivos[`${g1}/markup.bcf`]);
    expect(markup).toContain('TopicStatus="Resolved"');
    expect(markup).toContain("<Priority>Grave</Priority>");
    expect(markup).toContain("<AssignedTo>Arquitetura</AssignedTo>");
    expect(markup).toContain("<Snapshot>snapshot.jpg</Snapshot>");
    expect(markup).toContain("ID do Revit 8942601");
    const vp = strFromU8(arquivos[`${g1}/viewpoint.bcfv`]);
    expect(vp).toContain('<Color Color="FFDC2626">');
    expect(vp).toContain('<Component IfcGuid="GB1" />');
    expect(arquivos[`${g1}/snapshot.jpg`]).toEqual(new Uint8Array([1, 2]));
    const g2 = guidDoTexto("topico:c2");
    expect(strFromU8(arquivos[`${g2}/markup.bcf`])).not.toContain("<Viewpoints");
    expect(arquivos[`${g2}/viewpoint.bcfv`]).toBeUndefined();
    expect(arquivos["bcf.version"]).toBeDefined();
  });

  it("GUID estável e no formato", () => {
    expect(guidDoTexto("topico:x")).toBe(guidDoTexto("topico:x"));
    expect(guidDoTexto("topico:x")).not.toBe(guidDoTexto("topico:y"));
    expect(guidDoTexto("a")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("Excel", () => {
  it("auxiliares", () => {
    expect(letraDaColuna(0)).toBe("A");
    expect(letraDaColuna(25)).toBe("Z");
    expect(letraDaColuna(26)).toBe("AA");
    expect(serialDoExcel("2026-12-06T13:31:00.000Z")).toBe(46362);
    expect(nomeDeAba("a/b:c")).toBe("a b c");
  });

  it("aba Conflitos com cabeçalho, filtro, ID como número e link; aba Resumo", () => {
    const abas = abasDaPlanilha([conflito(1, { comentario: "ver <viga>" })], meta);
    expect(abas[0].linhas[0]).toEqual([...COLUNAS_CONFLITOS]);
    expect(abas[0].linhas[1][7]).toBe(8942601);
    const arquivos = arquivosDaPlanilha([conflito(1, { comentario: "ver <viga>" })], meta);
    const zip = unzipSync(zipSync(arquivos));
    const folha = strFromU8(zip["xl/worksheets/sheet1.xml"]);
    expect(folha).toContain('<autoFilter ref="A1:V2"/>');
    expect(folha).toContain('state="frozen"');
    expect(folha).toContain("ver &lt;viga&gt;");
    expect(folha).toContain("HYPERLINK(&quot;https://hub.exemplo/projetos/p1/coordenacao?teste=t1&amp;conflito=1&quot;");
    expect(strFromU8(zip["xl/workbook.xml"])).toContain('<sheet name="Resumo" sheetId="2" r:id="rId2"/>');
    expect(strFromU8(zip["[Content_Types].xml"])).toContain("/xl/worksheets/sheet2.xml");
    expect(strFromU8(zip["xl/worksheets/sheet2.xml"])).toContain("Parede × Viga");
  });
});
