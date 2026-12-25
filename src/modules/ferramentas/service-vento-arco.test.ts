import { describe, expect, it } from "vitest";
import { ARCO_ABERTO_DE_TESTE, ARCO_DE_TESTE } from "./calc/vento/estruturas/arco/arco-de-teste";
import { calcularArco } from "./calc/vento/estruturas/arco/calcular";
import type { EntradaArco } from "./calc/vento/estruturas/arco/entrada";
import { assinaturaDasLeituras, PENDENCIA_LEITURAS } from "./calc/vento/estruturas/leituras";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "./calc/vento/pendencias";
import { MemoriaBloqueadaError } from "./export-util";
import { calcular, montarMemoria } from "./service";

const KEY = "vento-arco-nbr6123-2023";
const salvo = (e: object) => JSON.parse(JSON.stringify(e)) as Record<string, unknown>;
const aprovado = (e: EntradaArco) =>
  salvo({
    ...e,
    aprovacaoLeituras: {
      assinatura: assinaturaDasLeituras(calcularArco(e).leituras),
      por: "Fulano de Tal",
      em: "2026-12-25T14:30:00.000Z",
      justificativa: "Leituras conferidas com o memorial vento2 e a Fig. 7.",
    },
  });

describe("vento em cobertura em arco na calculadora avulsa (service)", () => {
  it("calcular no vento2 fechado: condição, q e o número de casos; avisos como alertas", () => {
    const r = calcular(KEY, salvo(ARCO_DE_TESTE));
    const motor = calcularArco(ARCO_DE_TESTE);
    expect(r.campos["Condição"]).toBe("Fechada (com paredes)");
    expect(r.campos["Casos de carga"]).toBe(motor.casos.length);
    expect(r.campos["q estrutura (kN/m²)"]).toMatch(/^\d+,\d{3}/);
    expect(r.alertas).toEqual([...motor.pendencias.map((p) => p.mensagem), ...motor.avisos]);
  });

  it("entrada fora da forma é recusada pelo esquema", () => {
    expect(() => calcular(KEY, { ...salvo(ARCO_DE_TESTE), f: 20 })).toThrow("A flecha f não pode passar de b/2");
  });

  it("memória sem a aprovação das leituras: recusa com a pendência delas", () => {
    let erro: unknown;
    try {
      montarMemoria(KEY, salvo(ARCO_ABERTO_DE_TESTE), { titulo: "Arco" });
    } catch (e) {
      erro = e;
    }
    expect(erro).toBeInstanceOf(MemoriaBloqueadaError);
    expect((erro as Error).message).toBe(`${MOTIVO_EXPORTAR_COM_PENDENCIAS} ${PENDENCIA_LEITURAS}`);
  });

  it("memória aprovada: em validação, com o aprovador na seção das leituras", () => {
    const doc = montarMemoria(KEY, aprovado(ARCO_ABERTO_DE_TESTE), { titulo: "Arco" });
    expect(doc.subtitulo).toMatch(/^Vento em cobertura em arco — EM VALIDAÇÃO/);
    const textos = doc.secoes.flatMap((s) => [...(s.paragrafos ?? []), ...(s.notas ?? [])]).join("\n");
    expect(textos).toContain("Ciente e aprovado pelo responsável técnico: Fulano de Tal");
  });
});
