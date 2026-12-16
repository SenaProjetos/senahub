import { describe, expect, it } from "vitest";
import { pavimentosDe, predioDeReferencia } from "./calc/vento/predio-de-teste";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "./calc/vento/pendencias";
import { MemoriaBloqueadaError } from "./export-util";
import { calcular, edificioVento, montarMemoria } from "./service";

const KEY = "vento-nbr6123-2023";
const edificio = { modo: "edificio", ...predioDeReferencia() };
const pressao = {
  modo: "pressao",
  v0: 30,
  categoria: "IV",
  classe: "B",
  grupoS3: "3",
  z: 20,
  s1: { tipo: "plano" },
  forca: { l1: 10, l2: 20, h: 30, turbulencia: "baixa" },
};

describe("vento na calculadora avulsa (service)", () => {
  it("calcular devolve os campos dos dois modos", () => {
    expect(calcular(KEY, edificio).campos["h (m)"]).toBe("30");
    expect(calcular(KEY, pressao).campos["F (kN)"]).toBeDefined();
  });

  it("memória do edifício e da pressão, marcada como em validação", () => {
    const doc = montarMemoria(KEY, edificio, { titulo: "Vento" });
    expect(doc.subtitulo).toMatch(/EM VALIDAÇÃO/);
    expect(doc.secoes.some((s) => s.titulo.includes("Lançar no TQS"))).toBe(true);
    expect(montarMemoria(KEY, pressao, { titulo: "Pressão" }).secoes.length).toBeGreaterThan(1);
  });

  it("com pendência a memória não sai, com a frase do que fazer", () => {
    const largo = {
      modo: "edificio",
      ...predioDeReferencia({
        pavimentos: pavimentosDe(3),
        topo: 9,
        faixas: [{ nome: "Embasamento", primeiro: 0, ultimo: 2, larguraU: 60, larguraV: 40 }],
      }),
    };
    expect(() => montarMemoria(KEY, largo, { titulo: "Largo" })).toThrow(MemoriaBloqueadaError);
    expect(() => montarMemoria(KEY, largo, { titulo: "Largo" })).toThrow(MOTIVO_EXPORTAR_COM_PENDENCIAS);
  });

  it("a aba de forças do Excel só existe no modo edifício", () => {
    expect(edificioVento(edificio)?.r.porDirecao[0]).toHaveLength(10);
    expect(edificioVento(pressao)).toBeNull();
  });
});
