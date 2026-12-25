import { describe, expect, it } from "vitest";

import { getFerramenta, situacaoValidacao } from "@/modules/ferramentas/registry";

import { abasDoNovoEstudo, ABA_DO_TIPO, ASSUNTO_VENTO } from "../abas-novo-estudo";
import { FERRAMENTA_POR_TIPO, situacaoDoMotor, TIPOS_DE_ESTUDO, TIPOS_VENTO, tipoVento } from "../acesso";
import { conteudoVazioDoTipo, MOTIVO_CONTEUDO_DE_OUTRO_TIPO, TIPO_ESTUDO_DESCRICAO, TIPO_ESTUDO_ROTULO, tipoDaLinha, validarConteudoDoTipo } from "../tipos";
import { conteudoVazio as conteudoVazioVento } from "../vento/conteudo";
import { conteudoVazio as conteudoVazioGalpao } from "../vento-galpao/conteudo";
import { conteudoSchema, conteudoVazio, lerConteudo, TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA } from "./conteudo";

describe("documento do estudo de vento em cobertura isolada", () => {
  it("o tipo é a chave persistida vento_cobertura_isolada e entra na lista dos tipos e na família vento", () => {
    expect(TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA).toBe("vento_cobertura_isolada");
    expect(TIPOS_DE_ESTUDO).toContain("vento_cobertura_isolada");
    expect(TIPOS_VENTO).toContain("vento_cobertura_isolada");
    expect(tipoVento("vento_cobertura_isolada")).toBe(true);
    expect(tipoDaLinha("vento_cobertura_isolada")).toBe("vento_cobertura_isolada");
    expect(TIPO_ESTUDO_ROTULO.vento_cobertura_isolada).toBe("Vento — cobertura isolada");
    expect(TIPO_ESTUDO_DESCRICAO.vento_cobertura_isolada).toBe(
      "Panos, cargas nos pórticos, terças, atrito, abas e vedações de uma cobertura isolada (uma ou duas águas), pelas Tabelas 24/25 ou como edificação fechada, com a localização e o terreno do projeto.",
    );
  });

  it("a validação do motor é a da calculadora da cobertura isolada no registro", () => {
    expect(FERRAMENTA_POR_TIPO.vento_cobertura_isolada).toBe("vento-cobertura-isolada-nbr6123-2023");
    const meta = getFerramenta("vento-cobertura-isolada-nbr6123-2023");
    expect(meta).toBeDefined();
    expect(situacaoDoMotor("vento_cobertura_isolada")).toBe(situacaoValidacao(meta!));
  });

  it("o \"Novo estudo\" põe \"Cobertura isolada\" no grupo Vento da aba Estrutural", () => {
    expect(ABA_DO_TIPO.vento_cobertura_isolada).toEqual({ aba: "Estrutural", assunto: ASSUNTO_VENTO, rotuloNoGrupo: "Cobertura isolada" });
    const r = abasDoNovoEstudo([...TIPOS_DE_ESTUDO], []);
    const estrutural = r.abas.find((a) => a.nome === "Estrutural");
    expect(estrutural?.grupos).toEqual([{ assunto: ASSUNTO_VENTO, tipos: ["vento", "vento_galpao", "vento_cobertura_isolada", "vento_arco"] }]);
    expect(abasDoNovoEstudo(["vento_cobertura_isolada"], ["ELE"], "vento_cobertura_isolada").abaInicial).toBe("Estrutural");
  });

  it("o vazio passa no esquema: sem categoria, sem classe, geometria em branco, sem obstrução, sem abas e as partes comuns do vento", () => {
    const c = conteudoVazio();
    expect(conteudoSchema.safeParse(c).success).toBe(true);
    expect(c.categoria).toBeNull();
    expect(c.classe).toBeNull();
    expect(c.geometria.a).toBeNull();
    expect(c.geometria.abas).toEqual({ longitudinal: 0, transversal: 0 });
    expect(c.obstrucao).toBe(false);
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
    expect(conteudoVazioDoTipo("vento_cobertura_isolada")).toEqual(c);
  });

  it("o documento de um tipo não serve no outro", () => {
    expect(validarConteudoDoTipo("vento_cobertura_isolada", conteudoVazio()).ok).toBe(true);
    expect(validarConteudoDoTipo("vento_cobertura_isolada", conteudoVazioVento())).toEqual({ ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO });
    expect(validarConteudoDoTipo("vento_cobertura_isolada", conteudoVazioGalpao())).toEqual({ ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO });
    expect(validarConteudoDoTipo("vento_galpao", conteudoVazio())).toEqual({ ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO });
  });

  it("recusa a forma errada com a frase do campo; a calha central não é cobertura isolada", () => {
    const c = conteudoVazio();
    const r = validarConteudoDoTipo("vento_cobertura_isolada", { ...c, geometria: { ...c.geometria, b: "30" } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.mensagem).toMatch(/largura b/);
    expect(validarConteudoDoTipo("vento_cobertura_isolada", { ...c, geometria: { ...c.geometria, cobertura: "calha_central" } }).ok).toBe(false);
    expect(validarConteudoDoTipo("vento_cobertura_isolada", { ...c, eixos: { anguloGraus: 15 } }).ok).toBe(false);
  });

  it("documento sem as abas gravadas abre com zero; ilegível vira null", () => {
    const c = conteudoVazio();
    const { abas: _abas, ...semAbas } = c.geometria;
    void _abas;
    expect(lerConteudo({ ...c, geometria: semAbas })?.geometria.abas).toEqual({ longitudinal: 0, transversal: 0 });
    expect(lerConteudo({ geometria: 1 })).toBeNull();
    expect(lerConteudo(null)).toBeNull();
  });
});
