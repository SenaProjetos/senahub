import "server-only";
import { prisma } from "@/lib/prisma";
import { CAMPOS, variantesDoValor } from "@/lib/campos";
import { soDigitos } from "@/lib/documento";
import { dadosEmpresa } from "@/modules/configuracoes/empresa/queries";
import { SEM_TRANSFERENCIA } from "@/modules/financeiro/natureza";
import {
  type AnaliseLeitura,
  AVISO_EMPRESA_SEM_CNPJ,
  type Candidato,
  type ContatoAchado,
  type Duplicado,
  documentoDoContato,
  FRASE_DUPLICIDADE,
  formaPeloNome,
  type Lado,
  motivoDuplicidade,
  maisFortesPrimeiro,
  tipoPelaEmpresa,
} from "./analise";

/**
 * O lado do servidor da leitura de documento: casa o que foi lido com o cadastro (empresa, fornecedor/cliente,
 * forma de pagamento) e procura lançamento que pareça o mesmo. Só lê — não grava nada. O arquivo nunca chega
 * aqui: o navegador leu e manda só os campos.
 */

export type EntradaAnalise = {
  /** O tipo escolhido no formulário (vale quando a empresa não aparece no documento). */
  tipo: Lado;
  valor: number | null;
  vencimento: string | null;
  numeroDocumento: string | null;
  chaveNfe: string | null;
  emitente: { documento: string | null; nome: string | null } | null;
  destinatario: { documento: string | null; nome: string | null } | null;
  documentosVistos: string[];
  forma: string | null;
};

export type { AnaliseLeitura, ContatoAchado, Duplicado } from "./analise";

const centavos = (v: number) => Math.round(v * 100);
const dia = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

async function acharContato(tipo: Lado, documento: string): Promise<ContatoAchado | null> {
  if (tipo === "despesa") {
    const f = await prisma.fornecedor.findFirst({
      where: { documento: { in: variantesDoValor(CAMPOS.cpfCnpj, documento) } },
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
      select: { id: true, nome: true },
    });
    return f ? { tipo: "fornecedor", id: f.id, nome: f.nome } : null;
  }
  // Cliente.documento guarda só dígitos (CRM ADR-03); variantes cobrem as linhas antigas.
  const c = await prisma.cliente.findFirst({
    where: { documento: { in: [soDigitos(documento), ...variantesDoValor(CAMPOS.cpfCnpj, documento)] } },
    orderBy: [{ ativo: "desc" }, { nome: "asc" }],
    select: { id: true, nome: true },
  });
  return c ? { tipo: "cliente", id: c.id, nome: c.nome } : null;
}

const SELECT_DUPLICADO = {
  id: true,
  descricao: true,
  valor: true,
  vencimento: true,
  data: true,
  status: true,
  chaveNfe: true,
  numeroDocumento: true,
  fornecedorId: true,
  clienteId: true,
} as const;

async function procurarDuplicados(tipo: Lado, e: EntradaAnalise, contatoId: string | null): Promise<Duplicado[]> {
  if (!e.chaveNfe && !contatoId) return [];
  const base = { tipo, status: { not: "cancelado" as const }, ...SEM_TRANSFERENCIA };
  // Duas consultas: a da chave sem teto (é a prova mais forte e não pode cair fora por causa dos 200 títulos mais
  // recentes do contato) e a do contato. natureza-ok: só procura o mesmo título para avisar; não soma nada.
  const porChave = e.chaveNfe
    ? await prisma.lancamento.findMany({ where: { ...base, chaveNfe: e.chaveNfe }, take: 20, select: SELECT_DUPLICADO })
    : [];
  const porContato = contatoId
    ? await prisma.lancamento.findMany({
        where: { ...base, ...(tipo === "despesa" ? { fornecedorId: contatoId } : { clienteId: contatoId }) },
        orderBy: { data: "desc" },
        take: 200,
        select: SELECT_DUPLICADO,
      })
    : [];
  const vistos = new Set<string>();
  const linhas = [...porChave, ...porContato].filter((l) => (vistos.has(l.id) ? false : (vistos.add(l.id), true)));
  const entrada = {
    valorCentavos: e.valor != null ? centavos(e.valor) : null,
    vencimento: e.vencimento,
    chaveNfe: e.chaveNfe,
    numeroDocumento: e.numeroDocumento,
    contatoId,
  };
  const achados: Duplicado[] = [];
  for (const l of linhas) {
    const c: Candidato = {
      status: l.status,
      valorCentavos: centavos(Number(l.valor)),
      vencimento: dia(l.vencimento),
      chaveNfe: l.chaveNfe,
      numeroDocumento: l.numeroDocumento,
      contatoId: tipo === "despesa" ? l.fornecedorId : l.clienteId,
    };
    const motivo = motivoDuplicidade(c, entrada);
    if (!motivo) continue;
    achados.push({
      id: l.id,
      descricao: l.descricao,
      valor: Number(l.valor),
      vencimento: dia(l.vencimento) ?? dia(l.data),
      status: l.status,
      motivo,
      frase: FRASE_DUPLICIDADE[motivo],
    });
  }
  // O corte em 5 vem depois de ordenar pela força do motivo: cinco "mesmo valor" não escondem a mesma chave.
  return maisFortesPrimeiro(achados).slice(0, 5);
}

export async function analisarLeitura(e: EntradaAnalise): Promise<AnaliseLeitura> {
  const empresa = await dadosEmpresa();
  const cnpjEmpresa = empresa?.cnpj ?? null;
  const pelaEmpresa = tipoPelaEmpresa(cnpjEmpresa, e.emitente?.documento ?? null, e.destinatario?.documento ?? null);
  const tipo = pelaEmpresa ?? e.tipo;
  const documento = documentoDoContato(tipo, cnpjEmpresa, e.emitente?.documento ?? null, e.destinatario?.documento ?? null, e.documentosVistos);
  const contato = documento ? await acharContato(tipo, documento) : null;
  const nomeLido = tipo === "despesa" ? (e.emitente?.nome ?? null) : (e.destinatario?.nome ?? null);
  const formas = e.forma ? await prisma.formaPagamento.findMany({ where: { ativo: true }, select: { id: true, nome: true } }) : [];
  return {
    tipo: pelaEmpresa,
    contato,
    contatoNovo: !contato && documento ? { documento, nome: nomeLido } : null,
    formaId: formaPeloNome(formas, e.forma)?.id ?? null,
    duplicados: await procurarDuplicados(tipo, e, contato?.id ?? null),
    avisos: cnpjEmpresa ? [] : [AVISO_EMPRESA_SEM_CNPJ],
  };
}
