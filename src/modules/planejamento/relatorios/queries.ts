import "server-only";

import type { Prisma, SituacaoProjeto } from "@/generated/prisma/client";
import type { Calendario } from "@/lib/calendario-trabalho";
import { podeVerCusto } from "@/lib/custo-visivel";
import { diaDeSaoPaulo } from "@/lib/data";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";
import { podeVerDatasDoPlanejamento } from "@/modules/planejamento/acesso";
import { montarCalendarioComNomes } from "@/modules/planejamento/agenda";
import { ehPerfilCoordenador } from "@/modules/projetos/coordenacao";
import { escopoProjeto } from "@/modules/projetos/queries";
import { alcanceDoRelatorio } from "./alcance";
import { tabelaDeCustoHora } from "./custo-hora";
import { faixasDosLimites, rotuloDaFaixa } from "./faixas-area";
import { lerFaixasArea } from "./faixas-service";
import { montarFatos, type ItemBruto, type LinhaBruta, type SessaoBruta } from "./fatos";
import { relatorioConcluidas } from "./motor-concluidas";
import { relatorioHoras, type ResultadoHoras } from "./motor-horas";
import { compararEfetivo, criterioEfetivo, type ChaveFiltro, type ParametrosRelatorio } from "./parametros";
import type { Alcance, BaseRelatorio, Nomes } from "./tipos";

/**
 * Leitura dos relatórios de horas por tarefa (spec §5.2–§5.5). O alcance é decidido AQUI, no servidor: o que quem pede
 * não pode ver não sai do banco (custo, rateio) ou sai anônimo (horas de outras pessoas). Uma consulta por model, sem
 * relação aninhada profunda; a conta toda é dos motores puros.
 */

const SITUACOES: readonly SituacaoProjeto[] = ["em_andamento", "concluido", "arquivado", "cancelado"];
const DIA_MS = 86_400_000;

const dia = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const minutosDeHoras = (h: Prisma.Decimal | number | null | undefined) => (h === null || h === undefined ? null : Math.round(Number(h) * 60));

export async function alcanceDe(viewer: SessionUser): Promise<Alcance> {
  return alcanceDoRelatorio({
    superUsuario: viewer.superUsuario,
    ehSocio: viewer.ehSocio,
    escopoGlobal: viewer.escopoGlobalPerfil,
    coordenador: ehPerfilCoordenador(viewer.perfilChave),
    podeVerCusto: await podeVerCusto(viewer),
    podeVerDatas: await podeVerDatasDoPlanejamento(viewer),
  });
}

function anosDoCalendario(de: string, ate: string, linhas: { inicioReal: string | null; fimReal: string | null }[]): number[] {
  const anos = new Set<number>();
  for (let a = Number(de.slice(0, 4)); a <= Number(ate.slice(0, 4)) && a < 2200; a++) anos.add(a);
  for (const l of linhas) for (const d of [l.inicioReal, l.fimReal]) if (d) anos.add(Number(d.slice(0, 4)));
  // Ano absurdo (data digitada errada) não vira consulta de feriados; o motor devolve a duração nula.
  return [...anos].filter((a) => a > 1970 && a < 2200);
}

export async function carregarRelatorio(
  viewer: SessionUser,
  p: ParametrosRelatorio,
): Promise<{ base: BaseRelatorio; nomes: Nomes; cal: Calendario; hoje: string }> {
  const alcance = await alcanceDe(viewer);
  const hoje = diaDeSaoPaulo();
  const agora = new Date();

  const filtroProjeto: Prisma.ProjetoWhereInput[] = [alcance.projetos === "todos" ? {} : escopoProjeto(viewer)];
  if (p.filtros.projeto.length) filtroProjeto.push({ id: { in: p.filtros.projeto } });
  if (p.filtros.cliente.length) filtroProjeto.push({ clienteId: { in: p.filtros.cliente } });
  if (p.filtros.tipoEmpreendimento.length) filtroProjeto.push({ tipoEmpreendimentoId: { in: p.filtros.tipoEmpreendimento } });
  if (p.filtros.situacao.length) filtroProjeto.push({ situacao: { in: SITUACOES.filter((s) => p.filtros.situacao.includes(s)) } });

  const projetosDb = await prisma.projeto.findMany({
    where: { AND: filtroProjeto },
    select: { id: true, codigo: true, nome: true, clienteId: true, tipoEmpreendimentoId: true, areaM2: true, situacao: true },
  });
  const projetoIds = projetosDb.map((x) => x.id);

  const linhasDb = await prisma.eapTarefa.findMany({
    where: { projetoId: { in: projetoIds } },
    select: {
      id: true,
      parentId: true,
      projetoId: true,
      tipoEap: true,
      status: true,
      disciplinaId: true,
      etapaId: true,
      tarefaDicionarioId: true,
      inicioReal: true,
      fimReal: true,
      nome: true,
      codigoEap: true,
    },
  });
  const disciplinasDb = await prisma.disciplina.findMany({ where: { projetoId: { in: projetoIds } }, select: { id: true, disciplinaId: true } });
  const catDaDisciplina = new Map(disciplinasDb.map((d) => [d.id, d.disciplinaId]));

  // Planejado = horas atribuídas na EAP de hoje; atribuição só existe em linha de atividade.
  const planejadoDb = await prisma.eapAtribuicao.groupBy({
    by: ["tarefaId"],
    where: { tarefa: { projetoId: { in: projetoIds } } },
    _sum: { horasPrevistas: true },
  });
  const planejado = new Map(planejadoDb.map((g) => [g.tarefaId, minutosDeHoras(g._sum.horasPrevistas) ?? 0]));

  const linhas: LinhaBruta[] = linhasDb.map((l) => ({
    id: l.id,
    parentId: l.parentId,
    projetoId: l.projetoId,
    tipoEap: l.tipoEap,
    status: l.status,
    disciplinaCatId: l.disciplinaId ? (catDaDisciplina.get(l.disciplinaId) ?? null) : null,
    etapaId: l.etapaId,
    itemId: l.tarefaDicionarioId,
    inicioReal: dia(l.inicioReal),
    fimReal: dia(l.fimReal),
    nome: l.nome,
    codigoEap: l.codigoEap,
    planejadoMin: planejado.get(l.id) ?? 0,
  }));

  // Linha de base: a atual (maior número) ou a original (BL-00, menor número), por projeto.
  const comparar = compararEfetivo(p);
  const baselines = await prisma.eapBaseline.findMany({ where: { projetoId: { in: projetoIds } }, select: { id: true, projetoId: true, numero: true } });
  const escolhida = new Map<string, { id: string; numero: number }>();
  for (const b of baselines) {
    const atual = escolhida.get(b.projetoId);
    if (!atual || (comparar === "atual" ? b.numero > atual.numero : b.numero < atual.numero)) escolhida.set(b.projetoId, b);
  }
  const baseDb = await prisma.eapBaselineLinha.findMany({
    where: { baselineId: { in: [...escolhida.values()].map((b) => b.id) }, resumo: false, tarefaId: { not: null } },
    select: { tarefaId: true, trabalhoHoras: true, fim: true },
  });
  const base = new Map(baseDb.map((b) => [b.tarefaId as string, { orcadoMin: minutosDeHoras(b.trabalhoHoras), fim: dia(b.fim) as string }]));

  // Sessões: no critério horas, a janela do período (um dia de folga de cada lado para o fuso; o motor corta pelo dia de
  // São Paulo); no critério concluídas, TODAS as sessões dos projetos com algum par candidato (o realizado do par é de
  // qualquer data, e P12 soma a disciplina inteira).
  const selectSessao = {
    id: true,
    userId: true,
    projetoId: true,
    inicio: true,
    fim: true,
    tipoAlocacao: true,
    disciplinaId: true,
    tarefaId: true,
    tarefa: { select: { eapTarefaId: true } },
  } as const;
  const sessoesDb =
    criterioEfetivo(p) === "horas"
      ? await prisma.sessaoTrabalho.findMany({
          where: {
            projetoId: { in: projetoIds },
            inicio: { gte: new Date(Date.parse(`${p.de}T00:00:00Z`) - DIA_MS), lt: new Date(Date.parse(`${p.ate}T00:00:00Z`) + 2 * DIA_MS) },
          },
          select: selectSessao,
        })
      : await prisma.sessaoTrabalho.findMany({
          where: {
            projetoId: {
              in: p.incluirAndamento
                ? projetoIds
                : [...new Set(linhas.filter((l) => l.status === "con" && l.fimReal && l.fimReal >= p.de && l.fimReal <= p.ate).map((l) => l.projetoId))],
            },
          },
          select: selectSessao,
        });
  const sessoes: SessaoBruta[] = sessoesDb.map((s) => ({
    userId: s.userId,
    projetoId: s.projetoId as string,
    inicio: s.inicio,
    fim: s.fim,
    tipoAlocacao: s.tipoAlocacao,
    disciplinaCatId: s.disciplinaId ? (catDaDisciplina.get(s.disciplinaId) ?? null) : null,
    eapTarefaId: s.tarefa?.eapTarefaId ?? null,
    temTarefa: s.tarefaId !== null,
  }));

  const itensDb = await prisma.tarefaDicionario.findMany({
    select: { id: true, codigo: true, nome: true, ativo: true, maeId: true, sistemaId: true, disciplinaCatalogoId: true, tipoAtividade: { select: { sigla: true } } },
  });
  const itens = new Map<string, ItemBruto>(
    itensDb.map((i) => [i.id, { maeId: i.maeId, sistemaId: i.sistemaId, tipoSigla: i.tipoAtividade?.sigla ?? null, disciplinaCatId: i.disciplinaCatalogoId }]),
  );

  // Custo da hora: nada de rateio sai do banco para quem não vê custo.
  let custo = null;
  if (alcance.custo) {
    const pessoas = [...new Set(sessoes.map((s) => s.userId))];
    const anoAte = Number(p.ate.slice(0, 4));
    const rateio = await prisma.rateioHora.findMany({
      where: { userId: { in: pessoas }, ano: { lte: anoAte } },
      select: { userId: true, ano: true, mes: true, minutos: true, custo: true },
    });
    const fechados = await prisma.fechamentoRateio.findMany({ select: { ano: true, mes: true } });
    custo = tabelaDeCustoHora(
      rateio.map((r) => ({ userId: r.userId, ano: r.ano, mes: r.mes, minutos: r.minutos, custoCent: Math.round(Number(r.custo) * 100) })),
      fechados,
    );
  }

  const projetos = projetosDb.map((x) => ({
    id: x.id,
    codigo: x.codigo,
    nome: x.nome,
    clienteId: x.clienteId,
    tipoEmpreendimentoId: x.tipoEmpreendimentoId,
    areaM2: x.areaM2 === null ? null : Number(x.areaM2),
    situacao: x.situacao,
    temBase: escolhida.has(x.id),
  }));
  const baseRel = montarFatos({ sessoes, linhas, itens, base, projetos, custo, agora }, alcance, viewer.id);

  const nomes = await carregarNomes(baseRel, projetosDb, itensDb, alcance, viewer);
  const { calendario } = await montarCalendarioComNomes(anosDoCalendario(p.de, p.ate, linhas));
  return { base: baseRel, nomes, cal: calendario, hoje };
}

async function carregarNomes(
  base: BaseRelatorio,
  projetos: { clienteId: string; tipoEmpreendimentoId: string | null }[],
  itens: { id: string; codigo: string; nome: string; ativo: boolean }[],
  alcance: Alcance,
  viewer: SessionUser,
): Promise<Nomes> {
  const fasesIds = [...new Set([...base.linhas.values()].map((l) => l.faseId).filter((x): x is string => x !== null))];
  const pessoaIds = [...new Set(base.fatos.map((f) => f.pessoaId).filter((x): x is string => x !== null))];
  const clienteIds = [...new Set(projetos.map((x) => x.clienteId))];
  const tipoIds = [...new Set(projetos.map((x) => x.tipoEmpreendimentoId).filter((x): x is string => x !== null))];

  const disciplinas = await prisma.disciplinaCatalogo.findMany({ select: { id: true, nome: true } });
  const fases = await prisma.pranchaCatalogo.findMany({ where: { id: { in: fasesIds } }, select: { id: true, nome: true } });
  const catalogo = await prisma.eapCatalogo.findMany({
    where: { categoria: { in: ["sistema", "tipo_atividade"] } },
    select: { id: true, categoria: true, sigla: true, nome: true, projetoId: true },
    orderBy: { ordem: "asc" },
  });
  const clientes = await prisma.cliente.findMany({ where: { id: { in: clienteIds } }, select: { id: true, nome: true } });
  const tipos = await prisma.tipoEmpreendimento.findMany({ where: { id: { in: tipoIds } }, select: { id: true, nome: true } });
  // Nome de outra pessoa só sai para quem vê as horas de todos; o fato já vem anônimo para os demais.
  const pessoas = await prisma.user.findMany({
    where: { id: { in: alcance.pessoas === "todas" ? pessoaIds : pessoaIds.filter((id) => id === viewer.id) } },
    select: { id: true, name: true },
  });

  const tiposAtividade = new Map<string, string>();
  // Sigla do catálogo geral vence a de um projeto (o tipo do dicionário é sempre do geral).
  for (const c of [...catalogo].sort((a, b) => (a.projetoId === null ? 1 : 0) - (b.projetoId === null ? 1 : 0)))
    if (c.categoria === "tipo_atividade") tiposAtividade.set(c.sigla, c.nome);

  return {
    tarefas: new Map(itens.map((i) => [i.id, { codigo: i.codigo, nome: i.nome, ativo: i.ativo }])),
    disciplinas: new Map(disciplinas.map((d) => [d.id, d.nome])),
    fases: new Map(fases.map((f) => [f.id, f.nome])),
    sistemas: new Map(catalogo.filter((c) => c.categoria === "sistema").map((c) => [c.id, c.nome])),
    tipos: tiposAtividade,
    clientes: new Map(clientes.map((c) => [c.id, c.nome])),
    tiposEmpreendimento: new Map(tipos.map((t) => [t.id, t.nome])),
    pessoas: new Map(pessoas.map((u) => [u.id, u.name])),
    faixas: await lerFaixasArea(),
  };
}

/** Os nomes em arrays, para atravessar a fronteira servidor → tela. */
export type NomesDTO = {
  tarefas: [string, { codigo: string; nome: string; ativo: boolean }][];
  disciplinas: [string, string][];
  fases: [string, string][];
  sistemas: [string, string][];
  tipos: [string, string][];
  clientes: [string, string][];
  tiposEmpreendimento: [string, string][];
  pessoas: [string, string][];
  faixas: number[];
};

export function nomesParaDTO(n: Nomes): NomesDTO {
  return {
    tarefas: [...n.tarefas],
    disciplinas: [...n.disciplinas],
    fases: [...n.fases],
    sistemas: [...n.sistemas],
    tipos: [...n.tipos],
    clientes: [...n.clientes],
    tiposEmpreendimento: [...n.tiposEmpreendimento],
    pessoas: [...n.pessoas],
    faixas: n.faixas,
  };
}

export type RelatorioDaTela = {
  alcance: Alcance;
  horas: ResultadoHoras;
  concluidas: ReturnType<typeof relatorioConcluidas>;
  nomes: NomesDTO;
};

/** O que a página e a rota de Excel usam: os dois critérios já calculados para o filtro, mais os nomes. */
export async function relatorioDaTela(viewer: SessionUser, p: ParametrosRelatorio): Promise<RelatorioDaTela> {
  const { base, nomes, cal, hoje } = await carregarRelatorio(viewer, p);
  const concluidas = criterioEfetivo(p) === "concluidas" ? relatorioConcluidas(base, p, nomes, hoje, cal) : { linhas: [], periodos: [] };
  return { alcance: base.alcance, horas: relatorioHoras(base, p, nomes), concluidas, nomes: nomesParaDTO(nomes) };
}

export type Opcao = { id: string; rotulo: string; detalhe?: string | null };
export type OpcoesDosFiltros = Record<ChaveFiltro, Opcao[]>;

const ROTULO_SITUACAO: Record<SituacaoProjeto, string> = {
  em_andamento: "Em andamento",
  concluido: "Concluído",
  arquivado: "Arquivado",
  cancelado: "Cancelado",
};

/**
 * As opções de cada filtro, independentes do filtro escolhido (senão a opção sumiria ao ser marcada). Projetos pelo
 * alcance; pessoas só para quem vê as horas de todos (os demais têm "Só as minhas horas").
 */
export async function opcoesDosFiltros(viewer: SessionUser, alcance: Alcance): Promise<OpcoesDosFiltros> {
  const projetos = await prisma.projeto.findMany({
    where: alcance.projetos === "todos" ? {} : escopoProjeto(viewer),
    select: { id: true, codigo: true, nome: true, clienteId: true },
    orderBy: { codigo: "desc" },
  });
  const clientes = await prisma.cliente.findMany({
    where: { id: { in: [...new Set(projetos.map((x) => x.clienteId))] } },
    select: { id: true, nome: true },
    orderBy: { nome: "asc" },
  });
  const tipos = await prisma.tipoEmpreendimento.findMany({ select: { id: true, nome: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }] });
  const disciplinas = await prisma.disciplinaCatalogo.findMany({ select: { id: true, nome: true }, orderBy: { nome: "asc" } });
  const fases = await prisma.pranchaCatalogo.findMany({
    where: { categoria: "fase", projetoId: null },
    select: { id: true, sigla: true, nome: true },
    orderBy: [{ ordem: "asc" }, { nome: "asc" }],
  });
  const catalogo = await prisma.eapCatalogo.findMany({
    where: { categoria: { in: ["sistema", "tipo_atividade"] }, projetoId: null },
    select: { id: true, categoria: true, sigla: true, nome: true },
    orderBy: [{ ordem: "asc" }, { nome: "asc" }],
  });
  const tarefas = await prisma.tarefaDicionario.findMany({
    select: { id: true, codigo: true, nome: true, ativo: true },
    orderBy: [{ ordem: "asc" }, { nome: "asc" }],
  });
  const pessoas =
    alcance.pessoas === "todas"
      ? await prisma.user.findMany({ where: { tipo: "interno" }, select: { id: true, name: true, ativo: true }, orderBy: { name: "asc" } })
      : [];
  const faixas = faixasDosLimites(await lerFaixasArea());

  return {
    projeto: projetos.map((x) => ({ id: x.id, rotulo: `${x.codigo} · ${x.nome}` })),
    cliente: clientes.map((c) => ({ id: c.id, rotulo: c.nome })),
    tipoEmpreendimento: tipos.map((t) => ({ id: t.id, rotulo: t.nome })),
    disciplina: disciplinas.map((d) => ({ id: d.id, rotulo: d.nome })),
    fase: fases.map((f) => ({ id: f.id, rotulo: f.nome, detalhe: f.sigla })),
    sistema: catalogo.filter((c) => c.categoria === "sistema").map((c) => ({ id: c.id, rotulo: c.nome, detalhe: c.sigla })),
    tipoAtividade: catalogo.filter((c) => c.categoria === "tipo_atividade").map((c) => ({ id: c.sigla, rotulo: c.nome, detalhe: c.sigla })),
    tarefa: tarefas.map((t) => ({ id: t.id, rotulo: t.nome, detalhe: t.ativo ? t.codigo : `${t.codigo} · inativa` })),
    pessoa: pessoas.map((u) => ({ id: u.id, rotulo: u.name, detalhe: u.ativo ? null : "inativa" })),
    faixaArea: faixas.map((f) => ({ id: f, rotulo: rotuloDaFaixa(f) })),
    situacao: SITUACOES.map((s) => ({ id: s, rotulo: ROTULO_SITUACAO[s] })),
  };
}
