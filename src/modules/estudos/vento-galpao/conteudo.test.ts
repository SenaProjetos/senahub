import { describe, expect, it } from "vitest";

import { getFerramenta, situacaoValidacao } from "@/modules/ferramentas/registry";

import { FERRAMENTA_POR_TIPO, situacaoDoMotor, TIPOS_DE_ESTUDO, TIPOS_VENTO } from "../acesso";
import { conteudoVazioDoTipo, MOTIVO_CONTEUDO_DE_OUTRO_TIPO, TIPO_ESTUDO_ROTULO, tipoDaLinha, validarConteudoDoTipo } from "../tipos";
import { conteudoVazio as conteudoVazioVento } from "../vento/conteudo";
import { conteudoSchema, conteudoVazio, lerConteudo, TIPO_ESTUDO_VENTO_GALPAO } from "./conteudo";

describe("documento do estudo de vento em galpão", () => {
  it("o tipo é a chave persistida vento_galpao e entra na lista dos tipos e na família vento", () => {
    expect(TIPO_ESTUDO_VENTO_GALPAO).toBe("vento_galpao");
    expect(TIPOS_DE_ESTUDO).toContain("vento_galpao");
    expect(TIPOS_VENTO).toEqual(["vento", "vento_galpao", "vento_cobertura_isolada", "vento_arco"]);
    expect(tipoDaLinha("vento_galpao")).toBe("vento_galpao");
    expect(TIPO_ESTUDO_ROTULO.vento_galpao).toBe("Vento — galpão");
  });

  it("a validação do motor é a da calculadora do galpão no registro", () => {
    expect(FERRAMENTA_POR_TIPO.vento_galpao).toBe("vento-galpao-nbr6123-2023");
    const meta = getFerramenta("vento-galpao-nbr6123-2023");
    expect(meta).toBeDefined();
    expect(situacaoDoMotor("vento_galpao")).toBe(situacaoValidacao(meta!));
  });

  it("o vazio passa no esquema: sem categoria, sem classe, geometria em branco, eixos em 0° e as partes comuns do vento", () => {
    const c = conteudoVazio();
    expect(conteudoSchema.safeParse(c).success).toBe(true);
    expect(c.categoria).toBeNull();
    expect(c.classe).toBeNull();
    expect(c.geometria.a).toBeNull();
    expect(c.eixos).toEqual({ anguloGraus: 0 });
    const vento = conteudoVazioVento();
    expect({ local: c.local, v0: c.v0, terreno: c.terreno, s1: c.s1, confirmacoes: c.confirmacoes }).toEqual({
      local: vento.local,
      v0: vento.v0,
      terreno: vento.terreno,
      s1: vento.s1,
      confirmacoes: vento.confirmacoes,
    });
    expect(lerConteudo(JSON.parse(JSON.stringify(c)))).toEqual(c);
    expect(conteudoVazioDoTipo("vento_galpao")).toEqual(c);
  });

  it("o documento de um tipo não serve no outro", () => {
    expect(validarConteudoDoTipo("vento_galpao", conteudoVazio()).ok).toBe(true);
    expect(validarConteudoDoTipo("vento_galpao", conteudoVazioVento())).toEqual({ ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO });
    expect(validarConteudoDoTipo("vento", conteudoVazio())).toEqual({ ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO });
  });

  it("os eixos ficam em 0°: outro giro é recusado", () => {
    const c = conteudoVazio();
    expect(validarConteudoDoTipo("vento_galpao", { ...c, eixos: { anguloGraus: 15 } }).ok).toBe(false);
  });

  it("recusa a forma errada com a frase do campo e aceita o cpi de cada condição", () => {
    const c = conteudoVazio();
    const r = validarConteudoDoTipo("vento_galpao", { ...c, geometria: { ...c.geometria, a: "40" } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.mensagem).toMatch(/comprimento a/);
    for (const cpi of [
      { tipo: "duas_faces", facesPermeaveis: "laterais" },
      { tipo: "quatro_faces" },
      { tipo: "estanque" },
      { tipo: "barlavento", proporcao: null },
      { tipo: "barlavento", proporcao: 2 },
      { tipo: "informado", valores: [-0.5, 0.2], justificativa: "Portão grande aberto em tempestade." },
    ]) {
      expect(validarConteudoDoTipo("vento_galpao", { ...c, cpi }).ok, JSON.stringify(cpi)).toBe(true);
    }
  });

  it("documento ilegível vira null", () => {
    expect(lerConteudo({ geometria: 1 })).toBeNull();
    expect(lerConteudo(null)).toBeNull();
  });
});
