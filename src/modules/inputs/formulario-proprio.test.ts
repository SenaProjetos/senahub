import { describe, expect, it } from "vitest";
import type { SecaoBriefing } from "./briefing-schema";
import { camposDescartadosNoEnvio, mesclarRespostasVisiveis } from "./briefing-schema";
import { lerFormularioProprio, prepararFormularioProprio } from "./formulario-proprio";
import { impressaoDoFormulario } from "./formulario-impressao";

const base: SecaoBriefing[] = [
  {
    id: "eletrico",
    titulo: "Projeto Elétrico",
    disciplinas: ["eletric"],
    campos: [
      { chave: "concessionaria", label: "Concessionária", tipo: "text", obrigatorio: false },
      { chave: "gerador", label: "Gerador?", tipo: "radio", obrigatorio: false, opcoes: ["Sim", "Não"] },
    ],
  },
];

const comPergunta = (campo: SecaoBriefing["campos"][number]): SecaoBriefing[] => [{ ...base[0], campos: [...base[0].campos, campo] }];

describe("lerFormularioProprio", () => {
  it("nulo ou ilegível = o projeto segue o modelo", () => {
    expect(lerFormularioProprio(null)).toBeNull();
    expect(lerFormularioProprio(undefined)).toBeNull();
    expect(lerFormularioProprio({ qualquer: 1 })).toBeNull();
  });

  it("esquema válido volta como seções", () => {
    expect(lerFormularioProprio(base)?.[0].campos.map((c) => c.chave)).toEqual(["concessionaria", "gerador"]);
  });
});

describe("prepararFormularioProprio", () => {
  const respostas = { concessionaria: "CEMIG", gerador: "Sim" };

  it("aceita pergunta nova dentro da seção e não toca nas respostas", () => {
    const esquema = comPergunta({ chave: "cnova", label: "Tem piscina aquecida?", tipo: "textarea", obrigatorio: false });
    const r = prepararFormularioProprio({ atual: base, esquema, renomeios: [], respostas });
    expect(r.ok && r.esquema[0].campos).toHaveLength(3);
    expect(r.ok && r.respostas).toEqual(respostas);
  });

  it("apagar pergunta guarda a resposta já dada", () => {
    const esquema = [{ ...base[0], campos: [base[0].campos[0]] }];
    const r = prepararFormularioProprio({ atual: base, esquema, renomeios: [], respostas });
    expect(r.ok && r.respostas.gerador).toBe("Sim");
  });

  it("recusa formulário inválido com a frase do validador", () => {
    const esquema = comPergunta({ chave: "cnova", label: "", tipo: "text", obrigatorio: false });
    expect(prepararFormularioProprio({ atual: base, esquema, renomeios: [], respostas })).toEqual({ ok: false, erro: "Escreva a pergunta." });
  });

  it("recusa troca de pergunta existente para tipo que muda a forma da resposta", () => {
    const esquema: SecaoBriefing[] = [{ ...base[0], campos: [base[0].campos[0], { ...base[0].campos[1], tipo: "checkbox" }] }];
    const r = prepararFormularioProprio({ atual: base, esquema, renomeios: [], respostas });
    expect(r.ok).toBe(false);
  });

  it("opção renomeada leva a resposta junto", () => {
    const esquema: SecaoBriefing[] = [{ ...base[0], campos: [base[0].campos[0], { ...base[0].campos[1], opcoes: ["Sim, diesel", "Não"] }] }];
    const r = prepararFormularioProprio({ atual: base, esquema, renomeios: [{ chave: "gerador", de: "Sim", para: "Sim, diesel" }], respostas });
    expect(r.ok && r.respostas.gerador).toBe("Sim, diesel");
    expect(r.ok && r.migradas).toBe(1);
  });

  it("recusa renomeio que não confere com o formulário salvo", () => {
    const r = prepararFormularioProprio({ atual: base, esquema: base, renomeios: [{ chave: "gerador", de: "Sim", para: "Não" }], respostas });
    expect(r.ok).toBe(false);
  });
});

describe("impressaoDoFormulario", () => {
  it("igual para o mesmo formulário e diferente quando uma pergunta muda", () => {
    expect(impressaoDoFormulario(base)).toBe(impressaoDoFormulario(structuredClone(base)));
    expect(impressaoDoFormulario(comPergunta({ chave: "cx", label: "Nova", tipo: "text", obrigatorio: false }))).not.toBe(impressaoDoFormulario(base));
  });
});

describe("opção que saiu do formulário", () => {
  const caixas: SecaoBriefing[] = [
    { id: "s", titulo: "S", campos: [{ chave: "q", label: "Quais?", tipo: "checkbox", obrigatorio: false, opcoes: ["A", "B"] }] },
  ];

  it("não trava a pergunta: a marcação nova grava e a antiga sem opção sai", () => {
    expect(mesclarRespostasVisiveis({ q: ["Velha"] }, { q: ["Velha", "A"] }, caixas)).toEqual({ q: ["A"] });
    expect(camposDescartadosNoEnvio({ q: ["Velha"] }, { q: ["Velha", "A"] }, caixas, caixas)).toEqual([]);
  });

  it("valor inventado, que nunca foi gravado, continua recusado", () => {
    expect(mesclarRespostasVisiveis({ q: ["A"] }, { q: ["A", "Inventada"] }, caixas)).toEqual({ q: ["A"] });
    expect(camposDescartadosNoEnvio({ q: ["A"] }, { q: ["B", "Inventada"] }, caixas, caixas)).toEqual(["Quais?"]);
  });
});
