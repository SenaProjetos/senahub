import { describe, expect, it } from "vitest";

import {
  geometriaAoMilimetro,
  MOTIVO_MESMO_MODELO,
  MOTIVO_MODELO_FORA_DO_PROJETO,
  motivoParaNaoLer,
  opcoesDeModelo,
  preSelecao,
  vigenteDaSerie,
  vigentesNaTela,
} from "./modelos-ifc";

const modelo = (uploadId: string, disciplinaNome: string, extra: Partial<{ tipo: "upload" | "documento"; enviadoEm: Date; oculto: boolean; nomeArquivo: string }> = {}) => ({
  tipo: extra.tipo ?? ("upload" as const),
  uploadId,
  nomeArquivo: extra.nomeArquivo ?? `${uploadId}.ifc`,
  disciplinaId: `d-${disciplinaNome}`,
  disciplinaNome,
  versao: 1,
  enviadoEm: extra.enviadoEm ?? new Date("2026-12-01T00:00:00Z"),
  oculto: extra.oculto ?? false,
});

describe("modelos IFC do estudo de vento", () => {
  const opcoes = opcoesDeModelo([
    modelo("e1", "Estrutural", { enviadoEm: new Date("2026-11-01T00:00:00Z") }),
    modelo("e2", "Estrutural", { enviadoEm: new Date("2026-12-01T00:00:00Z"), oculto: true }),
    modelo("a1", "Arquitetônico"),
    modelo("d:v1", "", { tipo: "documento" }),
  ]);

  it("só os IFCs de disciplina entram (o recebido do cliente não é Upload); oculto entra", () => {
    expect(opcoes.map((o) => o.uploadId)).toEqual(["e1", "e2", "a1"]);
  });

  it("pré-seleciona o mais recente de estrutura e o de arquitetura", () => {
    expect(preSelecao(opcoes)).toEqual({ estrutural: "e2", arquitetura: "a1" });
    expect(preSelecao([])).toEqual({ estrutural: null, arquitetura: null });
  });

  it("recusa id que não é modelo vigente do projeto, nos dois campos, e o mesmo arquivo nos dois", () => {
    expect(motivoParaNaoLer(opcoes, "e1", "a1")).toBeNull();
    expect(motivoParaNaoLer(opcoes, "e1", null)).toBeNull();
    expect(motivoParaNaoLer(opcoes, "outro", "a1")).toBe(MOTIVO_MODELO_FORA_DO_PROJETO);
    expect(motivoParaNaoLer(opcoes, "e1", "d:v1")).toBe(MOTIVO_MODELO_FORA_DO_PROJETO);
    expect(motivoParaNaoLer(opcoes, "e1", "e1")).toBe(MOTIVO_MESMO_MODELO);
  });

  it("vigente da série: mesma disciplina e nome (sem caixa); série que saiu → null", () => {
    expect(vigenteDaSerie(opcoes, { disciplinaId: "d-Estrutural", nomeArquivo: "E2.IFC" })).toBe("e2");
    expect(vigenteDaSerie(opcoes, { disciplinaId: "d-Estrutural", nomeArquivo: "sumiu.ifc" })).toBeNull();
    expect(vigenteDaSerie(opcoes, null)).toBeNull();
  });

  it("arredonda o instantâneo ao milímetro", () => {
    const g = geometriaAoMilimetro({
      uploadId: "e1",
      predios: [
        {
          globalId: "B",
          nome: "T",
          topo: 30.123456,
          pavimentos: [
            { globalId: "P", nome: "P1", cota: 2.99951, contorno: [[1.23456, -0.0004]], zMin: 0.0001, zMax: 3.0006, avisosCota: [], avisosContorno: [] },
          ],
        },
      ],
    });
    expect(g.predios[0].topo).toBe(30.123);
    expect(g.predios[0].pavimentos[0]).toMatchObject({ cota: 3, contorno: [[1.235, -0]], zMin: 0, zMax: 3.001 });
  });
});

describe("vigentesNaTela", () => {
  const opcoes = opcoesDeModelo([modelo("u-est-2", "Estrutural"), modelo("u-arq-1", "Arquitetura")]);

  it("upload lido que está na lista é o próprio vigente (leitura feita agora, sem recarregar a página)", () => {
    const doc = { estruturalUploadId: "u-est-2", arquiteturaUploadId: "u-arq-1" };
    expect(vigentesNaTela(doc, opcoes, { estrutural: null, arquitetura: null })).toEqual({ estrutural: "u-est-2", arquitetura: "u-arq-1" });
  });

  it("upload lido fora da lista: vale o vigente que o servidor achou para a série dele", () => {
    const doc = { estruturalUploadId: "u-est-1", arquiteturaUploadId: null };
    expect(vigentesNaTela(doc, opcoes, { estrutural: "u-est-2", arquitetura: null })).toEqual({ estrutural: "u-est-2", arquitetura: null });
  });
});
