import { describe, expect, it } from "vitest";

import { capituloAtual, capitulosParaTexto, formatarTempo, lerCapitulos } from "./capitulos";
import { capitulosDoBanco } from "./capitulos-banco";

describe("lerCapitulos", () => {
  it("lê m:ss e h:mm:ss, com ou sem separador", () => {
    expect(lerCapitulos("00:00 Abertura\n3:20 Baixa parcial\n1:02:03 – Fechamento")).toEqual({
      ok: true,
      capitulos: [
        { inicioSeg: 0, titulo: "Abertura" },
        { inicioSeg: 200, titulo: "Baixa parcial" },
        { inicioSeg: 3723, titulo: "Fechamento" },
      ],
    });
  });

  it("aproveita só as linhas com tempo da descrição colada", () => {
    const r = lerCapitulos("Neste vídeo...\n\n0:00 Início\nhttps://senahub\n1:00 Meio\n#senahub");
    expect(r).toEqual({ ok: true, capitulos: [{ inicioSeg: 0, titulo: "Início" }, { inicioSeg: 60, titulo: "Meio" }] });
  });

  it("recusa tempo fora de ordem nomeando a linha", () => {
    expect(lerCapitulos("0:00 A\n2:00 B\n1:00 C")).toEqual({ ok: false, erro: "Linha 3: 1:00 vem antes do capítulo anterior (2:00)." });
  });

  it("recusa tempo repetido com a mesma frase", () => {
    expect(lerCapitulos("0:00 A\n0:00 B")).toEqual({ ok: false, erro: "Linha 2: 0:00 vem antes do capítulo anterior (0:00)." });
  });

  it("exige título", () => {
    expect(lerCapitulos("0:00 A\n0:30")).toEqual({ ok: false, erro: "Linha 2: falta o título do capítulo." });
  });

  it("recusa capítulo depois do fim quando a duração é conhecida", () => {
    expect(lerCapitulos("0:00 A\n2:30 B", 120)).toEqual({ ok: false, erro: "Linha 2: 2:30 passa do fim do vídeo (2:00)." });
    expect(lerCapitulos("0:00 A\n2:30 B", null).ok).toBe(true);
  });

  it("com horas, minutos acima de 59 não valem", () => {
    expect(lerCapitulos("1:75:00 A")).toEqual({ ok: true, capitulos: [] });
    expect(lerCapitulos("1:05:00 A")).toEqual({ ok: true, capitulos: [{ inicioSeg: 3900, titulo: "A" }] });
  });

  it("ignora segundos inválidos", () => {
    expect(lerCapitulos("0:75 A")).toEqual({ ok: true, capitulos: [] });
  });

  it("limita a 100 capítulos", () => {
    const texto = Array.from({ length: 101 }, (_, i) => `${formatarTempo(i * 10)} Parte ${i}`).join("\n");
    expect(lerCapitulos(texto)).toEqual({ ok: false, erro: "São no máximo 100 capítulos." });
  });

  it("corta título longo em 120 caracteres", () => {
    const r = lerCapitulos(`0:00 ${"a".repeat(200)}`);
    expect(r.ok && r.capitulos[0].titulo.length).toBe(120);
  });

  it("texto vazio = sem capítulos", () => {
    expect(lerCapitulos("")).toEqual({ ok: true, capitulos: [] });
  });
});

describe("formatarTempo", () => {
  it("usa m:ss abaixo de uma hora e h:mm:ss acima", () => {
    expect(formatarTempo(59)).toBe("0:59");
    expect(formatarTempo(200)).toBe("3:20");
    expect(formatarTempo(3723)).toBe("1:02:03");
  });
});

describe("ida e volta", () => {
  it("capitulosParaTexto + lerCapitulos devolve o mesmo", () => {
    const capitulos = [
      { inicioSeg: 0, titulo: "Abertura" },
      { inicioSeg: 3723, titulo: "Fechamento" },
    ];
    expect(lerCapitulos(capitulosParaTexto(capitulos))).toEqual({ ok: true, capitulos });
  });
});

describe("capitulosDoBanco", () => {
  it("descarta o que não é lista válida", () => {
    expect(capitulosDoBanco(null)).toEqual([]);
    expect(capitulosDoBanco("x")).toEqual([]);
    expect(capitulosDoBanco([{ inicioSeg: -1, titulo: "a" }])).toEqual([]);
  });

  it("aceita a lista gravada", () => {
    expect(capitulosDoBanco([{ inicioSeg: 0, titulo: "A" }])).toEqual([{ inicioSeg: 0, titulo: "A" }]);
  });
});

describe("capituloAtual", () => {
  const c = [
    { inicioSeg: 0, titulo: "A" },
    { inicioSeg: 200, titulo: "B" },
  ];
  it("acha o último capítulo já começado", () => {
    expect(capituloAtual(c, 199)).toBe(0);
    expect(capituloAtual(c, 200)).toBe(1);
    expect(capituloAtual([], 10)).toBe(-1);
  });
});
