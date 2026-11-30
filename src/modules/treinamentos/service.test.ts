import { describe, expect, it } from "vitest";

import { ActionError } from "@/lib/action-error";

import {
  AVISO_JA_NO_CATALOGO,
  AVISO_NAO_ENCONTRADO,
  AVISO_SEM_INCORPORACAO,
  AVISO_SEM_RESPOSTA,
  previaDoYoutube,
} from "./service";
import { MOTIVO_LINK_INVALIDO } from "./youtube";

const LINK = "https://youtu.be/hnjmVHlAYUs";

function respondeCom(status: number, corpo: unknown = {}) {
  const chamadas: string[] = [];
  const buscar = (async (url: string | URL | Request) => {
    chamadas.push(String(url));
    return new Response(JSON.stringify(corpo), { status });
  }) as typeof fetch;
  return { buscar, chamadas };
}

const nenhum = async () => null;

describe("previaDoYoutube", () => {
  it("vídeo incorporável: título do oEmbed e sem aviso", async () => {
    const { buscar, chamadas } = respondeCom(200, { title: "Estudo preeliminar - Elétrica" });
    const r = await previaDoYoutube(LINK, buscar, nenhum);
    expect(r).toEqual({ youtubeId: "hnjmVHlAYUs", titulo: "Estudo preeliminar - Elétrica", aviso: null, existenteId: null });
    expect(chamadas).toEqual(["https://www.youtube.com/oembed?url=https%3A%2F%2Fyoutu.be%2FhnjmVHlAYUs&format=json"]);
  });

  it.each([401, 403])("%i = incorporação desligada ou privado", async (status) => {
    const r = await previaDoYoutube(LINK, respondeCom(status).buscar, nenhum);
    expect(r.aviso).toBe(AVISO_SEM_INCORPORACAO);
    expect(r.titulo).toBeNull();
  });

  it("404 = não encontrado", async () => {
    expect((await previaDoYoutube(LINK, respondeCom(404).buscar, nenhum)).aviso).toBe(AVISO_NAO_ENCONTRADO);
  });

  it("erro de rede ou outro status = sem resposta, sem derrubar", async () => {
    const falha = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    expect((await previaDoYoutube(LINK, falha, nenhum)).aviso).toBe(AVISO_SEM_RESPOSTA);
    expect((await previaDoYoutube(LINK, respondeCom(500).buscar, nenhum)).aviso).toBe(AVISO_SEM_RESPOSTA);
  });

  it("vídeo já no catálogo tem precedência", async () => {
    const r = await previaDoYoutube(LINK, respondeCom(200, { title: "X" }).buscar, async () => "v1");
    expect(r.existenteId).toBe("v1");
    expect(r.aviso).toBe(AVISO_JA_NO_CATALOGO);
  });

  it("link que não é de vídeo do YouTube recusa sem consultar", async () => {
    const { buscar, chamadas } = respondeCom(200);
    await expect(previaDoYoutube("https://vimeo.com/1", buscar, nenhum)).rejects.toThrow(ActionError);
    await expect(previaDoYoutube("https://vimeo.com/1", buscar, nenhum)).rejects.toThrow(MOTIVO_LINK_INVALIDO);
    expect(chamadas).toEqual([]);
  });
});
