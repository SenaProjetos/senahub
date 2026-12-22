import "server-only";

import { ActionError } from "@/lib/action-error";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";
import { veModelosDoProjeto } from "@/modules/coordenacao/acesso";
import { modelosCoordenacao } from "@/modules/coordenacao/queries";
import type { Direcao } from "@/modules/ferramentas/calc/vento/tipos";

import { TIPO_ESTUDO_VENTO, tipoVento, type TipoVento } from "../acesso";
import { exigirAcesso, MOTIVO_ESTUDO_INEXISTENTE } from "../service";
import { tipoDaLinha } from "../tipos";
import type { ConteudoVento } from "./conteudo";
import { extrairGeometria } from "./extracao";
import type { GeometriaIfc } from "./geometria-ifc";
import { geometriaAoMilimetro, motivoParaNaoLer, opcoesDeModelo, vigenteDaSerie, type ModeloIfcOpcao } from "./modelos-ifc";
import { pedirFolhas, perfisDoTerreno } from "./terreno/service";
import type { AmostraPerfil } from "./terreno/perfil";
import type { Modelos3dDoEstudo, SituacaoModelo3d } from "./vista-3d";

/**
 * Leituras do estudo de vento que rodam no servidor: os IFCs do projeto (child process) e o terreno (folhas do ANADEM
 * em disco). Nada é gravado aqui — a tela põe o resultado no documento e salva pelo `salvarEstudoAction`. A leitura dos
 * IFCs e a do terreno conferem o acesso de ESCRITA ao estudo (a leitura serve para editar). `modelos3dDoEstudo` é da
 * página do estudo, que já conferiu o acesso de leitura: ela só confere o acesso ao visualizador (o da rota do `.frag`).
 */

export const MOTIVO_NAO_E_VENTO = "Este estudo não é de vento.";
export const FRASE_FOLHAS_PEDIDAS =
  "As folhas do terreno foram pedidas ao servidor e a baixa roda em segundo plano (pode levar alguns minutos). Leia o terreno de novo depois.";
export const FRASE_FOLHAS_GESTOR =
  "Quem gere as ferramentas precisa baixar essas folhas do terreno antes da leitura. Enquanto isso, informe o S1 de cada direção à mão.";
export const FRASE_SEM_DADO =
  "O terreno não tem dado no ponto da obra (fora da cobertura do ANADEM). Informe o S1 de cada direção à mão.";

async function estudoDeVento(estudoId: string): Promise<{ projetoId: string }> {
  const e = await prisma.estudoProjeto.findUnique({ where: { id: estudoId }, select: { projetoId: true, tipo: true } });
  if (!e) throw new ActionError(MOTIVO_ESTUDO_INEXISTENTE);
  if (tipoDaLinha(e.tipo) !== TIPO_ESTUDO_VENTO) throw new ActionError(MOTIVO_NAO_E_VENTO);
  return { projetoId: e.projetoId };
}

/** Estudo de qualquer tipo da família vento (`TIPOS_VENTO`): o terreno serve ao edifício e ao galpão. */
async function estudoDaFamiliaVento(estudoId: string): Promise<{ projetoId: string; tipo: TipoVento }> {
  const e = await prisma.estudoProjeto.findUnique({ where: { id: estudoId }, select: { projetoId: true, tipo: true } });
  if (!e) throw new ActionError(MOTIVO_ESTUDO_INEXISTENTE);
  const tipo = tipoDaLinha(e.tipo);
  if (!tipoVento(tipo)) throw new ActionError(MOTIVO_NAO_E_VENTO);
  return { projetoId: e.projetoId, tipo };
}

/** IFCs de disciplina do projeto que o estudo pode ler (versão vigente, fora da lixeira). */
export async function modelosParaVento(projetoId: string): Promise<ModeloIfcOpcao[]> {
  return opcoesDeModelo(await modelosCoordenacao(projetoId));
}

/** Vigente da série de cada upload lido pelo estudo (para "O modelo mudou desde a leitura"). */
export async function vigentesDosModelos(
  projetoId: string,
  doc: ConteudoVento,
  opcoes: readonly ModeloIfcOpcao[],
): Promise<{ estrutural: string | null; arquitetura: string | null }> {
  const vigente = async (id: string | null) => {
    if (id === null) return null;
    // `findUnique` enxerga a lixeira e a versão substituída: é a série do arquivo lido que interessa.
    const u = await prisma.upload.findUnique({
      where: { id },
      select: { disciplinaId: true, nomeArquivo: true, disciplina: { select: { projetoId: true } } },
    });
    return u && u.disciplina.projetoId === projetoId ? vigenteDaSerie(opcoes, u) : null;
  };
  return { estrutural: await vigente(doc.modelos.estruturalUploadId), arquitetura: await vigente(doc.modelos.arquiteturaUploadId) };
}

/**
 * Para a vista 3D do Resultado: se a pessoa pode abrir modelos no visualizador e a situação da conversão `.frag` de cada
 * upload pedido (só os DESTE projeto). O acesso é o MESMO da rota `/api/coordenacao/frag/[uploadId]` (`coordenacao:ver`
 * + enxergar o projeto), sem alargá-la: quem edita o estudo sem esse acesso vê só as caixas e as setas.
 */
export async function modelos3dDoEstudo(
  user: SessionUser,
  projetoId: string,
  uploadIds: readonly string[],
): Promise<Modelos3dDoEstudo> {
  const acesso = (await can(user, "coordenacao", "ver")) && (await veModelosDoProjeto(user, projetoId));
  if (!acesso || uploadIds.length === 0) return { acesso, situacao: {} };
  const conversoes = await prisma.conversaoModelo.findMany({
    where: { uploadId: { in: [...new Set(uploadIds)] }, upload: { disciplina: { projetoId } } },
    select: { uploadId: true, status: true, caminhoFrag: true },
  });
  const situacao: Record<string, SituacaoModelo3d> = {};
  for (const c of conversoes) {
    if (!c.uploadId) continue;
    const pronto = c.status === "concluido" && !!c.caminhoFrag;
    situacao[c.uploadId] = pronto ? "pronto" : c.status === "fila" || c.status === "processando" ? "convertendo" : "nao_convertido";
  }
  return { acesso, situacao };
}

/**
 * Lê os IFCs escolhidos. Os ids vêm do navegador: só passa modelo vigente DESTE projeto (a lista da Coordenação), e a
 * recusa acontece antes de abrir qualquer processo.
 */
export async function lerModelosDoEstudo(
  user: SessionUser,
  i: { estudoId: string; estruturalUploadId: string; arquiteturaUploadId: string | null },
): Promise<{ geometrias: GeometriaIfc[] }> {
  const { projetoId } = await estudoDeVento(i.estudoId);
  await exigirAcesso(user, projetoId, true, TIPO_ESTUDO_VENTO);
  const motivo = motivoParaNaoLer(await modelosParaVento(projetoId), i.estruturalUploadId, i.arquiteturaUploadId);
  if (motivo) throw new ActionError(motivo);
  // Um de cada vez: cada leitura é um processo pesado (web-ifc).
  const geometrias = [geometriaAoMilimetro(await extrairGeometria(i.estruturalUploadId))];
  if (i.arquiteturaUploadId) geometrias.push(geometriaAoMilimetro(await extrairGeometria(i.arquiteturaUploadId)));
  return { geometrias };
}

export type LeituraDoTerreno =
  | { ok: true; perfis: Record<Direcao, AmostraPerfil[]>; avisos: Partial<Record<Direcao, string>> }
  | { ok: false; faltam: string[]; pedido: boolean; semDado: Direcao[]; mensagem: string };

/**
 * Perfis do terreno nas quatro direções. As coordenadas vêm da tela (já validadas pela action) e só servem para ler as
 * folhas em disco — nunca saem do servidor. Faltando folha: quem gere as ferramentas dispara a baixa (só o nome da
 * folha vai ao servidor da ANA); os demais recebem a lista e a frase de que um gestor precisa baixá-las.
 */
export async function lerTerrenoDoEstudo(
  user: SessionUser,
  i: { estudoId: string; latitude: number; longitude: number; anguloEixoUGraus: number; norteGraus: number },
): Promise<LeituraDoTerreno> {
  const { projetoId, tipo } = await estudoDaFamiliaVento(i.estudoId);
  await exigirAcesso(user, projetoId, true, tipo);
  const r = await perfisDoTerreno(i.latitude, i.longitude, i.anguloEixoUGraus, i.norteGraus);
  if (r.ok) return { ok: true, perfis: r.perfis, avisos: r.avisos };
  if (r.faltam.length > 0) {
    const gere = await can(user, "ferramentas", "gerir");
    if (gere) await pedirFolhas(r.faltam);
    return { ok: false, faltam: r.faltam, pedido: gere, semDado: [], mensagem: gere ? FRASE_FOLHAS_PEDIDAS : FRASE_FOLHAS_GESTOR };
  }
  return { ok: false, faltam: [], pedido: false, semDado: r.semDado, mensagem: FRASE_SEM_DADO };
}
