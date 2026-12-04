/**
 * Carga inicial do dicionário de tarefas (I/O). Cria só o que falta — sistemas novos por sigla, itens por código — e
 * nunca altera nada que já existe: depois da primeira vez quem manda é a tela. Sem `gravar` só relata.
 * Roda pelo `npm run dicionario:carregar [-- --gravar]` e pelo `db:seed`.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import { versaoMaisRecente } from "@/modules/projetos/nomenclatura/versao";
import { ITENS_INICIAIS, SISTEMAS_NOVOS } from "./carga-inicial";
import { disciplinaPelaSigla } from "./carga";
import { nomeDoItem } from "./regras";

export type RelatorioCarga = {
  versao: number | null;
  sistemasCriados: string[];
  itensCriados: string[];
  itensExistentes: number;
  pulados: { codigo: string; motivo: string }[];
};

export async function carregarDicionario(db: PrismaClient, o: { gravar: boolean }): Promise<RelatorioCarga> {
  const versoes = await db.nomenclaturaVersao.findMany({
    where: { publicadaEm: { not: null } },
    select: { id: true, numero: true, nome: true, modelo: true, larguraNumero: true, sequenciaPor: true, vigenteDesde: true, publicadaEm: true },
  });
  const versao = versaoMaisRecente(versoes)?.numero ?? 1;
  const siglas = await db.siglaNomenclatura.findMany({
    select: { sigla: true, categoria: true, oficial: true, versaoDesde: true, versaoAte: true, disciplinaCatalogoId: true },
  });
  const disciplinas = await db.disciplinaCatalogo.findMany({ select: { id: true, versaoDesde: true, versaoAte: true } });

  const rel: RelatorioCarga = { versao, sistemasCriados: [], itensCriados: [], itensExistentes: 0, pulados: [] };

  // Sistemas novos (catálogo global), por sigla.
  const sistemasExistentes = new Set(
    (await db.eapCatalogo.findMany({ where: { categoria: "sistema", projetoId: null }, select: { sigla: true } })).map((s) => s.sigla),
  );
  for (const s of SISTEMAS_NOVOS) {
    if (sistemasExistentes.has(s.sigla)) continue;
    rel.sistemasCriados.push(s.sigla);
    if (o.gravar) await db.eapCatalogo.create({ data: { categoria: "sistema", sigla: s.sigla, nome: s.nome, projetoId: null } });
  }

  const catalogo = await db.eapCatalogo.findMany({
    where: { projetoId: null, categoria: { in: ["tipo_atividade", "sistema"] } },
    select: { id: true, categoria: true, sigla: true },
  });
  const tipoPorSigla = new Map(catalogo.filter((c) => c.categoria === "tipo_atividade").map((c) => [c.sigla, c.id]));
  const sistemaPorSigla = new Map(catalogo.filter((c) => c.categoria === "sistema").map((c) => [c.sigla, c.id]));
  const novosSistemas = new Set(rel.sistemasCriados);

  const existentes = new Map((await db.tarefaDicionario.findMany({ select: { id: true, codigo: true } })).map((i) => [i.codigo, i.id]));
  const criadosAgora = new Map<string, string>();

  for (const item of ITENS_INICIAIS) {
    if (existentes.has(item.codigo)) {
      rel.itensExistentes++;
      continue;
    }
    const disciplinaCatalogoId = item.siglaDisciplina ? disciplinaPelaSigla(item.siglaDisciplina, versao, siglas, disciplinas) : null;
    if (item.siglaDisciplina && !disciplinaCatalogoId) {
      rel.pulados.push({ codigo: item.codigo, motivo: `disciplina ${item.siglaDisciplina} não achada na versão ${versao}` });
      continue;
    }
    const tipoAtividadeId = tipoPorSigla.get(item.siglaTipo);
    if (!tipoAtividadeId) {
      rel.pulados.push({ codigo: item.codigo, motivo: `tipo de atividade ${item.siglaTipo} não achado` });
      continue;
    }
    const sistemaId = item.siglaSistema ? sistemaPorSigla.get(item.siglaSistema) : null;
    if (item.siglaSistema && !sistemaId && !(novosSistemas.has(item.siglaSistema) && !o.gravar)) {
      rel.pulados.push({ codigo: item.codigo, motivo: `sistema ${item.siglaSistema} não achado` });
      continue;
    }
    if (item.maeCodigo && !existentes.has(item.maeCodigo) && !ITENS_INICIAIS.some((x) => x.codigo === item.maeCodigo)) {
      rel.pulados.push({ codigo: item.codigo, motivo: `mãe ${item.maeCodigo} não achada` });
      continue;
    }
    rel.itensCriados.push(item.codigo);
    if (!o.gravar) continue;
    const criado = await db.tarefaDicionario.create({
      data: { codigo: item.codigo, nome: nomeDoItem(item.nome), disciplinaCatalogoId, tipoAtividadeId, sistemaId: sistemaId ?? null },
      select: { id: true },
    });
    criadosAgora.set(item.codigo, criado.id);
  }

  // Segunda passada: liga as variantes criadas agora à mãe (já existente ou criada agora).
  if (o.gravar) {
    for (const item of ITENS_INICIAIS) {
      const id = criadosAgora.get(item.codigo);
      if (!id || !item.maeCodigo) continue;
      const maeId = criadosAgora.get(item.maeCodigo) ?? existentes.get(item.maeCodigo);
      if (maeId) await db.tarefaDicionario.update({ where: { id }, data: { maeId } });
      else rel.pulados.push({ codigo: item.codigo, motivo: `criado sem mãe: ${item.maeCodigo} não existe` });
    }
  }
  return rel;
}

export function textoDoRelatorio(r: RelatorioCarga, gravou: boolean): string {
  const linhas = [
    `Dicionário de tarefas — versão de nomenclatura ${r.versao ?? "?"}${gravou ? "" : " (simulação: nada gravado)"}`,
    `  sistemas novos: ${r.sistemasCriados.length ? r.sistemasCriados.join(", ") : "nenhum"}`,
    `  itens ${gravou ? "criados" : "a criar"}: ${r.itensCriados.length}; já existiam: ${r.itensExistentes}`,
  ];
  for (const p of r.pulados) linhas.push(`  PULADO ${p.codigo}: ${p.motivo}`);
  return linhas.join("\n");
}
