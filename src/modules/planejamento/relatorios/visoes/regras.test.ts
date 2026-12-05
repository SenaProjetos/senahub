import { describe, expect, it } from "vitest";
import { lerParametros } from "../parametros";
import { MOTIVO_NOME_VISAO, MOTIVO_VISAO_DE_OUTRA_PESSOA, motivoParaAlterarVisao, normalizarNomeVisao, motivoParaCriarVisao, OPERACOES_VISAO, parametrosParaQuemVe, VISOES_POR_PESSOA_MAX, visaoForaDoAlcance } from "./regras";

const dono = { id: "u1", contaPrincipal: false };
const outro = { id: "u2", contaPrincipal: false };
const principal = { id: "u3", contaPrincipal: true };
const pessoal = { donoId: "u1", compartilhada: false };
const compartilhada = { donoId: "u1", compartilhada: true };

describe("motivoParaAlterarVisao", () => {
  it("dono pode tudo", () => {
    for (const op of OPERACOES_VISAO) {
      expect(motivoParaAlterarVisao(pessoal, dono, op)).toBeNull();
      expect(motivoParaAlterarVisao(compartilhada, dono, op)).toBeNull();
    }
  });

  it("outra pessoa recebe a frase em toda operação", () => {
    for (const op of OPERACOES_VISAO) expect(motivoParaAlterarVisao(compartilhada, outro, op)).toBe(MOTIVO_VISAO_DE_OUTRA_PESSOA);
  });

  it("conta principal só exclui, e só a compartilhada", () => {
    expect(motivoParaAlterarVisao(compartilhada, principal, "excluir")).toBeNull();
    expect(motivoParaAlterarVisao(pessoal, principal, "excluir")).toBe(MOTIVO_VISAO_DE_OUTRA_PESSOA);
    expect(motivoParaAlterarVisao(compartilhada, principal, "renomear")).toBe(MOTIVO_VISAO_DE_OUTRA_PESSOA);
    expect(motivoParaAlterarVisao(compartilhada, principal, "atualizar")).toBe(MOTIVO_VISAO_DE_OUTRA_PESSOA);
    expect(motivoParaAlterarVisao(compartilhada, principal, "compartilhar")).toBe(MOTIVO_VISAO_DE_OUTRA_PESSOA);
  });
});

describe("normalizarNomeVisao", () => {
  it("apara os espaços", () => {
    expect(normalizarNomeVisao("  Estouros do mês  ")).toBe("Estouros do mês");
  });

  it("em branco é recusado", () => {
    expect(() => normalizarNomeVisao("   ")).toThrow(MOTIVO_NOME_VISAO);
  });

  it("acima de 80 caracteres é recusado", () => {
    expect(normalizarNomeVisao("a".repeat(80))).toHaveLength(80);
    expect(() => normalizarNomeVisao("a".repeat(81))).toThrow(MOTIVO_NOME_VISAO);
  });
});

describe("visaoForaDoAlcance", () => {
  const p = lerParametros({ de: "2031-10-01", ate: "2031-11-30" }, "2031-11-30");
  const todos = { projetos: "todos", pessoas: "todas", custo: true, datas: true } as const;
  const restrito = { projetos: "escopo", pessoas: "so_eu", custo: false, datas: true } as const;
  const visiveis = new Set(["p1"]);

  it("visão sem filtro especial vale para qualquer um", () => {
    expect(visaoForaDoAlcance(p, restrito, visiveis, "eu")).toBe(false);
  });

  it("pessoa que não é quem vê, sem ver as horas de todos", () => {
    const q = { ...p, filtros: { ...p.filtros, pessoa: ["outra"] } };
    expect(visaoForaDoAlcance(q, restrito, visiveis, "eu")).toBe(true);
    expect(visaoForaDoAlcance(q, todos, visiveis, "eu")).toBe(false);
    expect(visaoForaDoAlcance({ ...p, filtros: { ...p.filtros, pessoa: ["eu"] } }, restrito, visiveis, "eu")).toBe(false);
  });

  it("ordem por custo sem ver custo", () => {
    expect(visaoForaDoAlcance({ ...p, ordem: "custo" }, restrito, visiveis, "eu")).toBe(true);
  });

  it("projeto que quem vê não enxerga", () => {
    expect(visaoForaDoAlcance({ ...p, filtros: { ...p.filtros, projeto: ["p9"] } }, restrito, visiveis, "eu")).toBe(true);
    expect(visaoForaDoAlcance({ ...p, filtros: { ...p.filtros, projeto: ["p1"] } }, restrito, visiveis, "eu")).toBe(false);
  });
});

describe("parametrosParaQuemVe — o filtro de pessoa de outra pessoa não sai do servidor", () => {
  const p = lerParametros({ de: "2031-10-01", ate: "2031-11-30" }, "2031-11-30");
  const q = { ...p, filtros: { ...p.filtros, pessoa: ["eu", "outra"] } };
  const todos = { projetos: "todos", pessoas: "todas", custo: true, datas: true } as const;
  const restrito = { projetos: "escopo", pessoas: "so_eu", custo: false, datas: true } as const;

  it("quem só vê as próprias horas recebe só o próprio id, e o aviso", () => {
    const r = parametrosParaQuemVe(q, restrito, "eu");
    expect(r.parametros.filtros.pessoa).toEqual(["eu"]);
    expect(r.filtrosOcultos).toBe(true);
  });

  it("quem vê as horas de todos recebe a visão como foi gravada", () => {
    const r = parametrosParaQuemVe(q, todos, "eu");
    expect(r.parametros.filtros.pessoa).toEqual(["eu", "outra"]);
    expect(r.filtrosOcultos).toBe(false);
  });

  it("sem pessoa de outra pessoa, nada muda e não há aviso", () => {
    const r = parametrosParaQuemVe(p, restrito, "eu");
    expect(r.parametros).toEqual(p);
    expect(r.filtrosOcultos).toBe(false);
  });
});

describe("visaoForaDoAlcance — faixa de área que não existe mais", () => {
  const p = lerParametros({ de: "2031-10-01", ate: "2031-11-30" }, "2031-11-30");
  const todos = { projetos: "todos", pessoas: "todas", custo: true, datas: true } as const;
  const faixas = new Set(["0-150", "150-500"]);

  it("faixa gravada com limites antigos avisa; faixa em vigor não", () => {
    expect(visaoForaDoAlcance({ ...p, filtros: { ...p.filtros, faixaArea: ["150-600"] } }, todos, new Set(), "eu", faixas)).toBe(true);
    expect(visaoForaDoAlcance({ ...p, filtros: { ...p.filtros, faixaArea: ["150-500"] } }, todos, new Set(), "eu", faixas)).toBe(false);
  });
});

describe("motivoParaCriarVisao — teto de visões por pessoa", () => {
  it(`até ${VISOES_POR_PESSOA_MAX} cria; acima, recusa com a frase`, () => {
    expect(motivoParaCriarVisao(VISOES_POR_PESSOA_MAX - 1)).toBeNull();
    expect(motivoParaCriarVisao(VISOES_POR_PESSOA_MAX)).toMatch(/visões/);
  });
});
