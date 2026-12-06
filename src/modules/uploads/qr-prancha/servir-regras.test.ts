import { describe, expect, it } from "vitest";
import {
  LIMITE_BYTES_CARIMBO_QR,
  caminhoDoCache,
  chaveDoCache,
  deveServirOriginal,
  motivoParaNaoCarimbar,
  urlDoQr,
} from "./servir-regras";

const ok = {
  ativo: true,
  nomeArquivo: "260029-EST-EX-4001-DE.pdf",
  tamanho: 1000,
  revisaoId: "r2",
  revisaoLiberadaObraId: "r2",
  substituido: false,
};

describe("motivoParaNaoCarimbar", () => {
  it("prancha liberada, PDF, função ligada = carimba", () => {
    expect(motivoParaNaoCarimbar(ok)).toBeNull();
    expect(motivoParaNaoCarimbar({ ...ok, nomeArquivo: "PLANTA.PDF" })).toBeNull();
  });

  it("cada motivo para servir o original", () => {
    expect(motivoParaNaoCarimbar({ ...ok, ativo: false })).toBe("desligado");
    expect(motivoParaNaoCarimbar({ ...ok, nomeArquivo: "planta.dwg" })).toBe("nao_pdf");
    expect(motivoParaNaoCarimbar({ ...ok, revisaoLiberadaObraId: "r1" })).toBe("nao_liberada");
    expect(motivoParaNaoCarimbar({ ...ok, revisaoLiberadaObraId: null })).toBe("nao_liberada");
    expect(motivoParaNaoCarimbar({ ...ok, revisaoId: null })).toBe("nao_liberada");
    expect(motivoParaNaoCarimbar({ ...ok, substituido: true })).toBe("substituido");
    expect(motivoParaNaoCarimbar({ ...ok, tamanho: LIMITE_BYTES_CARIMBO_QR + 1 })).toBe("grande");
    expect(motivoParaNaoCarimbar({ ...ok, tamanho: LIMITE_BYTES_CARIMBO_QR })).toBeNull();
  });
});

describe("chaveDoCache", () => {
  const base = { uploadId: "up1", codigo: "AB", numero: 3, marcador: "QR-SENAHUB", tamanhoMm: 25, appUrl: "https://hub.exemplo.com" };

  it("começa pelo upload e muda com cada parte do desenho", () => {
    const k = chaveDoCache(base);
    expect(k).toMatch(/^up1-[0-9a-f]{12}$/);
    expect(chaveDoCache({ ...base, codigo: "CD" })).not.toBe(k);
    expect(chaveDoCache({ ...base, numero: 4 })).not.toBe(k);
    expect(chaveDoCache({ ...base, marcador: "QR-OBRA" })).not.toBe(k);
    expect(chaveDoCache({ ...base, tamanhoMm: 30 })).not.toBe(k);
    // O endereço vai desenhado no QR: domínio novo = cópia nova.
    expect(chaveDoCache({ ...base, appUrl: "https://novo.exemplo.com" })).not.toBe(k);
    expect(chaveDoCache({ ...base, appUrl: "https://hub.exemplo.com/" })).toBe(k);
  });

  it("marcador igual em outra caixa/espaços é a mesma chave", () => {
    expect(chaveDoCache({ ...base, marcador: "qr senahub" })).toBe(chaveDoCache({ ...base, marcador: "QRSENAHUB" }));
    expect(chaveDoCache({ ...base, marcador: "qr-senahub" })).toBe(chaveDoCache(base));
  });
});

describe("caminhos e URL", () => {
  it("cópia na pasta QR ao lado do upload", () => {
    expect(caminhoDoCache("PRJ/EST/a.pdf", "k", false)).toBe("PRJ/EST/QR/k.pdf");
    expect(caminhoDoCache("PRJ\\EST\\a.pdf", "k", true)).toBe("PRJ/EST/QR/k.sem-marcador");
    expect(caminhoDoCache("a.pdf", "k", false)).toBe("QR/k.pdf");
  });

  it("URL sem barra dupla", () => {
    expect(urlDoQr("https://x.com/", "AB", 3)).toBe("https://x.com/q/AB/3");
    expect(urlDoQr("https://x.com", "AB", 1)).toBe("https://x.com/q/AB/1");
  });
});

describe("deveServirOriginal", () => {
  it("normal: qualquer motivo serve o original", () => {
    expect(deveServirOriginal({ motivo: null, forcar: false, tamanho: 10 })).toBe(false);
    expect(deveServirOriginal({ motivo: "nao_liberada", forcar: false, tamanho: 10 })).toBe(true);
  });

  it("Testar ignora desligado/não liberada/substituído, nunca não-PDF nem tamanho", () => {
    expect(deveServirOriginal({ motivo: "nao_liberada", forcar: true, tamanho: 10 })).toBe(false);
    expect(deveServirOriginal({ motivo: "desligado", forcar: true, tamanho: 10 })).toBe(false);
    expect(deveServirOriginal({ motivo: "nao_pdf", forcar: true, tamanho: 10 })).toBe(true);
    // Não liberada E grande: o motivo vem "nao_liberada", mas o limite de memória vale mesmo assim.
    expect(deveServirOriginal({ motivo: "nao_liberada", forcar: true, tamanho: LIMITE_BYTES_CARIMBO_QR + 1 })).toBe(true);
  });
});
