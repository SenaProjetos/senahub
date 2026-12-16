import { describe, expect, it } from "vitest";
import { azimuteDaDirecao, sentidoDoVento } from "./direcoes";

describe("direções do vento (convenção do TQS, Ruling 11)", () => {
  it("U = +X e norte = +Y: 0° sopra para +X e vem de oeste; 90° vem do sul; 180° de leste; 270° do norte", () => {
    const [x, y] = sentidoDoVento(0, 0);
    expect(x).toBeCloseTo(1, 12);
    expect(y).toBeCloseTo(0, 12);
    expect(azimuteDaDirecao(0, 0, 0)).toBe(270);
    expect(azimuteDaDirecao(90, 0, 0)).toBe(180);
    expect(azimuteDaDirecao(180, 0, 0)).toBe(90);
    expect(azimuteDaDirecao(270, 0, 0)).toBe(0);
  });

  it("norte girado 30° (horário a partir do +Y) tira 30 do azimute", () => {
    expect(azimuteDaDirecao(270, 0, 30)).toBe(330);
    expect(azimuteDaDirecao(0, 0, 30)).toBe(240);
  });

  it("eixo U girado 90° (U = +Y): 0° sopra para +Y e vem do sul", () => {
    expect(azimuteDaDirecao(0, 90, 0)).toBe(180);
  });
});
