import { describe, expect, it } from "vitest";

import type { AcaoItem, AcaoItemAcao, AcaoItemLink } from "@/components/ui/acoes";

import {
  ACAO_EXCLUIR,
  MOTIVO_EXCLUIR_COM_VISUALIZACAO,
  MOTIVO_EXCLUIR_SO_ARQUIVADO,
  MOTIVO_JA_PRIMEIRO,
  MOTIVO_JA_ULTIMO,
  itensDoLote,
  itensDoVideo,
  type VideoParaAcoes,
} from "./acoes";

const base: VideoParaAcoes = {
  id: "v1",
  youtubeId: "hnjmVHlAYUs",
  publicado: false,
  arquivado: false,
  primeiroDoSetor: false,
  ultimoDoSetor: false,
  temVisualizacao: false,
};

const ids = (itens: AcaoItem[]) => itens.filter((i) => i.tipo !== "separador").map((i) => i.id);
const item = (itens: AcaoItem[], id: string) => itens.find((i) => i.id === id);

describe("itensDoVideo", () => {
  it("rascunho no meio do setor", () => {
    expect(ids(itensDoVideo(base))).toEqual([
      "editar-video",
      "assistir-video",
      "abrir-youtube",
      "publicar-video",
      "subir-video",
      "descer-video",
      "arquivar-video",
      "excluir-video",
    ]);
  });

  it("publicado troca publicar por despublicar", () => {
    const r = ids(itensDoVideo({ ...base, publicado: true }));
    expect(r).toContain("despublicar-video");
    expect(r).not.toContain("publicar-video");
  });

  it("primeiro e último do setor desabilitam com o motivo", () => {
    expect((item(itensDoVideo({ ...base, primeiroDoSetor: true }), "subir-video") as AcaoItemAcao).desabilitado).toBe(MOTIVO_JA_PRIMEIRO);
    expect((item(itensDoVideo({ ...base, ultimoDoSetor: true }), "descer-video") as AcaoItemAcao).desabilitado).toBe(MOTIVO_JA_ULTIMO);
  });

  it("arquivado só edita, abre no YouTube, desarquiva e exclui", () => {
    const itens = itensDoVideo({ ...base, arquivado: true });
    expect(ids(itens)).toEqual(["editar-video", "abrir-youtube", "desarquivar-video", "excluir-video"]);
    const excluir = item(itens, ACAO_EXCLUIR) as AcaoItemAcao;
    expect(excluir.variant).toBe("destructive");
    expect(excluir.confirmar).toBeDefined();
    expect(excluir.desabilitado).toBeUndefined();
  });

  it("arquivado com visualização não exclui (arquivar basta)", () => {
    const comVisualizacao = item(itensDoVideo({ ...base, arquivado: true, temVisualizacao: true }), ACAO_EXCLUIR) as AcaoItemAcao;
    expect(comVisualizacao.desabilitado).toBe("Este vídeo já tem visualizações. Arquive em vez de excluir.");
    expect(MOTIVO_EXCLUIR_COM_VISUALIZACAO).toBe(comVisualizacao.desabilitado);
  });

  it("não arquivado não exclui", () => {
    expect((item(itensDoVideo(base), ACAO_EXCLUIR) as AcaoItemAcao).desabilitado).toBe(MOTIVO_EXCLUIR_SO_ARQUIVADO);
  });

  it("em aba filtrada não oferece mover (a ordem inclui os escondidos)", () => {
    const r = ids(itensDoVideo(base, { ordenavel: false }));
    expect(r).not.toContain("subir-video");
    expect(r).not.toContain("descer-video");
    expect(r).toContain("publicar-video");
  });

  it("links de assistir e do YouTube", () => {
    const itens = itensDoVideo(base);
    expect((item(itens, "assistir-video") as AcaoItemLink).href).toBe("/guias/treinamentos/v1");
    const yt = item(itens, "abrir-youtube") as AcaoItemLink;
    expect(yt.href).toBe("https://youtu.be/hnjmVHlAYUs");
    expect(yt.novaAba).toBe(true);
  });
});

describe("itensDoLote", () => {
  it("publicar e arquivar", () => {
    expect(ids(itensDoLote())).toEqual(["publicar-video", "arquivar-video"]);
  });
});
