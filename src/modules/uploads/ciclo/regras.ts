/**
 * Pré-condições de negócio das transições — o que a tabela de `transicoes.ts` não sabe (ela só conhece
 * estado, ator, bloqueio e motivo). PURO: o serviço monta a entrada lendo o banco e decide aqui.
 */
import { rotuloRevisao } from "@/lib/utils";
import { contaComoTrabalho } from "@/modules/projetos/pendencias/helpers";
import { ehDocumentoDeModelo } from "./escopo";
import type { EstadoRevisao } from "./estados";
import type { EstadoParaTransicao } from "./transicoes";
import { formatosQueFaltam, resumoDosFormatos, rotuloDoFormato, type FormatoExigido } from "./formatos-exigidos";

/** Arquivo que VALE na revisão: fora da lixeira e não substituído por versão mais nova. */
export type ArquivoDaRevisao = {
  id: string;
  nome: string;
  ext: string;
  validado: boolean;
  /** "Solicitar ajuste" pendente no arquivo: a publicação não valida por cima dessa decisão. */
  ajusteSolicitado?: boolean;
};

export type PendenciaParaGate = { status: string; severidade: string | null; publicadoEm: Date | string | null };

export type DecisaoPublicacao =
  | { ok: false; motivo: string }
  | {
      ok: true;
      /** A3: publicar com pendências aplica restrição automática — `null` = sem pendência. */
      restricao: { motivo: string; abertos: number } | null;
      /** Documento sem tipo publicado sem DWG com a confirmação da pessoa: vira evento no histórico. */
      semDwgConfirmado?: true;
      /** Arquivos ainda sem validação que a publicação valida (quem publica também valida). */
      validarAgora?: string[];
    };

/** Mesma frase no servidor (ActionError) e na tela, que reconhece o caso e oferece a confirmação. */
export const MOTIVO_SEM_DWG_SEM_TIPO =
  "Esta revisão não tem DWG e o documento não tem um tipo que diga se ele é exigido. Se for um memorial, uma planilha ou outro documento sem desenho, confirme a publicação sem o DWG.";

function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

/**
 * Pode publicar (em análise → publicado)?
 *  - D2-a: todos os arquivos da revisão validados — nada não validado chega ao cliente. Quem publica e também
 *    valida (`validaNaPublicacao`, dono 2026-12-17) não precisa validar antes: a publicação valida os que
 *    faltam (`validarAgora`) — menos o arquivo com ajuste solicitado, que é uma recusa explícita.
 *  - D3-c: apontamento IMPEDITIVO em aberto bloqueia sempre. Os demais bloqueiam, a menos que o
 *    projeto permita publicar com pendências; aí exige justificativa e devolve a restrição a aplicar.
 *  Rascunho de apontamento não conta (`contaComoTrabalho`).
 */
export function decidirPublicacao(p: {
  arquivos: readonly ArquivoDaRevisao[];
  pendencias: readonly PendenciaParaGate[];
  permitirComPendencias: boolean;
  /**
   * Arquivos que o tipo do documento exige para publicar (`formatosExigidos` do catálogo). Modelo IFC é
   * isento. Ausente ou vazio = nada a exigir.
   * `"confirmar"` = documento SEM tipo (nomenclatura do cliente, por exemplo): sem DWG, publica só com a
   * confirmação da pessoa (`confirmarSemDwg`) — decisão do dono, 2026-10-21.
   */
  exigidos?: readonly FormatoExigido[] | "confirmar";
  confirmarSemDwg?: boolean;
  /** Sigla do tipo, só para a mensagem. */
  siglaTipo?: string | null;
  justificativa?: string | null;
  /** Quem publica também tem a permissão de validar: os arquivos sem validação são validados na publicação. */
  validaNaPublicacao?: boolean;
  /** Disciplina aprovada: a validação não muda (nem pelo botão Validar) até alguém reabrir a disciplina. */
  disciplinaAprovada?: boolean;
}): DecisaoPublicacao {
  if (p.arquivos.length === 0) return { ok: false, motivo: "A revisão não tem arquivo para publicar." };
  const exts = p.arquivos.map((a) => a.ext);
  const modelo = ehDocumentoDeModelo(exts);
  if (Array.isArray(p.exigidos) && !modelo) {
    const faltam = formatosQueFaltam(p.exigidos, exts);
    if (faltam.length > 0) {
      const todos = resumoDosFormatos(p.exigidos);
      const quais = faltam.map(rotuloDoFormato).join(" e ");
      return {
        ok: false,
        motivo: p.siglaTipo
          ? `Documentos do tipo ${p.siglaTipo} só publicam com ${todos}. Falta enviar: ${quais}.`
          : `Esta revisão só publica com ${todos}. Falta enviar: ${quais}.`,
      };
    }
  }
  const faltaDwg = p.exigidos === "confirmar" && !modelo && !exts.map((e) => e.toLowerCase()).includes("dwg");
  // Sem tipo, a confirmação só é pedida depois de todo o resto estar certo (como a do carimbo):
  // confirmar e cair noutro erro em seguida faria a pessoa confirmar duas vezes.
  const semValidacao = p.arquivos.filter((a) => !a.validado);
  const validarAgora = semValidacao.map((a) => a.id);
  const concluir = (restricao: { motivo: string; abertos: number } | null): DecisaoPublicacao => {
    const extra = validarAgora.length > 0 ? { validarAgora } : {};
    if (!faltaDwg) return { ok: true, restricao, ...extra };
    if (!p.confirmarSemDwg) return { ok: false, motivo: MOTIVO_SEM_DWG_SEM_TIPO };
    return { ok: true, restricao, semDwgConfirmado: true, ...extra };
  };
  if (semValidacao.length > 0) {
    if (p.disciplinaAprovada) {
      return {
        ok: false,
        motivo: `A disciplina já foi aprovada e a validação dos arquivos não muda. Reabra a disciplina para publicar. Sem validação: ${semValidacao.map((a) => a.nome).join(", ")}.`,
      };
    }
    if (!p.validaNaPublicacao) {
      return {
        ok: false,
        motivo: `Valide os arquivos antes de publicar: ${semValidacao.map((a) => a.nome).join(", ")}.`,
      };
    }
    const comAjuste = semValidacao.filter((a) => a.ajusteSolicitado);
    if (comAjuste.length > 0) {
      return {
        ok: false,
        motivo: `Há ajuste solicitado em ${comAjuste.map((a) => a.nome).join(", ")}. Valide o arquivo ou devolva a revisão antes de publicar.`,
      };
    }
  }
  const abertos = p.pendencias.filter(contaComoTrabalho);
  const impeditivos = abertos.filter((a) => a.severidade === "impeditivo");
  if (impeditivos.length > 0) {
    return {
      ok: false,
      motivo: `Há ${plural(impeditivos.length, "apontamento impeditivo", "apontamentos impeditivos")} em aberto. Resolva antes de publicar.`,
    };
  }
  if (abertos.length === 0) return concluir(null);
  if (!p.permitirComPendencias) {
    return {
      ok: false,
      motivo: `Há ${plural(abertos.length, "apontamento", "apontamentos")} em aberto. Resolva antes de publicar — este projeto não permite publicar com pendências.`,
    };
  }
  if (!p.justificativa?.trim()) {
    return { ok: false, motivo: `Há ${plural(abertos.length, "apontamento", "apontamentos")} em aberto: informe a justificativa para publicar assim.` };
  }
  return concluir({ motivo: `Publicado com ${plural(abertos.length, "apontamento pendente", "apontamentos pendentes")}`, abertos: abertos.length });
}

/** A3, volta: a restrição automática dos apontamentos sai quando não sobra nenhum em aberto. */
export function restricaoDePendenciasPodeSair(pendencias: readonly PendenciaParaGate[]): boolean {
  return !pendencias.some(contaComoTrabalho);
}

/**
 * A10 (decisão do dono, 2026-11-17): enviar a rodada de apontamentos de uma prancha EM ANÁLISE devolve a
 * revisão para ajustes — enviar a rodada já é pedir a correção, e em análise o projetista não consegue
 * mandar o arquivo corrigido (V2-a). Só o ENVIO devolve: o apontamento em rascunho é privado do revisor.
 * Bloqueada (I7) fica em análise e a tela avisa; fora de análise ou fora do ciclo, nada muda.
 */
export function decidirDevolucaoPelosApontamentos(r: EstadoParaTransicao): "devolver" | "bloqueada" | "nada" {
  if (!r.participa || r.estado !== "compartilhado") return "nada";
  return r.bloqueada ? "bloqueada" : "devolver";
}

/** Motivo gravado no evento da devolução pelos apontamentos. */
export function motivoDevolucaoPelosApontamentos(total: number): string {
  return plural(total, "apontamento enviado", "apontamentos enviados");
}

/** Aviso da tela quando a rodada foi enviada mas a revisão bloqueada não pôde voltar para ajustes. */
export function avisoDevolucaoBloqueada(numero: number): string {
  return `A ${rotuloRevisao(numero)} está bloqueada e continua em análise. Remova o bloqueio e devolva para ajustes à mão.`;
}

/**
 * A2: publicar já libera para obra quando o projeto liga a opção E não há restrição ativa na revisão
 * (inclusive a que a própria publicação com pendências acabou de aplicar). Com restrição, não libera
 * e o responsável é avisado.
 */
export function decidirLiberacaoAutomatica(p: { liberarAutomaticamente: boolean; temRestricao: boolean }):
  | "liberar"
  | "nao_configurado"
  | "restricao" {
  if (!p.liberarAutomaticamente) return "nao_configurado";
  return p.temRestricao ? "restricao" : "liberar";
}

/**
 * Ao publicar uma revisão, ela vai ao cliente por: (a) a opção do projeto de enviar sempre que publicar
 * ("automatico"); (b) herança — a revisão anterior estava enviada ao cliente, então a nova também vai
 * ("herdado"); ou (c) nenhum dos dois (`null`), e o envio fica manual.
 */
export function decidirEnvioAoCliente(p: { automatico: boolean; anteriorEnviada: boolean }): "automatico" | "herdado" | null {
  if (p.automatico) return "automatico";
  return p.anteriorEnviada ? "herdado" : null;
}

/**
 * 6-B (decisão do dono, 2026-10-09): o pagamento do projetista sai na PUBLICAÇÃO, pelo mesmo botão de
 * sempre ("Aprovar disciplina" / "Aprovar fase") — a liberação de dinheiro continua sendo um ato humano.
 * O que muda é a exigência: cada documento do ciclo precisa ter uma revisão publicada. Documento todo
 * arquivado (cancelado) não conta. Devolve os nomes dos que faltam.
 */
export type DocumentoParaEntrega = { nome: string; estados: readonly EstadoRevisao[] };

export function documentosSemPublicacao(docs: readonly DocumentoParaEntrega[]): string[] {
  return docs
    .filter((d) => d.estados.length > 0)
    .filter((d) => !d.estados.includes("publicado") && !d.estados.every((e) => e === "arquivado"))
    .map((d) => d.nome);
}

export function motivoEntregaSemPublicacao(nomes: readonly string[], alvo: "disciplina" | "fase"): string | null {
  if (nomes.length === 0) return null;
  const lista = nomes.length <= 5 ? nomes.join(", ") : `${nomes.slice(0, 5).join(", ")} e mais ${nomes.length - 5}`;
  return `Publique todos os documentos ${alvo === "fase" ? "da fase" : "da disciplina"} antes de aprovar: ${nomes.length} sem revisão publicada (${lista}).`;
}
