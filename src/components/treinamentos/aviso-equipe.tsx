import type { Alcance } from "@/modules/treinamentos/engajamento";

/** Para o líder: deixa claro que os números são só da equipe dele (D4). */
export function AvisoDeEquipe({ alcance }: { alcance: Alcance }) {
  if (alcance.tipo !== "equipe") return null;
  const n = alcance.userIds.length;
  return <p className="text-sm text-muted-foreground">Mostrando só a sua equipe ({n} {n === 1 ? "pessoa" : "pessoas"}).</p>;
}
