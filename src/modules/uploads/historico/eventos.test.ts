import { describe, expect, it } from "vitest";
import {
  JANELA_ACESSO_MS,
  TIPOS_EVENTO,
  camposAlterados,
  categoriaDoTipo,
  chaveAgrupamentoAcesso,
  complementoEvento,
  ehTipoEvento,
  origemDoEvento,
} from "./eventos";

describe("categoriaDoTipo", () => {
  it("download e visualização são acesso; todo o resto é alteração", () => {
    expect(categoriaDoTipo("download")).toBe("acesso");
    expect(categoriaDoTipo("visualizacao")).toBe("acesso");
    const alteracoes = Object.keys(TIPOS_EVENTO).filter((t) => t !== "download" && t !== "visualizacao");
    for (const t of alteracoes) expect(categoriaDoTipo(t as keyof typeof TIPOS_EVENTO)).toBe("alteracao");
  });

  it("reconhece só tipos catalogados", () => {
    expect(ehTipoEvento("status")).toBe(true);
    expect(ehTipoEvento("toString")).toBe(false);
  });
});

describe("chaveAgrupamentoAcesso", () => {
  const base = { tipo: "download" as const, uploadId: "u1", origem: "interno" as const, userId: "p1" };
  const inicio = new Date(Math.floor(Date.UTC(2026, 8, 15, 10) / JANELA_ACESSO_MS) * JANELA_ACESSO_MS);

  it("mesma pessoa, arquivo e ação dentro da janela dão a mesma chave", () => {
    const depois = new Date(inicio.getTime() + JANELA_ACESSO_MS - 1);
    expect(chaveAgrupamentoAcesso({ ...base, em: inicio })).toBe(chaveAgrupamentoAcesso({ ...base, em: depois }));
  });

  it("virar a janela abre um evento novo", () => {
    const proxima = new Date(inicio.getTime() + JANELA_ACESSO_MS);
    expect(chaveAgrupamentoAcesso({ ...base, em: inicio })).not.toBe(chaveAgrupamentoAcesso({ ...base, em: proxima }));
  });

  it("baixar e visualizar, ou pessoas diferentes, nunca se misturam", () => {
    const k = chaveAgrupamentoAcesso({ ...base, em: inicio });
    expect(chaveAgrupamentoAcesso({ ...base, tipo: "visualizacao", em: inicio })).not.toBe(k);
    expect(chaveAgrupamentoAcesso({ ...base, userId: "p2", em: inicio })).not.toBe(k);
  });

  it("sem usuário, o link público identifica quem acessou", () => {
    const externo = { ...base, userId: null, origem: "link_publico" as const, em: inicio };
    expect(chaveAgrupamentoAcesso({ ...externo, linkId: "L1" })).not.toBe(chaveAgrupamentoAcesso({ ...externo, linkId: "L2" }));
  });
});

describe("camposAlterados", () => {
  const campos = ["titulo", "descricao", "fase"] as const;

  it("devolve só o que mudou, com de/para", () => {
    expect(
      camposAlterados({ titulo: "A", descricao: null, fase: "BS" }, { titulo: "B", descricao: null, fase: "BS" }, campos),
    ).toEqual({ titulo: { de: "A", para: "B" } });
  });

  it("vazio e nulo são o mesmo valor — salvar sem mexer não gera mudança", () => {
    expect(camposAlterados({ titulo: "", descricao: null, fase: null }, { titulo: null, descricao: " ", fase: null }, campos)).toEqual({});
  });
});

describe("complementoEvento", () => {
  it("reemissão: revisão, versões, motivo e arquivos", () => {
    const d = { motivo: "Logomarca do contratado", revisao: 1, daRevisao: 2, deVersao: 1, paraVersao: 2, arquivos: ["X.pdf", "X.dwg"] };
    expect(TIPOS_EVENTO.revisao_reemitida.rotulo).toBe("Reemitiu a revisão");
    expect(complementoEvento("revisao_reemitida", d)).toBe("R00 · v1 → v2 · Logomarca do contratado · X.pdf, X.dwg");
    expect(complementoEvento("revisao_reemitida", { ...d, semCarimbo: true })).toBe(
      "R00 · v1 → v2 · Logomarca do contratado · X.pdf, X.dwg · sem conferência de carimbo",
    );
  });

  it("descreve cada campo alterado dos metadados", () => {
    expect(
      complementoEvento("metadados", { campos: { fase: { de: null, para: "BS" }, titulo: { de: "A", para: "B" } } }),
    ).toBe('fase: vazio → "BS" · título: "A" → "B"');
  });

  it("envio resume o que o motor de nomenclatura classificou", () => {
    expect(complementoEvento("envio", { fase: "EX", tipo: "DET", numeroPrancha: 4001 })).toBe(
      "fase EX · tipo DET · nº 4001",
    );
    expect(complementoEvento("envio", { arquivo: "x.pdf" })).toBeNull();
    expect(complementoEvento("envio", { novaVersaoDe: true })).toBe("nova versão de um documento existente");
  });

  it("status e renomeio mostram de → para", () => {
    expect(complementoEvento("status", { de: "Em análise", para: "Aprovado" })).toBe('"Em análise" → "Aprovado"');
    expect(complementoEvento("situacao_marcada", { pasta: "Compartilhado", revisao: 3 })).toBe("Compartilhado · R02");
    expect(complementoEvento("status", { de: "Enviado", para: "Aprovado", automatico: true, razao: "prancha validada" })).toBe(
      '"Enviado" → "Aprovado" · automático, prancha validada',
    );
  });

  it("detalhe ausente ou malformado não quebra, só omite", () => {
    expect(complementoEvento("metadados", null)).toBeNull();
    expect(complementoEvento("ajuste_solicitado", { motivo: 3 })).toBeNull();
    expect(complementoEvento("download", { qualquer: "coisa" })).toBeNull();
  });
});

describe("pendências do ciclo documental", () => {
  it("os dois tipos são catalogados e contam como alteração", () => {
    expect(ehTipoEvento("pendencia_dispensada")).toBe(true);
    expect(ehTipoEvento("pendencia_dispensa_desfeita")).toBe(true);
    expect(categoriaDoTipo("pendencia_dispensada")).toBe("alteracao");
    expect(categoriaDoTipo("pendencia_dispensa_desfeita")).toBe("alteracao");
  });

  it("o complemento junta o tipo da pendência e o motivo", () => {
    expect(complementoEvento("pendencia_dispensada", { pendencia: "publicada_com_lixeira", motivo: "Planilha substituída" })).toBe(
      "Lixeira · Planilha substituída",
    );
    expect(complementoEvento("pendencia_dispensa_desfeita", { pendencia: "analise_parada" })).toBe("Análise parada");
    expect(complementoEvento("pendencia_dispensada", {})).toBeNull();
  });
});

describe("envio com exceção de administrador", () => {
  it("é catalogado como alteração e o complemento traz o motivo e o que foi dispensado", () => {
    expect(ehTipoEvento("envio_com_excecao")).toBe(true);
    expect(categoriaDoTipo("envio_com_excecao")).toBe("alteracao");
    expect(complementoEvento("envio_com_excecao", { motivo: "Carimbo com Ç", dispensados: ["Nome fora do padrão.", "Carimbo ilegível."] })).toBe(
      "Carimbo com Ç · Dispensado: Nome fora do padrão. Carimbo ilegível.",
    );
    expect(complementoEvento("envio_com_excecao", {})).toBeNull();
  });
});

describe("envio para análise com a descrição contestada", () => {
  const base = { de: "em_andamento", para: "compartilhado", revisao: 2, automatico: false };

  it("diz que o projetista contestou e o que o carimbo dizia", () => {
    expect(
      complementoEvento("estado", { ...base, descricao: { origem: "contestada", lido: "REVISÕES", digitado: "Ajuste da laje L3" } }),
    ).toBe('R01 · Em andamento → Em análise · descrição contestada: o carimbo dizia "REVISÕES"');
    expect(complementoEvento("estado", { ...base, descricao: { origem: "contestada", lido: null, digitado: "Ajuste da laje L3" } })).toBe(
      "R01 · Em andamento → Em análise · descrição contestada: o carimbo não tinha descrição",
    );
  });

  it("descrição do carimbo ou digitada não muda o texto", () => {
    expect(complementoEvento("estado", { ...base, descricao: { origem: "carimbo", lido: "AJUSTE DAS COTAS" } })).toBe(
      "R01 · Em andamento → Em análise",
    );
  });
});

describe("origemDoEvento", () => {
  it("conhece as quatro origens e cai em interno no resto", () => {
    expect(origemDoEvento("qr_prancha")).toBe("qr_prancha");
    expect(origemDoEvento("portal")).toBe("portal");
    expect(origemDoEvento("link_publico")).toBe("link_publico");
    expect(origemDoEvento("outra")).toBe("interno");
  });
});
