import { describe, expect, it, vi } from "vitest";
import { ActionError } from "@/lib/action-error";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

const {
  datasDaBaseDoPar,
  exigirDatasDaEtapaLivres,
  exigirFaseExcluivel,
  motivoDaDisciplina,
  motivoDaEtapa,
  motivoDoPrazoDaDisciplina,
  travasDoProjeto,
} = await import("./trava-service");
const { MOTIVO_DATAS_DO_CRONOGRAMA, MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA, MOTIVO_PRAZO_DO_CRONOGRAMA } = await import("./trava");

const utc = (d: string) => new Date(`${d}T00:00:00.000Z`);

type Etapa = { id: string; disciplinaId: string; etapaId: string; status: string; inicio: Date | null; prazo: Date | null };

/** Banco falso com só o que `trava-service` lê: cronograma, árvore da EAP, a fase e a disciplina. */
function banco(p: {
  aprovado: boolean | null;
  tarefas?: { id: string; parentId: string | null; disciplinaId: string | null; etapaId: string | null; fimBaseline: Date | null }[];
  etapa?: Etapa | null;
}) {
  const tarefas = vi.fn().mockResolvedValue(p.tarefas ?? []);
  const db = {
    cronogramaProjeto: { findUnique: vi.fn().mockResolvedValue(p.aprovado === null ? null : { aprovado: p.aprovado }) },
    eapTarefa: { findMany: tarefas },
    disciplinaEtapa: { findUnique: vi.fn().mockResolvedValue(p.etapa ?? null) },
    disciplina: { findUnique: vi.fn().mockResolvedValue({ projetoId: "p1" }) },
  };
  return { db: db as unknown as Parameters<typeof travasDoProjeto>[0], tarefas };
}

// "Elétrico" (disciplina d1) com a fase BS no agrupamento e uma tarefa filha sem marcação: herda as duas.
const ARVORE = [
  { id: "g", parentId: null, disciplinaId: "d1", etapaId: "bs", fimBaseline: utc("2026-12-10") },
  { id: "t", parentId: "g", disciplinaId: null, etapaId: null, fimBaseline: utc("2026-12-10") },
  // Linha criada na revisão: sem linha de base, não trava a fase EX.
  { id: "x", parentId: null, disciplinaId: "d1", etapaId: "ex", fimBaseline: null },
  // Disciplina sem fase na base.
  { id: "s", parentId: null, disciplinaId: "d2", etapaId: null, fimBaseline: utc("2026-12-20") },
];

describe("travasDoProjeto", () => {
  it("rascunho ou sem cronograma: nada trava e a EAP nem é lida", async () => {
    for (const aprovado of [false, null]) {
      const { db, tarefas } = banco({ aprovado, tarefas: ARVORE });
      const t = await travasDoProjeto(db, "p1");
      expect(t.aprovado).toBe(false);
      expect(t.pares.size + t.disciplinas.size).toBe(0);
      expect(tarefas).not.toHaveBeenCalled();
    }
  });

  it("aprovado: pares e disciplinas da linha de base pela árvore efetiva", async () => {
    const { db } = banco({ aprovado: true, tarefas: ARVORE });
    const t = await travasDoProjeto(db, "p1");
    expect(t.aprovado).toBe(true);
    expect([...t.pares].sort()).toEqual(["d1:bs"]);
    expect([...t.disciplinas].sort()).toEqual(["d1", "d2"]);
  });
});

describe("motivoDaEtapa / motivoDaDisciplina", () => {
  const t = { aprovado: true, pares: new Set(["d1:bs"]), disciplinas: new Set(["d1", "d2"]) };

  it("fase na base e em execução trava; fora da base, reaberta ou entregue não", () => {
    expect(motivoDaEtapa(t, { disciplinaId: "d1", etapaId: "bs", status: "em_andamento" })).toBe(MOTIVO_DATAS_DO_CRONOGRAMA);
    expect(motivoDaEtapa(t, { disciplinaId: "d1", etapaId: "ex", status: "aguardando" })).toBeNull();
    expect(motivoDaEtapa(t, { disciplinaId: "d1", etapaId: "bs", status: "em_revisao" })).toBeNull();
    expect(motivoDaEtapa(t, { disciplinaId: "d1", etapaId: "bs", status: "entregue" })).toBeNull();
    expect(motivoDaEtapa({ ...t, aprovado: false }, { disciplinaId: "d1", etapaId: "bs", status: "aguardando" })).toBeNull();
  });

  it("disciplina na base e em execução trava o prazo", () => {
    expect(motivoDaDisciplina(t, { id: "d2", status: "aguardando" })).toBe(MOTIVO_PRAZO_DO_CRONOGRAMA);
    expect(motivoDaDisciplina(t, { id: "d3", status: "aguardando" })).toBeNull();
    expect(motivoDaDisciplina(t, { id: "d2", status: "aprovado" })).toBeNull();
  });
});

describe("exigirDatasDaEtapaLivres", () => {
  const etapa: Etapa = {
    id: "e1",
    disciplinaId: "d1",
    etapaId: "bs",
    status: "em_andamento",
    inicio: utc("2026-11-02"),
    prazo: utc("2026-12-10"),
  };

  it("mesmas datas passam (o diálogo reenvia as datas junto com % e status)", async () => {
    const { db } = banco({ aprovado: true, tarefas: ARVORE, etapa });
    await expect(
      exigirDatasDaEtapaLivres(db, { disciplinaId: "d1", etapaId: "bs", inicio: "2026-11-02", prazo: "2026-12-10" }),
    ).resolves.toBeUndefined();
  });

  it("início ou prazo diferentes numa fase travada: recusa com a frase", async () => {
    const { db } = banco({ aprovado: true, tarefas: ARVORE, etapa });
    await expect(
      exigirDatasDaEtapaLivres(db, { disciplinaId: "d1", etapaId: "bs", inicio: "2026-11-02", prazo: "2026-12-11" }),
    ).rejects.toThrow(new ActionError(MOTIVO_DATAS_DO_CRONOGRAMA));
    await expect(
      exigirDatasDaEtapaLivres(db, { disciplinaId: "d1", etapaId: "bs", inicio: null, prazo: "2026-12-10" }),
    ).rejects.toThrow(MOTIVO_DATAS_DO_CRONOGRAMA);
  });

  it("fase que ainda não existe, fora da base ou fora de execução passa", async () => {
    const novo = { disciplinaId: "d1", etapaId: "bs", inicio: null, prazo: "2026-12-30" };
    await expect(exigirDatasDaEtapaLivres(banco({ aprovado: true, tarefas: ARVORE, etapa: null }).db, novo)).resolves.toBeUndefined();
    await expect(
      exigirDatasDaEtapaLivres(banco({ aprovado: true, tarefas: ARVORE, etapa: { ...etapa, status: "em_revisao" } }).db, novo),
    ).resolves.toBeUndefined();
    await expect(
      exigirDatasDaEtapaLivres(banco({ aprovado: true, tarefas: ARVORE, etapa: { ...etapa, etapaId: "ex" } }).db, {
        ...novo,
        etapaId: "ex",
      }),
    ).resolves.toBeUndefined();
    await expect(exigirDatasDaEtapaLivres(banco({ aprovado: false, tarefas: ARVORE, etapa }).db, novo)).resolves.toBeUndefined();
  });
});

describe("exigirFaseExcluivel", () => {
  it("fase travada não sai; fase livre sai", async () => {
    const etapa: Etapa = { id: "e1", disciplinaId: "d1", etapaId: "bs", status: "aguardando", inicio: null, prazo: null };
    await expect(exigirFaseExcluivel(banco({ aprovado: true, tarefas: ARVORE, etapa }).db, "e1")).rejects.toThrow(
      MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA,
    );
    await expect(
      exigirFaseExcluivel(banco({ aprovado: true, tarefas: ARVORE, etapa: { ...etapa, etapaId: "ex" } }).db, "e1"),
    ).resolves.toBeUndefined();
    await expect(
      exigirFaseExcluivel(banco({ aprovado: true, tarefas: ARVORE, etapa: { ...etapa, status: "entregue" } }).db, "e1"),
    ).resolves.toBeUndefined();
  });
});

describe("datasDaBaseDoPar", () => {
  const db = (aprovado: boolean) =>
    ({
      cronogramaProjeto: { findUnique: vi.fn().mockResolvedValue({ aprovado }) },
      eapTarefa: {
        findMany: vi.fn().mockResolvedValue([
          { id: "g", parentId: null, disciplinaId: "d1", etapaId: "bs", inicioBaseline: utc("2026-11-27"), fimBaseline: utc("2026-12-10") },
          { id: "t", parentId: "g", disciplinaId: null, etapaId: null, inicioBaseline: utc("2026-11-30"), fimBaseline: utc("2026-12-04") },
          { id: "x", parentId: null, disciplinaId: "d1", etapaId: "ex", inicioBaseline: null, fimBaseline: null },
        ]),
      },
    }) as unknown as Parameters<typeof datasDaBaseDoPar>[0];

  it("aprovado: o combinado das linhas do par na base", async () => {
    expect(await datasDaBaseDoPar(db(true), { projetoId: "p1", disciplinaId: "d1", etapaId: "bs" })).toEqual({
      inicio: "2026-11-27",
      prazo: "2026-12-10",
    });
  });

  it("par só com linha fora da base, ou cronograma em rascunho: null", async () => {
    expect(await datasDaBaseDoPar(db(true), { projetoId: "p1", disciplinaId: "d1", etapaId: "ex" })).toBeNull();
    expect(await datasDaBaseDoPar(db(false), { projetoId: "p1", disciplinaId: "d1", etapaId: "bs" })).toBeNull();
  });
});

describe("motivoDoPrazoDaDisciplina", () => {
  const db = (p: { prazo: Date | null; status?: string; fases?: number }) =>
    ({
      cronogramaProjeto: { findUnique: vi.fn().mockResolvedValue({ aprovado: true }) },
      eapTarefa: { findMany: vi.fn().mockResolvedValue(ARVORE) },
      disciplina: { findUnique: vi.fn().mockResolvedValue({ projetoId: "p1", status: p.status ?? "em_andamento", prazo: p.prazo }) },
      disciplinaEtapa: { count: vi.fn().mockResolvedValue(p.fases ?? 0) },
    }) as unknown as Parameters<typeof motivoDoPrazoDaDisciplina>[0];

  it("prazo novo em disciplina sem fase na base: recusa", async () => {
    expect(await motivoDoPrazoDaDisciplina(db({ prazo: utc("2026-12-20") }), { disciplinaId: "d2", prazo: "2026-12-31" })).toBe(
      MOTIVO_PRAZO_DO_CRONOGRAMA,
    );
  });

  it("mesmo dia (mesmo com hora gravada), disciplina com fase ou fora de execução: passa", async () => {
    expect(await motivoDoPrazoDaDisciplina(db({ prazo: new Date("2026-12-20T15:00:00.000Z") }), { disciplinaId: "d2", prazo: "2026-12-20" })).toBeNull();
    expect(await motivoDoPrazoDaDisciplina(db({ prazo: utc("2026-12-20"), fases: 2 }), { disciplinaId: "d2", prazo: "2026-12-31" })).toBeNull();
    expect(await motivoDoPrazoDaDisciplina(db({ prazo: utc("2026-12-20"), status: "entregue" }), { disciplinaId: "d2", prazo: "2026-12-31" })).toBeNull();
  });
});
