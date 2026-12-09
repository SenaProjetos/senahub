import { describe, expect, it } from "vitest";

import { edicaoVideoSchema, moverVideoSchema, novoVideoSchema } from "./schemas";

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
  permissoes: [] as string[],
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

describe("permissões do vídeo", () => {
  const novo = { ...valido, publicar: false };
  it("lista vazia passa", () => expect(novoVideoSchema.safeParse(novo).success).toBe(true));
  it("mais de 10 recusa", () => {
    const onze = Array.from({ length: 11 }, (_, i) => `r${i}:ver`);
    expect(novoVideoSchema.safeParse({ ...novo, permissoes: onze }).error?.issues[0]?.message).toBe(
      "No máximo 10 permissões por vídeo.",
    );
  });
  it("normaliza a lista: tira espaço, repetida e ordena (o registro de auditoria guarda o que vale)", () => {
    const r = novoVideoSchema.safeParse({ ...novo, permissoes: [" rh:gerir", "rh:gerir", "cronograma:gerir"] });
    expect(r.data?.permissoes).toEqual(["cronograma:gerir", "rh:gerir"]);
  });
  it("chave com mais de 80 caracteres recusa", () => {
    expect(novoVideoSchema.safeParse({ ...novo, permissoes: ["x".repeat(81)] }).error?.issues[0]?.message).toBe("Permissão inválida.");
  });
  it("sem o campo recusa", () => {
    const sem: Partial<typeof novo> = { ...novo };
    delete sem.permissoes;
    expect(novoVideoSchema.safeParse(sem).success).toBe(false);
  });
});
