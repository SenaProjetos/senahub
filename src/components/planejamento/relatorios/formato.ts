import { brl } from "@/lib/utils";

/** Formatação dos números dos relatórios (minutos e centavos inteiros vindos dos motores). */

const n1 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const n2 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

export const horas = (min: number | null | undefined) => (min === null || min === undefined ? "—" : `${n1.format(min / 60)} h`);
export const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${n1.format(v)}%`);
export const dias = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${n1.format(v)} d`);
export const custo = (cent: number | null | undefined) => (cent === null || cent === undefined ? "—" : brl(cent / 100));
export const hm2 = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${n2.format(v)} h/m²`);
export const comSinal = (v: number | null, f: (x: number) => string) => (v === null ? "—" : `${v > 0 ? "+" : ""}${f(v)}`);
