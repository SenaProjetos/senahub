import { describe, expect, it } from "vitest";

import { MOTIVO_FALHA_DOWNLOAD, mensagemDaRecusa, nomeDoArquivo } from "./baixar-arquivo";

describe("nomeDoArquivo", () => {
  it("lê o nome do Content-Disposition, simples ou codificado", () => {
    expect(nomeDoArquivo('attachment; filename="arco-1.pdf"', "x.pdf")).toBe("arco-1.pdf");
    expect(nomeDoArquivo("attachment; filename*=UTF-8''mem%C3%B3ria.docx", "x.docx")).toBe("memória.docx");
    expect(nomeDoArquivo("attachment; filename=galpao.dxf", "x.dxf")).toBe("galpao.dxf");
  });

  it("sem cabeçalho, o nome de reserva", () => {
    expect(nomeDoArquivo(null, "memoria.pdf")).toBe("memoria.pdf");
    expect(nomeDoArquivo("attachment", "memoria.pdf")).toBe("memoria.pdf");
  });
});

describe("mensagemDaRecusa", () => {
  it("o texto da rota vai para a pessoa (ex.: a memória bloqueada por pendência)", () => {
    const frase = "Resolva as pendências antes de exportar. Aprove as leituras de tabela.";
    expect(mensagemDaRecusa(frase, "text/plain;charset=UTF-8")).toBe(frase);
  });

  it("página HTML, corpo vazio ou enorme: a frase genérica", () => {
    expect(mensagemDaRecusa("<!DOCTYPE html><html>…", "text/html")).toBe(MOTIVO_FALHA_DOWNLOAD);
    expect(mensagemDaRecusa("  ", null)).toBe(MOTIVO_FALHA_DOWNLOAD);
    expect(mensagemDaRecusa("a".repeat(3000), "text/plain")).toBe(MOTIVO_FALHA_DOWNLOAD);
  });
});
