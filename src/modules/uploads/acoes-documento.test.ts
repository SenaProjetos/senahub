import { describe, expect, it } from "vitest";

import type { AcaoItem } from "@/components/ui/acoes";
import {
  MOTIVO_OCUPADO,
  PREFIXO_COPIAR_LINK,
  PREFIXO_RETIRAR_SITUACAO,
  arquivoDoCopiarLink,
  documentoParaAcoes,
  itensDeDocumento,
  situacaoDoRetirar,
  type ContextoAcoesDocumento,
  type DocumentoParaAcoes,
} from "./acoes-documento";

const PDF = { id: "u-pdf", nome: "EST-0001-R02.pdf", ext: "pdf", downloadUrl: "/api/uploads/u-pdf/download" };
const DWG = { id: "u-dwg", nome: "EST-0001-R02.dwg", ext: "dwg", downloadUrl: "/api/uploads/u-dwg/download" };

const doc: DocumentoParaAcoes = {
  id: PDF.id,
  nome: PDF.nome,
  versao: 2,
  validado: false,
  podeGerir: true,
  arquivos: [PDF],
};

const ctx: ContextoAcoesDocumento = {
  projetoId: "p1",
  podeValidar: true,
  podeExcluir: true,
  podeSolicitarExclusao: true,
};

function achar(itens: readonly AcaoItem[], id: string): AcaoItem | undefined {
  for (const item of itens) {
    if (item.id === id) return item;
    if (item.tipo === "sub") {
      const dentro = achar(item.itens, id);
      if (dentro) return dentro;
    }
  }
  return undefined;
}

const ids = (itens: readonly AcaoItem[]) => itens.map((i) => i.id);

describe("itensDeDocumento — ciclo documental", () => {
  const ciclo = {
    participa: true,
    revisaoId: "r1",
    numero: 2,
    estado: "publicado" as const,
    versao: 1,
    descricao: null,
    descricaoOrigem: null,
    descricaoCarimbo: null,
    controles: [],
    novo: false,
    podeEnviar: true,
    podePublicar: true,
    podeAlterarPasta: true,
    podeBloquear: true,
    podeReemitir: false,
    anterior: null,
  };

  it("revisão publicada: validação fica desabilitada com a frase do servidor", () => {
    const itens = itensDeDocumento({ ...doc, validado: true, ciclo }, ctx);
    expect((achar(itens, "desfazer-validacao") as { desabilitado?: string }).desabilitado).toMatch(/não muda/);
  });

  it("documento do ciclo troca as marcas antigas de pasta pelos itens do ciclo", () => {
    const itens = itensDeDocumento({ ...doc, documentoId: "d1", podeAlterarStatus: true, naPasta: { compartilhado: 1, liberado_obra: null }, ciclo }, ctx);
    expect(ids(itens)).toContain("ciclo:aplicar:liberado_obra");
    expect(ids(itens).some((i) => i.startsWith(PREFIXO_RETIRAR_SITUACAO))).toBe(false);
  });
});

describe("itensDeDocumento", () => {
  it("monta o menu completo de um PDF pendente, para quem pode tudo", () => {
    expect(ids(itensDeDocumento(doc, ctx))).toEqual([
      "detalhes",
      "visualizar",
      "comparar",
      `baixar:${PDF.id}`,
      `${PREFIXO_COPIAR_LINK}${PDF.id}`,
      "copiar-nome",
      "historico",
      "sep-validacao",
      "validar",
      "solicitar-ajuste",
      "sep-gerir",
      "renomear",
      "sep-excluir",
      "excluir",
    ]);
  });

  it("aponta o visualizador para o PDF mesmo quando ele não é o primeiro arquivo", () => {
    const itens = itensDeDocumento({ ...doc, id: DWG.id, arquivos: [DWG, PDF] }, ctx);
    const visualizar = achar(itens, "visualizar");
    if (visualizar?.tipo !== "link") throw new Error("visualizar não veio");
    expect(visualizar.href).toBe(`/projetos/p1/arquivos/${PDF.id}/visualizar`);
    expect(visualizar.novaAba).toBe(true);
  });

  it("sem PDF não oferece visualizar nem comparar", () => {
    const itens = itensDeDocumento({ ...doc, id: DWG.id, arquivos: [DWG] }, ctx);
    expect(achar(itens, "visualizar")).toBeUndefined();
    expect(achar(itens, "comparar")).toBeUndefined();
  });

  it("só oferece comparar a partir da segunda revisão", () => {
    expect(achar(itensDeDocumento({ ...doc, versao: 1 }, ctx), "comparar")).toBeUndefined();
  });

  // A regra 1 da ADR-0002: a linha tinha link nativo para CADA arquivo, então o menu repõe cada um.
  it("repõe baixar e copiar link de cada arquivo quando a revisão tem mais de um", () => {
    const itens = itensDeDocumento({ ...doc, arquivos: [PDF, DWG] }, ctx);
    const baixar = achar(itens, "baixar");
    const copiar = achar(itens, "copiar-link");
    if (baixar?.tipo !== "sub" || copiar?.tipo !== "sub") throw new Error("submenus não vieram");
    expect(baixar.itens.map((i) => (i.tipo === "link" ? i.href : null))).toEqual([
      PDF.downloadUrl,
      DWG.downloadUrl,
    ]);
    expect(ids(copiar.itens)).toEqual([`${PREFIXO_COPIAR_LINK}${PDF.id}`, `${PREFIXO_COPIAR_LINK}${DWG.id}`]);
  });

  it("com um arquivo só, baixar é um link direto, sem submenu", () => {
    const baixar = achar(itensDeDocumento(doc, ctx), `baixar:${PDF.id}`);
    expect(baixar).toMatchObject({ tipo: "link", rotulo: "Baixar", href: PDF.downloadUrl });
  });

  it("troca validar por desfazer quando o arquivo já está validado", () => {
    const itens = itensDeDocumento({ ...doc, validado: true }, ctx);
    expect(achar(itens, "desfazer-validacao")).toBeDefined();
    expect(achar(itens, "validar")).toBeUndefined();
    expect(achar(itens, "solicitar-ajuste")).toBeUndefined();
  });

  it("esconde a validação de quem não valida e de arquivo em pasta", () => {
    expect(achar(itensDeDocumento(doc, { ...ctx, podeValidar: false }), "validar")).toBeUndefined();
    expect(achar(itensDeDocumento({ ...doc, validado: null }, ctx), "validar")).toBeUndefined();
  });

  it("esconde renomear de quem não gere a disciplina", () => {
    expect(achar(itensDeDocumento({ ...doc, podeGerir: false }, ctx), "renomear")).toBeUndefined();
  });

  it("quem não exclui mas pode pedir vê 'Solicitar exclusão' no lugar", () => {
    const itens = itensDeDocumento(doc, { ...ctx, podeExcluir: false });
    expect(achar(itens, "excluir")).toBeUndefined();
    expect(achar(itens, "solicitar-exclusao")).toBeDefined();
  });

  it("quem só lê não recebe separador solto no fim", () => {
    const itens = itensDeDocumento(
      { ...doc, podeGerir: false },
      { ...ctx, podeValidar: false, podeExcluir: false, podeSolicitarExclusao: false },
    );
    expect(ids(itens)).toEqual([
      "detalhes",
      "visualizar",
      "comparar",
      `baixar:${PDF.id}`,
      `${PREFIXO_COPIAR_LINK}${PDF.id}`,
      "copiar-nome",
      "historico",
    ]);
  });

  it("trava validar e excluir enquanto outra ação corre, com o motivo à vista", () => {
    const itens = itensDeDocumento(doc, { ...ctx, ocupado: true });
    expect(achar(itens, "validar")).toMatchObject({ desabilitado: MOTIVO_OCUPADO });
    expect(achar(itens, "excluir")).toMatchObject({ desabilitado: MOTIVO_OCUPADO });
    // O que só abre diálogo continua livre.
    expect(achar(itens, "historico")).not.toHaveProperty("desabilitado");
  });
});

describe("arquivoDoCopiarLink", () => {
  it("extrai o upload do id e ignora os outros itens", () => {
    expect(arquivoDoCopiarLink(`${PREFIXO_COPIAR_LINK}u-dwg`)).toBe("u-dwg");
    expect(arquivoDoCopiarLink("historico")).toBeNull();
  });
});

// Diretório geral: várias projetos na mesma lista e nada de editar. O projeto vem da LINHA, não do
// contexto, e o painel de metadados (que é da aba do projeto) não é oferecido.
describe("itensDeDocumento — modo consulta (diretório geral)", () => {
  const consulta: ContextoAcoesDocumento = {
    consulta: true,
    podeValidar: false,
    podeExcluir: false,
    podeSolicitarExclusao: false,
  };
  const daLinha = { ...doc, projetoId: "p-da-linha", podeGerir: false };

  it("monta só leitura: abrir no projeto, visualizar, comparar, baixar, copiar e histórico", () => {
    expect(ids(itensDeDocumento(daLinha, consulta))).toEqual([
      "abrir-no-projeto",
      "visualizar",
      "comparar",
      `baixar:${PDF.id}`,
      `${PREFIXO_COPIAR_LINK}${PDF.id}`,
      "copiar-nome",
      "historico",
    ]);
  });

  it("os links usam o projeto DA LINHA (o contexto não tem projeto)", () => {
    const itens = itensDeDocumento(daLinha, consulta);
    expect(achar(itens, "abrir-no-projeto")).toMatchObject({ href: "/projetos/p-da-linha/arquivos" });
    expect(achar(itens, "visualizar")).toMatchObject({ href: `/projetos/p-da-linha/arquivos/${PDF.id}/visualizar` });
  });

  it("não oferece Renomear nem a quem gere a disciplina: consulta não edita", () => {
    const gerindo = { ...daLinha, podeGerir: true };
    expect(achar(itensDeDocumento(gerindo, consulta), "renomear")).toBeUndefined();
  });

  it("não oferece Detalhes: o painel de metadados é da aba do projeto", () => {
    expect(achar(itensDeDocumento(daLinha, consulta), "detalhes")).toBeUndefined();
  });

  it("sem projeto em lugar nenhum, some o que precisa dele em vez de gerar link quebrado", () => {
    const itens = itensDeDocumento({ ...doc, podeGerir: false }, consulta);
    expect(achar(itens, "visualizar")).toBeUndefined();
    expect(achar(itens, "abrir-no-projeto")).toBeUndefined();
    // O que não depende de projeto continua.
    expect(achar(itens, `baixar:${PDF.id}`)).toBeDefined();
  });

  it("o projeto da linha vale também na aba, quando o contexto tem o mesmo", () => {
    const naAba = itensDeDocumento({ ...doc, projetoId: undefined }, ctx);
    expect(achar(naAba, "visualizar")).toMatchObject({ href: `/projetos/p1/arquivos/${PDF.id}/visualizar` });
  });
});

describe("pastas do cliente", () => {
  const marcado: DocumentoParaAcoes = {
    ...doc,
    documentoId: "d1",
    podeAlterarStatus: true,
    naPasta: { compartilhado: 2, liberado_obra: null },
  };

  it("oferece tirar só da pasta em que o documento está, com a revisão e confirmação", () => {
    const itens = itensDeDocumento(marcado, ctx);
    const item = achar(itens, `${PREFIXO_RETIRAR_SITUACAO}compartilhado`);
    expect(item).toMatchObject({ rotulo: "Tirar de Compartilhado (R01)", confirmar: { rotuloConfirmar: "Tirar da pasta" } });
    expect(achar(itens, `${PREFIXO_RETIRAR_SITUACAO}liberado_obra`)).toBeUndefined();
  });

  it("some sem permissão de status e na tela de consulta", () => {
    expect(achar(itensDeDocumento({ ...marcado, podeAlterarStatus: false }, ctx), `${PREFIXO_RETIRAR_SITUACAO}compartilhado`)).toBeUndefined();
    expect(achar(itensDeDocumento(marcado, { ...ctx, consulta: true }), `${PREFIXO_RETIRAR_SITUACAO}compartilhado`)).toBeUndefined();
  });

  it("id → pasta, e a linha da tabela chega ao descritor com as marcas", () => {
    expect(situacaoDoRetirar(`${PREFIXO_RETIRAR_SITUACAO}liberado_obra`)).toBe("liberado_obra");
    expect(situacaoDoRetirar(`${PREFIXO_RETIRAR_SITUACAO}outra`)).toBeNull();
    expect(situacaoDoRetirar("validar")).toBeNull();
    const d = documentoParaAcoes({
      id: "d1",
      projetoId: "p1",
      revisaoAtual: 3,
      podeGerir: true,
      podeAlterarStatus: true,
      revisaoCompartilhada: 2,
      revisaoLiberadaObra: null,
      arquivos: [{ ...PDF, validado: true }],
    });
    expect(d).toMatchObject({ documentoId: "d1", podeAlterarStatus: true, naPasta: { compartilhado: 2, liberado_obra: null } });
  });
});

describe("visualizar leva o endereço de volta", () => {
  it("com `volta` no contexto, o link do visualizador o carrega; sem, fica como estava", () => {
    const com = achar(itensDeDocumento(doc, { ...ctx, volta: "/projetos/p1/arquivos?disciplinaId=d1&fase=f1" }), "visualizar");
    const href = new URL((com as { href: string }).href, "http://x");
    expect(href.pathname).toBe("/projetos/p1/arquivos/u-pdf/visualizar");
    expect(href.searchParams.get("volta")).toBe("/projetos/p1/arquivos?disciplinaId=d1&fase=f1");
    expect((achar(itensDeDocumento(doc, ctx), "visualizar") as { href: string }).href).toBe("/projetos/p1/arquivos/u-pdf/visualizar");
  });
});

describe("Baixar com QR", () => {
  const liberado: DocumentoParaAcoes = { ...doc, documentoId: "d1", naPasta: { compartilhado: null, liberado_obra: 2 } };
  const comQr: ContextoAcoesDocumento = { ...ctx, qrPrancha: true };

  it("aparece para o PDF da revisão liberada para obra com a função ligada", () => {
    const item = achar(itensDeDocumento(liberado, comQr), "baixar-com-qr");
    expect(item).toMatchObject({ tipo: "link", rotulo: "Baixar com QR", href: "/api/uploads/u-pdf/download?qr=1" });
  });

  it("some com a função desligada, sem PDF ou com outra revisão liberada", () => {
    expect(achar(itensDeDocumento(liberado, ctx), "baixar-com-qr")).toBeUndefined();
    expect(achar(itensDeDocumento({ ...liberado, arquivos: [DWG] }, comQr), "baixar-com-qr")).toBeUndefined();
    expect(achar(itensDeDocumento({ ...liberado, naPasta: { compartilhado: null, liberado_obra: 1 } }, comQr), "baixar-com-qr")).toBeUndefined();
    expect(achar(itensDeDocumento({ ...liberado, naPasta: undefined }, comQr), "baixar-com-qr")).toBeUndefined();
  });
});
