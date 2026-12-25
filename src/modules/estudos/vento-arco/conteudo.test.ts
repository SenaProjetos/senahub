import { describe, expect, it } from "vitest";

import { getFerramenta, situacaoValidacao } from "@/modules/ferramentas/registry";

import { abasDoNovoEstudo, ABA_DO_TIPO, ASSUNTO_VENTO } from "../abas-novo-estudo";
import { FERRAMENTA_POR_TIPO, situacaoDoMotor, TIPOS_DE_ESTUDO, TIPOS_VENTO, tipoVento } from "../acesso";
import { conteudoVazioDoTipo, MOTIVO_CONTEUDO_DE_OUTRO_TIPO, TIPO_ESTUDO_DESCRICAO, TIPO_ESTUDO_ROTULO, tipoDaLinha, validarConteudoDoTipo } from "../tipos";
import { conteudoVazio as conteudoVazioVento } from "../vento/conteudo";
import { conteudoVazio as conteudoVazioGalpao } from "../vento-galpao/conteudo";
import { conteudoVazio as conteudoVazioCobertura } from "../vento-cobertura-isolada/conteudo";
import { conteudoSchema, conteudoVazio, lerConteudo, TIPO_ESTUDO_VENTO_ARCO } from "./conteudo";

describe("documento do estudo de vento em cobertura em arco", () => {
  it("o tipo é a chave persistida vento_arco e entra na lista dos tipos e na família vento", () => {
    expect(TIPO_ESTUDO_VENTO_ARCO).toBe("vento_arco");
    expect(TIPOS_DE_ESTUDO).toContain("vento_arco");
    expect(TIPOS_VENTO).toContain("vento_arco");
    expect(tipoVento("vento_arco")).toBe(true);
    expect(tipoDaLinha("vento_arco")).toBe("vento_arco");
    expect(TIPO_ESTUDO_ROTULO.vento_arco).toBe("Vento — cobertura em arco");
    expect(TIPO_ESTUDO_DESCRICAO.vento_arco).toMatch(/^Coeficientes por parte, .*cobertura em arco .*, com a localização e o terreno do projeto\.$/);
  });

  it("a validação do motor é a da calculadora do arco no registro", () => {
    expect(FERRAMENTA_POR_TIPO.vento_arco).toBe("vento-arco-nbr6123-2023");
    const meta = getFerramenta("vento-arco-nbr6123-2023");
    expect(meta).toBeDefined();
    expect(situacaoDoMotor("vento_arco")).toBe(situacaoValidacao(meta!));
  });

  it("o \"Novo estudo\" põe \"Cobertura em arco\" no grupo Vento da aba Estrutural", () => {
    expect(ABA_DO_TIPO.vento_arco).toEqual({ aba: "Estrutural", assunto: ASSUNTO_VENTO, rotuloNoGrupo: "Cobertura em arco" });
    const r = abasDoNovoEstudo([...TIPOS_DE_ESTUDO], []);
    const estrutural = r.abas.find((a) => a.nome === "Estrutural");
    expect(estrutural?.grupos).toEqual([{ assunto: ASSUNTO_VENTO, tipos: ["vento", "vento_galpao", "vento_cobertura_isolada", "vento_arco"] }]);
    expect(abasDoNovoEstudo(["vento_arco"], ["ELE"], "vento_arco").abaInicial).toBe("Estrutural");
  });

  it("o vazio passa no esquema: fechado, sem categoria nem classe, geometria em branco, quatro faces, Tab. 25 e as partes comuns", () => {
    const c = conteudoVazio();
    expect(conteudoSchema.safeParse(c).success).toBe(true);
    expect(c.condicao).toBe("fechado");
    expect(c.categoria).toBeNull();
    expect(c.classe).toBeNull();
    expect(c.geometria).toEqual({
      a: null,
      b: null,
      h: null,
      f: null,
      espacamentoPorticos: null,
      tercasCobertura: null,
      tercasFechamento: null,
      abas: { longitudinal: 0, transversal: 0 },
    });
    expect(c.cpi).toEqual({ tipo: "quatro_faces" });
    expect(c.ct).toBe(0.01);
    expect(c.casoParaBaixo).toEqual({ tipo: "tab25" });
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
    expect(conteudoVazioDoTipo("vento_arco")).toEqual(c);
  });

  it("documento sem casoParaBaixo (ou sem abas) abre com a Tab. 25 (e sem abas); ilegível vira null", () => {
    const { casoParaBaixo: _c, ...semCaso } = conteudoVazio();
    void _c;
    expect(lerConteudo(semCaso)?.casoParaBaixo).toEqual({ tipo: "tab25" });
    const c = conteudoVazio();
    const { abas: _abas, ...semAbas } = c.geometria;
    void _abas;
    expect(lerConteudo({ ...c, geometria: semAbas })?.geometria.abas).toEqual({ longitudinal: 0, transversal: 0 });
    expect(lerConteudo({ geometria: 1 })).toBeNull();
    expect(lerConteudo(null)).toBeNull();
  });

  it("guarda o caso para baixo informado em branco no meio do preenchimento", () => {
    const c = { ...conteudoVazio(), condicao: "aberto", casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: null } };
    expect(lerConteudo(c)?.casoParaBaixo).toEqual({ tipo: "informado", partes1a3: 0.5, partes4a6: null });
  });

  it("o documento de um tipo não serve no outro", () => {
    expect(validarConteudoDoTipo("vento_arco", conteudoVazio()).ok).toBe(true);
    expect(validarConteudoDoTipo("vento_arco", conteudoVazioVento())).toEqual({ ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO });
    expect(validarConteudoDoTipo("vento_arco", conteudoVazioGalpao())).toEqual({ ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO });
    expect(validarConteudoDoTipo("vento_arco", conteudoVazioCobertura())).toEqual({ ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO });
    expect(validarConteudoDoTipo("vento_galpao", conteudoVazio())).toEqual({ ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO });
    expect(validarConteudoDoTipo("vento_cobertura_isolada", conteudoVazio())).toEqual({ ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO });
  });

  it("recusa a forma errada com a frase do campo", () => {
    const c = conteudoVazio();
    const r = validarConteudoDoTipo("vento_arco", { ...c, geometria: { ...c.geometria, f: "3" } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.mensagem).toMatch(/flecha f/);
    expect(validarConteudoDoTipo("vento_arco", { ...c, condicao: "parcial" }).ok).toBe(false);
    expect(validarConteudoDoTipo("vento_arco", { ...c, eixos: { anguloGraus: 15 } }).ok).toBe(false);
    expect(validarConteudoDoTipo("vento_arco", { ...c, casoParaBaixo: { tipo: "outro" } }).ok).toBe(false);
  });
});
