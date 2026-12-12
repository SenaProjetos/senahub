import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ElementoView } from "./elemento-view";
import { novoElemento } from "@/modules/documentos/doc-base";

/** A Google Font carrega com o elemento que a usa (o layout do dashboard não a carrega mais). */
function render(fontFamily: string) {
  const el = novoElemento("label");
  el.estilo = { ...el.estilo, fontFamily };
  return renderToStaticMarkup(createElement(ElementoView, { el }));
}

describe("ElementoView e as Google Fonts", () => {
  it("elemento em Google Font leva o <link> só da família dele", () => {
    const html = render("lora");
    expect(html).toContain('rel="stylesheet"');
    expect(html).toContain("https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,700;1,400;1,700&amp;display=swap");
    expect(html).not.toContain("Roboto");
  });

  it("web-safe, marca e herdada não chamam o Google", () => {
    for (const f of ["arial", "schibsted-grotesk", ""]) expect(render(f)).not.toContain("fonts.googleapis");
  });
});
