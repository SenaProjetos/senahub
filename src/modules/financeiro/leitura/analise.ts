/**
 * O que depende do cadastro, decidido sem I/O: de que lado a empresa está no documento (receita × despesa), qual
 * documento identifica o contato e por que um lançamento existente parece o mesmo. `service.ts` carrega os dados e
 * chama estas regras. Puro.
 */
const so = (t: string | null | undefined) => (t ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");

export type Lado = "receita" | "despesa";

/**
 * A empresa emitiu a nota → é receita; a empresa é a tomadora/destinatária → despesa. Sem CNPJ da empresa
 * configurado, ou sem a empresa no documento, não decide (`null`): fica o tipo que a pessoa escolheu.
 */
export function tipoPelaEmpresa(cnpjEmpresa: string | null, emitente: string | null, destinatario: string | null): Lado | null {
  const empresa = so(cnpjEmpresa);
  if (!empresa) return null;
  if (so(emitente) === empresa) return "receita";
  if (so(destinatario) === empresa) return "despesa";
  return null;
}

/**
 * O documento do OUTRO lado: na despesa quem emitiu/cobra, na receita o tomador. Sem ele, o primeiro CNPJ/CPF visto
 * no texto que não seja o da empresa.
 */
export function documentoDoContato(
  tipo: Lado,
  cnpjEmpresa: string | null,
  emitente: string | null,
  destinatario: string | null,
  vistos: readonly string[] = [],
): string | null {
  const empresa = so(cnpjEmpresa);
  const direto = so(tipo === "despesa" ? emitente : destinatario);
  if (direto && direto !== empresa) return direto;
  // O documento do NOSSO lado (destinatário na despesa, emitente na receita) também não é o contato.
  const nosso = so(tipo === "despesa" ? destinatario : emitente);
  const candidatos = [...new Set(vistos.map(so).filter((d) => d && d !== empresa && d !== nosso))];
  // Sem o CNPJ da empresa, dois documentos no texto podem ser o nosso e o do contato: não dá para escolher.
  if (!empresa && candidatos.length > 1) return null;
  return candidatos[0] ?? null;
}

export const AVISO_EMPRESA_SEM_CNPJ =
  "O CNPJ da empresa não está em Configurações → Empresa: o sistema não sabe se o documento é receita ou despesa nem qual lado é o contato.";

export type MotivoDuplicidade = "chave" | "numero" | "valor";

export const FRASE_DUPLICIDADE: Readonly<Record<MotivoDuplicidade, string>> = {
  chave: "Mesma chave de acesso",
  numero: "Mesmo número de documento e mesmo contato",
  valor: "Mesmo valor e contato, vencimento a até 5 dias, em aberto",
};

const FORCA: Readonly<Record<MotivoDuplicidade, number>> = { chave: 0, numero: 1, valor: 2 };

/** Ordena os achados pela força do motivo (chave, número, valor), mantendo a ordem original dentro de cada um. */
export function maisFortesPrimeiro<T extends { motivo: MotivoDuplicidade }>(achados: readonly T[]): T[] {
  return achados.map((a, i) => ({ a, i })).sort((x, y) => FORCA[x.a.motivo] - FORCA[y.a.motivo] || x.i - y.i).map((x) => x.a);
}

export type Candidato = {
  status: string;
  valorCentavos: number;
  vencimento: string | null;
  chaveNfe: string | null;
  numeroDocumento: string | null;
  contatoId: string | null;
};

export type Entrada = {
  valorCentavos: number | null;
  vencimento: string | null;
  chaveNfe: string | null;
  numeroDocumento: string | null;
  contatoId: string | null;
};

const ABERTO = new Set(["previsto", "aguardando_aprovacao"]);
const DIA = 86_400_000;

const numeroIgual = (a: string | null, b: string | null) => {
  const x = so(a).replace(/^0+/, "");
  const y = so(b).replace(/^0+/, "");
  return x !== "" && x === y;
};

/** Por que `c` parece o mesmo lançamento que a leitura vai criar; `null` = não parece. Cancelado nunca conta. */
export function motivoDuplicidade(c: Candidato, e: Entrada): MotivoDuplicidade | null {
  if (c.status === "cancelado") return null;
  if (e.chaveNfe && c.chaveNfe && so(e.chaveNfe) === so(c.chaveNfe)) return "chave";
  if (!e.contatoId || c.contatoId !== e.contatoId) return null;
  if (numeroIgual(e.numeroDocumento, c.numeroDocumento)) return "numero";
  if (
    ABERTO.has(c.status) &&
    e.valorCentavos != null &&
    e.valorCentavos === c.valorCentavos &&
    e.vencimento &&
    c.vencimento &&
    Math.abs(Date.parse(`${e.vencimento}T00:00:00Z`) - Date.parse(`${c.vencimento}T00:00:00Z`)) <= 5 * DIA
  )
    return "valor";
  return null;
}

/** Forma de pagamento cadastrada pelo nome lido ("PIX", "Boleto"), sem caixa nem acento. */
export function formaPeloNome<T extends { id: string; nome: string }>(formas: readonly T[], nome: string | null | undefined): T | null {
  if (!nome) return null;
  const dobrar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const alvo = dobrar(nome);
  return formas.find((f) => dobrar(f.nome) === alvo) ?? formas.find((f) => dobrar(f.nome).includes(alvo)) ?? null;
}

// Tipos da resposta da análise (o servidor monta; a tela lê — aqui para o cliente não importar o service).

export type ContatoAchado = { tipo: "fornecedor" | "cliente"; id: string; nome: string };

export type Duplicado = {
  id: string;
  descricao: string;
  valor: number;
  vencimento: string | null;
  status: string;
  motivo: MotivoDuplicidade;
  frase: string;
};

export type AnaliseLeitura = {
  /** O tipo pelo documento (empresa emitiu = receita); `null` = o documento não diz. */
  tipo: Lado | null;
  contato: ContatoAchado | null;
  /** Documento + nome lidos que não estão no cadastro (a tela oferece cadastrar o fornecedor). */
  contatoNovo: { documento: string; nome: string | null } | null;
  formaId: string | null;
  duplicados: Duplicado[];
  /** Avisos do servidor para o painel (ex.: CNPJ da empresa não configurado). */
  avisos: string[];
};
