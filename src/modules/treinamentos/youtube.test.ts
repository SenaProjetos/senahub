import { describe, expect, it } from "vitest";

import { extrairIdDoYoutube, linkNoYoutube, urlDaMiniatura } from "./youtube";

const ID = "hnjmVHlAYUs";

describe("extrairIdDoYoutube", () => {
  it.each([
    "youtu.be/hnjmVHlAYUs",
    "https://youtu.be/hnjmVHlAYUs?si=abc",
    "  https://www.youtube.com/watch?v=hnjmVHlAYUs&list=PL1&t=42s ",
    "https://m.youtube.com/watch?feature=share&v=hnjmVHlAYUs",
    "https://www.youtube.com/embed/hnjmVHlAYUs",
    "https://www.youtube-nocookie.com/embed/hnjmVHlAYUs?rel=0",
    "https://youtube.com/shorts/hnjmVHlAYUs",
    "https://www.youtube.com/live/hnjmVHlAYUs",
    "hnjmVHlAYUs",
  ])("acha o ID em %s", (texto) => {
    expect(extrairIdDoYoutube(texto)).toBe(ID);
  });

  it.each([
    "",
    "https://www.youtube.com/@SENAPROJETOSDEENGENHARIA",
    "https://www.youtube.com/playlist?list=PL123",
    "https://vimeo.com/123456",
    "hnjmVHlAYU",
    "https://evil.com/watch?v=hnjmVHlAYUs",
    "https://youtu.be/",
    "https://www.youtube.com/watch?v=curto",
  ])("recusa %s", (texto) => {
    expect(extrairIdDoYoutube(texto)).toBeNull();
  });
});

describe("links", () => {
  it("monta o link curto com e sem início", () => {
    expect(linkNoYoutube(ID, 200)).toBe("https://youtu.be/hnjmVHlAYUs?t=200");
    expect(linkNoYoutube(ID)).toBe("https://youtu.be/hnjmVHlAYUs");
    expect(linkNoYoutube(ID, 0)).toBe("https://youtu.be/hnjmVHlAYUs");
  });

  it("monta a miniatura do i.ytimg.com", () => {
    expect(urlDaMiniatura(ID)).toBe("https://i.ytimg.com/vi/hnjmVHlAYUs/hqdefault.jpg");
  });
});
