/**
 * Reemissão de revisão publicada (errata de formatação) — regra PURA. Spec:
 * docs/superpowers/specs/2026-12-22-reemissao-revisao-publicada-design.md.
 *
 * O administrador transforma os arquivos da revisão aberta R(n+1) na versão seguinte da revisão publicada R(n)
 * (R00 v2). Aqui fica só a ESTRUTURA (estados, vínculos, formatos); nome, arquivo idêntico e carimbo são as
 * conferências do envio para análise, aplicadas pelo serviço (`reemissao-service.ts`). A mesma frase é o
 * `ActionError` do servidor e o motivo do item desabilitado.
 */
import { rotuloRevisao } from "@/lib/utils";
import type { EstadoRevisao } from "./estados";
import { MOTIVO_BLOQUEADA } from "./transicoes";

/** Arquivo VIGENTE de uma revisão (fora da lixeira e não substituído). */
export type ArquivoReemissao = { id: string; nome: string; ext: string; hash: string; ajusteSolicitado: boolean };

export type SituacaoReemissao = {
  aberta: {
    numero: number;
    estado: EstadoRevisao;
    ultimaDoDocumento: boolean;
    arquivos: ArquivoReemissao[];
    temPendencia: boolean;
    temPedidoCliente: boolean;
    temControle: boolean;
    /** Arquivo desta revisão na lixeira: iria junto para a publicada (falsa pendência I6, restauração sem conferência). */
    temLixeira: boolean;
  };
  anterior: {
    numero: number;
    estado: EstadoRevisao;
    bloqueada: boolean;
    /** Pedido de revisão ou aprovação de entrega do cliente aguardando sobre ESTA revisão. */
    temClienteAguardando: boolean;
    arquivos: ArquivoReemissao[];
  } | null;
};

export const MOTIVO_REEMISSAO_SO_ADMIN = "Só um administrador pode reemitir uma revisão publicada.";
export const MOTIVO_REEMISSAO_SEM_PUBLICADA = "Só dá para reemitir quando a revisão anterior está publicada.";
export const MOTIVO_REEMISSAO_NAO_ABERTA = "A reemissão parte de uma revisão em andamento.";
export const MOTIVO_REEMISSAO_NAO_ULTIMA = "A reemissão parte da última revisão do documento.";
export const MOTIVO_REEMISSAO_SEM_ARQUIVO = "A revisão não tem arquivo para reemitir.";
export const motivoReemissaoFormatoNovo = (ext: string, rotulo: string) =>
  `A reemissão só troca arquivos que a ${rotulo} já tem (${ext.toUpperCase()} não está nela).`;
export const MOTIVO_REEMISSAO_AJUSTE = "Há arquivo com ajuste solicitado nesta revisão. Resolva antes de reemitir.";
export const MOTIVO_REEMISSAO_VINCULOS =
  "Esta revisão tem apontamento, pedido do cliente ou controle. Ela não pode ser reemitida.";
export const MOTIVO_REEMISSAO_LIXEIRA =
  "Há arquivo desta revisão na lixeira. Restaure ou exclua em definitivo antes de reemitir.";
export const motivoReemissaoClienteAguardando = (rotulo: string) =>
  `A ${rotulo} tem pedido de revisão ou aprovação do cliente aguardando resposta. Resolva antes de reemitir.`;
export const rotuloReemitir = (numeroAnterior: number) => `Reemitir como ${rotuloRevisao(numeroAnterior)}…`;

/** Por que NÃO pode reemitir — `null` = pode (falta só o que o serviço confere: nome, hash e carimbo). */
export function motivoParaNaoReemitir(s: SituacaoReemissao): string | null {
  const { aberta, anterior } = s;
  if (!anterior || anterior.estado !== "publicado") return MOTIVO_REEMISSAO_SEM_PUBLICADA;
  if (aberta.estado !== "em_andamento") return MOTIVO_REEMISSAO_NAO_ABERTA;
  if (!aberta.ultimaDoDocumento || anterior.numero !== aberta.numero - 1) return MOTIVO_REEMISSAO_NAO_ULTIMA;
  if (anterior.bloqueada) return MOTIVO_BLOQUEADA;
  if (anterior.temClienteAguardando) return motivoReemissaoClienteAguardando(rotuloRevisao(anterior.numero));
  if (aberta.arquivos.length === 0) return MOTIVO_REEMISSAO_SEM_ARQUIVO;
  if (aberta.temLixeira) return MOTIVO_REEMISSAO_LIXEIRA;
  const formatos = new Set(anterior.arquivos.map((a) => a.ext));
  const novo = aberta.arquivos.find((a) => !formatos.has(a.ext));
  if (novo) return motivoReemissaoFormatoNovo(novo.ext, rotuloRevisao(anterior.numero));
  if (aberta.arquivos.some((a) => a.ajusteSolicitado)) return MOTIVO_REEMISSAO_AJUSTE;
  if (aberta.temPendencia || aberta.temPedidoCliente || aberta.temControle) return MOTIVO_REEMISSAO_VINCULOS;
  return null;
}

export type TrocaReemissao = { ext: string; novoId: string; novoNome: string; antigoId: string; antigoNome: string };

/**
 * Uma troca por arquivo da aberta, casando pelo formato com o vigente da anterior. Formato que a aberta não
 * traz não entra: o arquivo da anterior continua vigente (só o PDF reenviado → o DWG v1 segue valendo).
 */
export function trocasDaReemissao(aberta: readonly ArquivoReemissao[], anterior: readonly ArquivoReemissao[]): TrocaReemissao[] {
  const trocas: TrocaReemissao[] = [];
  for (const novo of aberta) {
    const antigo = anterior.find((a) => a.ext === novo.ext);
    if (!antigo) continue;
    trocas.push({ ext: novo.ext, novoId: novo.id, novoNome: novo.nome, antigoId: antigo.id, antigoNome: antigo.nome });
  }
  return trocas;
}
