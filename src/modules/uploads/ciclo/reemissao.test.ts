import { describe, expect, it } from "vitest";
import {
  MOTIVO_REEMISSAO_AJUSTE,
  MOTIVO_REEMISSAO_LIXEIRA,
  motivoReemissaoClienteAguardando,
  MOTIVO_REEMISSAO_NAO_ABERTA,
  MOTIVO_REEMISSAO_NAO_ULTIMA,
  MOTIVO_REEMISSAO_SEM_ARQUIVO,
  MOTIVO_REEMISSAO_SEM_PUBLICADA,
  MOTIVO_REEMISSAO_VINCULOS,
  motivoParaNaoReemitir,
  motivoReemissaoFormatoNovo,
  rotuloReemitir,
  trocasDaReemissao,
  type ArquivoReemissao,
  type SituacaoReemissao,
} from "./reemissao";
import { MOTIVO_BLOQUEADA } from "./transicoes";

const arq = (id: string, ext: string, p: Partial<ArquivoReemissao> = {}): ArquivoReemissao => ({
  id,
  nome: `X-PLB.${ext}`,
  ext,
  hash: `h-${id}`,
  ajusteSolicitado: false,
  ...p,
});

function situacao(p: { aberta?: Partial<SituacaoReemissao["aberta"]>; anterior?: Partial<NonNullable<SituacaoReemissao["anterior"]>> | null } = {}): SituacaoReemissao {
  return {
    aberta: {
      numero: 2,
      estado: "em_andamento",
      ultimaDoDocumento: true,
      arquivos: [arq("n-pdf", "pdf"), arq("n-dwg", "dwg")],
      temPendencia: false,
      temPedidoCliente: false,
      temControle: false,
      temLixeira: false,
      ...p.aberta,
    },
    anterior:
      p.anterior === null
        ? null
        : { numero: 1, estado: "publicado", bloqueada: false, temClienteAguardando: false, arquivos: [arq("a-pdf", "pdf"), arq("a-dwg", "dwg")], ...p.anterior },
  };
}

describe("motivoParaNaoReemitir", () => {
  it("caso feliz: R01 em andamento sobre R00 publicada", () => {
    expect(motivoParaNaoReemitir(situacao())).toBeNull();
  });

  it("sem anterior ou anterior não publicada", () => {
    expect(motivoParaNaoReemitir(situacao({ anterior: null }))).toBe(MOTIVO_REEMISSAO_SEM_PUBLICADA);
    expect(motivoParaNaoReemitir(situacao({ anterior: { estado: "arquivado" } }))).toBe(MOTIVO_REEMISSAO_SEM_PUBLICADA);
  });

  it("aberta não em andamento", () => {
    expect(motivoParaNaoReemitir(situacao({ aberta: { estado: "compartilhado" } }))).toBe(MOTIVO_REEMISSAO_NAO_ABERTA);
  });

  it("aberta não é a última, ou a anterior não é a imediatamente anterior", () => {
    expect(motivoParaNaoReemitir(situacao({ aberta: { ultimaDoDocumento: false } }))).toBe(MOTIVO_REEMISSAO_NAO_ULTIMA);
    expect(motivoParaNaoReemitir(situacao({ aberta: { numero: 3 } }))).toBe(MOTIVO_REEMISSAO_NAO_ULTIMA);
  });

  it("anterior bloqueada", () => {
    expect(motivoParaNaoReemitir(situacao({ anterior: { bloqueada: true } }))).toBe(MOTIVO_BLOQUEADA);
  });

  it("aberta sem arquivo vigente (os da lixeira não contam)", () => {
    expect(motivoParaNaoReemitir(situacao({ aberta: { arquivos: [] } }))).toBe(MOTIVO_REEMISSAO_SEM_ARQUIVO);
  });

  it("formato que a anterior não tem", () => {
    const aberta = { arquivos: [arq("n-pdf", "pdf"), arq("n-xlsx", "xlsx")] };
    expect(motivoParaNaoReemitir(situacao({ aberta }))).toBe(motivoReemissaoFormatoNovo("xlsx", "R00"));
    expect(motivoReemissaoFormatoNovo("xlsx", "R00")).toBe("A reemissão só troca arquivos que a R00 já tem (XLSX não está nela).");
  });

  it("arquivo com ajuste solicitado", () => {
    const aberta = { arquivos: [arq("n-pdf", "pdf", { ajusteSolicitado: true })] };
    expect(motivoParaNaoReemitir(situacao({ aberta }))).toBe(MOTIVO_REEMISSAO_AJUSTE);
  });

  it("pendência, pedido do cliente ou controle na aberta", () => {
    expect(motivoParaNaoReemitir(situacao({ aberta: { temPendencia: true } }))).toBe(MOTIVO_REEMISSAO_VINCULOS);
    expect(motivoParaNaoReemitir(situacao({ aberta: { temPedidoCliente: true } }))).toBe(MOTIVO_REEMISSAO_VINCULOS);
    expect(motivoParaNaoReemitir(situacao({ aberta: { temControle: true } }))).toBe(MOTIVO_REEMISSAO_VINCULOS);
  });
});

describe("trocasDaReemissao", () => {
  it("uma troca por formato da aberta", () => {
    const t = trocasDaReemissao([arq("n-pdf", "pdf"), arq("n-dwg", "dwg")], [arq("a-pdf", "pdf"), arq("a-dwg", "dwg")]);
    expect(t.map((x) => [x.ext, x.novoId, x.antigoId])).toEqual([
      ["pdf", "n-pdf", "a-pdf"],
      ["dwg", "n-dwg", "a-dwg"],
    ]);
  });

  it("só o PDF reenviado: o DWG da anterior fica de fora (continua vigente)", () => {
    const t = trocasDaReemissao([arq("n-pdf", "pdf")], [arq("a-pdf", "pdf"), arq("a-dwg", "dwg")]);
    expect(t).toHaveLength(1);
    expect(t[0].ext).toBe("pdf");
  });
});

describe("rotuloReemitir", () => {
  it("usa o rótulo da revisão anterior", () => {
    expect(rotuloReemitir(1)).toBe("Reemitir como R00…");
  });
});

describe("motivoParaNaoReemitir — revisão final", () => {
  it("arquivo da revisão aberta na lixeira: recusa (não vai para a publicada)", () => {
    expect(motivoParaNaoReemitir(situacao({ aberta: { temLixeira: true } }))).toBe(MOTIVO_REEMISSAO_LIXEIRA);
  });

  it("pedido ou aprovação do cliente aguardando na publicada: recusa", () => {
    expect(motivoParaNaoReemitir(situacao({ anterior: { temClienteAguardando: true } }))).toBe(motivoReemissaoClienteAguardando("R00"));
  });
});
