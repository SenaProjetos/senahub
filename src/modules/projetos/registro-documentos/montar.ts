/**
 * Registro de documentos (Fase 4a do roteiro CDE) — regra pura, sem I/O.
 *
 * Relatório de controle do projeto inteiro: uma linha por documento com revisão vigente, estado do ciclo,
 * datas, o que o cliente recebeu, o que foi liberado para obra e a resposta dele. NÃO é a Lista Mestre
 * (entregável por disciplina). Spec: `docs/superpowers/specs/2026-12-01-registro-documentos-design.md`.
 *
 * Datas saem como dia de São Paulo (`AAAA-MM-DD`): a planilha as grava como data do Excel.
 */
import { diaDeSaoPaulo } from "@/lib/data";
import { rotuloRevisao } from "@/lib/utils";
import { ROTULO_CONTROLE, ROTULO_ESTADO, type EstadoRevisao, type TipoControle } from "@/modules/uploads/ciclo/estados";
import { ROTULO_RESPOSTA, type Resposta } from "@/modules/portal/aprovacao-entrega/regras";

/** O que o registro lê de cada linha da listagem de documentos (`LinhaDoc`). */
export type DocumentoDoRegistro = {
  id: string;
  nome: string;
  titulo: string | null;
  tituloPrancha: string | null;
  numeroPrancha: number | null;
  faseSigla: string | null;
  tipoSigla: string | null;
  papelSigla: string | null;
  pacote: string | null;
  disciplinaNome: string;
  subdisciplinaNome: string | null;
  revisaoAtual: number | null;
  statusNome: string | null;
  arquivos: { ext: string }[];
  atualizadoEm: string;
  totalRevisoes: number;
  ciclo: {
    participa: boolean;
    revisaoId: string | null;
    numero: number | null;
    estado: EstadoRevisao | null;
    versao: number | null;
    descricao: string | null;
  };
};

/** Evento `estado` do histórico (`DocumentoEvento.detalhe.para`). */
export type EventoEstado = { revisaoId: string; para: string; em: Date };

/** Controle ATIVO (`removidoEm` nulo) de qualquer revisão de um documento do registro. */
export type ControleAtivo = {
  documentoId: string;
  revisaoId: string;
  /** Número interno da revisão (1 = R00). */
  numero: number;
  tipo: TipoControle;
  motivo: string;
  aplicadoEm: Date;
};

export type RevisaoLida = { id: string; estado: EstadoRevisao; estadoEm: Date };

/** Um item de pacote de aprovação de entrega NÃO cancelado. */
export type AprovacaoDoDocumento = {
  documentoId: string;
  revisaoRotulo: string;
  status: "aguardando" | "respondido";
  enviadoEm: Date;
  /** Resposta ativa (não anulada); nula enquanto aguarda. */
  resposta: Resposta | null;
  respondidoEm: Date | null;
};

export type ExtrasDoRegistro = {
  eventos: EventoEstado[];
  controles: ControleAtivo[];
  revisoes: RevisaoLida[];
  aprovacoes: AprovacaoDoDocumento[];
};

export type LinhaRegistro = {
  disciplina: string;
  sub: string;
  pasta: string;
  numero: number | null;
  documento: string;
  titulo: string;
  fase: string;
  tipo: string;
  folha: string;
  revisao: string;
  versao: string;
  estado: string;
  descricaoRevisao: string;
  formatos: string;
  /** Dia de São Paulo, `AAAA-MM-DD`. */
  enviadoAnalise: string | null;
  publicado: string | null;
  /** Revisão marcada "Enviado ao cliente" (pode não ser a vigente). */
  comCliente: string;
  enviadoCliente: string | null;
  liberadoObra: string;
  liberadoEm: string | null;
  pedidoRevisao: string;
  bloqueio: string;
  aprovacao: string;
  revisoes: number;
  atualizado: string;
};

const ROTULO_PASTA: Record<string, string> = { A: "Pranchas", B: "Backup", OUTROS: "Outros" };

function semExtensao(nome: string): string {
  const i = nome.lastIndexOf(".");
  return i > 0 ? nome.slice(0, i) : nome;
}

/** `AAAA-MM-DD` → `DD/MM/AAAA`. */
function diaBr(dia: string): string {
  const [a, m, d] = dia.split("-");
  return `${d}/${m}/${a}`;
}

/**
 * Dia da ÚLTIMA vez que a revisão entrou no estado `para` (apontamentos devolvem a revisão e ela volta à
 * análise: vale a volta). Sem evento — revisão migrada — e o estado atual é esse, vale `estadoEm`.
 */
export function ultimaTransicao(
  eventos: readonly EventoEstado[],
  revisaoId: string,
  para: EstadoRevisao,
  revisao: RevisaoLida | undefined,
): string | null {
  let ultima: Date | null = null;
  for (const e of eventos) {
    if (e.revisaoId !== revisaoId || e.para !== para) continue;
    if (!ultima || e.em > ultima) ultima = e.em;
  }
  if (ultima) return diaDeSaoPaulo(ultima);
  if (revisao && revisao.estado === para) return diaDeSaoPaulo(revisao.estadoEm);
  return null;
}

function rotuloAprovacao(a: AprovacaoDoDocumento | undefined): string {
  if (!a) return "";
  if (a.status === "respondido" && a.resposta && a.respondidoEm) {
    return `${ROTULO_RESPOSTA[a.resposta]} (${a.revisaoRotulo}) em ${diaBr(diaDeSaoPaulo(a.respondidoEm))}`;
  }
  return `Aguardando resposta (${a.revisaoRotulo}) desde ${diaBr(diaDeSaoPaulo(a.enviadoEm))}`;
}

function agruparPor<T>(itens: readonly T[], chave: (t: T) => string): Map<string, T[]> {
  const mapa = new Map<string, T[]>();
  for (const i of itens) {
    const k = chave(i);
    const lista = mapa.get(k);
    if (lista) lista.push(i);
    else mapa.set(k, [i]);
  }
  return mapa;
}

function comparar(a: LinhaRegistro, b: LinhaRegistro): number {
  const disc = a.disciplina.localeCompare(b.disciplina, "pt-BR");
  if (disc !== 0) return disc;
  // Raiz do card (sem sub) antes das subs, como na Lista Mestre.
  if (a.sub !== b.sub) {
    if (a.sub === "") return -1;
    if (b.sub === "") return 1;
    return a.sub.localeCompare(b.sub, "pt-BR");
  }
  if (a.numero !== b.numero) {
    if (a.numero === null) return 1;
    if (b.numero === null) return -1;
    return a.numero - b.numero;
  }
  return a.documento.localeCompare(b.documento, "pt-BR");
}

export function montarRegistro(docs: readonly DocumentoDoRegistro[], extras: ExtrasDoRegistro): LinhaRegistro[] {
  const controlesPorDoc = agruparPor(extras.controles, (c) => c.documentoId);
  const aprovacoesPorDoc = agruparPor(extras.aprovacoes, (a) => a.documentoId);
  const revisaoPorId = new Map(extras.revisoes.map((r) => [r.id, r]));

  return docs
    .filter((d) => d.pacote !== "RECEBIDOS")
    .map((d): LinhaRegistro => {
      const { ciclo } = d;
      const revisaoId = ciclo.participa ? ciclo.revisaoId : null;
      const revisao = revisaoId ? revisaoPorId.get(revisaoId) : undefined;
      const controles = controlesPorDoc.get(d.id) ?? [];
      const ativo = (tipo: TipoControle) => controles.find((c) => c.tipo === tipo);
      const enviado = ativo("enviado_cliente");
      const liberado = ativo("liberado_obra");
      const emRevisao = ativo("em_revisao");
      const travas = controles
        .filter((c) => c.revisaoId === revisaoId && (c.tipo === "bloqueio" || c.tipo === "restricao"))
        .sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === "bloqueio" ? -1 : 1))
        .map((c) => `${ROTULO_CONTROLE[c.tipo]}: ${c.motivo}`);
      const aprovacao = (aprovacoesPorDoc.get(d.id) ?? []).reduce<AprovacaoDoDocumento | undefined>(
        (maisRecente, a) => (!maisRecente || a.enviadoEm > maisRecente.enviadoEm ? a : maisRecente),
        undefined,
      );

      return {
        disciplina: d.disciplinaNome,
        sub: d.subdisciplinaNome ?? "",
        pasta: d.pacote ? (ROTULO_PASTA[d.pacote] ?? d.pacote) : "Pasta do projeto",
        numero: d.numeroPrancha,
        documento: semExtensao(d.nome),
        titulo: d.titulo?.trim() || d.tituloPrancha?.trim() || "",
        fase: d.faseSigla ?? "",
        tipo: d.tipoSigla ?? "",
        folha: d.papelSigla ?? "",
        revisao: d.revisaoAtual !== null ? rotuloRevisao(d.revisaoAtual) : "",
        versao: ciclo.participa && ciclo.versao !== null ? `v${ciclo.versao}` : "",
        estado:
          ciclo.participa && ciclo.estado
            ? ROTULO_ESTADO[ciclo.estado]
            : d.statusNome
              ? `Fora do ciclo — ${d.statusNome}`
              : "Fora do ciclo",
        descricaoRevisao: ciclo.participa ? (ciclo.descricao ?? "") : "",
        formatos: [...new Set(d.arquivos.map((a) => a.ext.toUpperCase()).filter(Boolean))].sort().join(", "),
        enviadoAnalise: revisaoId ? ultimaTransicao(extras.eventos, revisaoId, "compartilhado", revisao) : null,
        publicado: revisaoId ? ultimaTransicao(extras.eventos, revisaoId, "publicado", revisao) : null,
        comCliente: enviado ? rotuloRevisao(enviado.numero) : "",
        enviadoCliente: enviado ? diaDeSaoPaulo(enviado.aplicadoEm) : null,
        liberadoObra: liberado ? rotuloRevisao(liberado.numero) : "",
        liberadoEm: liberado ? diaDeSaoPaulo(liberado.aplicadoEm) : null,
        pedidoRevisao: emRevisao
          ? `Sim (${rotuloRevisao(emRevisao.numero)}) desde ${diaBr(diaDeSaoPaulo(emRevisao.aplicadoEm))}`
          : "",
        bloqueio: travas.join("; "),
        aprovacao: rotuloAprovacao(aprovacao),
        revisoes: d.totalRevisoes,
        atualizado: diaDeSaoPaulo(new Date(d.atualizadoEm)),
      };
    })
    .sort(comparar);
}
