import { describe, expect, it } from "vitest";
import { montarRegistro, ultimaTransicao, type DocumentoDoRegistro, type ExtrasDoRegistro } from "./montar";

function doc(over: Partial<DocumentoDoRegistro> & { id: string }): DocumentoDoRegistro {
  return {
    nome: `${over.id}.pdf`,
    titulo: null,
    tituloPrancha: null,
    numeroPrancha: null,
    faseSigla: "EX",
    tipoSigla: "PLA",
    papelSigla: "A1",
    pacote: "A",
    disciplinaNome: "Estrutural",
    subdisciplinaNome: null,
    revisaoAtual: 2,
    statusNome: null,
    arquivos: [{ ext: "pdf" }, { ext: "dwg" }],
    atualizadoEm: "2026-11-20T15:00:00.000Z",
    totalRevisoes: 2,
    ciclo: { participa: true, revisaoId: `rev-${over.id}`, numero: 2, estado: "publicado", versao: 3, descricao: "Ajuste" },
    ...over,
  };
}

const VAZIO: ExtrasDoRegistro = { eventos: [], controles: [], revisoes: [], aprovacoes: [] };

describe("ultimaTransicao", () => {
  it("vale a ÚLTIMA ida ao estado (apontamentos devolvem a revisão e ela volta à análise)", () => {
    const eventos = [
      { revisaoId: "r", para: "compartilhado", em: new Date("2026-11-01T12:00:00Z") },
      { revisaoId: "r", para: "em_andamento", em: new Date("2026-11-03T12:00:00Z") },
      { revisaoId: "r", para: "compartilhado", em: new Date("2026-11-05T12:00:00Z") },
    ];
    expect(ultimaTransicao(eventos, "r", "compartilhado", undefined)).toBe("2026-11-05");
  });

  it("sem evento, usa estadoEm só quando o estado atual é o pedido", () => {
    const revisao = { id: "r", estado: "publicado" as const, estadoEm: new Date("2026-10-10T12:00:00Z") };
    expect(ultimaTransicao([], "r", "publicado", revisao)).toBe("2026-10-10");
    expect(ultimaTransicao([], "r", "compartilhado", revisao)).toBeNull();
  });

  it("dia de São Paulo: 23h BRT continua no mesmo dia", () => {
    const eventos = [{ revisaoId: "r", para: "publicado", em: new Date("2026-11-06T02:30:00Z") }];
    expect(ultimaTransicao(eventos, "r", "publicado", undefined)).toBe("2026-11-05");
  });
});

describe("montarRegistro", () => {
  it("documento fora do ciclo sai com 'Fora do ciclo' e o status, sem datas", () => {
    const [l] = montarRegistro(
      [doc({ id: "a", pacote: null, statusNome: "Para aprovação", ciclo: { participa: false, revisaoId: null, numero: null, estado: null, versao: null, descricao: null } })],
      VAZIO,
    );
    expect(l.estado).toBe("Fora do ciclo — Para aprovação");
    expect(l.pasta).toBe("Pasta do projeto");
    expect(l.versao).toBe("");
    expect(l.enviadoAnalise).toBeNull();
    expect(l.publicado).toBeNull();
  });

  it("monta revisão, versão, estado, formatos e datas da revisão vigente", () => {
    const [l] = montarRegistro([doc({ id: "a", numeroPrancha: 4001, titulo: "Forma do tipo" })], {
      ...VAZIO,
      eventos: [
        { revisaoId: "rev-a", para: "compartilhado", em: new Date("2026-11-02T12:00:00Z") },
        { revisaoId: "rev-a", para: "publicado", em: new Date("2026-11-04T12:00:00Z") },
      ],
    });
    expect(l).toMatchObject({
      disciplina: "Estrutural",
      pasta: "Pranchas",
      numero: 4001,
      documento: "a",
      titulo: "Forma do tipo",
      revisao: "R01",
      versao: "v3",
      estado: "Publicado",
      descricaoRevisao: "Ajuste",
      formatos: "DWG, PDF",
      enviadoAnalise: "2026-11-02",
      publicado: "2026-11-04",
      atualizado: "2026-11-20",
      revisoes: 2,
    });
  });

  it("controles do cliente valem para qualquer revisão do documento e dizem qual", () => {
    const [l] = montarRegistro([doc({ id: "a" })], {
      ...VAZIO,
      controles: [
        { documentoId: "a", revisaoId: "rev-velha", numero: 1, tipo: "enviado_cliente", motivo: "", aplicadoEm: new Date("2026-10-01T12:00:00Z") },
        { documentoId: "a", revisaoId: "rev-velha", numero: 1, tipo: "liberado_obra", motivo: "", aplicadoEm: new Date("2026-10-02T12:00:00Z") },
        { documentoId: "a", revisaoId: "rev-velha", numero: 1, tipo: "em_revisao", motivo: "Cliente pediu", aplicadoEm: new Date("2026-10-03T12:00:00Z") },
      ],
    });
    expect(l.comCliente).toBe("R00");
    expect(l.enviadoCliente).toBe("2026-10-01");
    expect(l.liberadoObra).toBe("R00");
    expect(l.liberadoEm).toBe("2026-10-02");
    expect(l.pedidoRevisao).toBe("Sim (R00) desde 03/10/2026");
  });

  it("bloqueio e restrição só da revisão vigente, com o motivo", () => {
    const [l] = montarRegistro([doc({ id: "a" })], {
      ...VAZIO,
      controles: [
        { documentoId: "a", revisaoId: "rev-a", numero: 2, tipo: "bloqueio", motivo: "Falta ART", aplicadoEm: new Date() },
        { documentoId: "a", revisaoId: "rev-a", numero: 2, tipo: "restricao", motivo: "Sem DWG", aplicadoEm: new Date() },
        { documentoId: "a", revisaoId: "rev-velha", numero: 1, tipo: "bloqueio", motivo: "Antigo", aplicadoEm: new Date() },
      ],
    });
    expect(l.bloqueio).toBe("Bloqueado: Falta ART; Com restrição: Sem DWG");
  });

  it("aprovação: o pacote mais recente; resposta anulada (aguardando) não aparece como resposta", () => {
    const [l] = montarRegistro([doc({ id: "a" }), doc({ id: "b" })], {
      ...VAZIO,
      aprovacoes: [
        { documentoId: "a", revisaoRotulo: "R00", status: "respondido", enviadoEm: new Date("2026-10-01T12:00:00Z"), resposta: "aprovado", respondidoEm: new Date("2026-10-02T12:00:00Z") },
        { documentoId: "a", revisaoRotulo: "R01", status: "respondido", enviadoEm: new Date("2026-11-01T12:00:00Z"), resposta: "aprovado_com_ressalvas", respondidoEm: new Date("2026-11-03T12:00:00Z") },
        { documentoId: "b", revisaoRotulo: "R01", status: "aguardando", enviadoEm: new Date("2026-11-10T12:00:00Z"), resposta: null, respondidoEm: null },
      ],
    });
    expect(l.aprovacao).toBe("Aprovado com ressalvas (R01) em 03/11/2026");
    const b = montarRegistro([doc({ id: "b" })], {
      ...VAZIO,
      aprovacoes: [
        { documentoId: "b", revisaoRotulo: "R01", status: "aguardando", enviadoEm: new Date("2026-11-10T12:00:00Z"), resposta: null, respondidoEm: null },
      ],
    })[0];
    expect(b.aprovacao).toBe("Aguardando resposta (R01) desde 10/11/2026");
  });

  it("tira Recebidos e ordena por disciplina, sub, número e documento", () => {
    const linhas = montarRegistro(
      [
        doc({ id: "z", disciplinaNome: "Arquitetura", numeroPrancha: null }),
        doc({ id: "c", disciplinaNome: "Estrutural", numeroPrancha: 2 }),
        doc({ id: "b", disciplinaNome: "Estrutural", numeroPrancha: 1, subdisciplinaNome: "Fundação" }),
        doc({ id: "a", disciplinaNome: "Estrutural", numeroPrancha: 1 }),
        doc({ id: "r", disciplinaNome: "Arquitetura", pacote: "RECEBIDOS" }),
      ],
      VAZIO,
    );
    expect(linhas.map((l) => l.documento)).toEqual(["z", "a", "c", "b"]);
  });

  it("título cai no título da prancha e depois em vazio", () => {
    const [l] = montarRegistro([doc({ id: "a", titulo: "  ", tituloPrancha: "Planta baixa" })], VAZIO);
    expect(l.titulo).toBe("Planta baixa");
  });
});
