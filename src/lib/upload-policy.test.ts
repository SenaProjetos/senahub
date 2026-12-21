import { describe, expect, it } from "vitest";
import { mimeDoWebm, validateGeneralAttachment } from "./upload-policy";

describe("validateGeneralAttachment", () => {
  it("recusa extensão ativa, mesmo que os bytes pareçam inofensivos", () => {
    expect(validateGeneralAttachment("ataque.svg", Buffer.from("<svg />"))).toEqual({
      ok: false,
      error: "Tipo de arquivo não permitido.",
    });
  });

  it("recusa conteúdo HTML declarado como imagem", () => {
    expect(validateGeneralAttachment("foto.png", Buffer.from("<html>conteúdo ativo</html>"))).toEqual({
      ok: false,
      error: "O conteúdo não corresponde ao tipo do arquivo enviado.",
    });
  });

  it("aceita JPEG quando a assinatura corresponde e deriva o MIME no servidor", () => {
    const result = validateGeneralAttachment("foto.jpg", Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
    expect(result).toEqual({ ok: true, extension: "jpg", mime: "image/jpeg" });
  });

  // EBML + Segment + Tracks > TrackEntry > TrackType, como o MediaRecorder do Chrome grava.
  const ebml = [0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01];
  const faixa = (tipo: number) => [0xae, 0x88, 0xd7, 0x81, 0x01, 0x83, 0x81, tipo];
  const cluster = [0x1f, 0x43, 0xb6, 0x75, 0x01, 0x83, 0x81, 0x01];

  it("WebM só com áudio (nota de voz) vira audio/webm", () => {
    const buf = Buffer.from([...ebml, 0x16, 0x54, 0xae, 0x6b, ...faixa(2), ...cluster]);
    expect(validateGeneralAttachment("audio-1797862496692.webm", buf)).toEqual({ ok: true, extension: "webm", mime: "audio/webm" });
  });

  it("WebM com faixa de vídeo continua video/webm (e o que vem depois do Cluster não conta)", () => {
    expect(mimeDoWebm(Buffer.from([...ebml, ...faixa(2), ...faixa(1)]))).toBe("video/webm");
    expect(mimeDoWebm(Buffer.from([...ebml, ...cluster]))).toBe("video/webm");
  });

  it("recusa PDF sem assinatura", () => {
    expect(validateGeneralAttachment("relatorio.pdf", Buffer.from("não é PDF"))).toEqual({
      ok: false,
      error: "O conteúdo não corresponde ao tipo do arquivo enviado.",
    });
  });

  it("aceita IFC textual com BOM quando o cabeçalho STEP é válido", () => {
    expect(validateGeneralAttachment("modelo.ifc", Buffer.from("\uFEFFISO-10303-21;", "utf8"))).toMatchObject({
      ok: true,
      mime: "application/x-step",
    });
  });
});
