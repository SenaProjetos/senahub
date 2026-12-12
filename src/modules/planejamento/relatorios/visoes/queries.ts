import "server-only";

import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";
import type { ParametrosRelatorio } from "../parametros";
import { parametrosSchema } from "../parametros-schema";
import type { Alcance } from "../tipos";
import { parametrosParaQuemVe } from "./regras";

export type VisaoDTO = {
  id: string;
  nome: string;
  donoId: string;
  autor: string;
  compartilhada: boolean;
  versao: number;
  /** null = gravada num formato que não vale mais (não abre; só se exclui). */
  parametros: ParametrosRelatorio | null;
  /** Algum filtro da visão (pessoa de outra pessoa) não vale para quem vê e saiu dos parâmetros: a tela avisa. */
  filtrosOcultos: boolean;
};

const select = { id: true, nome: true, donoId: true, compartilhada: true, versao: true, parametros: true, dono: { select: { name: true } } } as const;

type Linha = { id: string; nome: string; donoId: string; compartilhada: boolean; versao: number; parametros: unknown; dono: { name: string } };

function dto(v: Linha, alcance: Alcance, viewerId: string): VisaoDTO {
  const p = parametrosSchema.safeParse(v.parametros);
  const visto = p.success ? parametrosParaQuemVe(p.data, alcance, viewerId) : null;
  return {
    id: v.id,
    nome: v.nome,
    donoId: v.donoId,
    autor: v.dono.name,
    compartilhada: v.compartilhada,
    versao: v.versao,
    parametros: visto?.parametros ?? null,
    filtrosOcultos: visto?.filtrosOcultos ?? false,
  };
}

/** As visões de quem vê (pessoais e compartilhadas) e as compartilhadas pelos outros, com o nome do autor. */
export async function visoesDoUsuario(viewer: SessionUser, alcance: Alcance): Promise<{ minhas: VisaoDTO[]; compartilhadas: VisaoDTO[] }> {
  const minhas = await prisma.visaoRelatorioHoras.findMany({ where: { donoId: viewer.id }, select, orderBy: { nome: "asc" } });
  const outras = await prisma.visaoRelatorioHoras.findMany({ where: { compartilhada: true, donoId: { not: viewer.id } }, select, orderBy: { nome: "asc" } });
  return { minhas: minhas.map((v) => dto(v, alcance, viewer.id)), compartilhadas: outras.map((v) => dto(v, alcance, viewer.id)) };
}
