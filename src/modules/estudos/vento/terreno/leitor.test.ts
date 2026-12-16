import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeArrayBuffer } from "geotiff";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cotasNaFolha } from "./leitor";
import { DISTANCIAS_PERFIL, montarPerfil, SEM_DADO } from "./perfil";

/**
 * Folha sintética 10 × 10 em lat/lon (EPSG:4326, pixel-is-area): canto em (−8, −35), célula de 0,001°. Cota da célula
 * (coluna c, linha r) = c + 10·r; a célula (5, 5) não tem dado.
 */
const RES = 0.001;
const OX = -35;
const OY = -8;
let pasta = "";
let arquivo = "";

/** Centro da célula (c, r) como [lat, lon]. */
const centro = (c: number, r: number): [number, number] => [OY - (r + 0.5) * RES, OX + (c + 0.5) * RES];

beforeAll(() => {
  const valores = new Float32Array(100);
  for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) valores[r * 10 + c] = c + 10 * r;
  valores[5 * 10 + 5] = SEM_DADO;
  const buffer = writeArrayBuffer(valores, {
    width: 10,
    height: 10,
    ModelPixelScale: [RES, RES, 0],
    ModelTiepoint: [0, 0, 0, OX, OY, 0],
    // Sem estas chaves o gravador do geotiff assume o globo inteiro e troca o ponto de amarração.
    GTModelTypeGeoKey: 2,
    GTRasterTypeGeoKey: 1,
    GeographicTypeGeoKey: 4326,
  });
  pasta = mkdtempSync(join(tmpdir(), "anadem-"));
  arquivo = join(pasta, "folha.tif");
  writeFileSync(arquivo, Buffer.from(buffer));
});

afterAll(() => rmSync(pasta, { recursive: true, force: true }));

describe("cotasNaFolha (GeoTIFF local, janela)", () => {
  it("no centro da célula lê a cota dela; entre centros, interpola", async () => {
    const [lat, lon] = centro(2, 3);
    const [a, b, c] = await cotasNaFolha(arquivo, [centro(2, 3), [lat, lon + RES / 2], [lat - RES / 2, lon]]);
    expect(a).toBeCloseTo(32, 4);
    expect(b).toBeCloseTo(32.5, 4);
    expect(c).toBeCloseTo(37, 4);
  });

  it("vizinha sem dado (−9999) ou ponto fora da folha → NaN, e o perfil vira ok: false", async () => {
    const cotas = await cotasNaFolha(arquivo, [centro(5, 5), centro(4, 4), [OY + 1, OX], centro(0, 0)]);
    expect(Number.isNaN(cotas[0])).toBe(true);
    expect(Number.isNaN(cotas[1])).toBe(false);
    expect(Number.isNaN(cotas[2])).toBe(true);
    expect(cotas[3]).toBeCloseTo(0, 4);

    const perfil = DISTANCIAS_PERFIL.map(() => 10);
    perfil[0] = cotas[0];
    expect(montarPerfil(perfil)).toEqual({ ok: false });
  });

  it("nenhum ponto → nada para ler", async () => {
    expect(await cotasNaFolha(arquivo, [])).toEqual([]);
  });
});
