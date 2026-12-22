import { describe, expect, it } from "vitest";

import { cepDaBusca, consultaDoCep, criarFila, normalizarBusca, paraResultados, urlNominatim } from "./regras";

describe("normalizarBusca", () => {
  it("apara, junta espaços e recusa texto curto", () => {
    expect(normalizarBusca("  Rua   da Aurora,  100 ")).toBe("Rua da Aurora, 100");
    expect(normalizarBusca(" ab ")).toBeNull();
    expect(normalizarBusca("")).toBeNull();
  });
  it("corta em 200 caracteres", () => {
    expect(normalizarBusca("a".repeat(300))?.length).toBe(200);
  });
});

describe("cepDaBusca", () => {
  it("reconhece CEP sozinho, com ou sem traço e ponto", () => {
    expect(cepDaBusca("53610-000")).toBe("53610000");
    expect(cepDaBusca("53.610-000")).toBe("53610000");
    expect(cepDaBusca("53610000")).toBe("53610000");
  });
  it("texto com CEP no meio não é CEP sozinho", () => {
    expect(cepDaBusca("Rua X, 53610-000")).toBeNull();
    expect(cepDaBusca("1234567")).toBeNull();
  });
});

describe("consultaDoCep", () => {
  it("usa rua, cidade e UF", () => {
    expect(consultaDoCep({ cep: "53610000", logradouro: "Rua A", bairro: "Centro", cidade: "Igarassu", uf: "PE" })).toBe(
      "Rua A, Igarassu - PE",
    );
  });
  it("CEP geral da cidade (sem rua) busca a cidade", () => {
    expect(consultaDoCep({ cep: "53610000", logradouro: "", bairro: "", cidade: "Igarassu", uf: "PE" })).toBe("Igarassu - PE");
  });
});

describe("urlNominatim", () => {
  it("monta a busca no Brasil, em pt-BR, até 5 resultados", () => {
    const u = new URL(urlNominatim("Rua da Aurora, Recife"));
    expect(u.origin + u.pathname).toBe("https://nominatim.openstreetmap.org/search");
    expect(u.searchParams.get("q")).toBe("Rua da Aurora, Recife");
    expect(u.searchParams.get("format")).toBe("jsonv2");
    expect(u.searchParams.get("countrycodes")).toBe("br");
    expect(u.searchParams.get("limit")).toBe("5");
    expect(u.searchParams.get("accept-language")).toBe("pt-BR");
    expect(u.searchParams.get("addressdetails")).toBe("1");
  });
});

describe("paraResultados", () => {
  const base = { lat: "-7.8184", lon: "-34.9025", display_name: "Rua A, 10, Igarassu, PE, Brasil" };
  it("converte coordenadas e arredonda em 6 casas", () => {
    const [r] = paraResultados([{ ...base, lat: "-7.81846219", lon: "-34.90253777", addresstype: "road", address: {} }]);
    expect(r).toEqual({ rotulo: base.display_name, latitude: -7.818462, longitude: -34.902538, precisao: "rua" });
  });
  it("classifica a precisão", () => {
    const p = (o: object) => paraResultados([{ ...base, ...o }])[0]?.precisao;
    expect(p({ addresstype: "building", address: { house_number: "10" } })).toBe("numero");
    expect(p({ addresstype: "place", type: "house", address: { house_number: "10" } })).toBe("numero");
    expect(p({ addresstype: "building", address: {} })).toBe("rua");
    expect(p({ addresstype: "road" })).toBe("rua");
    expect(p({ addresstype: "suburb" })).toBe("bairro");
    expect(p({ addresstype: "neighbourhood" })).toBe("bairro");
    expect(p({ addresstype: "city" })).toBe("cidade");
    expect(p({ addresstype: "town" })).toBe("cidade");
    expect(p({ addresstype: "municipality" })).toBe("cidade");
    expect(p({ addresstype: "state" })).toBe("aproximada");
  });
  it("lê a precisão pelo place_rank do Nominatim (rua vem com addresstype do tipo da via)", () => {
    const p = (o: object) => paraResultados([{ ...base, ...o }])[0]?.precisao;
    expect(p({ place_rank: 30, addresstype: "building", address: { house_number: "10" } })).toBe("numero");
    expect(p({ place_rank: 30, addresstype: "amenity", address: {} })).toBe("rua");
    expect(p({ place_rank: 26, category: "highway", addresstype: "primary" })).toBe("rua");
    expect(p({ place_rank: 26, category: "highway", addresstype: "residential" })).toBe("rua");
    expect(p({ place_rank: 20, addresstype: "suburb" })).toBe("bairro");
    expect(p({ place_rank: 16, addresstype: "city" })).toBe("cidade");
    expect(p({ place_rank: 8, addresstype: "state" })).toBe("aproximada");
  });
  it("descarta item sem coordenada válida e entrada que não é lista", () => {
    expect(paraResultados([{ ...base, lat: "x" }, { lon: "1" }, null])).toEqual([]);
    expect(paraResultados({ error: "x" })).toEqual([]);
    expect(paraResultados([{ ...base, lat: "95" }])).toEqual([]);
  });
  it("tira repetidos no mesmo ponto e limita a 5", () => {
    const muitos = Array.from({ length: 8 }, (_, i) => ({ ...base, display_name: `Rua ${i}`, lat: String(-7 - i / 100), addresstype: "road" }));
    expect(paraResultados([...muitos, muitos[0]])).toHaveLength(5);
    expect(paraResultados([base, base])).toHaveLength(1);
    // A mesma rua partida em trechos no OpenStreetMap: um item só (o primeiro, o mais relevante).
    expect(paraResultados([base, { ...base, lat: "-7.9" }])).toEqual([expect.objectContaining({ latitude: -7.8184 })]);
  });
});

describe("criarFila", () => {
  it("espaça as chamadas pelo intervalo e devolve cada resultado", async () => {
    let agora = 0;
    const esperas: number[] = [];
    const fila = criarFila(1000, {
      agora: () => agora,
      esperar: async (ms) => {
        esperas.push(ms);
        agora += ms;
      },
    });
    const inicios: number[] = [];
    const tarefa = (v: number) => async () => {
      inicios.push(agora);
      agora += 100;
      return v;
    };
    const r = await Promise.all([fila(tarefa(1)), fila(tarefa(2)), fila(tarefa(3))]);
    expect(r).toEqual([1, 2, 3]);
    expect(inicios).toEqual([0, 1000, 2000]);
  });
  it("conta as tarefas pendentes (na fila ou rodando)", async () => {
    let agora = 0;
    let soltar = () => {};
    const fila = criarFila(1000, { agora: () => agora, esperar: async (ms) => void (agora += ms) });
    expect(fila.pendentes()).toBe(0);
    const a = fila(() => new Promise<number>((r) => (soltar = () => r(1))));
    const b = fila(async () => 2);
    expect(fila.pendentes()).toBe(2);
    await Promise.resolve();
    soltar();
    await Promise.all([a, b]);
    expect(fila.pendentes()).toBe(0);
  });
  it("uma tarefa que falha não trava a fila", async () => {
    let agora = 0;
    const fila = criarFila(1000, { agora: () => agora, esperar: async (ms) => void (agora += ms) });
    await expect(fila(async () => Promise.reject(new Error("x")))).rejects.toThrow("x");
    await expect(fila(async () => 7)).resolves.toBe(7);
  });
});
