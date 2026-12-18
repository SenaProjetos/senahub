import { describe, expect, it } from "vitest";

import {
  avisoDevolucaoBloqueada,
  decidirDevolucaoPelosApontamentos,
  decidirEnvioAoCliente,
  decidirLiberacaoAutomatica,
  decidirPublicacao,
  documentosSemPublicacao,
  motivoDevolucaoPelosApontamentos,
  motivoEntregaSemPublicacao,
  MOTIVO_SEM_DWG_SEM_TIPO,
  restricaoDePendenciasPodeSair,
} from "./regras";

const arq = (validado = true) => ({ id: "u1", nome: "A-01.pdf", ext: "pdf", validado });
const pend = (severidade: string | null = "media", status = "aberta", publicadoEm: Date | null = new Date()) => ({ status, severidade, publicadoEm });

describe("decidirPublicacao", () => {
  it("D2-a: arquivo sem validação impede publicar e diz qual", () => {
    expect(decidirPublicacao({ arquivos: [arq(true), { ...arq(false), nome: "A-01.dwg" }], pendencias: [], permitirComPendencias: false })).toEqual({
      ok: false,
      motivo: "Valide os arquivos antes de publicar: A-01.dwg.",
    });
  });

  describe("quem publica também valida (validaNaPublicacao)", () => {
    const base = { pendencias: [], permitirComPendencias: false, validaNaPublicacao: true };
    const dwg = { id: "u2", nome: "A-01.dwg", ext: "dwg", validado: false };

    it("publica e devolve os arquivos que faltava validar", () => {
      expect(decidirPublicacao({ ...base, arquivos: [arq(true), dwg] })).toEqual({ ok: true, restricao: null, validarAgora: ["u2"] });
    });

    it("tudo já validado: nada a validar (sem o campo)", () => {
      expect(decidirPublicacao({ ...base, arquivos: [arq(true)] })).toEqual({ ok: true, restricao: null });
    });

    it("arquivo com ajuste solicitado recusa e diz qual", () => {
      expect(decidirPublicacao({ ...base, arquivos: [arq(false), { ...dwg, ajusteSolicitado: true }] })).toEqual({
        ok: false,
        motivo: "Há ajuste solicitado em A-01.dwg. Valide o arquivo ou devolva a revisão antes de publicar.",
      });
    });

    it("disciplina aprovada: a validação não muda, e a recusa manda reabrir; tudo validado publica", () => {
      expect(decidirPublicacao({ ...base, disciplinaAprovada: true, arquivos: [dwg] })).toMatchObject({ ok: false, motivo: expect.stringMatching(/Reabra a disciplina.*A-01\.dwg/) });
      expect(decidirPublicacao({ ...base, disciplinaAprovada: true, arquivos: [arq(true)] })).toEqual({ ok: true, restricao: null });
    });

    it("os outros bloqueios continuam: impeditivo em aberto não publica nem valida", () => {
      expect(decidirPublicacao({ ...base, arquivos: [dwg], pendencias: [pend("impeditivo")] })).toMatchObject({ ok: false, motivo: expect.stringMatching(/impeditivo/) });
    });

    it("com pendências permitidas, a restrição e a validação saem juntas", () => {
      expect(decidirPublicacao({ ...base, permitirComPendencias: true, justificativa: "prazo", arquivos: [dwg], pendencias: [pend()] })).toEqual({
        ok: true,
        restricao: { motivo: "Publicado com 1 apontamento pendente", abertos: 1 },
        validarAgora: ["u2"],
      });
    });

    it("sem tipo e sem DWG confirmado também leva a validação", () => {
      expect(decidirPublicacao({ ...base, exigidos: "confirmar", confirmarSemDwg: true, arquivos: [arq(false)] })).toEqual({
        ok: true,
        restricao: null,
        semDwgConfirmado: true,
        validarAgora: ["u1"],
      });
    });
  });

  it("arquivos exigidos pelo tipo: falta recusa dizendo o que falta; completo, ou modelo IFC, passa", () => {
    const sem = { pendencias: [], permitirComPendencias: false };
    expect(decidirPublicacao({ ...sem, arquivos: [arq()], exigidos: ["dwg", "pdf"], siglaTipo: "PLB" })).toEqual({
      ok: false,
      motivo: "Documentos do tipo PLB só publicam com DWG + PDF. Falta enviar: DWG.",
    });
    const dwg = { ...arq(), id: "u2", nome: "A-01.dwg", ext: "dwg" };
    expect(decidirPublicacao({ ...sem, arquivos: [arq(), dwg], exigidos: ["dwg", "pdf"] })).toEqual({ ok: true, restricao: null });
    const ifc = { ...arq(), id: "u3", nome: "modelo.ifc", ext: "ifc" };
    expect(decidirPublicacao({ ...sem, arquivos: [ifc], exigidos: ["dwg", "pdf"] })).toEqual({ ok: true, restricao: null });
    // Sem exigência (lista vazia ou ausente), qualquer arquivo publica.
    expect(decidirPublicacao({ ...sem, arquivos: [arq()], exigidos: [] })).toEqual({ ok: true, restricao: null });
    expect(decidirPublicacao({ ...sem, arquivos: [arq()] })).toEqual({ ok: true, restricao: null });
  });

  it("quantitativo só em Excel (PDF opcional); memorial em PDF + Word ou Excel", () => {
    const sem = { pendencias: [], permitirComPendencias: false };
    const xlsx = { ...arq(), id: "u4", nome: "Q-01.xlsx", ext: "xlsx" };
    const docx = { ...arq(), id: "u5", nome: "M-01.docx", ext: "docx" };
    expect(decidirPublicacao({ ...sem, arquivos: [xlsx], exigidos: ["excel"], siglaTipo: "QTO" })).toEqual({ ok: true, restricao: null });
    expect(decidirPublicacao({ ...sem, arquivos: [xlsx, arq()], exigidos: ["excel"] })).toEqual({ ok: true, restricao: null });
    expect(decidirPublicacao({ ...sem, arquivos: [arq()], exigidos: ["excel"], siglaTipo: "QTO" })).toEqual({
      ok: false,
      motivo: "Documentos do tipo QTO só publicam com Excel. Falta enviar: Excel.",
    });
    const memorial = ["word_ou_excel", "pdf"] as const;
    expect(decidirPublicacao({ ...sem, arquivos: [docx, arq()], exigidos: memorial })).toEqual({ ok: true, restricao: null });
    expect(decidirPublicacao({ ...sem, arquivos: [xlsx, arq()], exigidos: memorial })).toEqual({ ok: true, restricao: null });
    expect(decidirPublicacao({ ...sem, arquivos: [docx], exigidos: memorial, siglaTipo: "MEC" })).toMatchObject({
      ok: false,
      motivo: "Documentos do tipo MEC só publicam com PDF + Word ou Excel. Falta enviar: PDF.",
    });
  });

  it("documento sem tipo e sem DWG: pede confirmação, e só depois do resto estar certo", () => {
    const base = { pendencias: [], permitirComPendencias: false, exigidos: "confirmar" as const };
    expect(decidirPublicacao({ ...base, arquivos: [arq()] })).toEqual({ ok: false, motivo: MOTIVO_SEM_DWG_SEM_TIPO });
    expect(decidirPublicacao({ ...base, arquivos: [arq()], confirmarSemDwg: true })).toEqual({ ok: true, restricao: null, semDwgConfirmado: true });
    // Arquivo sem validação vem primeiro: a confirmação não é pedida antes da hora.
    expect(decidirPublicacao({ ...base, arquivos: [arq(false)] })).toMatchObject({ ok: false, motivo: expect.stringMatching(/^Valide/) });
    // Com pendência permitida, a confirmação vem depois da justificativa e a restrição segue.
    const comPend = { ...base, arquivos: [arq()], pendencias: [pend()], permitirComPendencias: true };
    expect(decidirPublicacao({ ...comPend })).toMatchObject({ ok: false, motivo: expect.stringMatching(/justificativa/) });
    expect(decidirPublicacao({ ...comPend, justificativa: "x" })).toEqual({ ok: false, motivo: MOTIVO_SEM_DWG_SEM_TIPO });
    expect(decidirPublicacao({ ...comPend, justificativa: "x", confirmarSemDwg: true })).toMatchObject({ ok: true, semDwgConfirmado: true, restricao: { abertos: 1 } });
  });

  it("documento sem tipo COM DWG, ou modelo IFC: publica sem perguntar", () => {
    const dwg = { ...arq(), id: "u2", nome: "A-01.dwg", ext: "dwg" };
    const ifc = { ...arq(), id: "u3", nome: "modelo.ifc", ext: "ifc" };
    for (const arquivos of [[arq(), dwg], [ifc]]) {
      expect(decidirPublicacao({ arquivos, pendencias: [], permitirComPendencias: false, exigidos: "confirmar" })).toEqual({ ok: true, restricao: null });
    }
  });

  it("tipo que exige arquivo não aceita a confirmação", () => {
    expect(
      decidirPublicacao({ arquivos: [arq()], pendencias: [], permitirComPendencias: false, exigidos: ["dwg", "pdf"], siglaTipo: "PLB", confirmarSemDwg: true }),
    ).toMatchObject({ ok: false, motivo: expect.stringMatching(/tipo PLB/) });
  });

  it("A3 sem pendências: publica sem restrição", () => {
    expect(decidirPublicacao({ arquivos: [arq()], pendencias: [pend("media", "resolvida")], permitirComPendencias: false })).toEqual({ ok: true, restricao: null });
  });

  it("D3-c: impeditivo em aberto bloqueia mesmo com o projeto permitindo pendências", () => {
    const r = decidirPublicacao({ arquivos: [arq()], pendencias: [pend("impeditivo", "em_correcao")], permitirComPendencias: true, justificativa: "x" });
    expect(r).toMatchObject({ ok: false });
  });

  it("A3 com pendências e projeto que não permite: bloqueia", () => {
    expect(decidirPublicacao({ arquivos: [arq()], pendencias: [pend()], permitirComPendencias: false })).toMatchObject({ ok: false });
  });

  it("A3 com pendências e projeto que permite: exige justificativa e devolve a restrição", () => {
    expect(decidirPublicacao({ arquivos: [arq()], pendencias: [pend(), pend("baixa")], permitirComPendencias: true })).toMatchObject({ ok: false, motivo: expect.stringMatching(/justificativa/) });
    expect(decidirPublicacao({ arquivos: [arq()], pendencias: [pend(), pend("baixa")], permitirComPendencias: true, justificativa: "prazo da obra" })).toEqual({
      ok: true,
      restricao: { motivo: "Publicado com 2 apontamentos pendentes", abertos: 2 },
    });
  });

  it("rascunho de apontamento não conta", () => {
    expect(decidirPublicacao({ arquivos: [arq()], pendencias: [pend("impeditivo", "aberta", null)], permitirComPendencias: false })).toEqual({ ok: true, restricao: null });
  });

  it("restrição dos apontamentos sai quando nada fica em aberto", () => {
    expect(restricaoDePendenciasPodeSair([pend("media", "resolvida"), pend("alta", "fechada")])).toBe(true);
    expect(restricaoDePendenciasPodeSair([pend("media", "aberta")])).toBe(false);
  });
});

describe("decidirLiberacaoAutomatica (A2)", () => {
  it("libera só com a opção ligada e sem restrição", () => {
    expect(decidirLiberacaoAutomatica({ liberarAutomaticamente: false, temRestricao: false })).toBe("nao_configurado");
    expect(decidirLiberacaoAutomatica({ liberarAutomaticamente: true, temRestricao: false })).toBe("liberar");
    expect(decidirLiberacaoAutomatica({ liberarAutomaticamente: true, temRestricao: true })).toBe("restricao");
  });
});

describe("documentosSemPublicacao (6-B: pagamento na publicação)", () => {
  it("só passa quem tem revisão publicada; documento todo arquivado (cancelado) não conta", () => {
    expect(
      documentosSemPublicacao([
        { nome: "A", estados: ["arquivado", "publicado"] },
        { nome: "B", estados: ["publicado", "em_andamento"] },
        { nome: "C", estados: ["compartilhado"] },
        { nome: "D", estados: ["arquivado", "arquivado"] },
        { nome: "E", estados: ["em_andamento"] },
      ]),
    ).toEqual(["C", "E"]);
  });

  it("mensagem lista até 5 e resume o resto", () => {
    expect(motivoEntregaSemPublicacao([], "disciplina")).toBeNull();
    expect(motivoEntregaSemPublicacao(["A", "B"], "fase")).toBe(
      "Publique todos os documentos da fase antes de aprovar: 2 sem revisão publicada (A, B).",
    );
    expect(motivoEntregaSemPublicacao(["1", "2", "3", "4", "5", "6", "7"], "disciplina")).toMatch(/e mais 2\)\.$/);
  });
});

describe("decidirEnvioAoCliente (envio automático ao publicar)", () => {
  it("a opção ligada do projeto vale sempre; desligada, herda só se a anterior estava enviada", () => {
    expect(decidirEnvioAoCliente({ automatico: true, anteriorEnviada: false })).toBe("automatico");
    expect(decidirEnvioAoCliente({ automatico: true, anteriorEnviada: true })).toBe("automatico");
    expect(decidirEnvioAoCliente({ automatico: false, anteriorEnviada: true })).toBe("herdado");
    expect(decidirEnvioAoCliente({ automatico: false, anteriorEnviada: false })).toBeNull();
  });
});

describe("decidirDevolucaoPelosApontamentos (A10: a rodada enviada devolve a revisão em análise)", () => {
  const base = { estado: "compartilhado" as const, participa: true, bloqueada: false };

  it("revisão em análise do ciclo volta para ajustes", () => {
    expect(decidirDevolucaoPelosApontamentos(base)).toBe("devolver");
  });

  it("bloqueada fica em análise e a tela avisa (I7)", () => {
    expect(decidirDevolucaoPelosApontamentos({ ...base, bloqueada: true })).toBe("bloqueada");
  });

  it("fora de análise ou fora do ciclo, nada muda", () => {
    for (const estado of ["em_andamento", "publicado", "arquivado"] as const) {
      expect(decidirDevolucaoPelosApontamentos({ ...base, estado })).toBe("nada");
      expect(decidirDevolucaoPelosApontamentos({ ...base, estado, bloqueada: true })).toBe("nada");
    }
    expect(decidirDevolucaoPelosApontamentos({ ...base, participa: false })).toBe("nada");
  });

  it("motivo e aviso no singular e no plural", () => {
    expect(motivoDevolucaoPelosApontamentos(1)).toBe("1 apontamento enviado");
    expect(motivoDevolucaoPelosApontamentos(3)).toBe("3 apontamentos enviados");
    expect(avisoDevolucaoBloqueada(2)).toBe(
      "A R01 está bloqueada e continua em análise. Remova o bloqueio e devolva para ajustes à mão.",
    );
  });
});
