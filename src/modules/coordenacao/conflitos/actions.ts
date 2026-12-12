"use server";

import { revalidatePath } from "next/cache";
import { defineAction } from "@/lib/with-action";
import * as svc from "@/modules/coordenacao/conflitos/service";
import { conflitosDoTeste, conjuntosDoProjeto, testesDoProjeto } from "@/modules/coordenacao/conflitos/queries";
import { ajustesDoRelatorio, gravarAjustesDoRelatorio } from "@/modules/coordenacao/conflitos/relatorio-ajustes-service";
import { CHAVE_AJUSTES_RELATORIO } from "@/modules/coordenacao/conflitos/relatorio/ajustes";
import { ajustesSchema } from "@/modules/coordenacao/conflitos/relatorio/ajustes-schema";
import {
  atribuirSchema,
  comentarSchema,
  criarConjuntoSchema,
  criarGrupoSchema,
  criarTesteSchema,
  editarGrupoSchema,
  idConjuntoSchema,
  idGrupoSchema,
  idTesteSchema,
  moverParaGrupoSchema,
  mudarSituacaoSchema,
  registrarExecucaoSchema,
  salvarRegraSchema,
} from "@/modules/coordenacao/conflitos/schemas";

/**
 * Testes de conflito salvos (Clash Detective do Navisworks). Ler = `coordenacao:ver`; o resto = `coordenacao:gerir`. O
 * serviço confere que a pessoa enxerga o projeto. Cada escrita devolve o estado novo para a tela trocar o dela.
 */

const base = { modulo: "coordenacao", recurso: "coordenacao", interno: true } as const;

function revalidar(projetoId: string) {
  revalidatePath(`/projetos/${projetoId}/coordenacao`);
}

export const lerConflitosDoTeste = defineAction(
  { ...base, permissao: "ver", acao: "ler-conflitos-teste", schema: idTesteSchema, audit: false },
  async (input, { user }) => {
    await svc.exigirTeste(user, input.testeId);
    return conflitosDoTeste(input.testeId);
  },
);

export const criarTesteConflito = defineAction(
  {
    ...base,
    permissao: "gerir",
    acao: "criar-teste-conflito",
    entidade: "TesteConflito",
    schema: criarTesteSchema,
    entidadeId: (d) => (d as { teste: { id: string } }).teste.id,
  },
  async (input, { user }) => {
    const { projetoId, ...regra } = input;
    const teste = await svc.criarTeste(user, projetoId, regra);
    revalidar(projetoId);
    return { teste, testes: await testesDoProjeto(projetoId) };
  },
);

export const salvarRegraTesteConflito = defineAction(
  {
    ...base,
    permissao: "gerir",
    acao: "salvar-regra-teste-conflito",
    entidade: "TesteConflito",
    schema: salvarRegraSchema,
    entidadeId: (_d, i) => i.testeId,
  },
  async (input, { user }) => {
    const { testeId, versao, ...regra } = input;
    const r = await svc.salvarRegra(user, testeId, versao, regra);
    revalidar(r.projetoId);
    return { apagados: r.apagados, testes: await testesDoProjeto(r.projetoId) };
  },
);

export const excluirTesteConflito = defineAction(
  {
    ...base,
    permissao: "gerir",
    acao: "excluir-teste-conflito",
    entidade: "TesteConflito",
    schema: idTesteSchema,
    entidadeId: (_d, i) => i.testeId,
  },
  async (input, { user }) => {
    const r = await svc.excluirTeste(user, input.testeId);
    revalidar(r.projetoId);
    return { testes: await testesDoProjeto(r.projetoId) };
  },
);

export const registrarExecucaoTeste = defineAction(
  {
    ...base,
    permissao: "gerir",
    acao: "rodar-teste-conflito",
    entidade: "TesteConflito",
    schema: registrarExecucaoSchema,
    entidadeId: (_d, i) => i.testeId,
    // O resultado inteiro não vai para a auditoria: só quantos.
    redact: ["itens", "nomes"],
  },
  async (input, { user }) => {
    const r = await svc.registrarExecucao(user, input);
    revalidar(r.projetoId);
    return {
      resumo: { novos: r.novos, ativos: r.ativos, resolvidos: r.resolvidos, total: r.total },
      testes: await testesDoProjeto(r.projetoId),
      ...(await conflitosDoTeste(input.testeId)),
    };
  },
);

/** Depois de mudar conflitos: a lista do teste e a contagem dos testes, já atualizadas. */
async function estadoDoTeste(projetoId: string, testeId: string) {
  revalidar(projetoId);
  return { testes: await testesDoProjeto(projetoId), ...(await conflitosDoTeste(testeId)) };
}

export const mudarSituacaoConflitos = defineAction(
  { ...base, permissao: "gerir", acao: "situacao-conflitos", entidade: "ConflitoTeste", schema: mudarSituacaoSchema },
  async (input, { user }) => {
    const r = await svc.mudarSituacao(user, input.ids, input.situacao);
    return { atualizados: r.atualizados, ...(await estadoDoTeste(r.projetoId, r.testeId)) };
  },
);

export const atribuirConflitos = defineAction(
  { ...base, permissao: "gerir", acao: "atribuir-conflitos", entidade: "ConflitoTeste", schema: atribuirSchema },
  async (input, { user }) => {
    const r = await svc.atribuir(user, input.ids, input.disciplinaId);
    return { atualizados: r.atualizados, ...(await estadoDoTeste(r.projetoId, r.testeId)) };
  },
);

export const comentarConflito = defineAction(
  {
    ...base,
    permissao: "gerir",
    acao: "comentar-conflito",
    entidade: "ConflitoTeste",
    schema: comentarSchema,
    entidadeId: (_d, i) => i.id,
  },
  async (input, { user }) => {
    const r = await svc.comentar(user, input.id, input.comentario);
    revalidar(r.projetoId);
    return { id: input.id };
  },
);

export const criarGrupoConflitos = defineAction(
  { ...base, permissao: "gerir", acao: "criar-grupo-conflitos", entidade: "GrupoConflito", schema: criarGrupoSchema },
  async (input, { user }) => {
    const r = await svc.criarGrupo(user, input.testeId, input.nome, input.ids);
    return { grupoId: r.grupoId, ...(await estadoDoTeste(r.projetoId, input.testeId)) };
  },
);

export const moverConflitosParaGrupo = defineAction(
  { ...base, permissao: "gerir", acao: "mover-conflitos-grupo", entidade: "ConflitoTeste", schema: moverParaGrupoSchema },
  async (input, { user }) => {
    const r = await svc.moverParaGrupo(user, input.ids, input.grupoId);
    return { atualizados: r.atualizados, ...(await estadoDoTeste(r.projetoId, r.testeId)) };
  },
);

export const editarGrupoConflitos = defineAction(
  {
    ...base,
    permissao: "gerir",
    acao: "editar-grupo-conflitos",
    entidade: "GrupoConflito",
    schema: editarGrupoSchema,
    entidadeId: (_d, i) => i.grupoId,
  },
  async (input, { user }) => {
    const r = await svc.editarGrupo(user, input.grupoId, input.nome, input.comentario);
    revalidar(r.projetoId);
    return { grupoId: input.grupoId };
  },
);

export const excluirGrupoConflitos = defineAction(
  {
    ...base,
    permissao: "gerir",
    acao: "excluir-grupo-conflitos",
    entidade: "GrupoConflito",
    schema: idGrupoSchema,
    entidadeId: (_d, i) => i.grupoId,
  },
  async (input, { user }) => {
    const r = await svc.excluirGrupo(user, input.grupoId);
    revalidar(r.projetoId);
    return { grupoId: input.grupoId };
  },
);

export const criarConjuntoSelecao = defineAction(
  {
    ...base,
    permissao: "gerir",
    acao: "criar-conjunto-selecao",
    entidade: "ConjuntoSelecaoCoordenacao",
    schema: criarConjuntoSchema,
    entidadeId: (d) => (d as { id: string }).id,
  },
  async (input, { user }) => {
    const c = await svc.criarConjunto(user, input.projetoId, input.nome, input.criterios);
    revalidar(input.projetoId);
    return { id: c.id, conjuntos: await conjuntosDoProjeto(input.projetoId) };
  },
);

export const excluirConjuntoSelecao = defineAction(
  {
    ...base,
    permissao: "gerir",
    acao: "excluir-conjunto-selecao",
    entidade: "ConjuntoSelecaoCoordenacao",
    schema: idConjuntoSchema,
    entidadeId: (_d, i) => i.conjuntoId,
  },
  async (input, { user }) => {
    const r = await svc.excluirConjunto(user, input.conjuntoId);
    revalidar(r.projetoId);
    return { conjuntos: await conjuntosDoProjeto(r.projetoId) };
  },
);

/**
 * Ajustes do relatório de conflitos (limites da gravidade e logo da faixa). Valem para todos os projetos; quem gerencia a
 * coordenação muda. Não depende de projeto: a página de cada projeto lê de novo no próximo carregamento.
 */
export const salvarAjustesRelatorioConflitos = defineAction(
  {
    ...base,
    permissao: "gerir",
    acao: "salvar-ajustes-relatorio-conflitos",
    entidade: "ConfigSistema",
    schema: ajustesSchema,
    entidadeId: () => CHAVE_AJUSTES_RELATORIO,
    capturarAntes: async () => ajustesDoRelatorio(),
  },
  async (input) => {
    await gravarAjustesDoRelatorio(input);
    return ajustesDoRelatorio();
  },
);
