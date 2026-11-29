import { beforeEach, describe, expect, it, vi } from "vitest";
import { ActionError } from "@/lib/action-error";

/**
 * Controle das actions de etapa que mexem com dinheiro (F7.4): `aprovarEtapaDisciplina` e as
 * travas da F4 sobre fase liberada. Mesmo padrão de `financeiro/folha/actions.test.ts` — mocka
 * sessão/permissão/Prisma/notificação e testa o que a action decide ANTES de escrever. A
 * aritmética do pool (`poolsDasFasesPendentes`) tem teste próprio; o I/O da liberação, o
 * `smoke:pagamento-fase`.
 */

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  can: vi.fn(),
  podeVerFinanceiro: vi.fn(),
  logAudit: vi.fn(),
  getClientIp: vi.fn(),
  notificarMuitos: vi.fn(),
  revalidatePath: vi.fn(),
  liberarPagamentosDaFase: vi.fn(),
  situacaoPagamento: vi.fn(),
  sincronizarPrazoDisciplina: vi.fn(),
  etapaFindUnique: vi.fn(),
  etapaUpdateMany: vi.fn(),
  etapaUpsert: vi.fn(),
  etapaDelete: vi.fn(),
  etapaAggregate: vi.fn(),
  disciplinaFindUnique: vi.fn(),
  catalogoFindFirst: vi.fn(),
  userFindMany: vi.fn(),
  documentoFindMany: vi.fn(),
  recalcularStatusDisciplina: vi.fn(),
  txEtapaUpdateMany: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/session", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/permissions", () => ({ can: mocks.can, podeVerFinanceiro: mocks.podeVerFinanceiro }));
vi.mock("@/lib/audit", () => ({ logAudit: mocks.logAudit, getClientIp: mocks.getClientIp }));
vi.mock("@/lib/notificar", () => ({ notificarMuitos: mocks.notificarMuitos }));
vi.mock("@/lib/audiencias", () => ({ whereAudiencia: () => ({ ativo: true }) }));
vi.mock("@/modules/uploads/pagamento", () => ({
  liberarPagamentosDaFase: mocks.liberarPagamentosDaFase,
  situacaoPagamento: mocks.situacaoPagamento,
}));
vi.mock("./etapas-service", () => ({ sincronizarPrazoDisciplina: mocks.sincronizarPrazoDisciplina }));
// A trava das datas pelo cronograma (spec 2026-11-27 §6.3) tem teste próprio (`card-eap/trava-service.test.ts`).
vi.mock("@/modules/planejamento/card-eap/trava-service", () => ({
  datasDaBaseDoPar: vi.fn().mockResolvedValue(null),
  exigirDatasDaEtapaLivres: vi.fn(),
  exigirFaseExcluivel: vi.fn(),
  motivoDaEtapa: () => null,
  travasDoProjeto: vi.fn(),
}));
vi.mock("./status-pelas-fases-service", () => ({
  recalcularStatusDisciplina: mocks.recalcularStatusDisciplina,
  travarDisciplina: vi.fn(),
  avisarSeDisciplinaEntregue: vi.fn(),
}));

const tx = {
  disciplinaEtapa: {
    findUnique: mocks.etapaFindUnique,
    upsert: mocks.etapaUpsert,
    updateMany: mocks.txEtapaUpdateMany,
    delete: mocks.etapaDelete,
    aggregate: mocks.etapaAggregate,
    findMany: vi.fn().mockResolvedValue([]),
  },
};

vi.mock("@/lib/prisma", () => ({
  prisma: {
    disciplinaEtapa: {
      findUnique: mocks.etapaFindUnique,
      updateMany: mocks.etapaUpdateMany,
      findMany: vi.fn().mockResolvedValue([]),
    },
    disciplina: { findUnique: mocks.disciplinaFindUnique },
    pranchaCatalogo: { findFirst: mocks.catalogoFindFirst },
    user: { findMany: mocks.userFindMany },
    documentoDisciplina: { findMany: mocks.documentoFindMany },
    $transaction: (fn: (t: unknown) => unknown) => fn(tx),
  },
}));

const { aprovarEtapaDisciplina, salvarEtapaDisciplina, excluirEtapaDisciplina } = await import("./etapas-actions");

const USER = { id: "u1", role: "supervisor", ativo: true, mustChangePassword: false };
const PJ = { userId: "pj1", user: { id: "pj1", name: "Ana PJ", role: "projetista_pj", contratacao: "pj" } };
const CLT = { userId: "clt1", user: { id: "clt1", name: "Bia CLT", role: "clt", contratacao: "clt" } };

const FASE_ENTREGUE = { id: "de1", status: "entregue", liberadaEm: null, disciplinaId: "d1", etapaId: "f-bs", etapa: { sigla: "BS" } };
const disciplina = (responsaveis: unknown[], valor: number | null = 10000) => ({
  id: "d1",
  disciplinaTextoLegado: "Estrutural",
  valor,
  responsaveis,
  projeto: { id: "p1", codigo: "260001" },
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSession.mockResolvedValue({ user: USER });
  mocks.can.mockResolvedValue(true);
  mocks.userFindMany.mockResolvedValue([{ id: "g1" }]);
  mocks.documentoFindMany.mockResolvedValue([]);
  mocks.liberarPagamentosDaFase.mockResolvedValue({ pagaveis: [PJ], salariados: [], pool: 4000, jaLiberada: false });
});

describe("aprovarEtapaDisciplina", () => {
  it("sem aprovacoes:disciplina: bloqueia antes de ler a fase", async () => {
    mocks.can.mockResolvedValue(false);
    const r = await aprovarEtapaDisciplina({ id: "de1" });
    expect(r).toEqual({ ok: false, error: "Sem permissão." });
    expect(mocks.can).toHaveBeenCalledWith(USER, "aprovacoes", "disciplina");
    expect(mocks.liberarPagamentosDaFase).not.toHaveBeenCalled();
  });

  it("fase não entregue: recusa sem liberar", async () => {
    mocks.etapaFindUnique.mockResolvedValue({ ...FASE_ENTREGUE, status: "em_andamento" });
    const r = await aprovarEtapaDisciplina({ id: "de1" });
    expect(r).toEqual({ ok: false, error: "A fase precisa estar entregue para ser aprovada." });
    expect(mocks.liberarPagamentosDaFase).not.toHaveBeenCalled();
  });

  it("fase já liberada: recusa (a liberação é única)", async () => {
    mocks.etapaFindUnique.mockResolvedValue({ ...FASE_ENTREGUE, status: "aprovado", liberadaEm: new Date() });
    const r = await aprovarEtapaDisciplina({ id: "de1" });
    expect(r).toEqual({ ok: false, error: "Esta fase já foi aprovada." });
    expect(mocks.liberarPagamentosDaFase).not.toHaveBeenCalled();
  });

  it("PJ sem valor na disciplina: recusa com o bloqueio de sempre", async () => {
    mocks.etapaFindUnique.mockResolvedValue(FASE_ENTREGUE);
    mocks.disciplinaFindUnique.mockResolvedValue(disciplina([PJ], null));
    const r = await aprovarEtapaDisciplina({ id: "de1" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/Defina o valor de pagamento/);
    expect(mocks.liberarPagamentosDaFase).not.toHaveBeenCalled();
  });

  it("6-B: documento da fase sem revisão publicada impede aprovar (e não libera pagamento)", async () => {
    mocks.etapaFindUnique.mockResolvedValue(FASE_ENTREGUE);
    mocks.documentoFindMany.mockResolvedValue([{ nomeArquivo: "260010-SENA-AGF-BAS-001-PLB.pdf", titulo: null, revisoes: [{ estado: "compartilhado" }] }]);

    const r = await aprovarEtapaDisciplina({ id: "de1" });

    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/Publique todos os documentos da fase/) });
    expect(mocks.documentoFindMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ faseId: "f-bs" }) }));
    expect(mocks.liberarPagamentosDaFase).not.toHaveBeenCalled();
  });

  it("reaprovação (fase liberada que voltou a revisão): aprova sem pagamento novo e recalcula a disciplina", async () => {
    mocks.etapaFindUnique.mockResolvedValue({ ...FASE_ENTREGUE, status: "em_revisao", liberadaEm: new Date() });
    mocks.disciplinaFindUnique.mockResolvedValue(disciplina([PJ]));
    mocks.txEtapaUpdateMany.mockResolvedValue({ count: 1 });

    const r = await aprovarEtapaDisciplina({ id: "de1" });

    expect(r).toEqual({ ok: true, data: { id: "de1", pagamentos: 0 } });
    expect(mocks.liberarPagamentosDaFase).not.toHaveBeenCalled();
    expect(mocks.txEtapaUpdateMany).toHaveBeenCalledWith({
      where: { id: "de1", status: { in: ["entregue", "em_revisao"] } },
      data: { status: "aprovado" },
    });
    expect(mocks.recalcularStatusDisciplina).toHaveBeenCalledWith(tx, "d1", expect.objectContaining({ autorId: "u1" }));
    expect(mocks.notificarMuitos).toHaveBeenCalledWith(
      expect.arrayContaining(["g1", "pj1"]),
      expect.objectContaining({ titulo: "Fase reaprovada" }),
      { categoria: "aprovacao_disciplina" },
    );
  });

  it("reaprovação que perdeu a corrida: recusa sem fingir sucesso", async () => {
    mocks.etapaFindUnique.mockResolvedValue({ ...FASE_ENTREGUE, status: "entregue", liberadaEm: new Date() });
    mocks.disciplinaFindUnique.mockResolvedValue(disciplina([PJ]));
    mocks.txEtapaUpdateMany.mockResolvedValue({ count: 0 });

    const r = await aprovarEtapaDisciplina({ id: "de1" });

    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/A fase mudou/) });
    expect(mocks.recalcularStatusDisciplina).not.toHaveBeenCalled();
  });

  it("caminho feliz: libera a fase, avisa o PJ com a tag DA FASE e a gestão; não devolve valor (Q15)", async () => {
    mocks.etapaFindUnique.mockResolvedValue(FASE_ENTREGUE);
    mocks.disciplinaFindUnique.mockResolvedValue(disciplina([PJ, CLT]));

    const r = await aprovarEtapaDisciplina({ id: "de1" });

    expect(r).toEqual({ ok: true, data: { id: "de1", pagamentos: 1 } });
    expect(mocks.liberarPagamentosDaFase).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ faseId: "de1", autorId: "u1", disciplina: expect.objectContaining({ valor: 10000 }) }),
    );
    expect(mocks.notificarMuitos).toHaveBeenCalledWith(
      ["pj1"],
      expect.objectContaining({ titulo: "Pagamento liberado", tag: "pagto-fase-de1" }),
      { categoria: "pagamento" },
    );
    expect(mocks.notificarMuitos).toHaveBeenCalledWith(
      ["g1"],
      expect.objectContaining({ titulo: "Fase aprovada", tag: "aprovacao-fase-de1" }),
      { categoria: "aprovacao_disciplina" },
    );
  });

  it("valor enviado na chamada é ignorado: o pool sai do valor gravado (Q15)", async () => {
    mocks.etapaFindUnique.mockResolvedValue(FASE_ENTREGUE);
    mocks.disciplinaFindUnique.mockResolvedValue(disciplina([PJ]));

    await aprovarEtapaDisciplina({ id: "de1", valor: 1 } as unknown as { id: string });

    expect(mocks.liberarPagamentosDaFase).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ disciplina: expect.objectContaining({ valor: 10000 }) }),
    );
  });

  it("100% CLT: aprova sem pagamento e sem avisar pagamento — e passa pelo MESMO serviço (decisão #9)", async () => {
    mocks.etapaFindUnique.mockResolvedValue(FASE_ENTREGUE);
    mocks.disciplinaFindUnique.mockResolvedValue(disciplina([CLT], null));
    // É o serviço que decide: sem ninguém a pagar, libera a fase com R$ 0 e não devolve pagável.
    mocks.liberarPagamentosDaFase.mockResolvedValue({ pagaveis: [], salariados: [CLT], pool: 0, jaLiberada: false });

    const r = await aprovarEtapaDisciplina({ id: "de1" });

    expect(r).toEqual({ ok: true, data: { id: "de1", pagamentos: 0 } });
    expect(mocks.liberarPagamentosDaFase).toHaveBeenCalledWith(tx, expect.objectContaining({ faseId: "de1" }));
    expect(mocks.notificarMuitos).toHaveBeenCalledTimes(1);
    expect(mocks.notificarMuitos).toHaveBeenCalledWith(["g1"], expect.objectContaining({ titulo: "Fase aprovada" }), {
      categoria: "aprovacao_disciplina",
    });
  });

  it("sem valor e sem ninguém a pagar, a trava de valor não dispara (é o serviço que resolve)", async () => {
    mocks.etapaFindUnique.mockResolvedValue(FASE_ENTREGUE);
    mocks.disciplinaFindUnique.mockResolvedValue(disciplina([CLT], null));
    mocks.liberarPagamentosDaFase.mockResolvedValue({ pagaveis: [], salariados: [CLT], pool: 0, jaLiberada: false });

    const r = await aprovarEtapaDisciplina({ id: "de1" });

    expect(r.ok).toBe(true);
  });

  it("a fase mudou no meio: a recusa do serviço chega ao usuário, sem fingir sucesso", async () => {
    mocks.etapaFindUnique.mockResolvedValue(FASE_ENTREGUE);
    mocks.disciplinaFindUnique.mockResolvedValue(disciplina([CLT], null));
    mocks.liberarPagamentosDaFase.mockRejectedValue(
      new ActionError("A fase mudou enquanto a tela estava aberta — atualize e tente de novo."),
    );

    const r = await aprovarEtapaDisciplina({ id: "de1" });

    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/mudou enquanto a tela estava aberta/);
  });
});

describe("travas da F4 sobre fase liberada", () => {
  beforeEach(() => {
    mocks.disciplinaFindUnique.mockResolvedValue({ projetoId: "p1", projeto: { prazoPlanejado: null } });
    mocks.catalogoFindFirst.mockResolvedValue({ id: "f1", ativo: true, nome: "Básico" });
  });

  it("não muda o percentual de fase liberada", async () => {
    mocks.etapaFindUnique.mockResolvedValue({ id: "de1", status: "aprovado", liberadaEm: new Date(), percentual: 40 });
    const r = await salvarEtapaDisciplina({ disciplinaId: "d1", etapaId: "f1", percentual: 50 });
    expect(r).toEqual({ ok: false, error: "O pagamento desta fase já foi liberado — o percentual dela está fixado." });
    expect(mocks.etapaUpsert).not.toHaveBeenCalled();
  });

  it("fase liberada ainda aceita mudar o prazo (mesmo percentual)", async () => {
    mocks.etapaFindUnique.mockResolvedValue({ id: "de1", status: "aprovado", liberadaEm: new Date(), percentual: 40 });
    mocks.etapaUpsert.mockResolvedValue({ id: "de1" });
    mocks.sincronizarPrazoDisciplina.mockResolvedValue("2026-12-01");
    const r = await salvarEtapaDisciplina({ disciplinaId: "d1", etapaId: "f1", percentual: 40, prazo: "2026-12-01", status: "aprovado" });
    expect(r.ok).toBe(true);
    expect(mocks.etapaUpsert).toHaveBeenCalled();
    // Spec 2026-11-13: salvar a fase recalcula o status da disciplina na MESMA transação.
    expect(mocks.recalcularStatusDisciplina).toHaveBeenCalledWith(tx, "d1", expect.objectContaining({ autorId: "u1" }));
  });

  it("não remove fase liberada", async () => {
    mocks.etapaFindUnique.mockResolvedValue({ disciplinaId: "d1", liberadaEm: new Date(), disciplina: { projetoId: "p1" } });
    const r = await excluirEtapaDisciplina({ id: "de1" });
    expect(r).toEqual({ ok: false, error: "Esta fase já teve o pagamento liberado — não pode ser removida." });
    expect(mocks.etapaDelete).not.toHaveBeenCalled();
  });
});
