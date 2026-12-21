import { describe, expect, it } from "vitest";
import { ehAudioDoChat, ehVideoDoChat } from "./audio";

describe("ehAudioDoChat", () => {
  it("todo audio/* é áudio", () => {
    expect(ehAudioDoChat("audio/webm", "x.webm")).toBe(true);
    expect(ehAudioDoChat("audio/ogg", "nota.ogg")).toBe(true);
  });

  it("nota de voz gravada como video/webm (antes da correção) é áudio pelo nome", () => {
    expect(ehAudioDoChat("video/webm", "audio-1797862496692.webm")).toBe(true);
  });

  it("vídeo WebM de verdade continua arquivo", () => {
    expect(ehAudioDoChat("video/webm", "reuniao.webm")).toBe(false);
    expect(ehAudioDoChat("video/mp4", "audio-1797862496692.mp4")).toBe(false);
    expect(ehAudioDoChat(null, "audio-1.webm")).toBe(false);
  });
});

describe("ehVideoDoChat", () => {
  it("MP4 e WebM de vídeo tocam na tela; nota de voz não", () => {
    expect(ehVideoDoChat("video/mp4", "obra.mp4")).toBe(true);
    expect(ehVideoDoChat("video/webm", "tela.webm")).toBe(true);
    expect(ehVideoDoChat("video/webm", "audio-1797862496692.webm")).toBe(false);
    expect(ehVideoDoChat("video/quicktime", "x.mov")).toBe(false);
    expect(ehVideoDoChat(null, "x.mp4")).toBe(false);
  });
});
