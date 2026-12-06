/**
 * O nome de um elemento como o Revit exporta para o IFC — "Família:Tipo:ID" ("Parede básica:Parede 15cm - Arqgreat:8942676")
 * — separado em partes para o relatório: um nome curto, a família e o ID do Revit (o que se cola em Gerenciar → IDs de
 * seleção). Nome de outro programa (sem o ID no fim, de 4 dígitos ou mais) fica inteiro. PURO.
 */
import { rotuloCategoria } from "@/modules/coordenacao/conflitos-lista";

export type ElementoDoRelatorio = {
  /** Nome curto: o tipo ("Parede 15cm - Arqgreat"), ou família + tipo quando o tipo não diz o que é ("Viga de concreto 15x30"). */
  nome: string;
  /** Família do Revit, quando o nome tem as três partes. */
  familia: string | null;
  /** ID do elemento no Revit. */
  idRevit: string | null;
  /** Tipo do elemento em português ("Parede", "Viga"). */
  categoria: string;
};

/**
 * O tipo se explica sozinho: começa por letra e tem mais de uma palavra ("Parede 15cm - Arqgreat"). Medida ("15x30",
 * "Ø100") ou palavra solta ("Único", "Padrão") precisa da família junto ("Cobogó Triângulos Único").
 */
function tipoTemNome(tipo: string): boolean {
  return /^\p{L}/u.test(tipo) && !/^Ø/u.test(tipo) && /\s/.test(tipo.trim());
}

export function lerElemento(nome: string | null | undefined, classe: string | null | undefined): ElementoDoRelatorio {
  const categoria = rotuloCategoria(classe);
  const texto = nome?.trim() ?? "";
  if (!texto) return { nome: categoria, familia: null, idRevit: null, categoria };
  const partes = texto.split(":").map((p) => p.trim());
  const ultimo = partes[partes.length - 1];
  if (partes.length < 2 || !/^\d{4,12}$/.test(ultimo)) return { nome: texto, familia: null, idRevit: null, categoria };
  const idRevit = ultimo;
  const resto = partes.slice(0, -1).filter(Boolean);
  if (resto.length === 0) return { nome: categoria, familia: null, idRevit, categoria };
  if (resto.length === 1) return { nome: resto[0], familia: null, idRevit, categoria };
  const familia = resto[0];
  const tipo = resto.slice(1).join(":");
  return { nome: tipoTemNome(tipo) ? tipo : `${familia} ${tipo}`, familia, idRevit, categoria };
}
