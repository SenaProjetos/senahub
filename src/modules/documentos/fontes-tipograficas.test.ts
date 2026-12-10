import { describe, expect, it } from "vitest";
import { FONTES_TIPOGRAFICAS, GOOGLE_FONTS_HREF, hrefGoogleDaFonte, hrefGoogleFonts } from "./fontes-tipograficas";

describe("hrefGoogleFonts", () => {
  it("monta um endereço com as famílias do Google pedidas", () => {
    expect(hrefGoogleDaFonte("source-serif-4")).toBe(
      "https://fonts.googleapis.com/css2?family=Source+Serif+4:ital,wght@0,400;0,700;1,400;1,700&display=swap",
    );
  });

  it("web-safe, marca, vazio e desconhecido não carregam nada", () => {
    expect(hrefGoogleDaFonte("arial")).toBeNull();
    expect(hrefGoogleDaFonte("schibsted-grotesk")).toBeNull();
    expect(hrefGoogleDaFonte("")).toBeNull();
    expect(hrefGoogleDaFonte(null)).toBeNull();
    expect(hrefGoogleDaFonte("nao-existe")).toBeNull();
    expect(hrefGoogleFonts([])).toBeNull();
  });

  it("o endereço completo leva todas as Google Fonts do catálogo", () => {
    for (const f of FONTES_TIPOGRAFICAS.filter((x) => x.google)) {
      expect(GOOGLE_FONTS_HREF).toContain(`family=${f.google!.replace(/ /g, "+")}:`);
    }
    expect(GOOGLE_FONTS_HREF).toBe(
      "https://fonts.googleapis.com/css2" +
        "?family=Roboto:ital,wght@0,400;0,700;1,400;1,700" +
        "&family=Montserrat:ital,wght@0,400;0,700;1,400;1,700" +
        "&family=Lora:ital,wght@0,400;0,700;1,400;1,700" +
        "&family=Source+Serif+4:ital,wght@0,400;0,700;1,400;1,700" +
        "&display=swap",
    );
  });
});
