import { describe, expect, it } from "vitest";

import { linkConfere, tituloDepoisDaPrevia } from "./formulario";

describe("linkConfere", () => {
  it("o campo precisa apontar para o vídeo que está na prévia", () => {
    expect(linkConfere("https://youtu.be/hnjmVHlAYUs?si=x", "hnjmVHlAYUs")).toBe(true);
    expect(linkConfere("https://www.youtube.com/@canal", "hnjmVHlAYUs")).toBe(false);
    expect(linkConfere("https://youtu.be/AAAAAAAAAAA", "hnjmVHlAYUs")).toBe(false);
    expect(linkConfere("", null)).toBe(false);
  });
});

describe("tituloDepoisDaPrevia", () => {
  it("preenche o campo vazio", () => {
    expect(tituloDepoisDaPrevia("  ", "Do YouTube", null)).toBe("Do YouTube");
  });

  it("não sobrescreve o que a pessoa digitou", () => {
    expect(tituloDepoisDaPrevia("Meu título", "Do YouTube", null)).toBe("Meu título");
    expect(tituloDepoisDaPrevia("Meu título", "Do YouTube", "Outro automático")).toBe("Meu título");
  });

  it("troca o título preenchido sozinho quando o link muda", () => {
    expect(tituloDepoisDaPrevia("Do link A", "Do link B", "Do link A")).toBe("Do link B");
    expect(tituloDepoisDaPrevia("Do link A", null, "Do link A")).toBe("");
  });
});
