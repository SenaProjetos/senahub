import { describe, it, expect } from "vitest";
import { minutosSessao, fmtHoras, saldoDoDia, fmtSaldo } from "@/modules/ponto/format";

describe("ponto — cálculo de horas", () => {
  it("minutosSessao calcula diferença em minutos", () => {
    const ini = new Date("2026-06-12T08:00:00");
    const fim = new Date("2026-06-12T12:30:00");
    expect(minutosSessao(ini, fim)).toBe(270);
  });

  it("minutosSessao usa 'agora' quando fim é null (sessão aberta)", () => {
    const ini = new Date(Date.now() - 60 * 60000); // 1h atrás
    expect(minutosSessao(ini, null)).toBeGreaterThanOrEqual(59);
    expect(minutosSessao(ini, null)).toBeLessThanOrEqual(61);
  });

  it("minutosSessao nunca retorna negativo", () => {
    const ini = new Date("2026-06-12T12:00:00");
    const fim = new Date("2026-06-12T08:00:00");
    expect(minutosSessao(ini, fim)).toBe(0);
  });

  it("fmtHoras formata horas e minutos", () => {
    expect(fmtHoras(270)).toBe("4h30");
    expect(fmtHoras(60)).toBe("1h00");
    expect(fmtHoras(5)).toBe("0h05");
  });

  it("fmtHoras mostra saldo negativo (banco de horas)", () => {
    expect(fmtHoras(-90)).toBe("-1h30");
  });
});

describe("ponto — saldo do dia no espelho", () => {
  const hoje = "2026-12-22";
  it("dia com extra fica positivo e dia devendo fica negativo", () => {
    expect(saldoDoDia("2026-12-01", hoje, 500, 480)).toBe(20);
    expect(saldoDoDia("2026-12-02", hoje, 407, 480)).toBe(-73);
  });
  it("falta conta o dia inteiro como devido", () => {
    expect(saldoDoDia("2026-12-14", hoje, 0, 480)).toBe(-480);
  });
  it("trabalho em folga/feriado vira saldo positivo", () => {
    expect(saldoDoDia("2026-12-06", hoje, 120, 0)).toBe(120);
  });
  it("folga sem trabalho e dia futuro não têm saldo", () => {
    expect(saldoDoDia("2026-12-06", hoje, 0, 0)).toBeNull();
    expect(saldoDoDia("2026-12-23", hoje, 0, 480)).toBeNull();
  });
  it("hoje entra, como no saldo do mês", () => {
    expect(saldoDoDia(hoje, hoje, 240, 480)).toBe(-240);
  });
  it("fmtSaldo mostra o sinal", () => {
    expect(fmtSaldo(20)).toBe("+0h20");
    expect(fmtSaldo(-73)).toBe("-1h13");
    expect(fmtSaldo(0)).toBe("0h00");
  });
});
