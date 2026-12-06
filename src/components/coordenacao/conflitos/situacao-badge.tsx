import { StatusBadge } from "@/components/ui/status-badge";
import { ROTULO_SITUACAO, type Situacao } from "@/modules/coordenacao/conflitos/situacao";
import type { EstadoDoTeste } from "@/modules/coordenacao/conflitos/execucao";

/** Cor de cada situação, na ordem de urgência do Navisworks (Novo vermelho … Resolvido neutro). */
export const TOM_SITUACAO = {
  novo: "danger",
  ativo: "warning",
  revisado: "info",
  aprovado: "success",
  resolvido: "neutral",
} as const satisfies Record<Situacao, string>;

/** Ponto colorido das contagens (mesma cor do selo). */
export const PONTO_SITUACAO: Record<Situacao, string> = {
  novo: "bg-destructive",
  ativo: "bg-warning",
  revisado: "bg-info",
  aprovado: "bg-success",
  resolvido: "bg-muted-foreground",
};

export function SituacaoBadge({ situacao, className }: { situacao: Situacao; className?: string }) {
  return (
    <StatusBadge tone={TOM_SITUACAO[situacao]} className={className}>
      {ROTULO_SITUACAO[situacao]}
    </StatusBadge>
  );
}

export function EstadoTesteBadge({ estado }: { estado: EstadoDoTeste }) {
  if (estado.tipo === "nunca") return <StatusBadge tone="neutral">Nunca rodado</StatusBadge>;
  if (estado.tipo === "desatualizado") return <StatusBadge tone="warning">Desatualizado</StatusBadge>;
  return <StatusBadge tone="success">Em dia</StatusBadge>;
}
