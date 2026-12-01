import { describe, expect, it } from "vitest";

import {
  blocoDoTempo,
  concluiu,
  contarBlocos,
  curvaDeAbandono,
  faixasDoVideo,
  juntarBlocos,
  percentualVisto,
  totalDeBlocos,
} from "./blocos";

const blocosDe = (indices: number[], total: number) => juntarBlocos(new Uint8Array(), indices, total);
const faixa = (n: number, total: number) => Array.from({ length: n }, (_, i) => i).filter((i) => i < total);

describe("blocos de 5 s", () => {
  it("total e bloco do tempo", () => {
    expect(totalDeBlocos(2314)).toBe(463);
    expect(totalDeBlocos(0)).toBe(1);
    expect(blocoDoTempo(4.9)).toBe(0);
    expect(blocoDoTempo(5)).toBe(1);
    expect(blocoDoTempo(-3)).toBe(0);
  });

  it("junta ignorando fora de faixa e não inteiro", () => {
    const r = blocosDe([0, 9, 9, 20, -1, 1.5], 10);
    expect(contarBlocos(r, 10)).toBe(2);
    expect(r.length).toBe(2);
  });

  it("OR: só cresce", () => {
    const a = blocosDe([0, 9], 10);
    const b = juntarBlocos(a, [1], 10);
    expect(contarBlocos(b, 10)).toBe(3);
    expect(contarBlocos(juntarBlocos(b, [1], 10), 10)).toBe(3);
    expect(contarBlocos(a, 10)).toBe(2);
  });

  it("percentual e concluído (90%)", () => {
    expect(percentualVisto(462, 463)).toBe(99);
    expect(percentualVisto(0, 0)).toBe(0);
    expect(concluiu(417, 463)).toBe(true);
    expect(concluiu(416, 463)).toBe(false);
    expect(concluiu(0, 0)).toBe(false);
  });

  it("pular até o fim não conclui", () => {
    const r = blocosDe([0, 462], 463);
    const vistos = contarBlocos(r, 463);
    expect(concluiu(vistos, 463)).toBe(false);
    expect(percentualVisto(vistos, 463)).toBe(0);
  });
});

describe("faixas e curva de abandono", () => {
  it("sem capítulos: 10 partes iguais", () => {
    const f = faixasDoVideo(100, []);
    expect(f).toHaveLength(10);
    expect(f[0]).toEqual({ inicioSeg: 0, fimSeg: 10, rotulo: "0:00–0:10" });
    expect(f[9].fimSeg).toBe(100);
  });

  it("com capítulos: um por capítulo, o último até o fim", () => {
    expect(faixasDoVideo(100, [{ inicioSeg: 0, titulo: "A" }, { inicioSeg: 60, titulo: "B" }])).toEqual([
      { inicioSeg: 0, fimSeg: 60, rotulo: "A" },
      { inicioSeg: 60, fimSeg: 100, rotulo: "B" },
    ]);
  });

  it("% de quem abriu que tocou cada faixa; linha vazia fora da base", () => {
    const faixas = faixasDoVideo(100, [{ inicioSeg: 0, titulo: "A" }, { inicioSeg: 60, titulo: "B" }]);
    const linhas = [
      { blocos: blocosDe(faixa(20, 20), 20), totalBlocos: 20 },
      { blocos: blocosDe(faixa(6, 20), 20), totalBlocos: 20 },
      { blocos: new Uint8Array(3), totalBlocos: 20 },
    ];
    expect(curvaDeAbandono(linhas, faixas, 100)).toEqual([
      { rotulo: "A", percentual: 100 },
      { rotulo: "B", percentual: 50 },
    ]);
  });

  it("linha gravada com outro total usa a própria proporção", () => {
    const faixas = faixasDoVideo(100, [{ inicioSeg: 0, titulo: "A" }, { inicioSeg: 50, titulo: "B" }]);
    // 10 blocos (outra duração gravada): só o bloco 7 = segunda metade.
    expect(curvaDeAbandono([{ blocos: blocosDe([7], 10), totalBlocos: 10 }], faixas, 100)).toEqual([
      { rotulo: "A", percentual: 0 },
      { rotulo: "B", percentual: 100 },
    ]);
  });

  it("sem ninguém: tudo 0", () => {
    expect(curvaDeAbandono([], faixasDoVideo(100, []), 100).every((c) => c.percentual === 0)).toBe(true);
  });
});
