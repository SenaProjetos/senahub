import { describe, expect, it } from "vitest";
import { CORES_DO_MODELO, corDaDisciplina, cssDaCor, hexDaCor } from "@/modules/coordenacao/viewer/cores-modelo";

describe("corDaDisciplina", () => {
  it("estrutura vermelho, elétrica amarelo, hidráulica azul", () => {
    expect(corDaDisciplina("Estrutural")).toBe("vermelho");
    expect(corDaDisciplina("Elétrica")).toBe("amarelo");
    expect(corDaDisciplina("Hidrossanitário")).toBe("azul");
  });
  it("não reconhecida cai no cinza", () => {
    expect(corDaDisciplina("Recebido do cliente")).toBe("cinza");
  });
});

describe("hexDaCor e cssDaCor", () => {
  it("da paleta; null sem cor", () => {
    expect(hexDaCor("vermelho")).toBe(0xd62828);
    expect(hexDaCor(null)).toBeNull();
    expect(cssDaCor(0x0000ff)).toBe("#0000ff");
  });
  it("cores distintas", () => {
    expect(new Set(CORES_DO_MODELO.map((c) => c.hex)).size).toBe(CORES_DO_MODELO.length);
  });
});
