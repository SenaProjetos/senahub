import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Caminho DENTRO de um render de Server Component, onde o React `cache` memoriza. Fora do render (o
 * resto da suíte, Server Action, job) ele só repassa — `permissao-efetiva.test.ts` cobre esse lado.
 * Aqui o `cache` vira um memo por argumento, com uma "nova request" a cada `novaRequest()`.
 */
const { memos } = vi.hoisted(() => ({ memos: [] as Map<unknown, unknown>[] }));
function novaRequest() {
  memos.forEach((m) => m.clear());
}
vi.mock("react", () => ({
  cache: <A, R>(fn: (a: A) => R) => {
    const memo = new Map<unknown, unknown>();
    memos.push(memo);
    return (a: A) => {
      if (!memo.has(a)) memo.set(a, fn(a));
      return memo.get(a) as R;
    };
  },
}));

const permissaoPerfilFindMany = vi.fn();
const permissaoUsuarioFindMany = vi.fn();
vi.mock("@/lib/prisma", () => ({
  prisma: {
    permissaoPerfil: { findMany: (...a: unknown[]) => permissaoPerfilFindMany(...a) },
    permissaoUsuario: { findMany: (...a: unknown[]) => permissaoUsuarioFindMany(...a) },
  },
}));

import { permissaoEfetiva, permissoesEfetivas, invalidatePerfil, type SubjectPermissao } from "@/lib/permissao-efetiva";

const sujeito = (id = "u1"): SubjectPermissao => ({ id, ativo: true, superUsuario: false, perfilId: "p1", tipo: "interno" });

describe("overrides numa request", () => {
  beforeEach(() => {
    novaRequest();
    invalidatePerfil();
    permissaoPerfilFindMany.mockReset();
    permissaoPerfilFindMany.mockResolvedValue([{ recurso: "rh", acao: "ver", permitido: true }]);
    permissaoUsuarioFindMany.mockReset();
    permissaoUsuarioFindMany.mockImplementation(async (a: { where: { userId: string } }) =>
      a.where.userId === "u1" ? [{ recurso: "financeiro", acao: "ver", permitido: true, expiraEm: null }] : [],
    );
  });

  it("sessão, menu e can() da página leem os overrides UMA vez por usuário", async () => {
    await Promise.all([
      permissaoEfetiva(sujeito(), "escopo", "global"),
      permissaoEfetiva(sujeito(), "tarefas", "gerir_todas"),
      permissaoEfetiva(sujeito(), "rh", "gerir"),
    ]);
    expect(await permissoesEfetivas(sujeito())).toContain("financeiro:ver");
    expect(await permissaoEfetiva(sujeito(), "financeiro", "ver")).toBe(true);
    expect(permissaoUsuarioFindMany).toHaveBeenCalledTimes(1);
  });

  it("usuários diferentes não compartilham o memo", async () => {
    expect(await permissaoEfetiva(sujeito("u1"), "financeiro", "ver")).toBe(true);
    expect(await permissaoEfetiva(sujeito("u2"), "financeiro", "ver")).toBe(false);
    expect(permissaoUsuarioFindMany).toHaveBeenCalledTimes(2);
  });

  it("revogação vale na request seguinte", async () => {
    expect(await permissaoEfetiva(sujeito(), "financeiro", "ver")).toBe(true);
    permissaoUsuarioFindMany.mockResolvedValue([{ recurso: "financeiro", acao: "ver", permitido: false, expiraEm: null }]);
    novaRequest();
    expect(await permissaoEfetiva(sujeito(), "financeiro", "ver")).toBe(false);
  });

  it("checagens simultâneas com a matriz fria fazem uma leitura do perfil", async () => {
    await Promise.all([
      permissaoEfetiva(sujeito(), "rh", "ver"),
      permissaoEfetiva(sujeito(), "rh", "gerir"),
      permissaoEfetiva(sujeito(), "clientes", "ver"),
      permissaoEfetiva(sujeito(), "certidoes", "ver"),
    ]);
    expect(permissaoPerfilFindMany).toHaveBeenCalledTimes(1);
  });

  it("perfil invalidado durante a leitura não guarda a matriz velha", async () => {
    let soltar!: (v: unknown) => void;
    permissaoPerfilFindMany.mockReturnValueOnce(new Promise((r) => (soltar = r)));
    const p = permissaoEfetiva(sujeito(), "rh", "ver");
    await vi.waitFor(() => expect(permissaoPerfilFindMany).toHaveBeenCalledTimes(1));
    invalidatePerfil("p1");
    soltar([{ recurso: "rh", acao: "ver", permitido: true }]);
    expect(await p).toBe(true);
    permissaoPerfilFindMany.mockResolvedValue([]);
    expect(await permissaoEfetiva(sujeito(), "rh", "ver")).toBe(false);
    expect(permissaoPerfilFindMany).toHaveBeenCalledTimes(2);
  });
});
