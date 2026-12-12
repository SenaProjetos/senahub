/** As seções da proposta composta e seus rótulos, sem Zod de propósito: a tela importa daqui e a leitura do modelo (Zod) fica em `modelos.ts`. */
import type { SecaoProposta } from "@/generated/prisma/client";

export const SECOES_ORDEM: SecaoProposta[] = [
  "descricao",
  "escopo",
  "valor_observacao",
  "pagamento_observacao",
  "nao_incluso",
  "competencia_contratada",
  "competencia_contratante",
  "documentos",
  "alteracoes",
];

/** Rótulo exibido quando a seção da proposta não tem título próprio. */
export const ROTULO_SECAO: Record<SecaoProposta, string> = {
  descricao: "Descrição dos serviços",
  escopo: "Escopo",
  valor_observacao: "Observações sobre o valor",
  pagamento_observacao: "Condições de pagamento",
  nao_incluso: "Não estão inclusos nesta proposta",
  competencia_contratada: "Competências da contratada",
  competencia_contratante: "Competências da contratante",
  documentos: "Documentos necessários",
  alteracoes: "Alterações e revisões",
};

