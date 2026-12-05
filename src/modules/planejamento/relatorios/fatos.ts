/**
 * Monta a base dos relatórios a partir do que a leitura trouxe do banco (spec §5.3). PURO.
 * Aqui se decide, de uma vez: o motivo de uma hora não ter tarefa, a tarefa de primeiro nível (variante soma na mãe),
 * fase e disciplina efetivas pela árvore, o custo de cada sessão e o que fica anônimo para quem só vê as próprias horas.
 * Os atributos da tarefa (tipo, sistema, mãe) vêm SEMPRE do item do dicionário, nunca de campos da linha.
 */
import { diaDeSaoPaulo } from "@/lib/data";
import { efetivasDaArvore } from "@/modules/planejamento/card-eap/arvore";
import { ID_GEN, linhaCarregaCodigo } from "@/modules/planejamento/dicionario/regras";
import { custoDaSessao, type TabelaCustoHora } from "./custo-hora";
import type { Alcance, BaseRelatorio, FatoHora, LinhaFato, MotivoSemTarefa, ProjetoFato } from "./tipos";

export type SessaoBruta = {
  userId: string;
  projetoId: string;
  inicio: Date;
  fim: Date | null;
  tipoAlocacao: string;
  /** Disciplina da sessão, já como id do `DisciplinaCatalogo`. */
  disciplinaCatId: string | null;
  /** Linha da EAP do card escolhido (`Tarefa.eapTarefaId`). */
  eapTarefaId: string | null;
  /** A sessão tem card (`tarefaId`)? */
  temTarefa: boolean;
};

export type LinhaBruta = {
  id: string;
  parentId: string | null;
  projetoId: string;
  tipoEap: string;
  status: string;
  disciplinaCatId: string | null;
  etapaId: string | null;
  itemId: string | null;
  inicioReal: string | null;
  fimReal: string | null;
  nome: string;
  codigoEap: string | null;
  planejadoMin: number;
};

export type ItemBruto = { maeId: string | null; sistemaId: string | null; tipoSigla: string | null; disciplinaCatId: string | null };

export type EntradaFatos = {
  sessoes: SessaoBruta[];
  /** TODAS as linhas da EAP dos projetos (a árvore precisa dos agrupamentos). */
  linhas: LinhaBruta[];
  itens: Map<string, ItemBruto>;
  /** Linha de base escolhida, por linha. */
  base: Map<string, { orcadoMin: number | null; fim: string }>;
  projetos: ProjetoFato[];
  /** null = quem pede não vê custo (nada é consultado). */
  custo: TabelaCustoHora | null;
  agora: Date;
};

function montarLinhas(e: EntradaFatos): { linhas: Map<string, LinhaFato>; faseDe: (id: string) => string | null } {
  const comFilhas = new Set(e.linhas.map((l) => l.parentId).filter((p): p is string => p !== null));
  const efetivas = efetivasDaArvore(
    e.linhas.map((l) => ({ id: l.id, parentId: l.parentId, disciplinaId: l.disciplinaCatId, etapaId: l.etapaId })),
  );
  const r = new Map<string, LinhaFato>();
  for (const l of e.linhas) {
    if (l.tipoEap !== "atv" && l.tipoEap !== "mrc") continue;
    const carrega = linhaCarregaCodigo({ tipoEap: l.tipoEap, ehResumo: comFilhas.has(l.id) });
    const item = carrega && l.itemId ? e.itens.get(l.itemId) : undefined;
    const ehGen = item !== undefined && l.itemId === ID_GEN;
    const ef = efetivas.get(l.id);
    const base = e.base.get(l.id);
    r.set(l.id, {
      id: l.id,
      projetoId: l.projetoId,
      itemId: item ? l.itemId : null,
      tarefaChave: item && !ehGen ? (item.maeId ?? l.itemId) : null,
      ehGen,
      faseId: ef?.etapaId ?? null,
      disciplinaId: ef?.disciplinaId ?? null,
      sistemaId: item && !ehGen ? item.sistemaId : null,
      tipoSigla: item && !ehGen ? item.tipoSigla : null,
      concluida: l.status === "con",
      inicioReal: l.inicioReal,
      fimReal: l.fimReal,
      planejadoMin: l.planejadoMin,
      orcadoMin: base?.orcadoMin ?? null,
      fimBase: base?.fim ?? null,
      nome: l.nome,
      codigoEap: l.codigoEap,
    });
  }
  return { linhas: r, faseDe: (id) => efetivas.get(id)?.etapaId ?? null };
}

function motivoSemTarefa(s: SessaoBruta, linha: LinhaFato | undefined): MotivoSemTarefa | null {
  if (s.tipoAlocacao === "reuniao_interna" || s.tipoAlocacao === "reuniao_externa") return "reuniao";
  if (!s.temTarefa) return "sem_card";
  if (!s.eapTarefaId) return "card_manual";
  if (!linha || (linha.tarefaChave === null && !linha.ehGen)) return "linha_sem_codigo";
  return null;
}

export function montarFatos(e: EntradaFatos, alcance: Alcance, viewerId: string): BaseRelatorio {
  const { linhas, faseDe } = montarLinhas(e);
  const fatos: FatoHora[] = e.sessoes.map((s) => {
    const linha = s.eapTarefaId ? linhas.get(s.eapTarefaId) : undefined;
    const dia = diaDeSaoPaulo(s.inicio);
    const minutos = Math.max(0, Math.round(((s.fim ?? e.agora).getTime() - s.inicio.getTime()) / 60000));
    const custo = alcance.custo && e.custo ? custoDaSessao(e.custo, s.userId, dia, minutos) : null;
    return {
      projetoId: s.projetoId,
      pessoaId: alcance.pessoas === "todas" || s.userId === viewerId ? s.userId : null,
      dia,
      minutos,
      disciplinaId: s.disciplinaCatId ?? linha?.disciplinaId ?? null,
      linhaId: linha ? linha.id : null,
      faseId: linha ? linha.faseId : s.eapTarefaId ? faseDe(s.eapTarefaId) : null,
      semTarefa: motivoSemTarefa(s, linha),
      custoCent: custo?.custoCent ?? null,
      estimado: custo?.estimado ?? false,
      semCusto: custo !== null && custo.custoCent === null,
    };
  });
  return { fatos, linhas, projetos: new Map(e.projetos.map((p) => [p.id, p])), alcance, viewerId };
}
