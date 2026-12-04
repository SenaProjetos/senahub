/**
 * Unidades de tempo dos relatórios (R30): chave estável de cada período, rótulo em pt-BR e a lista de períodos de um
 * intervalo. PURO; dias são `YYYY-MM-DD` de São Paulo.
 */
import { MESES_CURTOS } from "@/lib/data";
import { segundaDaSemana, somarDias } from "@/lib/dias-iso";
import type { Unidade } from "./tipos";

const ano = (dia: string) => Number(dia.slice(0, 4));
const mes = (dia: string) => Number(dia.slice(5, 7));
const ddmm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

/** Chave do período de `dia`: semana = a segunda-feira (`2026-10-05`), mês `2026-10`, `2026-T4`, `2026-S2`, `2026`. */
export function chaveDoPeriodo(dia: string, u: Unidade): string {
  switch (u) {
    case "semana":
      return segundaDaSemana(dia);
    case "mes":
      return dia.slice(0, 7);
    case "trimestre":
      return `${ano(dia)}-T${Math.ceil(mes(dia) / 3)}`;
    case "semestre":
      return `${ano(dia)}-S${mes(dia) <= 6 ? 1 : 2}`;
    case "ano":
      return String(ano(dia));
  }
}

export function rotuloDoPeriodo(chave: string, u: Unidade): string {
  switch (u) {
    case "semana": {
      const fim = somarDias(chave, 6);
      return `${ddmm(chave)}–${ddmm(fim)}/${fim.slice(0, 4)}`;
    }
    case "mes":
      return `${MESES_CURTOS[mes(chave) - 1]}/${chave.slice(0, 4)}`;
    case "trimestre":
      return `${chave.slice(6)}º tri/${chave.slice(0, 4)}`;
    case "semestre":
      return `${chave.slice(6)}º sem/${chave.slice(0, 4)}`;
    case "ano":
      return chave;
  }
}

/** Primeiro dia do período seguinte ao que contém `dia`. */
function proximoInicio(dia: string, u: Unidade): string {
  if (u === "semana") return somarDias(segundaDaSemana(dia), 7);
  const meses = u === "mes" ? 1 : u === "trimestre" ? 3 : u === "semestre" ? 6 : 12;
  const a = ano(dia);
  const m = mes(dia);
  const inicioDoBloco = u === "ano" ? 1 : Math.floor((m - 1) / meses) * meses + 1;
  const total = (a * 12 + (inicioDoBloco - 1)) + meses;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}-01`;
}

/** Chaves de todos os períodos que tocam `[de, ate]`, em ordem. Intervalo invertido = vazio. */
export function periodosEntre(de: string, ate: string, u: Unidade): string[] {
  const r: string[] = [];
  for (let dia = de; dia <= ate; dia = proximoInicio(dia, u)) r.push(chaveDoPeriodo(dia, u));
  return r;
}
