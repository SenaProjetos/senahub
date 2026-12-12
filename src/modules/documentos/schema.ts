import { z } from "zod";
import { A4, ALTURA_MAX_BANDA, ORIENTACOES, TIPOS_BANDA, TIPOS_ELEMENTO } from "./doc-base";

/**
 * Formato validado (Zod) do documento do Estúdio, para actions, serviços e leitura do banco. Medidas da folha, tipos e a
 * criação de documento/elemento novos ficam em `doc-base.ts`, que o editor importa sem levar o Zod ao navegador.
 */

/** Coluna de um elemento "tabela". `campo` é um token (ex.: "[Disciplina]"). */
export const colunaTabelaSchema = z.object({
  campo: z.string().default(""),
  titulo: z.string().default(""),
  largura: z.number().min(1).default(1),
  align: z.enum(["left", "center", "right"]).default("left"),
});
export type ColunaTabela = z.infer<typeof colunaTabelaSchema>;

export const estiloSchema = z.object({
  fontSize: z.number().min(6).max(96).default(12),
  bold: z.boolean().default(false),
  italic: z.boolean().default(false),
  align: z.enum(["left", "center", "right"]).default("left"),
  color: z.string().default(""),
  bg: z.string().default(""),
  borderW: z.number().min(0).max(12).default(0),
  borderColor: z.string().default("#1C2D58"),
  borderStyle: z.enum(["solida", "tracejada", "pontilhada"]).default("solida"),
  radius: z.number().min(0).max(40).default(0),
  /** Família tipográfica do elemento (id do registry); "" = herda do documento. */
  fontFamily: z.string().default(""),
});
export type Estilo = z.infer<typeof estiloSchema>;

export const elementoSchema = z.object({
  id: z.string(),
  tipo: z.enum(TIPOS_ELEMENTO),
  x: z.number(),
  y: z.number(),
  // Mínimo 1px: linha/separador fino é elemento legítimo e o mínimo antigo (4) RECUSAVA modelos
  // já salvos — que, pelo fallback `docVazio()`, abriam em branco (ver ALTURA_MAX_BANDA em `doc-base.ts`).
  w: z.number().min(1),
  h: z.number().min(1),
  /** label: texto fixo (pode conter tokens inline). campo: token puro. imagem: URL/caminho. */
  texto: z.string().default(""),
  estilo: estiloSchema,
  visivel: z.boolean().default(true),
  travado: z.boolean().default(false),
  /** Colunas do elemento "tabela" (apenas tipo==="tabela"). Modelos antigos → undefined. */
  colunas: z.array(colunaTabelaSchema).optional(),
  /**
   * Condição opcional de visibilidade (oculta o elemento quando falsa).
   * Sintaxe simples e segura (sem eval): `TOKEN OP VALOR` (OP ∈ == != > >= < <=)
   * ou `vazio([Campo])` / `naoVazio([Campo])`. Ex.: `[Status] == "Aprovado"`,
   * `[Sum(Valor)] > 1000`, `naoVazio([Observacao])`. Vazio/ausente → sempre
   * visível. Modelos antigos (sem o campo) → undefined (retrocompat).
   */
  condicao: z.string().optional(),
});
export type Elemento = z.infer<typeof elementoSchema>;

export const bandaSchema = z.object({
  id: z.string(),
  tipo: z.enum(TIPOS_BANDA),
  altura: z.number().min(8).max(ALTURA_MAX_BANDA),
  elementos: z.array(elementoSchema),
  /**
   * MULTI-COLEÇÃO (sub-relatórios): fonte de dados que alimenta ESTA banda de
   * detalhe (e suas bandas de grupo associadas). `undefined`/"" = usa a fonte
   * primária do modelo (`modelo.fonte`) — comportamento original.
   *
   * Só faz sentido em bandas "detalhe"/"grupoCabecalho"/"grupoRodape" (as que
   * iteram a coleção). Bandas de cabeçalho/rodapé ignoram este campo e sempre
   * usam o contexto da fonte primária. Modelos antigos (sem o campo) → undefined
   * (retrocompat): o conjunto de fontes usadas continua sendo só a primária.
   */
  fonteId: z.string().optional(),
  /**
   * FAIXA EM FLUXO (ADR-0006): a faixa cresce com o conteúdo e os elementos são empilhados na
   * ordem do desenho, em vez de posicionados em caixas de altura fixa. É o que permite texto de
   * tamanho variável (cláusula de proposta, contrato, memorial) sem cortar o excedente.
   *
   * Ausente/false = comportamento de sempre (posição absoluta, altura fixa) — por isso nenhum
   * modelo existente muda de saída. Regras de empilhamento em `modules/documentos/fluxo.ts`.
   */
  fluxo: z.boolean().optional(),
});
export type Banda = z.infer<typeof bandaSchema>;

export const docSchemaZ = z.object({
  versao: z.literal(1),
  pagina: z.object({
    /** Formato da folha (chave de FORMATOS_FOLHA). Modelos antigos → "A4". */
    formato: z.string().default("A4"),
    /** Orientação. Modelos antigos → "retrato". */
    orientacao: z.enum(ORIENTACOES).default("retrato"),
    /** Dimensões em px (derivadas de formato/orientação; mantidas no schema). */
    largura: z.number().default(A4.width),
    altura: z.number().default(A4.height),
    margem: z.object({
      topo: z.number().default(48),
      direita: z.number().default(48),
      baixo: z.number().default(48),
      esquerda: z.number().default(48),
    }),
    /** Marca d'água da página (texto translúcido rotacionado ao fundo). Opcional/retrocompat. */
    marcaDagua: z
      .object({
        texto: z.string().default(""),
        opacidade: z.number().min(0).max(1).optional(),
      })
      .optional(),
    /**
     * Numeração REAL de páginas no rodapé do PDF (opt-in). Quando `true`, a rota
     * PDF imprime com o footer nativo do Puppeteer ("Página X / Y") e reserva
     * margem inferior. Modelos antigos (sem o campo) ou `false` → PDF full-bleed,
     * idêntico ao atual (sem header/footer, margem 0). Retrocompat.
     *
     * Nota: tokens `[Pagina]`/`[Paginas]` em elementos do CORPO da banda
     * continuam resolvendo 1/1 (limitação conhecida — `counter(pages)` do CSS só
     * funciona no margin-box do @page, não no body). A numeração real é a do
     * footer opt-in abaixo.
     */
    numerarPaginas: z.boolean().optional(),
    /**
     * Bloqueia a geração quando um token CITADO num elemento sem `condicao` resolve vazio (Fase
     * E4 — `documentos/bloqueio.ts`). Opt-in por modelo, não global: um relatório gerencial
     * legitimamente tolera lacuna ("célula vazia é célula vazia"); um documento assinável não
     * ("salário mensal de R$ " entregável é pior que um erro). Default `undefined`/`false` =
     * comportamento de sempre, sem bloqueio — retrocompat total com todo modelo existente.
     */
    bloquearCamposVazios: z.boolean().optional(),
  }),
  bandas: z.array(bandaSchema),
  /**
   * Agrupamento da coleção (linhas) por uma chave (ex.: "Disciplina"/"Categoria").
   * Quando definido E houver banda "detalhe", as linhas são agrupadas e cada grupo
   * renderiza: grupoCabecalho → linhas (detalhe) → grupoRodape (subtotais).
   * Modelos antigos (sem o campo) ou "" = sem agrupamento (comportamento original).
   * Opcional p/ retrocompat: literais/JSON antigos sem a chave continuam válidos.
   */
  agruparPor: z.string().optional(),
});
export type DocSchema = z.infer<typeof docSchemaZ>;

/** Schemas dos actions */
export const criarModeloSchema = z.object({
  nome: z.string().min(1, "Informe o nome."),
  tipo: z.enum(["relatorio", "proposta", "contrato", "recibo", "holerite", "outro"]),
  fonte: z.string().optional().or(z.literal("")),
});

export const salvarModeloSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  tipo: z.enum(["relatorio", "proposta", "contrato", "recibo", "holerite", "outro"]),
  fonte: z.string().optional().or(z.literal("")),
  schemaJson: docSchemaZ,
});

export const idModeloSchema = z.object({ id: z.string().min(1) });
export const restaurarVersaoSchema = z.object({
  modeloId: z.string().min(1),
  versaoId: z.string().min(1),
});
