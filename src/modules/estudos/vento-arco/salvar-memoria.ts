import "server-only";

import { ActionError } from "@/lib/action-error";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";
import { MemoriaBloqueadaError } from "@/modules/ferramentas/export-util";

import { TIPO_ESTUDO_VENTO_ARCO } from "../acesso";
import { memoriaDoEstudoVentoArco } from "../memoria";
import { exigirAcesso, MOTIVO_ESTUDO_INEXISTENTE } from "../service";
import { tipoDaLinha } from "../tipos";
import { gravarMemoriaNosArquivos, MOTIVO_CONTEUDO_ILEGIVEL } from "../vento/salvar-memoria";
import { MOTIVO_PENDENCIAS_NA_MEMORIA } from "./entrada-do-estudo";

const MOTIVO_NAO_E_ARCO = "Este estudo não é de vento em cobertura em arco.";

/**
 * "Salvar nos arquivos do projeto" do estudo de vento em cobertura em arco: o mesmo caminho do edifício, do galpão e da
 * cobertura isolada — o PDF da memória (só com zero pendências, a aprovação das leituras incluída) vira um `Documento` novo
 * "Memória de vento — <estudo>" no Geral do projeto, categoria "Memórias de cálculo". Escrita com as permissões do Estudos
 * (`exigirAcesso` de escrita).
 */
export async function salvarMemoriaVentoArcoNosArquivos(
  user: SessionUser,
  estudoId: string,
): Promise<{ documentoId: string; projetoId: string }> {
  const estudo = await prisma.estudoProjeto.findUnique({
    where: { id: estudoId },
    select: { projetoId: true, tipo: true, nome: true, projeto: { select: { clienteId: true } } },
  });
  if (!estudo) throw new ActionError(MOTIVO_ESTUDO_INEXISTENTE);
  if (tipoDaLinha(estudo.tipo) !== TIPO_ESTUDO_VENTO_ARCO) throw new ActionError(MOTIVO_NAO_E_ARCO);
  await exigirAcesso(user, estudo.projetoId, true, TIPO_ESTUDO_VENTO_ARCO);

  let memoria;
  try {
    memoria = await memoriaDoEstudoVentoArco(user, estudoId);
  } catch (e) {
    if (e instanceof MemoriaBloqueadaError) throw new ActionError(MOTIVO_PENDENCIAS_NA_MEMORIA);
    throw e;
  }
  if (!memoria) throw new ActionError(MOTIVO_CONTEUDO_ILEGIVEL);
  return gravarMemoriaNosArquivos(
    user,
    { projetoId: estudo.projetoId, nome: estudo.nome, clienteId: estudo.projeto.clienteId },
    memoria.doc,
    "Gerada pelo estudo de vento em cobertura em arco (NBR 6123:2023) do projeto.",
  );
}
