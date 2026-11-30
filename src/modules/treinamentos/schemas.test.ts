import { describe, expect, it } from "vitest";

import { edicaoVideoSchema, moverVideoSchema } from "./schemas";

const valido = {
  id: "v1",
  versao: 1,
  youtubeId: "hnjmVHlAYUs",
  titulo: "T",
  descricao: null,
  setor: "projetos",
  disciplinaCatalogoId: null,
  duracaoSeg: 60,
  capitulosTexto: "",
};

const mensagem = (over: Record<string, unknown>) => edicaoVideoSchema.safeParse({ ...valido, ...over }).error?.issues[0]?.message;

describe("mensagens dos schemas em português (a action mostra a primeira)", () => {
  it("aceita o vídeo válido", () => {
    expect(edicaoVideoSchema.safeParse(valido).success).toBe(true);
  });

  it("duração, disciplina e versão", () => {
    expect(mensagem({ duracaoSeg: 90000 })).toBe("Duração inválida: o vídeo pode ter no máximo 24 horas.");
    expect(mensagem({ duracaoSeg: 0 })).toBe("Duração inválida: o vídeo pode ter no máximo 24 horas.");
    expect(mensagem({ disciplinaCatalogoId: "" })).toBe("Disciplina inválida.");
    expect(mensagem({ versao: 0 })).toBe("Versão inválida. Recarregue a página.");
  });

  it("direção do mover", () => {
    expect(moverVideoSchema.safeParse({ id: "v1", direcao: "lado" }).error?.issues[0]?.message).toBe("Direção inválida.");
  });
});
