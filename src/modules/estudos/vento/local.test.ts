import { describe, expect, it } from "vitest";

import { conteudoVazio, type ConteudoVento } from "./conteudo";
import { comLocal, diferencaDoProjeto, importarDoProjeto, v0Sugerido } from "./local";

const PROJ = { latitude: -9.65, longitude: -35.73, norteGraus: 12 };
/** Longitude deslocada `m` metros para leste na latitude do projeto. */
const lonMais = (m: number) => PROJ.longitude + m / (111_195 * Math.cos((PROJ.latitude * Math.PI) / 180));
const local = (l: Partial<ConteudoVento["local"]>): ConteudoVento["local"] => ({
  latitude: PROJ.latitude,
  longitude: PROJ.longitude,
  norteGraus: PROJ.norteGraus,
  deOndeVeio: "digitado",
  ...l,
});

describe("importarDoProjeto", () => {
  it("estudo vazio: traz ponto e norte do projeto, origem projeto, V0 sugerido no ponto", () => {
    const d = importarDoProjeto(conteudoVazio(), PROJ);
    expect(d?.local).toEqual({ ...PROJ, deOndeVeio: "projeto" });
    expect(d?.v0.sugerido).toBe(v0Sugerido(PROJ.latitude, PROJ.longitude));
    expect(d?.v0.sugerido).not.toBeNull();
  });
  it("norte já digitado (≠ 0) fica; o ponto vem do projeto", () => {
    const base = conteudoVazio();
    const d = importarDoProjeto({ ...base, local: { ...base.local, norteGraus: 30 } }, PROJ);
    expect(d?.local).toEqual({ latitude: PROJ.latitude, longitude: PROJ.longitude, norteGraus: 30, deOndeVeio: "projeto" });
  });
  it("estudo com coordenadas ou projeto sem localização: não importa", () => {
    const base = conteudoVazio();
    expect(importarDoProjeto({ ...base, local: local({}) }, PROJ)).toBeNull();
    expect(importarDoProjeto(base, null)).toBeNull();
  });
});

describe("diferencaDoProjeto", () => {
  it("dentro de 50 m e 1°: sem aviso", () => {
    expect(diferencaDoProjeto(local({ longitude: lonMais(49) }), PROJ)).toBeNull();
    expect(diferencaDoProjeto(local({ norteGraus: PROJ.norteGraus + 0.9 }), PROJ)).toBeNull();
  });
  it("ponto a 51 m: aviso do ponto; norte 1,1°: aviso do norte", () => {
    expect(diferencaDoProjeto(local({ longitude: lonMais(51) }), PROJ)).toEqual({ ponto: true, norte: false });
    expect(diferencaDoProjeto(local({ norteGraus: PROJ.norteGraus + 1.1 }), PROJ)).toEqual({ ponto: false, norte: true });
  });
  it("−1 e 359 são o mesmo norte", () => {
    expect(diferencaDoProjeto(local({ norteGraus: -1 }), { ...PROJ, norteGraus: 359 })).toBeNull();
  });
  it("sem projeto ou sem coordenadas no estudo: sem aviso", () => {
    expect(diferencaDoProjeto(local({ latitude: null }), PROJ)).toBeNull();
    expect(diferencaDoProjeto(local({}), null)).toBeNull();
  });
});

describe("comLocal", () => {
  it("ponto fora do Brasil: V0 sugerido nulo", () => {
    expect(comLocal(conteudoVazio(), local({ latitude: 0, longitude: -20 })).v0.sugerido).toBeNull();
  });
});
