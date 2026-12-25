import "server-only";

import { prisma } from "@/lib/prisma";
import { can, podeAtuarEmDisciplinaAlheia } from "@/lib/permissions";
import type { SessionUser } from "@/lib/session";

import {
  TIPO_ESTUDO_CARGAS_DEMANDA,
  TIPO_ESTUDO_VENTO,
  TIPO_ESTUDO_VENTO_GALPAO,
  TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA,
  TIPO_ESTUDO_VENTO_ARCO,
  TIPOS_DE_ESTUDO,
  estudosLiberados,
  liberacaoDaAba,
  podeEditarEstudos,
  situacaoDoMotor,
  type TipoDeEstudo,
} from "./acesso";
import { calcularEstudo } from "./calculo";
import {
  ambientesDoLevantamento,
  lerConteudo as lerConteudoCargasDemanda,
  type ConteudoCargasDemanda,
} from "./cargas-demanda/conteudo";
import { lerConteudo, totalDeCargas, type ConteudoEstudo } from "./conteudo";
import { tipoDaLinha } from "./tipos";
import { lerConteudo as lerConteudoVento, type ConteudoVento } from "./vento/conteudo";
import { geometriaDoDocumento } from "./vento/entrada-do-estudo";
import { lerConteudo as lerConteudoGalpao, type ConteudoGalpao } from "./vento-galpao/conteudo";
import { lerConteudo as lerConteudoCobertura, type ConteudoCobertura } from "./vento-cobertura-isolada/conteudo";
import { lerConteudo as lerConteudoArco, type ConteudoArco } from "./vento-arco/conteudo";
import { fmtNum } from "@/modules/ferramentas/memoria";
import { ROTULO_COBERTURA } from "@/modules/ferramentas/vento-galpao-tela";
import { ROTULO_COBERTURA_TELA } from "@/modules/ferramentas/vento-cobertura-tela";
import { ROTULO_CONDICAO_TELA } from "@/modules/ferramentas/vento-arco-tela";

/**
 * Leituras do Estudos. O acesso ao PROJETO é conferido por quem chama (`projetoVisivel` na página ou
 * `exigirAcesso` do service); aqui o recorte é sempre `projetoId` + o id do estudo.
 */

/**
 * O estudo está liberado para esta pessoa? (motor em validação: só quem gere as ferramentas.) Com `tipo`, vale a
 * validação do motor daquele tipo; sem ele, é a aba inteira (abre se algum tipo estiver liberado).
 */
export async function liberacaoDosEstudos(user: SessionUser, tipo?: TipoDeEstudo) {
  const podeGerir = await can(user, "ferramentas", "gerir");
  if (tipo) return estudosLiberados(situacaoDoMotor(tipo), podeGerir);
  return liberacaoDaAba(TIPOS_DE_ESTUDO.map((t) => situacaoDoMotor(t)), podeGerir);
}

/** Tipos de estudo que esta pessoa pode criar e abrir agora (cada um segue a validação do próprio motor). */
export async function tiposLiberadosParaPessoa(user: SessionUser): Promise<TipoDeEstudo[]> {
  const podeGerir = await can(user, "ferramentas", "gerir");
  return TIPOS_DE_ESTUDO.filter((t) => estudosLiberados(situacaoDoMotor(t), podeGerir).liberado);
}

/** Quem escreve nos estudos do projeto: atua em disciplina alheia OU é responsável por alguma delas. */
export async function podeEditarEstudosDoProjeto(user: SessionUser, projetoId: string): Promise<boolean> {
  const [atuaEmDisciplinaAlheia, responsavel] = await Promise.all([
    podeAtuarEmDisciplinaAlheia(user),
    prisma.disciplinaResponsavel.count({ where: { userId: user.id, disciplina: { projetoId } } }),
  ]);
  return podeEditarEstudos({ atuaEmDisciplinaAlheia, ehResponsavelDeDisciplina: responsavel > 0 });
}

/**
 * Siglas do catálogo (`DisciplinaCatalogo.codigo`) das disciplinas do projeto em que a pessoa é responsável HOJE
 * (`DisciplinaResponsavel` só guarda os atuais; o histórico fica em outra tabela). O "Novo estudo" abre na aba delas.
 * Quem chama já conferiu que a pessoa enxerga o projeto.
 */
export async function codigosDasDisciplinasDaPessoa(userId: string, projetoId: string): Promise<string[]> {
  const linhas = await prisma.disciplinaResponsavel.findMany({
    where: { userId, disciplina: { projetoId } },
    select: { disciplina: { select: { catalogo: { select: { codigo: true } } } } },
  });
  const codigos = linhas.map((l) => l.disciplina.catalogo?.codigo).filter((c): c is string => !!c);
  return [...new Set(codigos)];
}

export type EstudoResumo = {
  id: string;
  tipo: TipoDeEstudo;
  nome: string;
  versao: number;
  atualizadoEm: Date;
  atualizadoPor: string;
  /** `null` quando o conteúdo gravado não passa mais no esquema. */
  cargas: number | null;
  ambientes: number | null;
  demandaKw: number | null;
  /** Só no estudo de cargas e demanda: quantos levantamentos e cálculos ele tem (`null` = ilegível). */
  levantamentos?: number | null;
  calculos?: number | null;
  /** Só no estudo de vento: `legivel` = o documento abre; `pavimentos` = lidos do IFC (`null` = modelos não lidos). */
  vento?: { legivel: boolean; pavimentos: number | null };
  /** Só no estudo de vento em galpão: `legivel` = o documento abre; `resumo` = cobertura e medidas (`null` = sem a × b). */
  galpao?: { legivel: boolean; resumo: string | null };
  /** Só no estudo de vento em cobertura isolada: o mesmo que o do galpão. */
  cobertura?: { legivel: boolean; resumo: string | null };
  /** Só no estudo de vento em cobertura em arco: o mesmo que o do galpão (condição e medidas). */
  arco?: { legivel: boolean; resumo: string | null };
};

/** Quantos estudos o projeto tem (o editor só precisa do número, sem calcular cada um). */
export async function contarEstudosDoProjeto(projetoId: string): Promise<number> {
  return prisma.estudoProjeto.count({ where: { projetoId } });
}

export async function estudosDoProjeto(projetoId: string, tipos: readonly TipoDeEstudo[] = TIPOS_DE_ESTUDO): Promise<EstudoResumo[]> {
  const linhas = await prisma.estudoProjeto.findMany({
    where: { projetoId, tipo: { in: [...tipos] } },
    orderBy: { createdAt: "asc" },
    select: { id: true, tipo: true, nome: true, versao: true, updatedAt: true, conteudo: true, atualizadoPor: { select: { name: true } } },
  });
  return linhas.map((l) => {
    const base = { id: l.id, nome: l.nome, versao: l.versao, atualizadoEm: l.updatedAt, atualizadoPor: l.atualizadoPor.name };
    if (tipoDaLinha(l.tipo) === TIPO_ESTUDO_VENTO) {
      const c = lerConteudoVento(l.conteudo);
      const geo = c ? geometriaDoDocumento(c) : null;
      return {
        ...base,
        tipo: TIPO_ESTUDO_VENTO,
        cargas: null,
        ambientes: null,
        demandaKw: null,
        vento: { legivel: c !== null, pavimentos: geo?.ok ? geo.pavimentos.length : null },
      } satisfies EstudoResumo;
    }
    if (tipoDaLinha(l.tipo) === TIPO_ESTUDO_VENTO_GALPAO) {
      const c = lerConteudoGalpao(l.conteudo);
      const g = c?.geometria;
      const resumo = g && g.a !== null && g.b !== null ? `${ROTULO_COBERTURA[g.cobertura]}, ${fmtNum(g.a)} × ${fmtNum(g.b)} m` : null;
      return {
        ...base,
        tipo: TIPO_ESTUDO_VENTO_GALPAO,
        cargas: null,
        ambientes: null,
        demandaKw: null,
        galpao: { legivel: c !== null, resumo },
      } satisfies EstudoResumo;
    }
    if (tipoDaLinha(l.tipo) === TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA) {
      const c = lerConteudoCobertura(l.conteudo);
      const g = c?.geometria;
      const resumo = g && g.a !== null && g.b !== null ? `${ROTULO_COBERTURA_TELA[g.cobertura]}, ${fmtNum(g.a)} × ${fmtNum(g.b)} m` : null;
      return {
        ...base,
        tipo: TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA,
        cargas: null,
        ambientes: null,
        demandaKw: null,
        cobertura: { legivel: c !== null, resumo },
      } satisfies EstudoResumo;
    }
    if (tipoDaLinha(l.tipo) === TIPO_ESTUDO_VENTO_ARCO) {
      const c = lerConteudoArco(l.conteudo);
      const g = c?.geometria;
      const resumo = c && g && g.a !== null && g.b !== null ? `${ROTULO_CONDICAO_TELA[c.condicao]}, ${fmtNum(g.a)} × ${fmtNum(g.b)} m` : null;
      return {
        ...base,
        tipo: TIPO_ESTUDO_VENTO_ARCO,
        cargas: null,
        ambientes: null,
        demandaKw: null,
        arco: { legivel: c !== null, resumo },
      } satisfies EstudoResumo;
    }
    if (tipoDaLinha(l.tipo) === TIPO_ESTUDO_CARGAS_DEMANDA) {
      const c = lerConteudoCargasDemanda(l.conteudo);
      return {
        ...base,
        tipo: TIPO_ESTUDO_CARGAS_DEMANDA,
        cargas: c ? c.calculos.reduce((s, k) => s + k.linhas.length, 0) : null,
        ambientes: c ? c.levantamentos.reduce((s, lev) => s + ambientesDoLevantamento(lev).length, 0) : null,
        demandaKw: null,
        levantamentos: c ? c.levantamentos.length : null,
        calculos: c ? c.calculos.length : null,
      } satisfies EstudoResumo;
    }
    const c = lerConteudo(l.conteudo);
    // Um estudo que o motor recuse não derruba a lista inteira: fica sem a demanda.
    let demanda: number | null = null;
    try {
      demanda = c && totalDeCargas(c) > 0 ? (calcularEstudo(c).total?.pDemandadaW ?? null) : null;
    } catch {
      demanda = null;
    }
    return {
      ...base,
      tipo: "cargas_eletricas",
      cargas: c ? totalDeCargas(c) : null,
      ambientes: c ? c.ambientes.length : null,
      demandaKw: demanda == null ? null : demanda / 1000,
    } satisfies EstudoResumo;
  });
}

type EstudoBase = {
  id: string;
  projetoId: string;
  nome: string;
  versao: number;
  criadoEm: Date;
  atualizadoEm: Date;
  criadoPor: string;
  atualizadoPor: string;
};

/** `conteudo` é `null` quando o documento gravado não passa mais no esquema (a tela avisa em vez de quebrar). */
export type EstudoCompleto =
  | (EstudoBase & { tipo: "cargas_eletricas"; conteudo: ConteudoEstudo | null })
  | (EstudoBase & { tipo: "cargas_demanda"; conteudo: ConteudoCargasDemanda | null })
  | (EstudoBase & { tipo: "vento"; conteudo: ConteudoVento | null })
  | (EstudoBase & { tipo: "vento_galpao"; conteudo: ConteudoGalpao | null })
  | (EstudoBase & { tipo: "vento_cobertura_isolada"; conteudo: ConteudoCobertura | null })
  | (EstudoBase & { tipo: "vento_arco"; conteudo: ConteudoArco | null });

export async function estudoDoProjeto(projetoId: string, estudoId: string): Promise<EstudoCompleto | null> {
  const l = await prisma.estudoProjeto.findFirst({
    where: { id: estudoId, projetoId },
    select: {
      id: true,
      projetoId: true,
      tipo: true,
      nome: true,
      versao: true,
      conteudo: true,
      createdAt: true,
      updatedAt: true,
      criadoPor: { select: { name: true } },
      atualizadoPor: { select: { name: true } },
    },
  });
  if (!l) return null;
  const base: EstudoBase = {
    id: l.id,
    projetoId: l.projetoId,
    nome: l.nome,
    versao: l.versao,
    criadoEm: l.createdAt,
    atualizadoEm: l.updatedAt,
    criadoPor: l.criadoPor.name,
    atualizadoPor: l.atualizadoPor.name,
  };
  if (tipoDaLinha(l.tipo) === TIPO_ESTUDO_CARGAS_DEMANDA) {
    return { ...base, tipo: TIPO_ESTUDO_CARGAS_DEMANDA, conteudo: lerConteudoCargasDemanda(l.conteudo) };
  }
  if (tipoDaLinha(l.tipo) === TIPO_ESTUDO_VENTO) {
    return { ...base, tipo: TIPO_ESTUDO_VENTO, conteudo: lerConteudoVento(l.conteudo) };
  }
  if (tipoDaLinha(l.tipo) === TIPO_ESTUDO_VENTO_GALPAO) {
    return { ...base, tipo: TIPO_ESTUDO_VENTO_GALPAO, conteudo: lerConteudoGalpao(l.conteudo) };
  }
  if (tipoDaLinha(l.tipo) === TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA) {
    return { ...base, tipo: TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA, conteudo: lerConteudoCobertura(l.conteudo) };
  }
  if (tipoDaLinha(l.tipo) === TIPO_ESTUDO_VENTO_ARCO) {
    return { ...base, tipo: TIPO_ESTUDO_VENTO_ARCO, conteudo: lerConteudoArco(l.conteudo) };
  }
  return { ...base, tipo: "cargas_eletricas", conteudo: lerConteudo(l.conteudo) };
}

export const ROTULO_ACAO_ESTUDO: Record<string, string> = {
  "criar-estudo": "Criou o estudo",
  "duplicar-estudo": "Criou o estudo como cópia",
  "salvar-estudo": "Salvou alterações",
  "ler-modelos-vento": "Leu os modelos IFC",
  "ler-terreno-vento": "Leu o terreno",
  "salvar-memoria-vento": "Salvou a memória nos arquivos do projeto",
  "salvar-memoria-vento-galpao": "Salvou a memória nos arquivos do projeto",
  "salvar-memoria-vento-cobertura-isolada": "Salvou a memória nos arquivos do projeto",
  "salvar-memoria-vento-arco": "Salvou a memória nos arquivos do projeto",
};

export type AlteracaoEstudo = { id: string; quando: Date; quem: string; oQue: string };

/** Últimas 20 entradas do AuditLog do estudo (quem, quando, o quê) — sem diff campo a campo. */
export async function alteracoesDoEstudo(estudoId: string): Promise<AlteracaoEstudo[]> {
  const logs = await prisma.auditLog.findMany({
    where: { modulo: "estudos", entidadeId: estudoId, resultado: "sucesso", acao: { in: Object.keys(ROTULO_ACAO_ESTUDO) } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, createdAt: true, acao: true, user: { select: { name: true } } },
  });
  return logs.map((l) => ({ id: l.id, quando: l.createdAt, quem: l.user?.name ?? "—", oQue: ROTULO_ACAO_ESTUDO[l.acao] ?? l.acao }));
}
