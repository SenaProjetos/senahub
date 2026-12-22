/**
 * Verificações do "Enviar para análise" (A4 + D9). PURO: recebe a leitura do nome feita pelo motor
 * de nomenclatura (`interpretarNomeArquivo`) e os arquivos da revisão, e devolve TODOS os problemas de
 * uma vez, cada um dizendo o que corrigir — corrigir um por vez, reenviando, é o que a lista evita.
 *
 * Lista fixa para todos os projetos (decisão do dono), exceto o projeto em "Nomenclatura livre": nele o
 * nome segue o padrão de outro dono e as verificações do nome ficam de fora (`nomenclaturaLivre`). Os metadados vêm do nome, do carimbo e da
 * detecção; o único campo digitado é a descrição da revisão, obrigatória da R01 em diante.
 *
 * A conferência do código e da revisão do CARIMBO está em `carimbo.ts`. Aqui entra só a DESCRIÇÃO lida do
 * quadro de revisão do carimbo (`quadro-revisao.ts`, spec de 2026-10-21 §3): da R01 em diante, linha vazia
 * ou genérica bloqueia, e o projetista pode contestar a leitura digitando a descrição (`contestada`).
 */
import { rotuloRevisao } from "@/lib/utils";
import type { Interpretacao } from "@/modules/uploads/nomenclatura/interpretar";
import { ehDocumentoDeModelo } from "./escopo";
import { descricaoGenerica, textoDaRevisao, type QuadroRevisao } from "./quadro-revisao";

export type ArquivoParaEnvio = { nome: string; ext: string; hash: string };

export type EntradaEnvio = {
  /** Número interno da revisão (1 = R00). */
  numero: number;
  descricao: string | null;
  arquivos: readonly ArquivoParaEnvio[];
  /** Arquivos que valiam na revisão anterior do documento (para o hash), por extensão. */
  anteriores: readonly ArquivoParaEnvio[];
  /** Leitura do nome do documento pelo motor, com o padrão da versão de nomenclatura do projeto. */
  nome: Pick<Interpretacao, "casouPadrao" | "projeto" | "disciplina" | "fase" | "tipo" | "numero" | "revisao" | "avisos">;
  /** Campos que o padrão do projeto tem (`{disc}`, `{fase}`, `{tipo}`…). Vazio = projeto sem modelo (v1). */
  camposDoPadrao: readonly string[];
  /** O modelo do padrão, para a mensagem ("{proj}-SENA-{disc}-…"). */
  modelo: string | null;
  /** Código do projeto como está cadastrado (`260027`). Ausente = não confere o formato. */
  codigoProjeto?: string;
  /**
   * Projeto em "Nomenclatura livre" (`NomenclaturaConfig.exigir = false`): o nome segue o padrão de
   * outro dono (licitação segue o do órgão), então nada do que se lê do NOME bloqueia o envio.
   */
  nomenclaturaLivre?: boolean;
  /** O que o quadro de revisão do carimbo diz desta revisão; `null` = revisão sem PDF. */
  carimbo: DescricaoDoCarimbo | null;
  /** O projetista marcou "O carimbo foi lido errado": vale a descrição digitada. */
  contestada: boolean;
  /**
   * Exceção de administrador: o nome (padrão, siglas, código, revisão) e a descrição não bloqueiam. Continuam
   * valendo as travas de arquivo — sem arquivo, desenho sem PDF e arquivo idêntico ao da revisão anterior
   * (`problemasDeArquivoIgual`).
   */
  pularConferencias?: boolean;
  /**
   * Reemissão de revisão publicada (`reemissao.ts`): a descrição é a da revisão publicada e não muda, então não
   * se confere. Nome e travas de arquivo continuam valendo.
   */
  semDescricao?: boolean;
};

/** A descrição desta revisão no quadro de revisão do carimbo do PDF. */
export type DescricaoDoCarimbo =
  | { tipo: "lida"; texto: string }
  | { tipo: "vazia" }
  | { tipo: "generica"; texto: string }
  | { tipo: "sem_quadro" };

function ultimaLinhaComTexto(q: QuadroRevisao): string | null {
  return [...q.linhas].reverse().find((l) => l.texto.trim() !== "")?.texto ?? null;
}

/**
 * `numero` = número interno da revisão (1 = R00) → `textoDaRevisao(q, numero - 1)`; `revisaoDoCarimbo` já é
 * 0 = R00. Em "Nomenclatura livre" (licitação) o carimbo segue a numeração do órgão: a linha é a do
 * `REVISÃO:` lido do próprio carimbo e, sem ele, a última linha preenchida.
 */
export function descricaoDoCarimbo(p: {
  numero: number;
  quadro: QuadroRevisao | null;
  revisaoDoCarimbo: number | null;
  nomenclaturaLivre: boolean;
}): DescricaoDoCarimbo {
  if (!p.quadro) return { tipo: "sem_quadro" };
  const texto = p.nomenclaturaLivre
    ? p.revisaoDoCarimbo !== null
      ? textoDaRevisao(p.quadro, p.revisaoDoCarimbo)
      : ultimaLinhaComTexto(p.quadro)
    : textoDaRevisao(p.quadro, p.numero - 1);
  if (texto === null || texto.trim() === "") return { tipo: "vazia" };
  return descricaoGenerica(texto) ? { tipo: "generica", texto } : { tipo: "lida", texto };
}

/** O carimbo decide a descrição (não contestado e com quadro lido)? Mesmo critério no envio e na tela. */
export function descricaoVemDoCarimbo(carimbo: DescricaoDoCarimbo | null, contestada: boolean): boolean {
  return carimbo !== null && carimbo.tipo !== "sem_quadro" && !contestada;
}

export const motivoDescricaoVazia = (rotulo: string) => `Preencha no carimbo o que mudou nesta revisão (${rotulo}).`;
export const motivoDescricaoGenerica = (texto: string) =>
  `A descrição no carimbo (${texto}) não diz o que mudou. Escreva no carimbo o que foi alterado.`;
export const MOTIVO_DESCRICAO_DIGITADA_GENERICA = "A descrição não diz o que mudou. Escreva o que foi alterado nesta revisão.";
export const MOTIVO_SEM_DESCRICAO = "Descreva o que mudou nesta revisão.";

/** Da R01 em diante: a descrição lida do carimbo ou, sem quadro / contestada, a digitada. */
function problemasDaDescricao(e: EntradaEnvio): string[] {
  if (e.numero < PRECISA_DESCRICAO_A_PARTIR_DE) return [];
  const c = e.carimbo;
  if (c && descricaoVemDoCarimbo(c, e.contestada)) {
    if (c.tipo === "vazia") return [motivoDescricaoVazia(rotuloRevisao(e.numero))];
    if (c.tipo === "generica") return [motivoDescricaoGenerica(c.texto)];
    return [];
  }
  const digitada = e.descricao?.trim();
  if (!digitada) return [MOTIVO_SEM_DESCRICAO];
  if (descricaoGenerica(digitada)) return [MOTIVO_DESCRICAO_DIGITADA_GENERICA];
  return [];
}

const primeirosDigitos = (texto: string) => texto.match(/\d+/)?.[0] ?? "";

/** Extensões de desenho: com uma delas na revisão, o PDF passa a ser obrigatório. */
const EXTENSOES_DE_DESENHO = ["dwg", "dxf", "rvt"];

export function temDesenho(extensoes: readonly string[]): boolean {
  return extensoes.some((e) => EXTENSOES_DE_DESENHO.includes(e.toLowerCase()));
}

export const MOTIVO_DESENHO_SEM_PDF = "A revisão tem desenho e precisa ter o PDF dele.";

export const PRECISA_DESCRICAO_A_PARTIR_DE = 2;

/** O que se confere no NOME do arquivo — desligado quando o projeto está em nomenclatura livre. */
function problemasDoNome(e: EntradaEnvio): string[] {
  const problemas: string[] = [];
  const { nome } = e;

  // Nome fora do padrão. Com modelo (v2): tem de casar. Sem modelo (v1): a estrutura mínima — código do
  // projeto, disciplina e número da prancha lidos com confiança.
  if (nome.casouPadrao === false) {
    problemas.push(`O nome não segue o padrão do projeto${e.modelo ? ` (${e.modelo})` : ""}. Renomeie o arquivo e envie de novo.`);
  } else if (nome.casouPadrao === null && (!nome.projeto || !nome.disciplina || !nome.numero)) {
    problemas.push("O nome não segue a nomenclatura: precisa do código do projeto, da disciplina e do número da prancha.");
  }

  // Siglas fora do catálogo (disciplina/sub, etapa, tipo) — o motor diz qual.
  for (const aviso of nome.avisos.filter((a) => a.tipo === "sigla_desconhecida")) problemas.push(aviso.texto);
  // Campo que o padrão exige e não foi lido (casou a forma, mas a sigla não existe).
  const faltando: [string, unknown, string][] = [
    ["disc", nome.disciplina, "a disciplina"],
    ["fase", nome.fase, "a etapa"],
    ["tipo", nome.tipo, "o tipo"],
  ];
  if (nome.casouPadrao === true && !nome.avisos.some((a) => a.tipo === "sigla_desconhecida")) {
    for (const [campo, valor, rotulo] of faltando) {
      if (e.camposDoPadrao.includes(campo) && !valor) problemas.push(`Não foi possível ler ${rotulo} no nome do arquivo.`);
    }
  }

  if (nome.projeto && !nome.projeto.bateComAtual) {
    problemas.push(`O código do projeto no nome (${nome.projeto.texto.trim()}) não é o deste projeto.`);
  } else if (nome.projeto && e.codigoProjeto && primeirosDigitos(nome.projeto.texto) !== primeirosDigitos(e.codigoProjeto)) {
    // O motor lê "26027" como o projeto 260027 (ano 26, nº 27). É erro de nome (decisão do dono, 2026-10-09):
    // o código tem de estar escrito como o do projeto — em 2027, com códigos de 5 dígitos, a regra é a mesma.
    problemas.push(
      `O código do projeto no nome (${primeirosDigitos(nome.projeto.texto)}) não está escrito como o do projeto (${primeirosDigitos(e.codigoProjeto)}).`,
    );
  }

  // N1-a: no padrão antigo a revisão vai no nome (-R01) e tem de bater com a que o sistema espera.
  if (nome.revisao && nome.revisao.valor !== e.numero - 1) {
    problemas.push(`O nome indica R${String(nome.revisao.valor).padStart(2, "0")}, mas o sistema espera ${rotuloRevisao(e.numero)}.`);
  }
  return problemas;
}

export const motivoArquivoIgual = (ext: string) =>
  `O ${ext.toUpperCase()} é idêntico ao da revisão anterior. Envie o arquivo corrigido.`;
export const motivoPdfDesatualizado = (extMudou: string) =>
  `O PDF é idêntico ao da revisão anterior, mas o ${extMudou.toUpperCase()} mudou. Gere o PDF de novo.`;

/**
 * Arquivo idêntico (hash) ao do mesmo formato na revisão anterior. Recusa quando:
 * - NADA mudou: todo arquivo da revisão é igual ao da anterior (revisão sem mudança);
 * - o PDF ficou igual mas outro arquivo que JÁ EXISTIA na anterior mudou (DWG, DOCX…): o PDF é a cópia
 *   de leitura e ficou velho.
 * Um formato NOVO (não havia na anterior — ex.: o DOCX do memorial passou a ser exigido) não é mudança
 * do conteúdo: PDF igual + DOCX novo passa (caso real de 2026-12-09). Arquivo-fonte igual com PDF novo
 * também passa.
 */
function problemasDeArquivoIgual(arquivos: readonly ArquivoParaEnvio[], anteriores: readonly ArquivoParaEnvio[]): string[] {
  const ehIgual = (a: ArquivoParaEnvio) => anteriores.some((p) => p.ext === a.ext && p.hash === a.hash);
  const iguais = arquivos.filter(ehIgual);
  if (iguais.length === 0) return [];
  if (iguais.length === arquivos.length) return iguais.map((a) => motivoArquivoIgual(a.ext));
  if (!iguais.some((a) => a.ext === "pdf")) return [];
  const mudou = arquivos.find((a) => a.ext !== "pdf" && !ehIgual(a) && anteriores.some((p) => p.ext === a.ext));
  return mudou ? [motivoPdfDesatualizado(mudou.ext)] : [];
}

export function problemasDoEnvio(e: EntradaEnvio): string[] {
  const problemas: string[] = [];

  if (!e.nomenclaturaLivre && !e.pularConferencias) problemas.push(...problemasDoNome(e));

  // O PDF é a cópia de leitura do DESENHO: só é exigido quando a revisão tem um (decisão do dono,
  // 2026-10-21). Planilha de quantitativos, memorial em Word e afins seguem sem PDF. Documento de
  // modelo (IFC) também não tem: o IFC é o arquivo principal dele.
  const exts = e.arquivos.map((a) => a.ext);
  if (e.arquivos.length === 0) problemas.push("A revisão não tem arquivo para enviar.");
  else if (!ehDocumentoDeModelo(exts) && temDesenho(exts) && !exts.includes("pdf")) problemas.push(MOTIVO_DESENHO_SEM_PDF);

  problemas.push(...problemasDeArquivoIgual(e.arquivos, e.anteriores));

  if (!e.pularConferencias && !e.semDescricao) problemas.push(...problemasDaDescricao(e));
  return problemas;
}

/** Mensagem única do `ActionError` (o diálogo mostra a lista). */
export function mensagemDosProblemas(problemas: readonly string[]): string {
  if (problemas.length === 1) return problemas[0];
  return `Corrija antes de enviar para análise:\n${problemas.map((p) => `• ${p}`).join("\n")}`;
}
