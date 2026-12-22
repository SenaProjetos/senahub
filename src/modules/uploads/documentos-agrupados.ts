import "server-only";
import { prisma } from "@/lib/prisma";
import {
  arquivosDaRevisaoAtual,
  chavePrancha,
  normalizarEscopoProjetos,
  revisaoAtualDosUploads,
} from "@/modules/uploads/documentos-agrupados-utils";
import { parsePranchaFilename } from "@/modules/projetos/pranchas/codigo";
import { carregarExtensoesNomenclatura } from "@/modules/uploads/nomenclatura/queries";
import {
  EXT_OUTROS,
  FASE_SEM,
  montarArvoreNavegacao,
  type ArvoreDaDisciplina,
  type DocumentoParaArvore,
} from "@/modules/uploads/arvore-navegacao";
import type { Pacote } from "@/modules/uploads/estrutura";
import { arquivoNoFormato } from "@/modules/uploads/pastas-da-lista";
import { ordenarPorFormato } from "@/modules/uploads/ordem-formato";
import { CAMPO_DA_SITUACAO, arquivosDaRevisaoMarcada, type Situacao } from "@/modules/uploads/revisao-marcada";
import { mapaCanonico, canonizar } from "@/modules/projetos/pranchas/queries";
import { participaDoCiclo } from "@/modules/uploads/ciclo/escopo";
import type { CicloDaLinha } from "@/modules/uploads/ciclo/acoes";
import type { EstadoRevisao, TipoControle } from "@/modules/uploads/ciclo/estados";

/**
 * Listagem de documentos AGRUPADA POR DOCUMENTO (Fase 2 — F2-PR6a).
 *
 * A listagem da Fase 1 devolvia uma linha por ARQUIVO. Depois do merge por nome-base, PDF e
 * DWG da mesma prancha são o mesmo documento — mostrá-los em duas linhas desmente o que o
 * banco já sabe. Aqui a unidade da tabela passa a ser o documento, e as extensões viram
 * badges dentro da linha.
 *
 * Por que SQL cru para escolher a página: três das cinco colunas ordenáveis viraram
 * agregados do documento — revisão é `max(numero)`, "atualizado" é `max(createdAt)` e
 * tamanho é `sum(tamanho)`. O Prisma não ordena por agregado de relação, e ordenar em
 * memória traria o acervo inteiro para o servidor, desfazendo a paginação conquistada em
 * F1-PR10. Então o SQL responde só "quais ids, nesta ordem" e o Prisma hidrata o resto com
 * tipagem de verdade.
 *
 * Nomes de coluna que NÃO são óbvios pelo schema e já custaram erro em runtime:
 *   - `Disciplina.disciplinaTextoLegado` é `@map("nome")` — no SQL a coluna é `disc.nome`.
 *   - a FK de `Disciplina` para o catálogo é `disciplinaId`, não `catalogoId`.
 */

export const CAMPOS_ORDENACAO_DOC = ["nome", "disciplina", "numero", "revisao", "data", "tamanho"] as const;
export type CampoOrdenacaoDoc = (typeof CAMPOS_ORDENACAO_DOC)[number];

/** Aceita só o que está na whitelist — o valor vem da URL. */
export function campoOrdenacaoDocValido(v: string | null | undefined): CampoOrdenacaoDoc | null {
  return (CAMPOS_ORDENACAO_DOC as readonly string[]).includes(v ?? "") ? (v as CampoOrdenacaoDoc) : null;
}

/**
 * Expressão SQL de cada campo ordenável. É a ÚNICA parte interpolada na consulta; todo valor
 * vindo do usuário viaja como parâmetro numerado.
 */
const COLUNA_ORDENACAO: Record<CampoOrdenacaoDoc, string> = {
  nome: `lower(coalesce(d.titulo, d."nomeArquivo"))`,
  // `min(...)`: o GROUP BY é por `d.id`, e o Postgres só dispensa agregação para colunas da
  // própria `d` (dependência funcional da PK). Coluna de tabela juntada precisa ser agregada —
  // e como o join é para-um, `min` devolve exatamente o valor da linha.
  disciplina: `min(lower(coalesce(cat.nome, disc.nome, '')))`,
  // Mesma precedência da coluna Nº da tela: gravado no documento > lido do nome
  // (`parsePranchaFilename`, 4º campo) > sem número (vai para o fim com `nulls last`).
  // `[0-9]`/`[.]` em vez de `\d`/`\.`: o escape com barra não chegava inteiro ao regex do Postgres.
  numero: `coalesce(d."numeroPrancha", (regexp_match(
    regexp_replace(d."nomeArquivo", '[.][^.]+$', ''),
    '^([A-Za-z0-9]+)-([A-Za-z0-9]+)-([A-Za-z]+)-([0-9]{1,6})-(?!RV?[0-9]+$)([A-Za-z0-9]+)(?:-RV?([0-9]+))?$'))[4]::int)`,
  revisao: `max(r.numero)`,
  data: `max(u."createdAt")`,
  tamanho: `sum(u.tamanho)`,
};

const DIAS_VALIDOS = new Set(["7", "30", "90"]);

export type FiltrosDoc = {
  disciplinaId?: string | null;
  q?: string;
  /** Extensão (`pdf`), ou `EXT_OUTROS` para o que está fora do catálogo de extensões. */
  ext?: string;
  autor?: string;
  periodo?: string;
  validado?: string;
  /** `PranchaCatalogo.id` (categoria `fase`), ou `FASE_SEM` para documento sem fase. */
  fase?: string;
  /** `SubdisciplinaCatalogo.id` (F5), ou `SUB_SEM` para documento sem sub (raiz do card). */
  sub?: string;
  status?: string;
  /**
   * Pasta do cliente (reunião de 29/09/2026): só documentos marcados nela, cada um com os arquivos da
   * REVISÃO MARCADA (validados, fora da lixeira) no lugar da vigente — é o que o cliente vê no link.
   */
  situacao?: Situacao | null;
  listaId?: string | null;
  /**
   * Restringe a estes documentos — a visão "Selecionados" do diretório, que junta linhas de
   * filtros diferentes. **Soma-se ao escopo, nunca o substitui**: projeto e muralha por disciplina
   * continuam valendo, então id fora do que o usuário enxerga simplesmente não volta.
   *
   * Lista VAZIA = nenhum documento, jamais "sem filtro" (mesma armadilha de `projetoIds`): a
   * ausência do campo é que significa "não filtrar".
   */
  documentoIds?: readonly string[];
  /** `PranchaCatalogo.id` (categoria `tipo`). */
  tipo?: string;
  /** `PranchaCatalogo.id` (categoria `folha`). */
  papel?: string;
  /** `ExtensaoArquivo.categoria`. */
  catExt?: string;
  /**
   * `"A"` | `"OUTROS"` | `"RECEBIDOS"` (pacote literal) OU `"backup"` — o selo/filtro "Backup"
   * é semântico, não o pacote B cru: cobre pacote B E qualquer extensão com `ehBackup` (o
   * .qibzip/.zip/.rar de backup do AltoQi que caiu em OUTROS também tem de aparecer aqui,
   * senão a queixa original ("backup não aparece em lugar nenhum") volta pela metade).
   */
  pacote?: string;
  /**
   * Só documentos com uma revisão marcada "Em revisão" (o cliente pediu ajuste) — o filtro do
   * projetista e o destino do aviso (`?emRevisao=1`).
   */
  emRevisao?: boolean;
};

export type ArquivoDaLinha = {
  id: string;
  nome: string;
  ext: string;
  downloadUrl: string;
  /** `null` para arquivo em PastaProjeto, que não passa por validação. */
  validado: boolean | null;
};

export type LinhaDoc = {
  id: string;
  nome: string;
  /** Título manual do documento (o que o painel de detalhe edita). */
  titulo: string | null;
  /** "Conteúdo" da prancha correspondente na Lista Mestre — fallback de exibição do título. */
  tituloPrancha: string | null;
  /**
   * Número da prancha: preferindo o campo gravado pelo motor (F3/backfill), caindo para a
   * leitura embutida do nome (`parsePranchaFilename`) quando o documento ainda não passou por
   * nenhum dos dois — nunca pior que a versão anterior desta coluna.
   */
  numeroPrancha: number | null;
  /** Mesma precedência de `numeroPrancha`: gravado > lido do nome > ausente. */
  tipoSigla: string | null;
  tipoNome: string | null;
  /** Só o campo gravado — não há como inferir tamanho de papel do NOME do arquivo. */
  papelSigla: string | null;
  papelNome: string | null;
  /** Pacote do documento (A/B/OUTROS/RECEBIDOS), ou `null` quando vive numa PastaProjeto. */
  pacote: Pacote | "RECEBIDOS" | null;
  /** Pacote B OU alguma extensão do documento marcada `ehBackup` no catálogo (item 1 da F4). */
  ehBackup: boolean;
  descricao: string | null;
  /** Projeto da disciplina — o diretório geral mistura projetos na mesma lista. */
  projetoId: string;
  disciplinaId: string;
  disciplinaNome: string;
  revisaoAtual: number | null;
  statusId: string | null;
  statusNome: string | null;
  statusFinal: boolean;
  /** Token de cor do status (`classeDoStatus`), nunca hex. */
  statusCor: string | null;
  /** Chave estável do status (`CHAVE_STATUS`); `null` = status do escritório ou sem status. */
  statusChave: string | null;
  /** Revisão (número do banco) que o cliente vê em cada pasta do link; `null` = fora dela. */
  revisaoCompartilhada: number | null;
  revisaoLiberadaObra: number | null;
  faseId: string | null;
  faseSigla: string | null;
  faseNome: string | null;
  /** Sub-disciplina lida do nome (padrão v2). `nome`, não sigla: mostrar o mesmo texto em
   *  qualquer versão do projeto, sem resolver a sigla de cada uma (F5). */
  subdisciplinaId: string | null;
  subdisciplinaNome: string | null;
  atualizadoEm: string;
  tamanhoTotal: number;
  autor: string;
  podeGerir: boolean;
  podeEditarMetadados: boolean;
  podeAlterarStatus: boolean;
  /** Arquivos da revisão ATUAL — é o que vira badge clicável na linha. */
  arquivos: ArquivoDaLinha[];
  totalRevisoes: number;
  /** Ciclo documental (ISO 19650) da revisão que a linha mostra — estado, versão, controles, "Novo". */
  ciclo: CicloDaLinha;
  /**
   * A revisão PUBLICADA do documento marcada "Em revisão" (o cliente pediu ajuste), qualquer que seja a
   * revisão da linha — na linha da R01 em andamento é o que diz que a R00 voltou do cliente.
   */
  emRevisao: { numero: number; motivo: string } | null;
};

/** Linha fora do ciclo (ou montada fora daqui): sem estado, sem ações. */
export const CICLO_FORA: CicloDaLinha = {
  participa: false,
  revisaoId: null,
  numero: null,
  estado: null,
  versao: null,
  descricao: null,
  descricaoOrigem: null,
  descricaoCarimbo: null,
  controles: [],
  novo: false,
  podeEnviar: false,
  podePublicar: false,
  podeAlterarPasta: false,
  podeBloquear: false,
  podeReemitir: false,
  anterior: null,
};

/** A revisão imediatamente anterior à da linha (reemissão). Bloqueio = controle `bloqueio` ativo. */
function anteriorDaLinha(
  revisoes: readonly { numero: number; estado: string; controles: readonly { tipo: string }[] }[],
  numero: number,
): CicloDaLinha["anterior"] {
  const r = revisoes.find((x) => x.numero === numero - 1);
  return r ? { numero: r.numero, estado: r.estado as EstadoRevisao, bloqueada: r.controles.some((c) => c.tipo === "bloqueio") } : null;
}

/** A coluna é texto livre no banco: valor desconhecido vira "sem origem", nunca um aviso falso. */
function origemDaDescricao(v: string | null): CicloDaLinha["descricaoOrigem"] {
  return v === "carimbo" || v === "digitada" || v === "contestada" ? v : null;
}

/** A5: "Novo" é derivado — revisão de outra pessoa, criada depois da última abertura, nos últimos 30 dias. */
const NOVO_ATE_MS = 30 * 86_400_000;
function revisaoNova(r: { createdAt: Date; createdById: string | null }, userId: string, lidoEm: Date | null): boolean {
  if (r.createdById === userId) return false;
  if (Date.now() - r.createdAt.getTime() > NOVO_ATE_MS) return false;
  return lidoEm === null || r.createdAt > lidoEm;
}

/** Extensão em minúsculas, sem ponto. */
function extensaoDe(nome: string): string {
  const i = nome.lastIndexOf(".");
  return i > 0 ? nome.slice(i + 1).toLowerCase() : "";
}

type CanonicosPrancha = { tipo: Map<string, string>; fase: Map<string, string> };
const CANONICO_VAZIO: CanonicosPrancha = { tipo: new Map(), fase: new Map() };

/**
 * Mapas de sigla canônica (tipo e fase) por projeto, numa consulta só.
 *
 * `catalogosPrancha(projetoId)` devolve o catálogo global MAIS as sobreposições daquele projeto.
 * Com um escopo de vários projetos, chamá-la por projeto custaria uma consulta cada; aqui as
 * linhas vêm de uma vez e são combinadas em memória — global primeiro, projeto depois, que é a
 * mesma precedência daquela função.
 */
async function canonicosDePranchaPorProjeto(projetoIds: readonly string[]): Promise<Map<string, CanonicosPrancha>> {
  const rows = await prisma.pranchaCatalogo.findMany({
    where: {
      ativo: true,
      categoria: { in: ["tipo", "fase"] },
      OR: [{ projetoId: null }, { projetoId: { in: [...projetoIds] } }],
    },
    orderBy: [{ ordem: "asc" }, { sigla: "asc" }],
    select: { categoria: true, sigla: true, sinonimos: true, projetoId: true },
  });
  const globais = rows.filter((r) => r.projetoId === null);
  const saida = new Map<string, CanonicosPrancha>();
  for (const projetoId of projetoIds) {
    const doProjeto = rows.filter((r) => r.projetoId === projetoId);
    const linhas = [...globais, ...doProjeto];
    saida.set(projetoId, {
      tipo: mapaCanonico(linhas.filter((r) => r.categoria === "tipo")),
      fase: mapaCanonico(linhas.filter((r) => r.categoria === "fase")),
    });
  }
  return saida;
}

export async function listarDocumentosAgrupados(opts: {
  /**
   * Projetos do escopo da consulta. A aba do projeto passa um id só; o diretório geral passa o
   * conjunto que `escopoProjeto(user)` devolveu. Lista VAZIA = nenhum projeto visível (ver
   * `normalizarEscopoProjetos`), nunca "todos".
   */
  projetoIds: readonly string[];
  userId: string;
  veTodas: boolean;
  ehGlobal: boolean;
  podeEnviarCap: boolean;
  podeEditarMetadados: boolean;
  podeAlterarStatus: boolean;
  /** `arquivos:publicar` e `arquivos:bloquear` — ciclo documental. Ausentes = sem essas ações. */
  podePublicar?: boolean;
  podeBloquear?: boolean;
  /** Administrador do ciclo (`ehAdminDoCiclo`): reemissão de revisão publicada. */
  podeReemitir?: boolean;
  filtros: FiltrosDoc;
  skip: number;
  take: number;
  sort: CampoOrdenacaoDoc | null;
  dir: "asc" | "desc";
  /**
   * Pasta de formato aberta (`pdf`, `dwg`… ou `EXT_OUTROS`): cada linha traz SÓ os arquivos
   * daquele formato — é o que se vê, se baixa e se seleciona dentro da pasta PDF. O filtro
   * `filtros.ext` decide QUAIS documentos entram; este recorta os arquivos de cada um.
   */
  formatoDosArquivos?: string;
}) {
  const { userId, veTodas, filtros, skip, take, sort, dir } = opts;
  const projetoIds = normalizarEscopoProjetos(opts.projetoIds);
  // Sem projeto no escopo não há o que consultar. Este retorno existe para que a lista vazia
  // NUNCA encontre o idioma `($n::text is null or ...)` que quase todos os outros parâmetros
  // usam: lá, ausência quer dizer "filtro não informado"; aqui quer dizer "não pode ver nada".
  // Confundir os dois entrega todos os projetos a quem não enxerga nenhum.
  if (projetoIds.length === 0) return { total: 0, pagina: 1, linhas: [] as LinhaDoc[] };

  const termo = filtros.q?.trim() || null;
  const dias = DIAS_VALIDOS.has(filtros.periodo ?? "") ? Number(filtros.periodo) : null;
  const desde = dias ? new Date(Date.now() - dias * 86_400_000) : null;
  const ordem = COLUNA_ORDENACAO[sort ?? "data"];
  const direcao = dir === "asc" ? "asc" : "desc";
  const validadoSim = filtros.validado === "sim" ? true : null;
  const validadoNao = filtros.validado === "nao" ? true : null;
  // "backup" é semântico (pacote B OU extensão com `ehBackup`), não um valor de pacote —
  // os dois nunca se combinam, então um param basta para cada caminho.
  const pacoteLiteral = filtros.pacote && filtros.pacote !== "backup" ? filtros.pacote : null;
  const querBackup = filtros.pacote === "backup" ? true : null;

  // `join upload` com `excluidoEm is null` faz o documento cujos arquivos foram todos para a
  // lixeira sumir da lista — mesmo efeito do filtro global de soft delete na versão anterior.
  const base = `
    from documento_disciplina d
    join disciplina disc on disc.id = d."disciplinaId"
    left join disciplina_catalogo cat on cat.id = disc."disciplinaId"
    join upload u on u."documentoId" = d.id and u."excluidoEm" is null and u."substituidoPorId" is null
    left join documento_revisao r on r.id = u."revisaoId"
    left join "user" au on au.id = u."autorId"
    where d."substituidoPorId" is null
      and disc."projetoId" = any($1::text[])
      and ($2::text is null or disc.id = $2)
      and ($3::boolean is true or exists (
            select 1 from disciplina_responsavel dr
            where dr."disciplinaId" = disc.id and dr."userId" = $4))
      and ($5::text is null or (
            d."nomeArquivo" ilike '%' || $5 || '%'
            or coalesce(d.titulo, '') ilike '%' || $5 || '%'
            or coalesce(cat.nome, disc.nome, '') ilike '%' || $5 || '%'
            or coalesce(au.name, '') ilike '%' || $5 || '%'))
      -- Extensão: a pasta "Outros" da árvore é "tem algum arquivo cuja extensão não está no
      -- catálogo" (inclui arquivo sem extensão) — o mesmo critério que a árvore usa para montar
      -- o nó, senão clicar na pasta traria uma lista diferente da que a contagem prometeu.
      --
      -- Na pasta de formato ($21) só conta a revisão VIGENTE, que é o que a linha mostra e baixa:
      -- um DWG que só existiu na R00 não pode pôr o documento na pasta DWG sem nada dentro.
      -- Vigente = a maior revisão com upload vivo; upload legado sem revisão conta como vigente
      -- (a mesma regra de arquivosDaRevisaoAtual).
      and ($6::text is null
           or ($21::boolean is true and exists (
                 select 1 from upload uv
                 left join documento_revisao rv on rv.id = uv."revisaoId"
                 where uv."documentoId" = d.id and uv."excluidoEm" is null and uv."substituidoPorId" is null
                   -- Na pasta do cliente ($22) a revisão é a MARCADA, não a vigente.
                   and (case
                          when $22::text = 'compartilhado' then uv.validado and uv."revisaoId" = d."revisaoCompartilhadaId"
                          when $22::text = 'liberado_obra' then uv.validado and uv."revisaoId" = d."revisaoLiberadaObraId"
                          else (uv."revisaoId" is null or rv.numero = (
                                 select max(rw.numero) from upload uw
                                 join documento_revisao rw on rw.id = uw."revisaoId"
                                 where uw."documentoId" = d.id and uw."excluidoEm" is null and uw."substituidoPorId" is null))
                        end)
                   and (case when $6 = '__outros__'
                          then not exists (
                            select 1 from extensao_arquivo eav
                            where eav.extensao = lower(substring(uv."nomeArquivo" from '\\.([^.]+)$')))
                          else lower(uv."nomeArquivo") like '%.' || lower($6) end)))
           or ($21::boolean is not true and $6 = '__outros__' and exists (
                 select 1 from upload ux
                 where ux."documentoId" = d.id and ux."excluidoEm" is null and ux."substituidoPorId" is null
                   and not exists (
                     select 1 from extensao_arquivo eax
                     where eax.extensao = lower(substring(ux."nomeArquivo" from '\\.([^.]+)$')))))
           or ($21::boolean is not true and $6 <> '__outros__' and lower(u."nomeArquivo") like '%.' || lower($6)))
      -- $22: pasta do cliente — o documento só entra se a revisão marcada ainda tem arquivo validado vivo
      -- (validação desfeita ou revisão na lixeira depois da marca = some da pasta, como some do link).
      and ($22::text is null or exists (
            select 1 from upload um
            where um."documentoId" = d.id and um."excluidoEm" is null and um."substituidoPorId" is null and um.validado
              and um."revisaoId" = (case when $22 = 'compartilhado' then d."revisaoCompartilhadaId" else d."revisaoLiberadaObraId" end)))
      and ($7::text is null or au.name = $7)
      and ($8::timestamptz is null or u."createdAt" >= $8)
      and ($9::text is null or d."statusId" = $9)
      and ($10::text is null
           or ($10 = '__sem__' and d."faseId" is null)
           or ($10 <> '__sem__' and d."faseId" = $10))
      and ($11::boolean is null or (u.validado = true and u."pastaId" is null))
      and ($12::boolean is null or (u.validado = false and u."pastaId" is null))
      and ($13::text is null or exists (
            select 1
            from lista_documento_item ldi
            join lista_documentos ld on ld.id = ldi."listaId"
            where ldi."documentoId" = d.id
              and ldi."listaId" = $13
              -- Lista de documentos só chega da aba do projeto, cujo escopo e um id so: o any
              -- aqui e o mesmo teste de igualdade de antes. Se outra tela passar uma lista, isto
              -- vira "a lista pertence a ALGUM projeto do escopo" -- revisar se for o caso.
              and ld."projetoId" = any($1::text[])))
      -- $19: só estes documentos. Nulo = sem filtro; lista vazia casa com nada (any de vazio é falso).
      and ($19::text[] is null or d.id = any($19::text[]))
      and ($20::text is null
           or ($20 = '__sem__' and d."subdisciplinaId" is null)
           or ($20 <> '__sem__' and d."subdisciplinaId" = $20))
      and ($14::text is null or d."tipoId" = $14)
      and ($15::text is null or d."tamanhoPapelId" = $15)
      and ($16::text is null or exists (
            select 1 from extensao_arquivo ea
            join upload u2 on u2."documentoId" = d.id and u2."excluidoEm" is null and u2."substituidoPorId" is null
            where ea.extensao = lower(substring(u2."nomeArquivo" from '\\.([^.]+)$'))
              and ea.categoria = $16))
      -- "Backup" ($18) é pacote B OU extensão marcada ehBackup, cobrindo o .qibzip/.zip/.rar
      -- do AltoQi que caiu em OUTROS -- o pacote literal ($17) é um valor cru (A/OUTROS/RECEBIDOS).
      and (
            ($17::text is null and $18::boolean is not true)
            or ($17::text is not null and exists (
                  select 1 from upload u3
                  where u3."documentoId" = d.id and u3."excluidoEm" is null and u3."substituidoPorId" is null and u3.pacote::text = $17))
            or ($18::boolean is true and exists (
                  select 1 from upload u4
                  left join extensao_arquivo ea2 on ea2.extensao = lower(substring(u4."nomeArquivo" from '\\.([^.]+)$'))
                  where u4."documentoId" = d.id and u4."excluidoEm" is null and u4."substituidoPorId" is null
                    and (u4.pacote::text = 'B' or coalesce(ea2."ehBackup", false))))
          )
      -- $23: "Em revisão" — a revisão PUBLICADA do documento com a marca ativa (a mesma regra da etiqueta da linha).
      and ($23::boolean is null or exists (
            select 1 from controle_revisao cr
            join documento_revisao dre on dre.id = cr."revisaoId"
            where dre."documentoId" = d.id and dre.estado = 'publicado'
              and cr.tipo = 'em_revisao' and cr."removidoEm" is null))
    group by d.id
  `;
  const params = [
    projetoIds,
    filtros.disciplinaId ?? null,
    veTodas,
    userId,
    termo,
    filtros.ext ?? null,
    filtros.autor ?? null,
    desde,
    filtros.status ?? null,
    filtros.fase ?? null,
    validadoSim,
    validadoNao,
    filtros.listaId ?? null,
    filtros.tipo ?? null,
    filtros.papel ?? null,
    filtros.catExt ?? null,
    pacoteLiteral,
    querBackup,
    filtros.documentoIds ? [...filtros.documentoIds] : null,
    filtros.sub ?? null,
    opts.formatoDosArquivos ? true : null,
    filtros.situacao ?? null,
    filtros.emRevisao ? true : null,
  ];

  const totalRows = await prisma.$queryRawUnsafe<{ n: bigint }[]>(
    `select count(*)::bigint as n from (select d.id ${base}) x`,
    ...params,
  );
  const total = Number(totalRows[0]?.n ?? 0);

  const ultimaPagina = Math.max(1, Math.ceil(total / Math.max(1, take)));
  const paginaPedida = Math.floor(skip / Math.max(1, take)) + 1;
  const pagina = Math.min(paginaPedida, ultimaPagina);
  const skipEfetivo = (pagina - 1) * take;

  // `d.id asc` como desempate: sem ele, dois documentos com o mesmo valor de ordenação podem
  // trocar de posição entre páginas — e aí um aparece duas vezes e outro nenhuma.
  const idsRows = await prisma.$queryRawUnsafe<{ id: string }[]>(
    `select d.id, ${ordem} as ord ${base} order by ord ${direcao} nulls last, d.id asc limit ${Number(take)} offset ${Number(skipEfetivo)}`,
    ...params,
  );
  const ids = idsRows.map((r) => r.id);
  if (ids.length === 0) return { total, pagina, linhas: [] as LinhaDoc[] };

  const docs = await prisma.documentoDisciplina.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      chave: true,
      nomeArquivo: true,
      titulo: true,
      descricao: true,
      status: { select: { id: true, nome: true, final: true, cor: true, chave: true } },
      revisaoCompartilhadaId: true,
      revisaoLiberadaObraId: true,
      revisaoCompartilhada: { select: { numero: true } },
      revisaoLiberadaObra: { select: { numero: true } },
      fase: { select: { id: true, sigla: true, nome: true } },
      subdisciplina: { select: { id: true, nome: true } },
      tipo: { select: { id: true, sigla: true, nome: true } },
      numeroPrancha: true,
      tamanhoPapel: { select: { id: true, sigla: true, nome: true } },
      disciplina: {
        select: {
          // O catálogo de pranchas tem sobreposições POR PROJETO: com escopo de vários
          // projetos, canonizar a sigla exige saber de qual projeto o documento veio.
          projetoId: true,
          id: true,
          disciplinaTextoLegado: true,
          catalogo: { select: { nome: true } },
          responsaveis: { select: { userId: true } },
        },
      },
      revisoes: {
        select: {
          id: true,
          numero: true,
          estado: true,
          ultimaVersao: true,
          descricao: true,
          descricaoOrigem: true,
          descricaoCarimbo: true,
          createdAt: true,
          createdById: true,
          controles: {
            where: { removidoEm: null },
            select: { id: true, tipo: true, motivo: true, escopos: true, automatico: true, origem: true },
            orderBy: { aplicadoEm: "asc" },
          },
        },
      },
      uploads: {
        where: { excluidoEm: null, substituidoPorId: null },
        select: {
          id: true,
          nomeArquivo: true,
          tamanho: true,
          validado: true,
          pastaId: true,
          pacote: true,
          revisaoId: true,
          revisao: { select: { numero: true } },
          createdAt: true,
          autor: { select: { name: true } },
        },
      },
    },
  });
  // `ehBackup` por extensão (catálogo do motor de nomenclatura) — carregado uma vez para a
  // página inteira, não por documento; é um mapa pequeno (~40 linhas) reaproveitável em toda a
  // listagem.
  const catalogoExtensoes = await carregarExtensoesNomenclatura();
  const extensoesBackup = new Set(catalogoExtensoes.filter((e) => e.ehBackup).map((e) => e.extensao));
  const extensoesConhecidas = new Set(catalogoExtensoes.map((e) => e.extensao.toLowerCase()));

  // Título de fallback vem da Lista Mestre: uma consulta só para as disciplinas da página,
  // casada em memória pela trinca numeração+tipo+fase do nome.
  const pranchas = await prisma.prancha.findMany({
    where: { disciplinaId: { in: [...new Set(docs.map((d) => d.disciplina.id))] }, conteudo: { not: null } },
    select: { disciplinaId: true, numeracao: true, tipo: true, fase: true, conteudo: true },
  });
  // A `Prancha.tipo`/`.fase` pode ter sido gravada pelo import ANTIGO (sigla crua do nome, ex.:
  // `DTC`) ou pelo NOVO (`proporPranchasImport`, que grava a sigla canônica do catálogo, ex.:
  // `DET`) — e o documento pode ter sido classificado pelo motor com a canônica também. Os DOIS
  // lados da chave (a gravada aqui E a lida abaixo) passam por `canonizar()`, senão um
  // documento perde o título dependendo só de quando a Prancha foi cadastrada (mesmo bug que
  // `proporPranchasImport` corrigiu do lado da escrita — ver comentário lá).
  // Um catálogo por projeto do escopo, numa consulta só: `catalogosPrancha` é por projeto, e
  // chamá-la N vezes num diretório com centenas de projetos custaria N consultas.
  const canonicosPorProjeto = await canonicosDePranchaPorProjeto(projetoIds);
  // As Pranchas vieram por disciplina; o catálogo que as canoniza é o do projeto DELA — com
  // escopo de vários projetos, canonizar tudo por um catálogo só trocaria siglas entre projetos.
  const projetoPorDisciplina = new Map(docs.map((d) => [d.disciplina.id, d.disciplina.projetoId]));
  const conteudoPorChave = new Map(
    pranchas
      .filter((p) => p.conteudo?.trim())
      .map((p) => {
        const canonicos = canonicosPorProjeto.get(projetoPorDisciplina.get(p.disciplinaId) ?? "") ?? CANONICO_VAZIO;
        return [
          chavePrancha(p.disciplinaId, {
            numeracao: p.numeracao,
            tipo: canonizar(p.tipo, canonicos.tipo),
            fase: canonizar(p.fase, canonicos.fase),
          }),
          p.conteudo!.trim(),
        ] as const;
      }),
  );

  // A5: última abertura de cada documento por quem olha — uma consulta para a página toda.
  const leituras = await prisma.leituraDocumento.findMany({
    where: { userId, documentoId: { in: ids } },
    select: { documentoId: true, lidoEm: true },
  });
  const lidoEmPorDoc = new Map(leituras.map((l) => [l.documentoId, l.lidoEm]));

  // Reordena pelo que o SQL decidiu — `findMany` com `in` não preserva a ordem dos ids.
  const porId = new Map(docs.map((d) => [d.id, d]));
  const linhas: LinhaDoc[] = [];
  for (const id of ids) {
    const d = porId.get(id);
    if (!d) continue;
    // A revisão vigente é a maior que ainda tem ao menos um upload FORA da lixeira. Usar
    // `d.revisoes` aqui escolheria uma R02 inteiramente excluída e deixaria a linha da R01
    // ativa sem badges acionáveis (A-04 da auditoria de 2026-08-23).
    // Na pasta do cliente a linha é a da revisão MARCADA (o que o cliente vê), não a vigente.
    const marcadaId = filtros.situacao
      ? d[CAMPO_DA_SITUACAO[filtros.situacao]]
      : null;
    const revisaoAtual = filtros.situacao
      ? ((filtros.situacao === "compartilhado" ? d.revisaoCompartilhada : d.revisaoLiberadaObra)?.numero ?? null)
      : revisaoAtualDosUploads(d.uploads);
    // Upload legado sem revisão continua visível: escondê-lo só porque outro arquivo do
    // documento já foi migrado seria uma perda de acesso na tela.
    const vigentes = filtros.situacao ? arquivosDaRevisaoMarcada(d.uploads, marcadaId) : arquivosDaRevisaoAtual(d.uploads);
    const formato = opts.formatoDosArquivos;
    const daAtual = formato ? vigentes.filter((u) => arquivoNoFormato(u.nomeArquivo, formato, extensoesConhecidas)) : vigentes;
    const maisRecente = [...d.uploads].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
    const parseado = parsePranchaFilename(d.nomeArquivo);
    // "Backup" cobre pacote B e qualquer extensão marcada `ehBackup` no catálogo — o
    // .qibzip/.zip/.rar do AltoQi que caiu em OUTROS também tem de ganhar o selo.
    const pacoteDoc = (d.uploads.find((u) => u.pacote)?.pacote as Pacote | "RECEBIDOS" | undefined) ?? null;
    const ehBackup =
      pacoteDoc === "B" || d.uploads.some((u) => extensaoDe(u.nomeArquivo) && extensoesBackup.has(extensaoDe(u.nomeArquivo)));
    // Numeração/tipo/fase para achar o título na Lista Mestre: prefere o que o motor já
    // gravou no documento; cai para a leitura do nome, canonizada pelo MESMO catálogo que
    // `proporPranchasImport` usou para gravar a Prancha (senão a comparação diverge de novo).
    const numeracaoTitulo = d.numeroPrancha ?? parseado?.numeracao ?? null;
    const canonicos = canonicosPorProjeto.get(d.disciplina.projetoId) ?? CANONICO_VAZIO;
    const tipoTitulo = d.tipo?.sigla ?? (parseado ? canonizar(parseado.tipo, canonicos.tipo) : null);
    const faseTitulo = d.fase?.sigla ?? (parseado ? canonizar(parseado.fase, canonicos.fase) : null);
    const tituloPrancha =
      numeracaoTitulo !== null && tipoTitulo && faseTitulo
        ? conteudoPorChave.get(chavePrancha(d.disciplina.id, { numeracao: numeracaoTitulo, tipo: tipoTitulo, fase: faseTitulo })) ?? null
        : null;
    const doCiclo = participaDoCiclo({
      chave: d.chave,
      extensoes: vigentes.map((u) => extensaoDe(u.nomeArquivo)),
    });
    const revDaLinha = revisaoAtual === null ? null : d.revisoes.find((r) => r.numero === revisaoAtual) ?? null;
    const escreveNaDisciplina = veTodas || d.disciplina.responsaveis.some((r) => r.userId === userId);
    const ciclo: CicloDaLinha =
      doCiclo && revDaLinha
        ? {
            participa: true,
            revisaoId: revDaLinha.id,
            numero: revDaLinha.numero,
            estado: revDaLinha.estado as EstadoRevisao,
            versao: revDaLinha.ultimaVersao,
            descricao: revDaLinha.descricao,
            descricaoOrigem: origemDaDescricao(revDaLinha.descricaoOrigem),
            descricaoCarimbo: revDaLinha.descricaoCarimbo,
            controles: revDaLinha.controles.map((c) => ({ ...c, tipo: c.tipo as TipoControle, escopos: [...c.escopos] })),
            novo: revisaoNova(revDaLinha, userId, lidoEmPorDoc.get(d.id) ?? null),
            podeEnviar: opts.podeEnviarCap && escreveNaDisciplina,
            podePublicar: (opts.podePublicar ?? false) && escreveNaDisciplina,
            podeAlterarPasta: opts.podeAlterarStatus && escreveNaDisciplina,
            podeBloquear: (opts.podeBloquear ?? false) && escreveNaDisciplina,
            podeReemitir: (opts.podeReemitir ?? false) && escreveNaDisciplina,
            anterior: anteriorDaLinha(d.revisoes, revDaLinha.numero),
          }
        : CICLO_FORA;
    const publicadaEmRevisao = d.revisoes.find((r) => r.estado === "publicado" && r.controles.some((c) => c.tipo === "em_revisao"));
    const marcaEmRevisao = publicadaEmRevisao?.controles.find((c) => c.tipo === "em_revisao");
    linhas.push({
      id: d.id,
      // O nome do documento vem do primeiro arquivo enviado (em geral o PDF): na pasta DWG ele
      // diria ".pdf" numa linha que só tem o DWG. Ali vale o nome do arquivo daquele formato.
      nome: formato && daAtual[0] ? daAtual[0].nomeArquivo : d.nomeArquivo,
      titulo: d.titulo,
      tituloPrancha,
      numeroPrancha: d.numeroPrancha ?? parseado?.numeracao ?? null,
      tipoSigla: d.tipo?.sigla ?? parseado?.tipo ?? null,
      tipoNome: d.tipo?.nome ?? null,
      papelSigla: d.tamanhoPapel?.sigla ?? null,
      papelNome: d.tamanhoPapel?.nome ?? null,
      pacote: pacoteDoc,
      ehBackup,
      descricao: d.descricao,
      projetoId: d.disciplina.projetoId,
      disciplinaId: d.disciplina.id,
      disciplinaNome: d.disciplina.catalogo?.nome ?? d.disciplina.disciplinaTextoLegado ?? "—",
      revisaoAtual,
      statusId: d.status?.id ?? null,
      statusNome: d.status?.nome ?? null,
      statusFinal: d.status?.final ?? false,
      statusCor: d.status?.cor ?? null,
      statusChave: d.status?.chave ?? null,
      revisaoCompartilhada: d.revisaoCompartilhada?.numero ?? null,
      revisaoLiberadaObra: d.revisaoLiberadaObra?.numero ?? null,
      faseId: d.fase?.id ?? null,
      faseSigla: d.fase?.sigla ?? null,
      faseNome: d.fase?.nome ?? null,
      subdisciplinaId: d.subdisciplina?.id ?? null,
      subdisciplinaNome: d.subdisciplina?.nome ?? null,
      atualizadoEm: (maisRecente?.createdAt ?? new Date()).toISOString(),
      // Na pasta de formato o tamanho é o do arquivo que a linha mostra, não o do documento.
      tamanhoTotal: (formato ? daAtual : d.uploads).reduce((s, u) => s + u.tamanho, 0),
      autor: maisRecente?.autor?.name ?? "—",
      podeGerir:
        opts.podeEnviarCap &&
        (opts.ehGlobal || d.disciplina.responsaveis.some((r) => r.userId === userId)),
      podeEditarMetadados:
        opts.podeEditarMetadados &&
        (veTodas || d.disciplina.responsaveis.some((r) => r.userId === userId)),
      podeAlterarStatus:
        opts.podeAlterarStatus &&
        (veTodas || d.disciplina.responsaveis.some((r) => r.userId === userId)),
      arquivos: ordenarPorFormato(daAtual, (u) => u.nomeArquivo).map((u) => ({
        id: u.id,
        nome: u.nomeArquivo,
        ext: extensaoDe(u.nomeArquivo),
        downloadUrl: `/api/uploads/${u.id}/download`,
        validado: u.pastaId ? null : u.validado,
      })),
      totalRevisoes: d.revisoes.length,
      ciclo,
      emRevisao: publicadaEmRevisao && marcaEmRevisao ? { numero: publicadaEmRevisao.numero, motivo: marcaEmRevisao.motivo } : null,
    });
  }
  return { total, pagina, linhas };
}

/**
 * Documentos por fase, para o seletor apagar a fase vazia. Recorte = escopo da tela (projeto,
 * muralha por disciplina, disciplina aberta), com os mesmos critérios de "documento vivo" da
 * listagem; os demais filtros (busca, extensão...) ficam de fora de propósito — a contagem diz
 * se a fase tem acervo, não se sobrevive à busca digitada.
 */
export async function contagemDocumentosPorFase(opts: {
  projetoId: string;
  userId: string;
  veTodas: boolean;
  disciplinaId?: string | null;
}): Promise<Record<string, number>> {
  const rows = await prisma.$queryRawUnsafe<{ faseId: string; n: bigint }[]>(
    `select d."faseId" as "faseId", count(distinct d.id)::bigint as n
     from documento_disciplina d
     join disciplina disc on disc.id = d."disciplinaId"
     where d."substituidoPorId" is null
       and d."faseId" is not null
       and disc."projetoId" = $1
       and ($2::text is null or disc.id = $2)
       and ($3::boolean is true or exists (
             select 1 from disciplina_responsavel dr
             where dr."disciplinaId" = disc.id and dr."userId" = $4))
       and exists (
             select 1 from upload u
             where u."documentoId" = d.id and u."excluidoEm" is null and u."substituidoPorId" is null)
     group by d."faseId"`,
    opts.projetoId,
    opts.disciplinaId ?? null,
    opts.veTodas,
    opts.userId,
  );
  return Object.fromEntries(rows.map((r) => [r.faseId, Number(r.n)]));
}

/** Catálogos usados pela edição e pelos filtros da superfície V2. */
export async function opcoesMetadadosDocumento(projetoId: string) {
  const [fases, tipos, papeis, status, subs] = await Promise.all([
    prisma.pranchaCatalogo.findMany({
      where: {
        categoria: "fase",
        ativo: true,
        OR: [{ projetoId: null }, { projetoId }],
      },
      orderBy: [{ ordem: "asc" }, { sigla: "asc" }],
      select: { id: true, sigla: true, nome: true },
    }),
    // Tipo e papel do FILTRO incluem inativo (ao contrário do que o motor usa para classificar
    // um envio novo): um documento antigo pode apontar para um item que foi desativado depois,
    // e sem ele aqui o filtro simplesmente não acharia esse documento (mesmo raciocínio do
    // `documentoStatus` logo abaixo).
    prisma.pranchaCatalogo.findMany({
      where: { categoria: "tipo", OR: [{ projetoId: null }, { projetoId }] },
      orderBy: [{ ordem: "asc" }, { sigla: "asc" }],
      select: { id: true, sigla: true, nome: true, ativo: true },
    }),
    prisma.pranchaCatalogo.findMany({
      where: { categoria: "folha", OR: [{ projetoId: null }, { projetoId }] },
      orderBy: [{ ordem: "asc" }, { sigla: "asc" }],
      select: { id: true, sigla: true, nome: true, ativo: true },
    }),
    // Inclui itens inativos para que documentos históricos continuem identificáveis e
    // filtráveis; a ação de escrita aceita apenas status ativos.
    prisma.documentoStatus.findMany({
      orderBy: [{ ordem: "asc" }, { nome: "asc" }],
      select: { id: true, nome: true, final: true, ativo: true, cor: true, chave: true },
    }),
    // Subs dos cards deste projeto (F5) — join por `Disciplina.disciplinaId` (catálogo).
    prisma.disciplina.findMany({ where: { projetoId, disciplinaId: { not: null } }, select: { disciplinaId: true } })
      .then((rows) =>
        prisma.subdisciplinaCatalogo.findMany({
          where: { disciplinaCatalogoId: { in: rows.map((r) => r.disciplinaId as string) }, ativo: true },
          orderBy: [{ ordem: "asc" }, { nome: "asc" }],
          select: { id: true, nome: true },
        }),
      ),
  ]);

  return { fases, tipos, papeis, status, subs };
}

/**
 * Árvore do painel esquerdo: por disciplina, as fases que têm documento e, dentro delas, as
 * extensões. Mesmo recorte de "documento vivo" da listagem (documento não mesclado, com ao menos
 * um arquivo fora da lixeira) e a MESMA muralha por disciplina — quem não vê tudo só enxerga as
 * disciplinas de que é responsável, como na lista.
 *
 * Lê o documento com seus arquivos e monta a árvore em memória (`montarArvoreNavegacao`, pura e
 * testada): um projeto tem dezenas a poucos milhares de documentos, e a alternativa (um GROUP BY
 * por nível) duplicaria em SQL a regra de "Outros" que já existe em código.
 */
/** Disciplina da árvore, com o projeto a que ela pertence (o escopo pode ter vários). */
export type ArvoreDaDisciplinaComProjeto = ArvoreDaDisciplina & { projetoId: string };

export async function arvoreNavegacaoDocumentos(opts: {
  /**
   * Projetos do escopo. A aba do projeto passa um id só; o diretório geral passará o conjunto
   * de `escopoProjeto(user)`. Lista VAZIA = nenhum projeto visível, nunca "todos" — mesma regra
   * de `listarDocumentosAgrupados` (ver `normalizarEscopoProjetos`).
   */
  projetoIds: readonly string[];
  userId: string;
  veTodas: boolean;
  /**
   * Conta só os arquivos da revisão VIGENTE de cada documento — a aba do projeto, onde a pasta
   * de formato mostra e baixa a vigente. Sem isto conta todos os vivos, como o diretório geral,
   * cujo .zip leva todas as revisões.
   */
  somenteRevisaoAtual?: boolean;
  /** Pasta do cliente: só documentos marcados, contando os arquivos da revisão marcada. */
  situacao?: Situacao | null;
}): Promise<ArvoreDaDisciplinaComProjeto[]> {
  const { userId, veTodas } = opts;
  const projetoIds = normalizarEscopoProjetos(opts.projetoIds);
  if (projetoIds.length === 0) return [];

  const [documentos, extensoes] = await Promise.all([
    prisma.documentoDisciplina.findMany({
      where: {
        substituidoPorId: null,
        disciplina: {
          projetoId: { in: [...projetoIds] },
          ...(veTodas ? {} : { responsaveis: { some: { userId } } }),
        },
        uploads: { some: { excluidoEm: null, substituidoPorId: null } },
        ...(opts.situacao ? { [CAMPO_DA_SITUACAO[opts.situacao]]: { not: null } } : {}),
      },
      select: {
        id: true,
        disciplinaId: true,
        revisaoCompartilhadaId: true,
        revisaoLiberadaObraId: true,
        // Qual projeto é a disciplina: com escopo de vários, quem consome precisa agrupar.
        disciplina: { select: { projetoId: true } },
        fase: { select: { id: true, sigla: true, nome: true } },
        uploads: {
          where: { excluidoEm: null, substituidoPorId: null },
          select: { nomeArquivo: true, validado: true, revisaoId: true, revisao: { select: { numero: true } } },
        },
      },
    }),
    carregarExtensoesNomenclatura(),
  ]);

  const arquivosDe = (d: (typeof documentos)[number]) =>
    opts.situacao
      ? arquivosDaRevisaoMarcada(d.uploads, d[CAMPO_DA_SITUACAO[opts.situacao]])
      : opts.somenteRevisaoAtual
        ? arquivosDaRevisaoAtual(d.uploads)
        : d.uploads;
  const paraArvore: DocumentoParaArvore[] = documentos
    // Na pasta do cliente, documento cuja revisão marcada perdeu os arquivos validados não aparece
    // (a mesma regra da lista, $22).
    .filter((d) => !opts.situacao || arquivosDe(d).length > 0)
    .map((d) => ({
      id: d.id,
      disciplinaId: d.disciplinaId,
      faseId: d.fase?.id ?? null,
      faseSigla: d.fase?.sigla ?? null,
      faseNome: d.fase?.nome ?? null,
      // Sem `filter`: uma entrada POR ARQUIVO, inclusive vazia (nome sem ponto). O comprimento
      // é o número de arquivos do documento, e a árvore conta os .zip a partir dele; filtrar
      // faria o arquivo sem extensão sumir da contagem e o botão prometer menos do que baixa.
      extensoes: arquivosDe(d).map((u) => extensaoDe(u.nomeArquivo)),
    }));
  // `montarArvoreNavegacao` continua pura e cega a projeto — o vínculo é costurado aqui, para
  // não mexer no contrato de contagem do módulo (que o link público também usa).
  const projetoDaDisciplina = new Map(documentos.map((d) => [d.disciplinaId, d.disciplina.projetoId]));
  return montarArvoreNavegacao(paraArvore, extensoes.map((e) => e.extensao)).map((a) => ({
    ...a,
    projetoId: projetoDaDisciplina.get(a.disciplinaId)!,
  }));
}

/**
 * Quantos documentos cada pasta do cliente tem (o número da pasta na raiz). Mesma muralha da lista e a
 * mesma regra do $22: conta só quem ainda tem arquivo validado vivo na revisão marcada.
 */
export async function contagemPorSituacao(opts: {
  projetoIds: readonly string[];
  userId: string;
  veTodas: boolean;
}): Promise<Record<Situacao, number>> {
  const projetoIds = normalizarEscopoProjetos(opts.projetoIds);
  if (projetoIds.length === 0) return { compartilhado: 0, liberado_obra: 0 };
  const rows = await prisma.$queryRawUnsafe<{ compartilhado: bigint; liberado_obra: bigint }[]>(
    `select
       count(*) filter (where exists (
         select 1 from upload u where u."documentoId" = d.id and u."excluidoEm" is null and u."substituidoPorId" is null and u.validado
           and u."revisaoId" = d."revisaoCompartilhadaId"))::bigint as compartilhado,
       count(*) filter (where exists (
         select 1 from upload u where u."documentoId" = d.id and u."excluidoEm" is null and u."substituidoPorId" is null and u.validado
           and u."revisaoId" = d."revisaoLiberadaObraId"))::bigint as liberado_obra
     from documento_disciplina d
     join disciplina disc on disc.id = d."disciplinaId"
     where d."substituidoPorId" is null
       and disc."projetoId" = any($1::text[])
       and ($2::boolean is true or exists (
             select 1 from disciplina_responsavel dr
             where dr."disciplinaId" = disc.id and dr."userId" = $3))
       and (d."revisaoCompartilhadaId" is not null or d."revisaoLiberadaObraId" is not null)`,
    projetoIds,
    opts.veTodas,
    opts.userId,
  );
  return { compartilhado: Number(rows[0]?.compartilhado ?? 0), liberado_obra: Number(rows[0]?.liberado_obra ?? 0) };
}

/** Documento sem sub-disciplina (raiz do card) — mesmo sentinel de `FASE_SEM`. */
export const SUB_SEM = "__sem__";

export { EXT_OUTROS, FASE_SEM };
