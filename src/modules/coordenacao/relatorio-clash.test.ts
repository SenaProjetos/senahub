import { describe, expect, it } from "vitest";
import { montarRelatorioClashHtml } from "@/modules/coordenacao/relatorio-clash";

const meta = { projetoCodigo: "P.001", projetoNome: "Projeto Teste", geradoEm: "22/07/2026 10:00" };

describe("montarRelatorioClashHtml", () => {
  it("sem itens: documento válido com mensagem de vazio", () => {
    const html = montarRelatorioClashHtml([], meta);
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("Nenhum conflito selecionado.");
    expect(html).toContain("P.001");
  });

  it("um item: inclui número, disciplinas, profundidade e imagem", () => {
    const html = montarRelatorioClashHtml(
      [
        {
          numero: 1,
          disciplinaA: "Estrutural",
          disciplinaB: "Hidráulica",
          profundidade: "0,05 m",
          imagemDataUrl: "data:image/png;base64,AAAA",
        },
      ],
      meta,
    );
    expect(html).toContain("Conflito #1");
    expect(html).toContain('<span class="cor a"></span><span><strong>Estrutural</strong>');
    expect(html).toContain('<span class="cor b"></span><span><strong>Hidráulica</strong>');
    expect(html).not.toContain("só pela caixa");
    expect(html).toContain("0,05 m");
    expect(html).toContain('src="data:image/png;base64,AAAA"');
  });

  it("escapa HTML em campos de texto (nomes de disciplina)", () => {
    const html = montarRelatorioClashHtml(
      [
        {
          numero: 1,
          disciplinaA: '<script>alert("x")</script>',
          disciplinaB: "B",
          profundidade: "0,01 m",
          imagemDataUrl: "data:image/png;base64,AAAA",
        },
      ],
      meta,
    );
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
  });

  it("múltiplos itens geram múltiplas seções", () => {
    const itens = [1, 2, 3].map((n) => ({
      numero: n,
      disciplinaA: "A",
      disciplinaB: "B",
      profundidade: "0,01 m",
      imagemDataUrl: "data:image/png;base64,AAAA",
    }));
    const html = montarRelatorioClashHtml(itens, meta);
    expect(html.match(/Conflito #/g)).toHaveLength(3);
  });
});

describe("montarRelatorioClashHtml — elementos", () => {
  it("mostra o elemento de cada lado, escapado", () => {
    const html = montarRelatorioClashHtml(
      [
        {
          numero: 3,
          disciplinaA: "ARQ",
          disciplinaB: "EST",
          elementoA: "Laje <L1>",
          elementoB: "Viga V5",
          profundidade: "0,10 m",
          imagemDataUrl: "data:image/png;base64,AAAA",
        },
      ],
      meta,
    );
    expect(html).toContain("<strong>ARQ</strong> — Laje &lt;L1&gt;");
    expect(html).toContain("<strong>EST</strong> — Viga V5");
  });

  it("pavimento e planta de locação, quando vierem", () => {
    const html = montarRelatorioClashHtml(
      [
        {
          numero: 1,
          disciplinaA: "A",
          disciplinaB: "B",
          profundidade: "0,01 m",
          pavimento: "Térreo / 1º <Pav>",
          imagemDataUrl: "data:,a",
          plantaDataUrl: "data:,p",
        },
      ],
      meta,
    );
    expect(html).toContain("Pavimento: <strong>Térreo / 1º &lt;Pav&gt;</strong>");
    expect(html).toContain('src="data:,p"');
    expect(html).toContain("Locação em planta");
  });

  it("conflito só pela caixa ganha o aviso", () => {
    const html = montarRelatorioClashHtml(
      [{ numero: 1, disciplinaA: "A", disciplinaB: "B", profundidade: "0,01 m", soPelaCaixa: true, imagemDataUrl: "data:," }],
      meta,
    );
    expect(html).toContain("só pela caixa — confira se o conflito existe");
  });
});

describe("montarRelatorioClashHtml — teste salvo", () => {
  it("título do teste, responsável, situação, seções e comentário escapados", () => {
    const base = { disciplinaA: "A", disciplinaB: "B", profundidade: "0,01 m", imagemDataUrl: "data:," };
    const html = montarRelatorioClashHtml(
      [
        { ...base, numero: 1, situacao: "Novo", secao: "Shaft <1>" },
        { ...base, numero: 2, situacao: "Ativo", secao: "Shaft <1>", comentario: "ver <isto>" },
        { ...base, numero: 3, secao: "Sem grupo" },
      ],
      { ...meta, teste: "ELE × EST", responsavel: "Elétrica", situacoes: "Novos e Ativos" },
    );
    expect(html).toContain("Relatório de conflitos — ELE × EST");
    expect(html).toContain("Responsável: <strong>Elétrica</strong>");
    expect(html.match(/class="secao"/g)).toHaveLength(2);
    expect(html).toContain("Shaft &lt;1&gt;");
    expect(html).toContain('<span class="situacao">Ativo</span>');
    expect(html).toContain("ver &lt;isto&gt;");
  });
});
