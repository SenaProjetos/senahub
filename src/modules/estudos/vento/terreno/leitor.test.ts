import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeArrayBuffer } from "geotiff";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cotasNaFolha, RAIO_CELULA_DO_PREDIO } from "./leitor";
import { AVISO_MAR, DISTANCIAS_PERFIL, montarPerfil, montarPerfilDoTerreno, SEM_DADO } from "./perfil";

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

/**
 * Folha com mar: a mesma grade, mas as colunas 5 a 9 sem dado (−9999), como o ANADEM marca o mar. A célula de terra
 * mais a leste de cada linha é a coluna 4 (cota 4 + 10·r).
 */
describe("prédio junto ao mar (Ruling 26b)", () => {
  let arquivoMar = "";
  beforeAll(() => {
    const valores = new Float32Array(100);
    for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) valores[r * 10 + c] = c >= 5 ? SEM_DADO : c + 10 * r;
    const buffer = writeArrayBuffer(valores, {
      width: 10,
      height: 10,
      ModelPixelScale: [RES, RES, 0],
      ModelTiepoint: [0, 0, 0, OX, OY, 0],
      GTModelTypeGeoKey: 2,
      GTRasterTypeGeoKey: 1,
      GeographicTypeGeoKey: 4326,
    });
    arquivoMar = join(pasta, "folha-mar.tif");
    writeFileSync(arquivoMar, Buffer.from(buffer));
  });

  it("sem raio, o ponto que interpola com o mar dá NaN (as outras amostras seguem a Ruling 24)", async () => {
    const [lat, lon] = centro(4, 3);
    const cotas = await cotasNaFolha(arquivoMar, [[lat, lon + RES / 2], centro(5, 3)]);
    expect(cotas.every(Number.isNaN)).toBe(true);
  });

  it("com raio de 2 células, o prédio fica com a célula com dado mais próxima", async () => {
    const [lat, lon] = centro(4, 3);
    const cotas = await cotasNaFolha(
      arquivoMar,
      [[lat, lon + RES / 2], centro(5, 3), centro(6, 3), centro(7, 3), centro(2, 2)],
      [RAIO_CELULA_DO_PREDIO, RAIO_CELULA_DO_PREDIO, RAIO_CELULA_DO_PREDIO, RAIO_CELULA_DO_PREDIO, RAIO_CELULA_DO_PREDIO],
    );
    expect(cotas[0]).toBeCloseTo(34, 4); // meia célula do mar: a terra vizinha
    expect(cotas[1]).toBeCloseTo(34, 4); // uma célula no mar
    expect(cotas[2]).toBeCloseTo(34, 4); // duas células no mar
    expect(Number.isNaN(cotas[3])).toBe(true); // três células: aí sim sem dado
    expect(cotas[4]).toBeCloseTo(22, 4); // em terra, a interpolação de sempre
  });

  it("o perfil do prédio na beira sai (mar a sotavento vira 0 com aviso); três células no mar → ok: false", async () => {
    const [predio] = await cotasNaFolha(arquivoMar, [centro(5, 3)], [RAIO_CELULA_DO_PREDIO]);
    const cotas = DISTANCIAS_PERFIL.map((x) => (x < 0 ? 34 : x === 0 ? predio : SEM_DADO));
    expect(montarPerfilDoTerreno(cotas)).toMatchObject({ ok: true, aviso: AVISO_MAR });

    const [longe] = await cotasNaFolha(arquivoMar, [centro(7, 3)], [RAIO_CELULA_DO_PREDIO]);
    const cotasLonge = DISTANCIAS_PERFIL.map((x) => (x < 0 ? 34 : x === 0 ? longe : SEM_DADO));
    expect(montarPerfilDoTerreno(cotasLonge)).toEqual({ ok: false });
  });
});
