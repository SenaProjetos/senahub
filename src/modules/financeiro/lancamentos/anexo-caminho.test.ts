import { describe, expect, it } from "vitest";
import { caminhoDeAnexoValido, PASTA_ANEXO_LANCAMENTO, PASTA_COMPROVANTE_PRODUCAO } from "./anexo-caminho";

describe("caminho de anexo", () => {
  const hex = "0123456789abcdef01234567";
  it("aceita o que a rota grava", () => {
    expect(caminhoDeAnexoValido(`${PASTA_ANEXO_LANCAMENTO}/${hex}.pdf`, PASTA_ANEXO_LANCAMENTO)).toBe(true);
    expect(caminhoDeAnexoValido(`${PASTA_ANEXO_LANCAMENTO}/${hex}`, PASTA_ANEXO_LANCAMENTO)).toBe(true);
    expect(caminhoDeAnexoValido(`${PASTA_COMPROVANTE_PRODUCAO}/${hex}.png`, PASTA_COMPROVANTE_PRODUCAO)).toBe(true);
  });
  it("recusa outra pasta, subpasta, volta de diretório e nome livre", () => {
    expect(caminhoDeAnexoValido(`rh/${hex}.pdf`, PASTA_ANEXO_LANCAMENTO)).toBe(false);
    expect(caminhoDeAnexoValido(`${PASTA_ANEXO_LANCAMENTO}/../rh/${hex}.pdf`, PASTA_ANEXO_LANCAMENTO)).toBe(false);
    expect(caminhoDeAnexoValido(`${PASTA_ANEXO_LANCAMENTO}/x/${hex}.pdf`, PASTA_ANEXO_LANCAMENTO)).toBe(false);
    expect(caminhoDeAnexoValido(`${PASTA_ANEXO_LANCAMENTO}/contrato.pdf`, PASTA_ANEXO_LANCAMENTO)).toBe(false);
    expect(caminhoDeAnexoValido(`${PASTA_ANEXO_LANCAMENTO}/${hex}.pdf:x`, PASTA_ANEXO_LANCAMENTO)).toBe(false);
    expect(caminhoDeAnexoValido(`${PASTA_COMPROVANTE_PRODUCAO}/${hex}.pdf`, PASTA_ANEXO_LANCAMENTO)).toBe(false);
  });
});
