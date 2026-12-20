import { describe, expect, it } from "vitest";
import { statusNaReimportacao } from "@/modules/coordenacao/bcf/status-reimportacao";

const aqui = new Date("2026-12-10T12:00:00Z");

describe("statusNaReimportacao — vale a mudança mais recente", () => {
  it("tópico alterado depois da última mudança aqui: o status do arquivo entra", () => {
    expect(statusNaReimportacao({ local: "aberta", localEm: aqui, bcf: "fechada", bcfEm: "2026-12-11T08:00:00.000Z" })).toBe("fechada");
    expect(statusNaReimportacao({ local: "resolvida", localEm: aqui, bcf: "aberta", bcfEm: "2026-12-10T12:00:01.000Z" })).toBe("aberta");
  });

  it("mudança aqui mais recente (ou na mesma hora): fica a daqui", () => {
    expect(statusNaReimportacao({ local: "resolvida", localEm: aqui, bcf: "aberta", bcfEm: "2026-12-09T08:00:00.000Z" })).toBeNull();
    expect(statusNaReimportacao({ local: "resolvida", localEm: aqui, bcf: "aberta", bcfEm: aqui.toISOString() })).toBeNull();
  });

  it("mesmo status, ou descartada × Closed, não é mudança", () => {
    expect(statusNaReimportacao({ local: "fechada", localEm: aqui, bcf: "fechada", bcfEm: "2026-12-20T00:00:00.000Z" })).toBeNull();
    expect(statusNaReimportacao({ local: "descartada", localEm: aqui, bcf: "fechada", bcfEm: "2026-12-20T00:00:00.000Z" })).toBeNull();
  });

  it("descartada aqui e reaberta lá depois: reabre", () => {
    expect(statusNaReimportacao({ local: "descartada", localEm: aqui, bcf: "aberta", bcfEm: "2026-12-20T00:00:00.000Z" })).toBe("aberta");
  });

  it("tópico sem data: nunca muda", () => {
    expect(statusNaReimportacao({ local: "aberta", localEm: aqui, bcf: "fechada", bcfEm: null })).toBeNull();
  });
});
