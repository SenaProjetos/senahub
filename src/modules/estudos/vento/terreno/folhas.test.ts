import { describe, expect, it } from "vitest";
import { azimuteDaDirecao } from "@/modules/ferramentas/calc/vento/direcoes";
import {
  amostrasDaDirecao,
  caminhoDaFolha,
  folhaDoPonto,
  folhasValidas,
  folhaValida,
  pontoNaDirecao,
  urlDaFolha,
  utm,
} from "./folhas";

describe("utm (WGS 84, sem falso norte, como o índice do ANADEM)", () => {
  it("no meridiano central e no equador: (500000, 0)", () => {
    const [e, n] = utm(0, -75, 18);
    expect(e).toBeCloseTo(500000, 3);
    expect(n).toBeCloseTo(0, 3);
  });
  it("no equador a 3° do meridiano central: 833978,56 m e 166021,44 m (valores de referência)", () => {
    expect(utm(0, -72, 18)[0]).toBeCloseTo(833978.56, 1);
    expect(utm(0, -78, 18)[0]).toBeCloseTo(166021.44, 1);
  });
  it("hemisfério sul dá norte negativo", () => {
    expect(utm(-8.05, -34.9, 25)[1]).toBeLessThan(-880000);
  });
});

describe("folhaDoPonto (índice do ANADEM)", () => {
  // O brief dizia 25L pela faixa MGRS de 8°; as folhas do ANADEM cortam em norte UTM −900 km (≈ −8,13°), e a folha
  // 25L baixada termina em −8,13°: Recife fica na 25M.
  it("Recife → 25M", () => expect(folhaDoPonto(-8.05, -34.9)).toBe("25M"));
  it("Maceió → 25L", () => expect(folhaDoPonto(-9.65, -35.73)).toBe("25L"));
  it("São Paulo → 23K", () => expect(folhaDoPonto(-23.55, -46.63)).toBe("23K"));
  it("Porto Alegre → 22J", () => expect(folhaDoPonto(-30.03, -51.23)).toBe("22J"));
  it("entre −8° e −8,13° a folha é a M (a faixa MGRS diria L)", () => {
    expect(folhaDoPonto(-8.1, -35.5)).toBe("25M");
    expect(folhaDoPonto(-8.2, -35.5)).toBe("25L");
  });
  it("fora da cobertura (mar aberto) → null", () => {
    expect(folhaDoPonto(-8.05, -33)).toBeNull();
    expect(folhaDoPonto(40, 10)).toBeNull();
  });
  it("coordenada inválida é recusada", () => {
    expect(() => folhaDoPonto(-81, -50)).toThrow();
    expect(() => folhaDoPonto(Number.NaN, -50)).toThrow();
    expect(() => folhaDoPonto(-8, 181)).toThrow();
  });
});

describe("nome, endereço e caminho da folha", () => {
  it("URL do servidor da ANA e caminho no storage", () => {
    expect(urlDaFolha("25L")).toBe("https://metadados.snirh.gov.br/files/anadem_v1_tiles/anadem_v1_25L.tif");
    expect(caminhoDaFolha("25L")).toBe("terreno/anadem/anadem_v1_25L.tif");
  });
  it("só aceita folha do índice (52)", () => {
    expect(folhaValida("25L")).toBe(true);
    expect(folhaValida("24L")).toBe(true);
    expect(folhaValida("26L")).toBe(false);
    expect(folhaValida("61L")).toBe(false);
    expect(folhaValida("0L")).toBe(false);
    expect(folhaValida("25I")).toBe(false);
    expect(folhaValida("25l")).toBe(false);
    expect(folhaValida("../25L")).toBe(false);
    expect(() => urlDaFolha("../x")).toThrow();
    expect(() => caminhoDaFolha("25I")).toThrow();
  });
  it("lista de folhas: normaliza caixa e espaços, tira repetidas e recusa inválida", () => {
    expect(folhasValidas([" 25l", "24L", "25L"])).toEqual(["25L", "24L"]);
    expect(() => folhasValidas(["25L", "XX"])).toThrow(/XX/);
    expect(() => folhasValidas(["26L"])).toThrow();
  });
});

describe("pontoNaDirecao", () => {
  it("1 km ao norte no equador sobe ~0,009° de latitude", () => {
    const [lat, lon] = pontoNaDirecao(0, 0, 0, 1000);
    expect(lat).toBeCloseTo(1000 / 111195, 6);
    expect(lon).toBeCloseTo(0, 9);
  });
  it("leste e oeste mexem só na longitude (escala do cosseno da latitude)", () => {
    const [latL, lonL] = pontoNaDirecao(-8.05, -34.9, 90, 3000);
    const [, lonO] = pontoNaDirecao(-8.05, -34.9, 270, 3000);
    expect(latL).toBeCloseTo(-8.05, 4);
    expect(lonL - -34.9).toBeCloseTo(3000 / (111195 * Math.cos((8.05 * Math.PI) / 180)), 5);
    expect(lonO - -34.9).toBeCloseTo(-(lonL - -34.9), 6);
  });
  it("distância zero devolve o próprio ponto", () => {
    expect(pontoNaDirecao(-8.05, -34.9, 123, 0)).toEqual([-8.05, -34.9]);
  });
});

describe("direção → azimute do perfil (reaproveita calc/vento/direcoes, convenção do TQS)", () => {
  it("eixo U = +X, norte 0: dir 0 vem de oeste (270), dir 90 vem do sul (180)", () => {
    expect(azimuteDaDirecao(0, 0, 0)).toBe(270);
    expect(azimuteDaDirecao(90, 0, 0)).toBe(180);
  });
  it("norte 30: dir 0 → 240", () => {
    expect(azimuteDaDirecao(0, 0, 30)).toBe(240);
  });
});

describe("amostrasDaDirecao (sinal do barlavento)", () => {
  const LAT = -8.29;
  const LON = -35.03;
  const DIST = [-3000, -30, 0, 30, 990];
  /** Rumo (graus do norte, horário) do prédio até o ponto. */
  const rumo = (lat: number, lon: number) => {
    const f1 = (LAT * Math.PI) / 180;
    const f2 = (lat * Math.PI) / 180;
    const dl = ((lon - LON) * Math.PI) / 180;
    const y = Math.sin(dl) * Math.cos(f2);
    const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
    return (((Math.atan2(y, x) * 180) / Math.PI) % 360 + 360) % 360;
  };
  const difAngulo = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

  it("eixo U = +X, norte 0: dir 0 vem de oeste — barlavento a oeste, sotavento a leste", () => {
    const a = amostrasDaDirecao(LAT, LON, 0, 0, 0, DIST);
    expect(a.map(([x]) => x)).toEqual(DIST);
    const [[, la1, lo1], , [, la0, lo0], , [, la9, lo9]] = a;
    expect([la0, lo0]).toEqual([LAT, LON]);
    expect(lo1).toBeLessThan(LON);
    expect(lo9).toBeGreaterThan(LON);
    expect(la1).toBeCloseTo(LAT, 4);
    expect(la9).toBeCloseTo(LAT, 4);
  });

  it("dir 90 vem do sul — barlavento ao sul (lat menor), sotavento ao norte", () => {
    const [[, la1, lo1], , , , [, la9]] = amostrasDaDirecao(LAT, LON, 90, 0, 0, DIST);
    expect(la1).toBeLessThan(LAT);
    expect(la9).toBeGreaterThan(LAT);
    expect(lo1).toBeCloseTo(LON, 4);
  });

  it("norte 90 gira tudo: dir 0 passa a vir do sul, dir 180 do norte", () => {
    const [[, laS]] = amostrasDaDirecao(LAT, LON, 0, 0, 90, DIST);
    const [[, laN]] = amostrasDaDirecao(LAT, LON, 180, 0, 90, DIST);
    expect(laS).toBeLessThan(LAT);
    expect(laN).toBeGreaterThan(LAT);
  });

  it("em qualquer giro, x < 0 anda no azimute de onde o vento vem e x > 0 no oposto", () => {
    for (const [dir, eixo, norte] of [
      [0, 25, 40],
      [90, 25, 40],
      [180, -60, 200],
      [270, 10, 315],
    ] as const) {
      const az = azimuteDaDirecao(dir, eixo, norte);
      for (const [x, la, lo] of amostrasDaDirecao(LAT, LON, dir, eixo, norte, DIST)) {
        if (x === 0) continue;
        expect(difAngulo(rumo(la, lo), x < 0 ? az : az + 180)).toBeLessThan(0.1);
      }
    }
  });
});
