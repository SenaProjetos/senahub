import { describe, expect, it } from "vitest";

import { MOTIVO_CONTEUDO_DE_OUTRO_TIPO, validarConteudoDoTipo } from "../tipos";
import { conteudoSchema, conteudoVazio, lerConteudo, TIPO_ESTUDO_VENTO } from "./conteudo";

describe("documento do estudo de vento", () => {
  it("o estudo vazio passa no esquema e não traz categoria nem modelos", () => {
    const c = conteudoVazio();
    expect(conteudoSchema.safeParse(c).success).toBe(true);
    expect(c.categoria).toBeNull();
    expect(c.modelos.geometria).toEqual([]);
    expect(c.terreno.perfis).toBeNull();
    expect(c.s1[0]).toEqual({ tipo: "plano" });
    expect(lerConteudo(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });

  it("o documento de outro tipo (com ambientes) é recusado", () => {
    expect(TIPO_ESTUDO_VENTO).toBe("vento");
    expect(validarConteudoDoTipo("vento", { ambientes: [] })).toEqual({ ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO });
    expect(validarConteudoDoTipo("vento", { ...conteudoVazio(), ambientes: [] })).toEqual({
      ok: false,
      mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO,
    });
    expect(validarConteudoDoTipo("vento", conteudoVazio()).ok).toBe(true);
  });

  it("recusa número que não é número (campo do S1 em branco) com a frase do campo", () => {
    const c = conteudoVazio();
    const r = validarConteudoDoTipo("vento", {
      ...c,
      s1: { ...c.s1, 90: { tipo: "talude", dt: Number.NaN, thetaGraus: 10, distanciaAB: 50, distanciaDeB: 0 } },
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.mensagem).toMatch(/dt/);
  });

  it("recusa coordenada fora da faixa", () => {
    const c = conteudoVazio();
    expect(validarConteudoDoTipo("vento", { ...c, local: { ...c.local, latitude: -91 } }).ok).toBe(false);
    expect(validarConteudoDoTipo("vento", { ...c, local: { ...c.local, longitude: 181 } }).ok).toBe(false);
    expect(validarConteudoDoTipo("vento", { ...c, local: { ...c.local, latitude: -8.05, longitude: -34.9 } }).ok).toBe(true);
  });

  it("documento ilegível vira null", () => {
    expect(lerConteudo({ local: 1 })).toBeNull();
    expect(lerConteudo(null)).toBeNull();
  });
});
