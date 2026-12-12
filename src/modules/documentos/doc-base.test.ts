import { describe, expect, it } from "vitest";
import { ESTILO_PADRAO, docVazio, novoElemento, TIPOS_ELEMENTO } from "./doc-base";
import { docSchemaZ, elementoSchema, estiloSchema } from "./schema";

describe("doc-base sem Zod", () => {
  it("o estilo de um elemento novo é o padrão do estiloSchema", () => {
    expect(ESTILO_PADRAO).toEqual(estiloSchema.parse({}));
  });
  it("todo elemento novo e o documento vazio passam no schema sem mudar", () => {
    for (const tipo of TIPOS_ELEMENTO) {
      const el = novoElemento(tipo, 10, 20);
      expect(elementoSchema.parse(el)).toEqual(el);
    }
    const doc = docVazio();
    expect(docSchemaZ.parse(doc)).toEqual(doc);
  });
  it("cada elemento novo tem a própria cópia do estilo", () => {
    const a = novoElemento("label");
    a.estilo.bold = true;
    expect(novoElemento("label").estilo.bold).toBe(false);
    expect(ESTILO_PADRAO.bold).toBe(false);
  });
});
