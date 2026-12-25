/**
 * Data e hora de São Paulo de um ISO (a das confirmações e da aprovação das leituras); ilegível volta como veio. Num
 * arquivo só dele para a tela (cartão das leituras) mostrar a MESMA hora que a memória imprime, sem levar a memória
 * ao navegador.
 */
export const dataHoraBR = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
};
