import { describe, expect, it } from "vitest";
import { calcularEdificio } from "./calc/vento/edificio";
import { entradaFerramentaSchema } from "./calc/vento/entrada";
import { predioComEmbasamento, predioDeReferencia } from "./calc/vento/predio-de-teste";
import { blocoTqs, NOTA_COT_INI_TQS } from "./calc/vento/tqs";
import {
  campoDoCaminho,
  entradaDaTela,
  estadoDeEntradas,
  estadoInicialVento,
  faixaDaLinha,
  gerarPavimentos,
  idCampo,
  linhasCaDoEdificio,
  novaChave,
  num,
  pendenciasDoCaManual,
  pendenciasDoMotor,
  textosDaEnvoltoria,
  textoTqs,
  verificacoesDoEdificio,
} from "./vento-tela";

describe("vento-tela — estado e entrada", () => {
  it("o cálculo salvo volta igual depois de passar pela tela (edifício com Ca manual)", () => {
    const salvo = {
      modo: "edificio" as const,
      ...predioComEmbasamento({ caManual: { "1:90": { valor: 1.3, justificativa: "Túnel de vento" } } }),
    };
    const st = estadoDeEntradas(salvo);
    expect(st.modo).toBe("edificio");
    expect(st.faixas.map((f) => f.nome)).toEqual(["Embasamento", "Torre"]);
    expect(entradaDaTela(st)).toEqual(salvo);
  });

  it("o cálculo de pressão com força volta igual", () => {
    const salvo = {
      modo: "pressao",
      v0: 35,
      categoria: "II",
      classe: "A",
      grupoS3: "2",
      z: 12.5,
      s1: { tipo: "talude", dt: 20, thetaGraus: 10, distanciaAB: 60, distanciaDeB: 0 },
      forca: { l1: 10, l2: 20, h: 12, turbulencia: "alta", caManual: { valor: 1.2, justificativa: "x" } },
    };
    expect(entradaDaTela(estadoDeEntradas(salvo))).toEqual(salvo);
  });

  it("S1 de envoltória vindo do estudo abre na tela, fica só para leitura e volta igual; trocar o tipo larga as elevações", () => {
    const grande = { tipo: "talude", dt: 60, thetaGraus: 10, distanciaAB: 340, distanciaDeB: 150 };
    const degrau = { tipo: "morro", dt: 12, thetaGraus: 25, distanciaAB: 26, distanciaDeB: -3 };
    const envoltoria = { tipo: "envoltoria", feicoes: [grande, degrau] };
    const salvo = { modo: "edificio" as const, ...predioDeReferencia(), s1: { 0: envoltoria, 90: { tipo: "plano" }, 180: { tipo: "plano" }, 270: { tipo: "plano" } } };
    const st = estadoDeEntradas(salvo);
    expect(st.s1[0].tipo).toBe("envoltoria");
    expect(st.s1[0].feicoes).toEqual([grande, degrau]);
    expect(textosDaEnvoltoria(st.s1[0])).toEqual([
      "Talude: dt = 60 m; θ = 10°; A–B = 340 m; prédio a 150 m a sotavento de B",
      "Morro: dt = 12 m; θ = 25°; A–B = 26 m; prédio a 3 m a barlavento de B",
    ]);
    expect(entradaDaTela(st)).toEqual(salvo);
    expect(entradaFerramentaSchema.safeParse(entradaDaTela(st)).success).toBe(true);
    // Escolher outro tipo na tela: a entrada segue o tipo escolhido, sem as elevações.
    const trocado = { ...st, s1: { ...st.s1, 0: { ...st.s1[0], tipo: "plano" as const } } };
    expect((entradaDaTela(trocado) as { s1: Record<number, unknown> }).s1[0]).toEqual({ tipo: "plano" });
  });

  it("as chaves e os ids do estado inicial não dependem de quantas vezes ele foi montado (hidratação)", () => {
    const idsDe = (st: ReturnType<typeof estadoInicialVento>) => ({
      faixas: st.faixas.map((f) => [f.chave, idCampo.faixa(f.chave, "larguraU"), f.ate]),
      pavimentos: st.pavimentos.map((p) => [p.chave, idCampo.pavimento(p.chave, "cota")]),
      ca: Object.keys(st.caManual),
    });
    expect(idsDe(estadoInicialVento())).toEqual(idsDe(estadoInicialVento()));
    expect(estadoInicialVento().faixas[0].chave).toBe(0);
    const salvo = {
      modo: "edificio",
      ...predioComEmbasamento({ caManual: { "1:90": { valor: 1.3, justificativa: "Túnel de vento" } } }),
    };
    expect(idsDe(estadoDeEntradas(salvo))).toEqual(idsDe(estadoDeEntradas(salvo)));
    expect(gerarPavimentos(3, 3, 0)!.pavimentos.map((p) => p.chave)).toEqual(gerarPavimentos(3, 3, 0)!.pavimentos.map((p) => p.chave));
  });

  it("a chave de uma linha criada na tela nunca repete uma do estado inicial", () => {
    const st = estadoDeEntradas({ modo: "edificio", ...predioComEmbasamento() });
    const usadas = new Set([...st.faixas.map((f) => f.chave), ...st.pavimentos.map((p) => p.chave)]);
    expect(usadas.has(novaChave())).toBe(false);
  });

  it("campo vazio vira NaN e a validação diz o que falta", () => {
    const st = estadoInicialVento();
    const r = entradaFerramentaSchema.safeParse(entradaDaTela(st));
    expect(r.success).toBe(false);
    expect(r.error!.issues.some((i) => i.message.includes("V0"))).toBe(true);
    expect(num(" 1,5 ")).toBe(1.5);
    expect(num("")).toBeNaN();
  });

  it("a faixa de cima vai sempre até o último pavimento; a de baixo começa no primeiro acima do terreno", () => {
    const st = estadoDeEntradas({ modo: "edificio", ...predioComEmbasamento({ cotaTerreno: 3 }) });
    const e = entradaDaTela(st) as { faixas: { primeiro: number; ultimo: number }[] };
    expect(e.faixas.map((f) => [f.primeiro, f.ultimo])).toEqual([
      [1, 4],
      [5, 8],
    ]);
    st.faixas[1].ate = null;
    st.pavimentos.push({ chave: 999, nome: "P10", cota: "27" });
    expect((entradaDaTela(st) as { faixas: { ultimo: number }[] }).faixas[1].ultimo).toBe(9);
  });

  it("gera n pavimentos a cada pé-direito, com o topo um pé-direito acima do último", () => {
    const g = gerarPavimentos(10, 3, 0)!;
    expect(g.pavimentos.map((p) => p.cota)).toEqual(["0", "3", "6", "9", "12", "15", "18", "21", "24", "27"]);
    expect(g.pavimentos[0].nome).toBe("Térreo");
    expect(g.pavimentos[1].nome).toBe("Pavimento 1");
    expect(g.topo).toBe("30");
    expect(gerarPavimentos(2, 2.8, 0.15)!.topo).toBe("5,75");
    expect(gerarPavimentos(0, 3, 0)).toBeNull();
    expect(gerarPavimentos(3, 0, 0)).toBeNull();
  });
});

describe("vento-tela — Ca manual e pendências", () => {
  it("Ca manual sem justificativa não entra na conta e vira pendência no campo da justificativa", () => {
    const st = estadoDeEntradas({ modo: "edificio", ...predioDeReferencia() });
    const chave = `${st.faixas[0].chave}:0`;
    st.caManual[chave] = { valor: "1,4", justificativa: "  " };
    expect((entradaDaTela(st) as { caManual: object }).caManual).toEqual({});
    const p = pendenciasDoCaManual(st);
    expect(p).toHaveLength(1);
    expect(p[0].texto).toMatch(/justificativa/);
    expect(p[0].campo).toBe(idCampo.caManual(chave, "justificativa"));

    st.caManual[chave] = { valor: "abc", justificativa: "ok" };
    expect(pendenciasDoCaManual(st)[0].campo).toBe(idCampo.caManual(chave, "valor"));

    st.caManual[chave] = { valor: "1,4", justificativa: "Túnel de vento" };
    expect(pendenciasDoCaManual(st)).toEqual([]);
    expect((entradaDaTela(st) as { caManual: object }).caManual).toEqual({
      "0:0": { valor: 1.4, justificativa: "Túnel de vento" },
    });
  });

  it("Ca manual em branco não é pendência", () => {
    const st = estadoDeEntradas({ modo: "edificio", ...predioDeReferencia() });
    st.caManual[`${st.faixas[0].chave}:90`] = { valor: "", justificativa: "" };
    expect(pendenciasDoCaManual(st)).toEqual([]);
  });

  it("pendência de Ca do motor leva ao Ca manual da faixa certa", () => {
    // Torre larga e baixa: h/ℓ1 fora do ábaco.
    const e = predioDeReferencia({ faixas: [{ nome: "Torre", primeiro: 0, ultimo: 9, larguraU: 200, larguraV: 200 }] });
    const st = estadoDeEntradas({ modo: "edificio", ...e });
    const r = calcularEdificio(e);
    const p = pendenciasDoMotor(st, r.pendencias).filter((x) => x.campo?.includes("-ca-"));
    expect(p.length).toBeGreaterThan(0);
    expect(p[0].campo).toBe(idCampo.caManual(`${st.faixas[0].chave}:0`, "valor"));
  });

  it("caminho da validação vira o id do campo", () => {
    const st = estadoDeEntradas({ modo: "edificio", ...predioComEmbasamento() });
    expect(campoDoCaminho(st, ["pavimentos", 2, "cota"])).toBe(idCampo.pavimento(st.pavimentos[2].chave, "cota"));
    expect(campoDoCaminho(st, ["faixas", 1, "larguraU"])).toBe(idCampo.faixa(st.faixas[1].chave, "larguraU"));
    expect(campoDoCaminho(st, ["faixas", 0, "primeiro"])).toBe(idCampo.faixa(st.faixas[0].chave, "ate"));
    expect(campoDoCaminho(st, ["s1", 90, "thetaGraus"])).toBe(idCampo.s1(90, "theta"));
    expect(campoDoCaminho(st, ["v0"])).toBe(idCampo.geral("v0"));
  });
});

describe("vento-tela — resultado", () => {
  it("no pavimento de transição a linha mostra as duas faixas", () => {
    const e = predioComEmbasamento();
    expect(faixaDaLinha(e, 0)).toBe("Embasamento");
    expect(faixaDaLinha(e, 4)).toBe("Embasamento + Torre");
    expect(faixaDaLinha(e, 8)).toBe("Torre");
  });

  it("texto do TQS: campos e uma linha por ângulo, separados por tabulação", () => {
    const e = predioComEmbasamento();
    const b = blocoTqs(e, calcularEdificio(e));
    const t = textoTqs(b);
    expect(t).toContain("V0: 30 m/s");
    expect(t).toContain("Categoria: IV");
    expect(t).toContain("Ângulo\tC.A.\tDef Cot\tCot ini");
    const linhas = t.split("\n").filter((l) => /^\d+\t/.test(l));
    expect(linhas).toHaveLength(b.linhas.length);
    expect(linhas[0].startsWith("90\t")).toBe(true);
    expect(linhas.some((l) => l.includes("\tSim\t12"))).toBe(true);
    expect(t).toContain(NOTA_COT_INI_TQS);
  });

  it("verificações do prédio de referência: T1 e h atendem, vórtices conferidos nos dois eixos", () => {
    const e = predioDeReferencia();
    const v = verificacoesDoEdificio(e, calcularEdificio(e));
    expect(v[0].situacao).toBe("ok");
    expect(v[1].situacao).toBe("ok");
    expect(v.filter((x) => x.texto.startsWith("Vórtices"))).toHaveLength(2);
    // h/ℓ1 = 30/10 = 3 a 0°; 30/20 = 1,5 a 90°.
    expect(v.find((x) => x.texto.includes("0°/180°"))!.texto).toContain("3,00");
  });

  it("linhas do painel de Ca com a chave da tela", () => {
    const e = predioComEmbasamento();
    const st = estadoDeEntradas({ modo: "edificio", ...e });
    const linhas = linhasCaDoEdificio(st, calcularEdificio(e).ca);
    expect(linhas).toHaveLength(4);
    expect(linhas[0].chave).toBe(`${st.faixas[0].chave}:0`);
    expect(linhas[3].faixa).toBe("Torre");
  });
});

describe("vento-tela — categoria e classe sem padrão (como no estudo)", () => {
  it("o estado inicial nasce sem categoria nem classe", () => {
    const st = estadoInicialVento();
    expect(st.categoria).toBe("");
    expect(st.classe).toBe("");
  });

  it("edifício sem categoria: a validação pede a categoria no campo dela, com a frase do estudo", () => {
    const st = estadoDeEntradas({ modo: "edificio", ...predioDeReferencia() });
    const semCategoria = { ...st, categoria: "" as const };
    const r = entradaFerramentaSchema.safeParse(entradaDaTela(semCategoria));
    expect(r.success).toBe(false);
    const issue = r.error!.issues.find((i) => i.message === "Escolha a categoria de rugosidade.")!;
    expect(issue).toBeDefined();
    expect(campoDoCaminho(semCategoria, issue.path)).toBe(idCampo.geral("categoria"));
  });

  it("pressão sem categoria e sem classe: as duas viram pendência", () => {
    const st = { ...estadoInicialVento(), modo: "pressao" as const, v0: "35", z: "10" };
    const r = entradaFerramentaSchema.safeParse(entradaDaTela(st));
    expect(r.success).toBe(false);
    const mensagens = r.error!.issues.map((i) => i.message);
    expect(mensagens).toContain("Escolha a categoria de rugosidade.");
    expect(mensagens).toContain("Escolha a classe da edificação.");
  });

  it("cálculo salvo sem categoria abre sem categoria; com categoria, mantém a dele", () => {
    expect(estadoDeEntradas({ modo: "edificio" }).categoria).toBe("");
    expect(estadoDeEntradas({ modo: "edificio", ...predioDeReferencia({ categoria: "II" }) }).categoria).toBe("II");
    expect(estadoDeEntradas({ modo: "pressao", categoria: "III", classe: "C" }).classe).toBe("C");
  });
});
