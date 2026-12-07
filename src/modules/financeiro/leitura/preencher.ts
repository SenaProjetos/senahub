/**
 * Leitura → formulário: o que entra em cada campo. Regra de ouro (spec 2026-12-07): só campo VAZIO recebe valor
 * lido; o que a pessoa já escolheu nunca muda. Puro — o formulário aplica o `patch` e marca os `preenchidos`.
 */
import { motivoChaveDoTipo } from "@/modules/financeiro/lancamentos/baixa";
import { IMPOSTOS_RETIDOS, type ImpostoRetido, MOTIVO_RETENCAO_JA_REALIZADO } from "@/modules/financeiro/lancamentos/retencoes";
import type { Lado } from "./analise";
import type { Confianca, LeituraDocumento } from "./tipos";

export type EstadoForm = {
  tipo: Lado;
  descricao: string;
  valor: number | null;
  /** `YYYY-MM-DD`. */
  data: string;
  /** A pessoa mexeu na data (aí o pagamento lido não troca). */
  dataTocada: boolean;
  vencimento: string;
  dataCompetencia: string;
  numeroDocumento: string;
  chaveNfe: string;
  /** Fornecedor (despesa) ou cliente (receita); `""` = nenhum. */
  contatoId: string;
  formaId: string;
  categoriaId: string;
  confirmado: boolean;
  retencoes: Record<ImpostoRetido, number | null>;
};

/** O que o servidor achou no cadastro (`analisarLeituraDocumento`), no que importa aqui. */
export type AnaliseParaPreencher = {
  tipo: Lado | null;
  contato: { tipo: "fornecedor" | "cliente"; id: string } | null;
  formaId: string | null;
};

export type CampoPreenchivel =
  | "tipo"
  | "valor"
  | "vencimento"
  | "data"
  | "dataCompetencia"
  | "numeroDocumento"
  | "chaveNfe"
  | "descricao"
  | "contato"
  | "forma"
  | "retencoes"
  | "confirmado";

export type Preenchimento = {
  patch: Partial<EstadoForm>;
  preenchidos: Partial<Record<CampoPreenchivel, Confianca>>;
  avisos: string[];
};

const ROTULO_LADO: Record<Lado, string> = { receita: "receita", despesa: "despesa" };

/** `hoje` (`YYYY-MM-DD`, São Paulo): pagamento lido depois de hoje não marca "já pago". */
export const MOTIVO_PAGAMENTO_FUTURO = "A data de pagamento lida é futura: o lançamento fica em aberto. Confira a data.";

export function preencherComLeitura(e: EstadoForm, l: LeituraDocumento, a: AnaliseParaPreencher | null, hoje?: string): Preenchimento {
  const patch: Partial<EstadoForm> = {};
  const preenchidos: Preenchimento["preenchidos"] = {};
  const avisos: string[] = [];

  let tipo = e.tipo;
  if (a?.tipo && a.tipo !== e.tipo) {
    if (!e.categoriaId) {
      tipo = a.tipo;
      patch.tipo = a.tipo;
      preenchidos.tipo = "exato";
      avisos.push(
        a.tipo === "receita"
          ? "Virou receita: a nota foi emitida pela empresa."
          : "Virou despesa: a empresa é a tomadora da nota.",
      );
    } else {
      avisos.push(`O documento indica ${ROTULO_LADO[a.tipo]}, mas a categoria escolhida é de ${ROTULO_LADO[e.tipo]}: confira o tipo.`);
    }
  }

  if (e.valor == null && l.valor) {
    patch.valor = l.valor.valor;
    preenchidos.valor = l.valor.confianca;
  }
  if (!e.vencimento && l.vencimento) {
    patch.vencimento = l.vencimento.valor;
    preenchidos.vencimento = l.vencimento.confianca;
  }
  if (!e.dataCompetencia && l.competencia) {
    // Competência é mês: o dia 1º basta para o comparativo por competência.
    patch.dataCompetencia = `${l.competencia.valor}-01`;
    preenchidos.dataCompetencia = l.competencia.confianca;
  }
  if (!e.numeroDocumento.trim() && l.numeroDocumento) {
    patch.numeroDocumento = l.numeroDocumento.valor.slice(0, 60);
    preenchidos.numeroDocumento = l.numeroDocumento.confianca;
  }
  if (!e.chaveNfe.trim() && l.chaveNfe) {
    const motivo = motivoChaveDoTipo(tipo, l.chaveNfe.valor);
    if (motivo) avisos.push(`A chave lida não entrou: ${motivo}`);
    else {
      patch.chaveNfe = l.chaveNfe.valor;
      preenchidos.chaveNfe = l.chaveNfe.confianca;
    }
  }
  if (!e.descricao.trim() && l.descricao) {
    patch.descricao = l.descricao.valor.slice(0, 200);
    preenchidos.descricao = l.descricao.confianca;
  }
  const ladoDoContato = tipo === "despesa" ? "fornecedor" : "cliente";
  if (!e.contatoId && a?.contato && a.contato.tipo === ladoDoContato) {
    patch.contatoId = a.contato.id;
    preenchidos.contato = "exato";
  }
  if (!e.formaId && a?.formaId) {
    patch.formaId = a.formaId;
    preenchidos.forma = l.forma?.confianca ?? "exato";
  }
  const semRetencao = IMPOSTOS_RETIDOS.every((i) => e.retencoes[i] == null);
  const lidas = l.retencoes?.valor ?? {};
  const temRetencao = Object.values(lidas).some((v) => (v ?? 0) > 0);
  if (semRetencao && temRetencao) {
    patch.retencoes = { ...e.retencoes, ...lidas };
    preenchidos.retencoes = l.retencoes!.confianca;
  }
  if (l.pagamento && !e.confirmado && !e.dataTocada) {
    const vaiTerRetencao = temRetencao || !semRetencao;
    if (vaiTerRetencao) avisos.push(MOTIVO_RETENCAO_JA_REALIZADO);
    else if (hoje && l.pagamento.valor > hoje) avisos.push(MOTIVO_PAGAMENTO_FUTURO);
    else {
      patch.confirmado = true;
      patch.data = l.pagamento.valor;
      preenchidos.confirmado = l.pagamento.confianca;
      preenchidos.data = l.pagamento.confianca;
    }
  }
  return { patch, preenchidos, avisos };
}
