/**
 * Folhas do ANADEM (modelo digital de terreno da ANA/UFRGS, spec §5.8), em GeoTIFF no servidor da ANA. O servidor baixa
 * a folha INTEIRA (nunca por faixa de bytes: os bytes pedidos revelariam o local do projeto) e lê do disco. Aqui só o que
 * é puro: a folha de um ponto, endereço, caminho no storage e o ponto a uma distância num azimute. A direção do vento →
 * azimute é `azimuteDaDirecao` (`calc/vento/direcoes.ts`).
 *
 * As folhas têm nome MGRS (zona + faixa), mas NÃO são as faixas de 8° de latitude: cada uma é um retângulo em UTM da
 * própria zona (WGS 84, sem falso norte — norte negativo no hemisfério sul), com as bordas em nortes redondos
 * (−900 km ≈ −8,13°, −1800 km ≈ −16,26°…), e o raster é a caixa em latitude e longitude desse retângulo. Recife
 * (−8,05°) fica na 25M, não na 25L. A tabela abaixo é o índice oficial (`anadem_mgrs.zip` da UFRGS/HGE, 52 folhas).
 */

import { azimuteDaDirecao } from "@/modules/ferramentas/calc/vento/direcoes";
import type { Direcao } from "@/modules/ferramentas/calc/vento/tipos";

/** Fila do pg-boss que baixa uma folha sob demanda (reserva do script `terreno:baixar`). */
export const FILA_BAIXAR_FOLHA_TERRENO = "baixar-folha-terreno";

/**
 * Índice das folhas: [nome, leste mínimo, leste máximo, norte mínimo, norte máximo], em metros na UTM da zona do nome
 * (EPSG 326xx). Fonte: https://www.ufrgs.br/hge/wp-content/uploads/2024/04/anadem_mgrs.zip (mgrs.shp/.dbf, 2023-11-14).
 */
const INDICE: readonly (readonly [string, number, number, number, number])[] = [
  ["17L", 699975, 839985, -1200015, -900015],
  ["17M", 399975, 839985, -900015, -15],
  ["17N", 199995, 839985, -15, 899985],
  ["18F", 399975, 729975, -6100005, -5300025],
  ["18G", 399975, 759975, -5300025, -4400025],
  ["18H", 499995, 779985, -4400025, -3700005],
  ["18K", 599985, 829995, -1900005, -1800015],
  ["18L", 159975, 839985, -1800015, -900015],
  ["18M", 159975, 839985, -900015, -15],
  ["18N", 159975, 839985, -15, 899985],
  ["18P", 159975, 839985, 899985, 1399995],
  ["19F", 269985, 729975, -6200025, -5300025],
  ["19G", 239985, 759975, -5300025, -4400025],
  ["19H", 209985, 789975, -4400025, -3500025],
  ["19J", 199995, 809985, -3500025, -2700015],
  ["19K", 169995, 829995, -2700015, -1800015],
  ["19L", 159975, 839985, -1800015, -900015],
  ["19M", 159975, 839985, -900015, -15],
  ["19N", 159975, 839985, -15, 899985],
  ["19P", 159975, 839985, 899985, 1399995],
  ["20F", 269985, 719985, -6100005, -5300025],
  ["20G", 239985, 599985, -5300025, -4400025],
  ["20H", 209985, 789975, -4400025, -3500025],
  ["20J", 189975, 809985, -3500025, -2700015],
  ["20K", 169995, 829995, -2700015, -1800015],
  ["20L", 159975, 839985, -1800015, -900015],
  ["20M", 159975, 839985, -900015, -15],
  ["20N", 159975, 839985, -15, 899985],
  ["20P", 159975, 839985, 899985, 1799985],
  ["21F", 279975, 499995, -5900025, -5600025],
  ["21H", 209985, 789975, -4400025, -3500025],
  ["21J", 189975, 809985, -3500025, -2700015],
  ["21K", 169995, 829995, -2700015, -1800015],
  ["21L", 159975, 839985, -1800015, -900015],
  ["21M", 159975, 839985, -900015, -15],
  ["21N", 159975, 839985, -15, 899985],
  ["21P", 159975, 299985, 899985, 1499985],
  ["22H", 209985, 499995, -3900015, -3500025],
  ["22J", 189975, 809985, -3500025, -2700015],
  ["22K", 169995, 829995, -2700015, -1800015],
  ["22L", 159975, 839985, -1800015, -900015],
  ["22M", 159975, 839985, -900015, -15],
  ["22N", 159975, 699975, -15, 699975],
  ["23J", 189975, 299985, -2800005, -2700015],
  ["23K", 169995, 829995, -2700015, -1800015],
  ["23L", 159975, 839985, -1800015, -900015],
  ["23M", 159975, 839985, -900015, -15],
  ["24K", 169995, 499995, -2600025, -1800015],
  ["24L", 159975, 839985, -1800015, -900015],
  ["24M", 159975, 839985, -900015, -300015],
  ["25L", 159975, 299985, -1200015, -900015],
  ["25M", 159975, 399975, -900015, -500025],
];

const NOMES = new Set(INDICE.map((f) => f[0]));

/** Raio médio da Terra (m), IUGG. */
const RAIO_TERRA = 6371008.8;

const rad = (graus: number) => (graus * Math.PI) / 180;
const graus = (r: number) => (r * 180) / Math.PI;

/**
 * Projeção UTM (WGS 84) do ponto na zona dada, SEM falso norte (como o índice do ANADEM): [leste, norte] em m. Série de
 * Snyder (Map Projections — A Working Manual, 1987, §8); erro de centímetros dentro da zona e de poucos metros a 1° fora
 * dela, muito abaixo das bordas de 15 m entre folhas.
 */
export function utm(lat: number, lon: number, zona: number): [number, number] {
  const a = 6378137;
  const f = 1 / 298.257223563;
  const k0 = 0.9996;
  const e2 = f * (2 - f);
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const ep2 = e2 / (1 - e2);
  const phi = rad(lat);
  const sen = Math.sin(phi);
  const cos = Math.cos(phi);
  const tg = Math.tan(phi);
  const n = a / Math.sqrt(1 - e2 * sen * sen);
  const t = tg * tg;
  const c = ep2 * cos * cos;
  const A = cos * rad(lon - (6 * zona - 183));
  const m =
    a *
    ((1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * phi -
      ((3 * e2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * phi) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * phi) -
      ((35 * e6) / 3072) * Math.sin(6 * phi));
  const leste =
    k0 * n * (A + ((1 - t + c) * A ** 3) / 6 + ((5 - 18 * t + t * t + 72 * c - 58 * ep2) * A ** 5) / 120) + 500000;
  const norte =
    k0 *
    (m +
      n *
        tg *
        ((A * A) / 2 +
          ((5 - t + 9 * c + 4 * c * c) * A ** 4) / 24 +
          ((61 - 58 * t + t * t + 600 * c - 330 * ep2) * A ** 6) / 720));
  return [leste, norte];
}

/**
 * Folha do ANADEM que contém o ponto, pelo índice (zona do ponto primeiro, depois as vizinhas: os retângulos passam um
 * pouco da borda da zona). `null` = fora da cobertura (mar aberto, fora da América do Sul).
 */
export function folhaDoPonto(lat: number, lon: number): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -80 || lat > 84 || lon < -180 || lon > 180) {
    throw new RangeError(`Coordenada inválida: ${lat}, ${lon}.`);
  }
  const zona = Math.min(60, Math.floor((lon + 180) / 6) + 1);
  for (const z of [zona, zona - 1, zona + 1]) {
    if (z < 1 || z > 60) continue;
    const [e, n] = utm(lat, lon, z);
    for (const [nome, xmin, xmax, ymin, ymax] of INDICE) {
      if (nome.slice(0, -1) === String(z) && e >= xmin && e < xmax && n >= ymin && n < ymax) return nome;
    }
  }
  return null;
}

/** Folha que existe no índice do ANADEM (nome exato, ex.: "25L"). */
export function folhaValida(folha: string): boolean {
  return NOMES.has(folha);
}

function exigirFolha(folha: string): string {
  if (!folhaValida(folha)) throw new RangeError(`Folha do ANADEM inexistente: "${folha}".`);
  return folha;
}

/** Normaliza (espaços, caixa), tira repetidas e recusa a lista inteira se alguma folha não existir. */
export function folhasValidas(folhas: readonly string[]): string[] {
  const nomes = [...new Set(folhas.map((f) => f.trim().toUpperCase()).filter(Boolean))];
  const invalidas = nomes.filter((f) => !folhaValida(f));
  if (invalidas.length > 0) throw new RangeError(`Folha do ANADEM inexistente: ${invalidas.join(", ")}.`);
  return nomes;
}

/** Endereço da folha inteira no servidor da ANA. */
export function urlDaFolha(folha: string): string {
  return `https://metadados.snirh.gov.br/files/anadem_v1_tiles/anadem_v1_${exigirFolha(folha)}.tif`;
}

/** Caminho da folha relativo ao `STORAGE_BASE_PATH`. */
export function caminhoDaFolha(folha: string): string {
  return `terreno/anadem/anadem_v1_${exigirFolha(folha)}.tif`;
}

/**
 * Ponto a `distanciaM` metros do ponto (lat, lon) no rumo `azimuteGraus` (a partir do norte verdadeiro, horário), pelo
 * círculo máximo numa esfera de raio médio — em 3 km o erro contra o elipsoide fica abaixo de 1 m, muito menor que a
 * célula de 30 m do ANADEM. Devolve [lat, lon] em graus.
 */
export function pontoNaDirecao(lat: number, lon: number, azimuteGraus: number, distanciaM: number): [number, number] {
  if (distanciaM === 0) return [lat, lon];
  const d = distanciaM / RAIO_TERRA;
  const az = rad(azimuteGraus);
  const f1 = rad(lat);
  const sinF2 = Math.sin(f1) * Math.cos(d) + Math.cos(f1) * Math.sin(d) * Math.cos(az);
  const f2 = Math.asin(sinF2);
  const l2 = rad(lon) + Math.atan2(Math.sin(az) * Math.sin(d) * Math.cos(f1), Math.cos(d) - Math.sin(f1) * sinF2);
  return [graus(f2), ((graus(l2) + 540) % 360) - 180];
}

/**
 * Pontos de amostragem do perfil de uma direção do vento: [distância, lat, lon] para cada distância. Distância negativa
 * = barlavento, no azimute de onde o vento VEM (`azimuteDaDirecao`, convenção do TQS); positiva = sotavento, no azimute
 * oposto; 0 = o próprio prédio.
 */
export function amostrasDaDirecao(
  lat: number,
  lon: number,
  direcao: Direcao,
  anguloEixoUGraus: number,
  norteGraus: number,
  distancias: readonly number[],
): [number, number, number][] {
  const az = azimuteDaDirecao(direcao, anguloEixoUGraus, norteGraus);
  return distancias.map((x) => {
    const [la, lo] = x < 0 ? pontoNaDirecao(lat, lon, az, -x) : pontoNaDirecao(lat, lon, az + 180, x);
    return [x, la, lo];
  });
}
