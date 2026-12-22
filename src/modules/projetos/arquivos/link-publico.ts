import "server-only";
import { prisma } from "@/lib/prisma";
import { separarPorExistencia } from "@/lib/storage";
import { linkVigente } from "@/lib/link-publico";
import {
  ehBackupDoModelo,
  faseLiberada,
  filtrarPorFases,
  recortarParaLinkPublico,
  situacaoNoAlcance,
  situacoesDoUpload,
  type AlcanceArquivos,
  type UploadParaSituacao,
} from "./link-publico-regras";
import { ROTULO_SITUACAO, SITUACOES, situacaoValida, type Situacao } from "@/modules/uploads/revisao-marcada";
import {
  FASE_TODAS,
  montarPastasDeArquivos,
  type PastaFase,
} from "@/modules/uploads/arvore-navegacao";
import { carregarExtensoesNomenclatura } from "@/modules/uploads/nomenclatura/queries";
import { uploadsComBloqueioDeDownload } from "@/modules/uploads/ciclo/service";

/**
 * Link público (sem login) de arquivos do projeto — somente ver + baixar.
 * Fonte única usada pela página pública (`/p/arquivos/[token]`), pelas rotas de
 * download (`/api/p/arquivos/[token]/...`) e pelo gerenciamento na aba Arquivos.
 *
 * Um projeto pode ter VÁRIOS links, cada um com o seu escopo:
 *  - `disciplinas`  — whitelist de disciplinas (padrão histórico);
 *  - `projeto_todo` — todas as disciplinas, inclusive as criadas depois do link;
 *  - `selecao`      — arquivos escolhidos a dedo.
 *
 * Regras da muralha, nos escopos `disciplinas` e `projeto_todo`:
 *  - só uploads validados (`validado=true`), fora da lixeira (`excluidoEm=null`);
 *  - de cada documento, só a ÚLTIMA revisão;
 *  - nada de "backup do modelo" (pacote B) — é arquivo de software, não entrega;
 *  - `ativo=false` revoga na hora; `expiraEm` no passado desliga o link.
 *
 * Link com `porSituacao` (reunião de 29/09/2026) troca "a última revisão" pelas duas pastas do cliente,
 * "Compartilhado" e "Liberado para obra", cada uma com a revisão MARCADA no documento
 * (`situacoesDoUpload`). Disciplinas e fases continuam recortando; documento final nunca entra.
 *
 * No escopo `selecao` a escolha manual vence as duas regras do meio (dá para mandar uma
 * revisão antiga ou um backup de propósito), mas a lixeira continua fora: arquivo na
 * lixeira é purgado em 30 dias e viraria link quebrado.
 *
 * O recorte vive em `link-publico-regras.ts` (puro, testado) e é aplicado nas QUATRO
 * leituras abaixo. Se ficasse só na da página, o .zip despacharia revisão vencida e as
 * URLs diretas antigas continuariam servindo.
 */

/** Link vale agora? (ativo e não expirado) — regra em `lib/link-publico.ts`. */
export { linkVigente };

/** Todos os links do projeto, para a tela de gerenciamento (aba Arquivos). */
export async function linksArquivosDoProjeto(projetoId: string) {
  return prisma.linkPublicoArquivos.findMany({
    where: { projetoId },
    orderBy: { createdAt: "asc" },
  });
}

export type ArquivoPublico = {
  id: string;
  nome: string;
  tamanho: number;
  ehPdf: boolean;
  /** Número da revisão (1 = R00, 2 = R01…), o mesmo da tela interna; a página mostra como R00, R01. */
  versao: number;
  /** Fase do documento — define em que pasta o arquivo aparece (null = "Sem fase"). */
  faseId: string | null;
  faseSigla: string | null;
  faseNome: string | null;
  /** Motivo da marca "Em revisão" na revisão deste arquivo (o cliente pediu ajuste); `null` = sem marca. */
  emRevisao: string | null;
  /** O que mudou nesta revisão (`DocumentoRevisao.descricao`, lida do carimbo ou digitada); `null` = sem descrição. */
  descricaoRevisao: string | null;
  /**
   * Revisão com bloqueio de download ativo (ciclo documental, I7). Continua listada, com o selo, e as
   * rotas recusam — esconder mudaria a contagem das pastas; listar sem selo daria um clique quebrado.
   */
  bloqueado: boolean;
  /**
   * O arquivo não está no disco (a rota daria 410). Continua listado, com o selo e sem os botões, pelo mesmo
   * motivo do `bloqueado`; fica fora do .zip.
   */
  indisponivel: boolean;
};
/**
 * O arquivo como a PÁGINA precisa dele. Fase fica de fora de propósito: depois do agrupamento,
 * o rótulo da fase vive na pasta — repeti-lo em cada arquivo só engordaria a resposta de um link
 * de projeto inteiro (centenas de arquivos).
 */
export type ArquivoPublicoEmPasta = Omit<ArquivoPublico, "faseId" | "faseSigla" | "faseNome">;

export type DisciplinaPublica = {
  id: string;
  nome: string;
  total: number;
  /**
   * Pastas do cliente: fase → formato, montadas pelo MESMO código da árvore interna
   * (`montarPastasDeArquivos`) — é o que garante que a pasta que ele vê e o .zip que ele baixa
   * tenham exatamente o mesmo conteúdo.
   */
  pastas: PastaFase<ArquivoPublicoEmPasta>[];
};
export type ArtPublica = {
  id: string;
  rotulo: string;
  disciplina: string | null;
  situacao: string;
  emitidaEm: string | null;
  /** Versões históricas COM arquivo — o cliente vê o histórico completo. */
  versoes: { id: string; numero: number; rotulo: string }[];
};
/** Pasta do cliente num link `porSituacao`: as disciplinas com o que foi marcado nela. */
export type SituacaoPublica = { id: Situacao; rotulo: string; total: number; disciplinas: DisciplinaPublica[] };
export type ConteudoPublico = {
  projeto: { codigo: string; nome: string };
  /** Rótulo do link ("Prefeitura", "Cliente final"), quando quem criou deu um. */
  titulo: string | null;
  /** Link comum: as disciplinas direto. Link `porSituacao`: vazio — o conteúdo vem em `situacoes`. */
  disciplinas: DisciplinaPublica[];
  /** Só no link `porSituacao`: "Compartilhado" e "Liberado para obra", sempre as duas, nessa ordem. */
  situacoes: SituacaoPublica[];
  arts: ArtPublica[];
};

/**
 * Campos que o recorte de `link-publico-regras.ts` precisa ver em cada upload. O status final é o do
 * CANÔNICO quando há merge: é o documento que a tela mostra e que alguém marcou como Obsoleto.
 */
const DOCUMENTO_REGRAS = {
  substituidoPorId: true,
  status: { select: { final: true } },
  substituidoPor: { select: { status: { select: { final: true } } } },
} as const;
/**
 * A revisão do upload com a marca "Em revisão" ativa (se houver). Um `revisao` só por select: o das
 * regras (`numero`) e este se fundem aqui, repetir a chave sobrescreveria um deles.
 */
const REVISAO_COM_MARCA = {
  select: {
    numero: true,
    descricao: true,
    controles: { where: { tipo: "em_revisao", removidoEm: null }, select: { motivo: true }, take: 1 },
  },
} as const;
const SELECT_REGRAS = {
  pacote: true,
  documentoId: true,
  documento: { select: DOCUMENTO_REGRAS },
  revisao: { select: { numero: true } },
} as const;

/**
 * O mesmo recorte, mas trazendo a FASE do documento — é ela que decide em que pasta o arquivo
 * aparece para o cliente. `documento` precisa vir num select só: repetir a chave sobrescreveria
 * o `substituidoPorId` de que o recorte depende.
 */
const SELECT_REGRAS_COM_FASE = {
  ...SELECT_REGRAS,
  revisao: REVISAO_COM_MARCA,
  documento: {
    select: {
      ...DOCUMENTO_REGRAS,
      fase: { select: { id: true, sigla: true, nome: true } },
    },
  },
} as const;

/** O que a regra das pastas do cliente (`situacoesDoUpload`) precisa ver de cada upload, com a fase. */
const SELECT_SITUACAO = {
  revisaoId: true,
  revisao: REVISAO_COM_MARCA,
  pacote: true,
  documento: {
    select: {
      substituidoPorId: true,
      status: { select: { final: true } },
      revisaoCompartilhadaId: true,
      revisaoLiberadaObraId: true,
      fase: { select: { id: true, sigla: true, nome: true } },
    },
  },
} as const;

type LinhaSituacao = {
  revisaoId: string | null;
  pacote: string | null;
  documento: {
    substituidoPorId: string | null;
    status: { final: boolean } | null;
    revisaoCompartilhadaId: string | null;
    revisaoLiberadaObraId: string | null;
  } | null;
};

function paraSituacao(u: LinhaSituacao): UploadParaSituacao {
  const d = u.documento;
  return {
    revisaoId: u.revisaoId,
    pacote: u.pacote,
    documento: d
      ? {
          substituidoPorId: d.substituidoPorId,
          final: d.status?.final ?? false,
          revisaoCompartilhadaId: d.revisaoCompartilhadaId,
          revisaoLiberadaObraId: d.revisaoLiberadaObraId,
        }
      : null,
  };
}

/** O upload está na pasta `situacao` do cliente? */
function naSituacao(u: LinhaSituacao, situacao: Situacao): boolean {
  return situacoesDoUpload(paraSituacao(u)).includes(situacao);
}

type LinhaRegras = {
  id: string;
  pacote: string | null;
  documentoId: string | null;
  documento: {
    substituidoPorId: string | null;
    status: { final: boolean } | null;
    substituidoPor: { status: { final: boolean } | null } | null;
  } | null;
  revisao: { numero: number } | null;
};

/** Achata o formato do Prisma no formato plano que o recorte puro espera. */
function paraRecorte<T extends LinhaRegras>(u: T) {
  const doc = u.documento;
  return {
    ...u,
    documentoCanonicoId: doc?.substituidoPorId ?? null,
    revisaoNumero: u.revisao?.numero ?? null,
    documentoFinal: (doc?.substituidoPor ? doc.substituidoPor.status?.final : doc?.status?.final) ?? false,
  };
}

/**
 * Disciplinas que o link alcança. `null` = link não expõe nada (whitelist vazia, ou
 * projeto sem disciplina) — a página trata como indisponível.
 *
 * `projeto_todo` resolve na hora da leitura de propósito: disciplina criada depois do
 * link entra sozinha, que é justamente o ponto de um link "do projeto inteiro".
 */
async function disciplinasDoLink(link: {
  escopo: string;
  projetoId: string;
  disciplinaIds: string[];
}): Promise<string[] | null> {
  if (link.escopo === "projeto_todo") {
    const todas = await prisma.disciplina.findMany({
      where: { projetoId: link.projetoId },
      select: { id: true },
    });
    return todas.length > 0 ? todas.map((d) => d.id) : null;
  }
  return link.disciplinaIds.length > 0 ? link.disciplinaIds : null;
}

/**
 * ARTs visíveis no link: as do projeto todo (sem disciplina) e as de disciplinas
 * alcançadas pelo link — a mesma muralha dos arquivos. Só entram as que têm PDF:
 * sem arquivo não há o que baixar.
 *
 * As versões históricas continuam saindo inteiras. É intencional e diferente da regra
 * de "só a última revisão": a ART é documento legal, e o cliente precisa da série toda.
 */
async function artsPublicasDoLink(projetoId: string, disciplinaIds: string[]) {
  const arts = await prisma.art.findMany({
    where: {
      projetoId,
      arquivoPath: { not: null },
      OR: [{ disciplinaId: null }, { disciplinaId: { in: disciplinaIds } }],
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      tipo: true,
      numero: true,
      situacao: true,
      emitidaEm: true,
      disciplina: { select: { disciplinaTextoLegado: true } },
      versoes: {
        where: { arquivoPath: { not: null } },
        orderBy: { numero: "desc" },
        select: { id: true, numero: true, numeroArt: true },
      },
    },
  });

  return arts.map((a) => ({
    id: a.id,
    rotulo: `${a.tipo} ${a.numero}`,
    disciplina: a.disciplina?.disciplinaTextoLegado ?? null,
    situacao: a.situacao,
    emitidaEm: a.emitidaEm ? a.emitidaEm.toISOString().slice(0, 10) : null,
    versoes: a.versoes.map((v) => ({ id: v.id, numero: v.numero, rotulo: `${a.tipo} ${v.numeroArt}` })),
  }));
}

function ehPdf(nome: string): boolean {
  return nome.toLowerCase().endsWith(".pdf");
}

/**
 * Conteúdo de um link de seleção: exatamente os arquivos escolhidos, agrupados pela
 * disciplina de cada um só para a página ter como organizar a lista. Sem ART — quem
 * escolheu arquivo a arquivo não pediu o anexo automático.
 */
async function conteudoDaSelecao(
  projetoId: string,
  uploadIds: string[],
  agruparPorFase: boolean,
): Promise<DisciplinaPublica[]> {
  if (uploadIds.length === 0) return [];
  const [uploads, extensoes] = await Promise.all([
    prisma.upload.findMany({
      // Só uploads validados de disciplinas do projeto do link, como no download, no .zip e nos outros escopos.
      where: { id: { in: uploadIds }, validado: true, excluidoEm: null, disciplina: { projetoId } },
      orderBy: [{ disciplina: { ordem: "asc" } }, { nomeArquivo: "asc" }],
      select: {
        id: true,
        nomeArquivo: true,
        tamanho: true,
        versao: true,
        revisao: REVISAO_COM_MARCA,
        disciplina: { select: { id: true, disciplinaTextoLegado: true } },
        documento: { select: { fase: { select: { id: true, sigla: true, nome: true } } } },
      },
    }),
    carregarExtensoesNomenclatura(),
  ]);

  const porDisciplina = new Map<string, { id: string; nome: string; arquivos: ArquivoPublico[] }>();
  for (const u of uploads) {
    let grupo = porDisciplina.get(u.disciplina.id);
    if (!grupo) {
      grupo = { id: u.disciplina.id, nome: u.disciplina.disciplinaTextoLegado, arquivos: [] };
      porDisciplina.set(u.disciplina.id, grupo);
    }
    grupo.arquivos.push(paraArquivoPublico(u));
  }
  return [...porDisciplina.values()].map((d) => emPastas(d, extensoes, agruparPorFase));
}

/** Achata o upload no formato que a página e as pastas usam. */
function paraArquivoPublico(u: {
  id: string;
  nomeArquivo: string;
  tamanho: number;
  versao: number;
  revisao?: { numero: number; descricao: string | null; controles: { motivo: string }[] } | null;
  documento: { fase: { id: string; sigla: string; nome: string } | null } | null;
}): ArquivoPublico {
  return {
    id: u.id,
    nome: u.nomeArquivo,
    tamanho: u.tamanho,
    ehPdf: ehPdf(u.nomeArquivo),
    // A revisão do documento, como na tela interna. `Upload.versao` conta quantas vezes o arquivo subiu (versão
    // interna e reemissão somam sem mudar a revisão): só vale para arquivo antigo sem revisão.
    versao: u.revisao?.numero ?? u.versao,
    emRevisao: u.revisao?.controles[0]?.motivo ?? null,
    descricaoRevisao: u.revisao?.descricao ?? null,
    // Preenchidos depois, para o conteúdo inteiro de uma vez (`marcarBloqueados` e `marcarAusentesNoDisco`).
    bloqueado: false,
    indisponivel: false,
    faseId: u.documento?.fase?.id ?? null,
    faseSigla: u.documento?.fase?.sigla ?? null,
    faseNome: u.documento?.fase?.nome ?? null,
  };
}

/** Disciplina com os arquivos já distribuídos nas pastas (fase → formato). */
function emPastas(
  disciplina: { id: string; nome: string; arquivos: ArquivoPublico[] },
  extensoes: { extensao: string }[],
  agruparPorFase: boolean,
): DisciplinaPublica {
  const pastas = montarPastasDeArquivos(
    disciplina.arquivos,
    extensoes.map((e) => e.extensao),
    { agruparPorFase },
  );
  return {
    id: disciplina.id,
    nome: disciplina.nome,
    total: disciplina.arquivos.length,
    pastas: pastas.map((fase) => ({
      ...fase,
      extensoes: fase.extensoes.map((pasta) => ({
        ...pasta,
        arquivos: pasta.arquivos.map((a) => ({
          id: a.id,
          nome: a.nome,
          tamanho: a.tamanho,
          ehPdf: a.ehPdf,
          versao: a.versao,
          emRevisao: a.emRevisao,
          descricaoRevisao: a.descricaoRevisao,
          bloqueado: a.bloqueado,
          indisponivel: a.indisponivel,
        })),
      })),
    })),
  };
}

/**
 * Resolve o conteúdo visível de um link por token: só se o link estiver vigente.
 * Retorna `null` quando o token não existe ou o link está revogado/expirado
 * (a página pública trata como "link indisponível").
 */
export async function conteudoPublicoPorToken(token: string): Promise<ConteudoPublico | null> {
  const alcance = await alcanceDoToken(token);
  return alcance ? conteudoDoAlcance(alcance) : null;
}

/**
 * Link do token, já vigente, no formato que o núcleo lê. `null` = token inexistente, revogado,
 * expirado ou de projeto de cliente desativado no cadastro (decisão do dono, 2026-11-18) — a mesma
 * resposta para todos, para não revelar se o link já existiu.
 */
async function alcanceDoToken(token: string): Promise<AlcanceArquivos | null> {
  const link = await prisma.linkPublicoArquivos.findUnique({
    where: { token },
    include: { projeto: { select: { codigo: true, nome: true, cliente: { select: { ativo: true } } } } },
  });
  if (!link || !linkVigente(link) || !link.projeto.cliente.ativo) return null;
  return {
    projetoId: link.projetoId,
    projeto: { codigo: link.projeto.codigo, nome: link.projeto.nome },
    escopo: link.escopo,
    disciplinaIds: link.disciplinaIds,
    uploadIds: link.uploadIds,
    porSituacao: link.porSituacao,
    faseIds: link.faseIds,
    incluirSemFase: link.incluirSemFase,
    agruparPorFase: link.agruparPorFase,
    titulo: link.nome ?? null,
    linkId: link.id,
    situacoes: [...SITUACOES],
  };
}

/**
 * Conteúdo visível de um alcance (link vigente ou portal do cliente). Núcleo único da página do
 * link e da seção de entregas do portal.
 */
export async function conteudoDoAlcance(link: AlcanceArquivos): Promise<ConteudoPublico | null> {
  const conteudo = await montarConteudo(link);
  return conteudo ? marcarAusentesNoDisco(await marcarBloqueados(conteudo)) : null;
}

/**
 * O mesmo conteúdo, sem os selos de bloqueio e de ausência no disco. Os selos nunca tiram arquivo da lista, então
 * quem só CONTA o que está nas Entregas (o progresso da lista de projetos do portal) evita a consulta de bloqueios e
 * o acesso ao disco de cada arquivo. Nunca use para montar a página ou o download.
 */
export function conteudoDoAlcanceSemSelos(link: AlcanceArquivos): Promise<ConteudoPublico | null> {
  return montarConteudo(link);
}

/** Todo arquivo do conteúdo (pastas do cliente + disciplinas), para as marcas que pedem consulta. */
function arquivosDoConteudo(c: ConteudoPublico): ArquivoPublicoEmPasta[] {
  return [...c.situacoes.flatMap((s) => s.disciplinas), ...c.disciplinas].flatMap((d) =>
    d.pastas.flatMap((f) => f.extensoes.flatMap((e) => e.arquivos)),
  );
}

/** Marca as revisões com bloqueio de download, numa consulta só (I7 — a rota continua recusando). */
async function marcarBloqueados(c: ConteudoPublico): Promise<ConteudoPublico> {
  const arquivos = arquivosDoConteudo(c);
  const bloqueados = await uploadsComBloqueioDeDownload(prisma, arquivos.map((a) => a.id));
  for (const a of arquivos) a.bloqueado = bloqueados.has(a.id);
  return c;
}

/** Marca os arquivos que não estão no disco (o caminho fica no servidor: só o sinal vai para a página). */
async function marcarAusentesNoDisco(c: ConteudoPublico): Promise<ConteudoPublico> {
  const arquivos = arquivosDoConteudo(c);
  if (arquivos.length === 0) return c;
  const caminhos = await prisma.upload.findMany({
    where: { id: { in: [...new Set(arquivos.map((a) => a.id))] } },
    select: { id: true, caminho: true },
  });
  const { ausentes } = await separarPorExistencia(caminhos);
  const semArquivo = new Set(ausentes.map((u) => u.id));
  for (const a of arquivos) a.indisponivel = semArquivo.has(a.id);
  return c;
}

async function montarConteudo(link: AlcanceArquivos): Promise<ConteudoPublico | null> {
  const projeto = link.projeto;

  if (link.escopo === "selecao") {
    const disciplinas = await conteudoDaSelecao(link.projetoId, link.uploadIds, link.agruparPorFase);
    if (disciplinas.length === 0) return null;
    return { projeto, titulo: link.titulo, disciplinas, situacoes: [], arts: [] };
  }

  const disciplinaIds = await disciplinasDoLink(link);
  if (!disciplinaIds) return null;

  if (link.porSituacao) {
    const [disciplinas, extensoes, arts] = await Promise.all([
      prisma.disciplina.findMany({
        where: { id: { in: disciplinaIds } },
        orderBy: { ordem: "asc" },
        select: {
          id: true,
          disciplinaTextoLegado: true,
          uploads: {
            where: { validado: true, excluidoEm: null, substituidoPorId: null },
            orderBy: { nomeArquivo: "asc" },
            select: { id: true, nomeArquivo: true, tamanho: true, versao: true, ...SELECT_SITUACAO },
          },
        },
      }),
      carregarExtensoesNomenclatura(),
      artsPublicasDoLink(link.projetoId, disciplinaIds),
    ]);
    const situacoes = link.situacoes.map((situacao): SituacaoPublica => {
      const naPasta = disciplinas
        .map((d) =>
          emPastas(
            {
              id: d.id,
              nome: d.disciplinaTextoLegado,
              arquivos: filtrarPorFases(d.uploads.filter((u) => naSituacao(u, situacao)).map(paraArquivoPublico), link),
            },
            extensoes,
            link.agruparPorFase,
          ),
        )
        .filter((d) => d.total > 0);
      return { id: situacao, rotulo: ROTULO_SITUACAO[situacao], total: naPasta.reduce((n, d) => n + d.total, 0), disciplinas: naPasta };
    });
    return { projeto, titulo: link.titulo, disciplinas: [], situacoes, arts };
  }

  const [disciplinas, extensoes] = await Promise.all([
    prisma.disciplina.findMany({
      where: { id: { in: disciplinaIds } },
      orderBy: { ordem: "asc" },
      select: {
        id: true,
        disciplinaTextoLegado: true,
        uploads: {
          where: { validado: true, excluidoEm: null, substituidoPorId: null },
          orderBy: [{ nomeArquivo: "asc" }, { versao: "desc" }],
          select: {
            id: true,
            nomeArquivo: true,
            tamanho: true,
            versao: true,
            ...SELECT_REGRAS_COM_FASE,
          },
        },
      },
    }),
    carregarExtensoesNomenclatura(),
  ]);

  const arts = await artsPublicasDoLink(link.projetoId, disciplinaIds);

  return {
    projeto,
    titulo: link.titulo,
    arts,
    situacoes: [],
    disciplinas: disciplinas
      .map((d) =>
        emPastas(
          {
            id: d.id,
            nome: d.disciplinaTextoLegado,
            // Fase DEPOIS do recorte — ver `filtrarPorFases` para o porquê da ordem.
            arquivos: filtrarPorFases(
              recortarParaLinkPublico(d.uploads.map(paraRecorte)).map(paraArquivoPublico),
              link,
            ),
          },
          extensoes,
          link.agruparPorFase,
        ),
      )
      // Disciplina sem nenhum arquivo liberado não aparece (nada a baixar).
      .filter((d) => d.total > 0),
  };
}

/**
 * O upload sobrevive ao recorte do seu documento? Reusa o MESMO filtro puro da página:
 * pergunta a lista de irmãos do documento canônico e confere se `id` continua nela.
 *
 * Mais caro que comparar com um `max(numero)`, e de propósito — o recorte tem sutileza
 * (backup B não pode puxar o máximo para cima, apelido de merge agrupa pelo canônico) e
 * duplicá-la aqui é como a página e o download passam a discordar.
 */
async function sobreviveAoRecorte(upload: LinhaRegras): Promise<boolean> {
  if (ehBackupDoModelo(upload)) return false;

  const docId = upload.documento?.substituidoPorId ?? upload.documentoId;
  // Sem documento ou sem revisão não há o que comparar: é arquivo solto, e ele fica.
  if (!docId || !upload.revisao) return true;

  const irmaos = await prisma.upload.findMany({
    where: {
      validado: true,
      excluidoEm: null,
      OR: [{ documentoId: docId }, { documento: { substituidoPorId: docId } }],
    },
    select: { id: true, ...SELECT_REGRAS },
  });
  return recortarParaLinkPublico(irmaos.map(paraRecorte)).some((u) => u.id === upload.id);
}

/**
 * Valida, para as rotas de download, que o `uploadId` está de fato liberado pelo
 * `token`. Retorna o upload servível (caminho/nome/mime) ou `null`.
 */
export async function uploadLiberadoNoLink(token: string, uploadId: string) {
  const alcance = await alcanceDoToken(token);
  const upload = alcance ? await uploadLiberadoNoAlcance(alcance, uploadId) : null;
  // `linkId` vai para a auditoria e o histórico no lugar do token (a chave de acesso do cliente).
  return upload && alcance ? { ...upload, linkId: alcance.linkId } : null;
}

/** O `uploadId` está liberado neste alcance? Mesma regra da página — ver `uploadLiberadoNoLink`. */
export async function uploadLiberadoNoAlcance(link: AlcanceArquivos, uploadId: string) {

  const servivel = { id: true, nomeArquivo: true, caminho: true, mimeType: true } as const;

  if (link.escopo === "selecao") {
    if (!link.uploadIds.includes(uploadId)) return null;
    // Defesa extra: mesmo na lista do link, só sai upload validado de uma disciplina do projeto do link
    // (desvalidado depois de escolhido sai do link, como nos outros escopos).
    return prisma.upload.findFirst({
      where: { id: uploadId, validado: true, excluidoEm: null, disciplina: { projetoId: link.projetoId } },
      select: servivel,
    });
  }

  const disciplinaIds = await disciplinasDoLink(link);
  if (!disciplinaIds) return null;

  if (link.porSituacao) {
    // A mesma regra da página: arquivo validado da revisão MARCADA, numa das duas pastas.
    const u = await prisma.upload.findFirst({
      where: { id: uploadId, validado: true, excluidoEm: null, disciplinaId: { in: disciplinaIds } },
      select: { ...servivel, ...SELECT_SITUACAO },
    });
    if (!u || !situacoesDoUpload(paraSituacao(u)).some((s) => situacaoNoAlcance(link, s))) return null;
    if (!faseLiberada(u.documento?.fase?.id ?? null, link)) return null;
    return { id: u.id, nomeArquivo: u.nomeArquivo, caminho: u.caminho, mimeType: u.mimeType };
  }

  const upload = await prisma.upload.findFirst({
    where: { id: uploadId, validado: true, excluidoEm: null, disciplinaId: { in: disciplinaIds } },
    // Com fase: é ela que o filtro do link confere. `documento` num select só (ver
    // SELECT_REGRAS_COM_FASE) — repetir a chave sobrescreveria o `substituidoPorId`.
    select: { ...servivel, ...SELECT_REGRAS_COM_FASE },
  });
  if (!upload) return null;
  if (!(await sobreviveAoRecorte(upload))) return null;
  // Sem isto, um link "só Básico" serviria o Executivo a quem soubesse a URL direta: a página
  // não mostraria o arquivo, mas o endereço dele continuaria abrindo.
  if (!faseLiberada(upload.documento?.fase?.id ?? null, link)) return null;

  return { id: upload.id, nomeArquivo: upload.nomeArquivo, caminho: upload.caminho, mimeType: upload.mimeType };
}

/**
 * Valida, para a rota pública de download, que `id` (de uma ART **ou** de uma versão de ART)
 * está liberado pelo `token`: link vigente + ART do projeto do link + disciplina alcançada
 * (ou ART sem disciplina). Retorna caminho/nome do PDF, ou `null`.
 *
 * Link de seleção não expõe ART: o conteúdo dele é só o que foi escolhido a dedo.
 */
export async function artLiberadaNoLink(token: string, id: string) {
  const alcance = await alcanceDoToken(token);
  const art = alcance ? await artLiberadaNoAlcance(alcance, id) : null;
  return art && alcance ? { ...art, linkId: alcance.linkId } : null;
}

/** A ART (ou versão) `id` está liberada neste alcance? Ver `artLiberadaNoLink`. */
export async function artLiberadaNoAlcance(link: AlcanceArquivos, id: string) {
  if (link.escopo === "selecao") return null;

  const disciplinaIds = await disciplinasDoLink(link);
  if (!disciplinaIds) return null;

  const escopo = {
    projetoId: link.projetoId,
    OR: [{ disciplinaId: null }, { disciplinaId: { in: disciplinaIds } }],
  };

  const art = await prisma.art.findFirst({
    where: { id, arquivoPath: { not: null }, ...escopo },
    select: { arquivoPath: true, arquivoNome: true, tipo: true, numero: true },
  });
  if (art?.arquivoPath) {
    return { caminho: art.arquivoPath, nome: art.arquivoNome ?? `${art.tipo}-${art.numero}.pdf` };
  }

  const versao = await prisma.artVersao.findFirst({
    where: { id, arquivoPath: { not: null }, art: escopo },
    select: { arquivoPath: true, arquivoNome: true, numeroArt: true, art: { select: { tipo: true } } },
  });
  if (versao?.arquivoPath) {
    return { caminho: versao.arquivoPath, nome: versao.arquivoNome ?? `${versao.art.tipo}-${versao.numeroArt}.pdf` };
  }
  return null;
}

/**
 * Lista todos os uploads servíveis do link (para o .zip). `disciplinaId` opcional
 * restringe a uma disciplina (que ainda precisa estar no alcance do link).
 */
export type RecorteZip = {
  disciplinaId?: string;
  /** Chave da pasta de fase (`PranchaCatalogo.id` ou `__sem__`). */
  fase?: string;
  /** Chave da pasta de formato (extensão ou `__outros__`). */
  ext?: string;
  /** Pasta do cliente (`compartilhado` | `liberado_obra`) — só no link `porSituacao`. */
  situacao?: string;
};

export async function uploadsDoLinkParaZip(token: string, recorte: RecorteZip = {}) {
  const alcance = await alcanceDoToken(token);
  return alcance ? uploadsDoAlcanceParaZip(alcance, recorte) : null;
}

/** Uploads servíveis do alcance para o .zip, já nas pastas. Ver `uploadsDoLinkParaZip`. */
export async function uploadsDoAlcanceParaZip(link: AlcanceArquivos, recorte: RecorteZip = {}) {
  const { disciplinaId, fase: faseAlvo, ext: extAlvo } = recorte;

  const extensoes = await carregarExtensoesNomenclatura();

  if (link.escopo === "selecao") {
    if (link.uploadIds.length === 0) return null;
    const uploads = await prisma.upload.findMany({
      where: {
        id: { in: link.uploadIds },
        validado: true,
        excluidoEm: null,
        // Defesa extra: só uploads de disciplinas do projeto do link, como em `uploadLiberadoNoAlcance`.
        disciplina: { projetoId: link.projetoId },
        ...(disciplinaId ? { disciplinaId } : {}),
      },
      orderBy: [{ disciplina: { ordem: "asc" } }, { nomeArquivo: "asc" }],
      select: {
        id: true,
        caminho: true,
        nomeArquivo: true,
        disciplina: { select: { disciplinaTextoLegado: true } },
        documento: { select: { fase: { select: { id: true, sigla: true, nome: true } } } },
      },
    });
    if (uploads.length === 0) return null;
    const entradas = entradasEmPastas(
      uploads.map((u) => ({
        uploadId: u.id,
        caminho: u.caminho,
        nome: u.nomeArquivo,
        disciplinaNome: u.disciplina.disciplinaTextoLegado,
        faseId: u.documento?.fase?.id ?? null,
        faseSigla: u.documento?.fase?.sigla ?? null,
        faseNome: u.documento?.fase?.nome ?? null,
      })),
      extensoes,
      { fase: faseAlvo, ext: extAlvo, agruparPorFase: link.agruparPorFase },
    );
    if (entradas.length === 0) return null;
    return { linkId: link.linkId, codigo: link.projeto.codigo, entradas };
  }

  const alcance = await disciplinasDoLink(link);
  if (!alcance) return null;
  const alvo = disciplinaId ? (alcance.includes(disciplinaId) ? [disciplinaId] : []) : alcance;
  if (alvo.length === 0) return null;

  if (link.porSituacao) {
    const situacaoAlvo = recorte.situacao ? situacaoValida(recorte.situacao) : null;
    if (recorte.situacao && (!situacaoAlvo || !situacaoNoAlcance(link, situacaoAlvo))) return null;
    const disciplinas = await prisma.disciplina.findMany({
      where: { id: { in: alvo } },
      orderBy: { ordem: "asc" },
      select: {
        disciplinaTextoLegado: true,
        uploads: {
          where: { validado: true, excluidoEm: null, substituidoPorId: null },
          orderBy: { nomeArquivo: "asc" },
          select: { id: true, caminho: true, nomeArquivo: true, ...SELECT_SITUACAO },
        },
      },
    });
    // O .zip espelha a página: "Compartilhado/Estrutural/EX/PDF/arquivo". Arquivo marcado nas duas
    // pastas vai nas duas, como aparece nas duas.
    const entradas = (situacaoAlvo ? [situacaoAlvo] : link.situacoes).flatMap((situacao) =>
      disciplinas.flatMap((d) =>
        entradasEmPastas(
          filtrarPorFases(
            d.uploads
              .filter((u) => naSituacao(u, situacao))
              .map((u) => ({
                uploadId: u.id,
                caminho: u.caminho,
                nome: u.nomeArquivo,
                disciplinaNome: d.disciplinaTextoLegado,
                faseId: u.documento?.fase?.id ?? null,
                faseSigla: u.documento?.fase?.sigla ?? null,
                faseNome: u.documento?.fase?.nome ?? null,
              })),
            link,
          ),
          extensoes,
          { fase: faseAlvo, ext: extAlvo, agruparPorFase: link.agruparPorFase },
        ).map((e) => ({ ...e, nome: `${ROTULO_SITUACAO[situacao]}/${e.nome}` })),
      ),
    );
    if (entradas.length === 0) return null;
    return { linkId: link.linkId, codigo: link.projeto.codigo, entradas };
  }

  const disciplinas = await prisma.disciplina.findMany({
    where: { id: { in: alvo } },
    orderBy: { ordem: "asc" },
    select: {
      disciplinaTextoLegado: true,
      uploads: {
        where: { validado: true, excluidoEm: null, substituidoPorId: null },
        orderBy: [{ nomeArquivo: "asc" }, { versao: "desc" }],
        select: {
          id: true,
          caminho: true,
          nomeArquivo: true,
          ...SELECT_REGRAS_COM_FASE,
        },
      },
    },
  });

  // As pastas são aplicadas DEPOIS do recorte, nunca como `where` na consulta: o recorte tem
  // sutileza (backup fora, só a última revisão, apelido de merge) e filtrar antes dele deixaria
  // o .zip servir arquivo que a página não mostra.
  const entradas = disciplinas.flatMap((d) =>
    entradasEmPastas(
      filtrarPorFases(
        recortarParaLinkPublico(d.uploads.map(paraRecorte)).map((u) => ({
          uploadId: u.id,
          caminho: u.caminho,
          nome: u.nomeArquivo,
          disciplinaNome: d.disciplinaTextoLegado,
          faseId: u.documento?.fase?.id ?? null,
          faseSigla: u.documento?.fase?.sigla ?? null,
          faseNome: u.documento?.fase?.nome ?? null,
        })),
        link,
      ),
      extensoes,
      { fase: faseAlvo, ext: extAlvo, agruparPorFase: link.agruparPorFase },
    ),
  );
  if (entradas.length === 0) return null;
  return { linkId: link.linkId, codigo: link.projeto.codigo, entradas };
}

/**
 * Monta os caminhos DENTRO do .zip espelhando as pastas da página
 * (`Disciplina/Fase/FORMATO/arquivo`) e, quando o cliente pede uma pasta, mantém só o que está
 * nela. `fase`/`ext` só RECORTAM o que o token já libera — nunca alcançam outro arquivo.
 */
function entradasEmPastas(
  arquivos: {
    uploadId: string;
    caminho: string;
    nome: string;
    disciplinaNome: string;
    faseId: string | null;
    faseSigla: string | null;
    faseNome: string | null;
  }[],
  extensoes: { extensao: string }[],
  alvo: { fase?: string; ext?: string; agruparPorFase: boolean },
) {
  const siglas = extensoes.map((e) => e.extensao);
  const entradas: { uploadId: string; caminho: string; nome: string }[] = [];
  for (const pastaFase of montarPastasDeArquivos(arquivos, siglas, { agruparPorFase: alvo.agruparPorFase })) {
    if (alvo.fase && pastaFase.chave !== alvo.fase) continue;
    for (const pastaExt of pastaFase.extensoes) {
      if (alvo.ext && pastaExt.chave !== alvo.ext) continue;
      for (const arquivo of pastaExt.arquivos) {
        // Link sem fase: o .zip também pula esse nível, senão a pasta do cliente e a do
        // arquivo baixado deixariam de se parecer.
        const caminhoFase = pastaFase.chave === FASE_TODAS ? "" : `${pastaFase.rotulo}/`;
        entradas.push({
          uploadId: arquivo.uploadId,
          caminho: arquivo.caminho,
          nome: `${arquivo.disciplinaNome}/${caminhoFase}${pastaExt.rotulo}/${arquivo.nome}`,
        });
      }
    }
  }
  return entradas;
}

export type FaseParaLink = { id: string; sigla: string; nome: string; documentos: number };
export type FasesDoProjeto = {
  fases: FaseParaLink[];
  /** Documentos publicáveis sem fase — os que o filtro esconde sem `incluirSemFase`. */
  semFase: number;
  total: number;
};

/**
 * Fases que o gerenciador do link oferece, com quantos DOCUMENTOS publicáveis cada uma tem.
 *
 * Conta documento, não arquivo: é a unidade do projeto (PDF + DWG do mesmo desenho = 1). A
 * contagem existe para o diálogo avisar ANTES de salvar quanto o filtro esconde — no acervo
 * de hoje, a maior parte dos documentos não tem fase, e um link "só Executivo" sem o escape
 * de sem-fase mostraria quase nada ao cliente sem ninguém perceber.
 *
 * Aproximação consciente: não passa pelo recorte de revisão (que já é por documento, então a
 * contagem por documento coincide) nem pelo corte de backup do modelo, que só remove arquivo
 * de dentro de um documento que continua publicável.
 */
export async function fasesParaLink(projetoId: string): Promise<FasesDoProjeto> {
  const [catalogo, documentos] = await Promise.all([
    prisma.pranchaCatalogo.findMany({
      where: { categoria: "fase", ativo: true, OR: [{ projetoId: null }, { projetoId }] },
      orderBy: [{ ordem: "asc" }, { nome: "asc" }],
      select: { id: true, sigla: true, nome: true },
    }),
    prisma.documentoDisciplina.findMany({
      where: {
        disciplina: { projetoId },
        // Canônico só: o apelido de merge é o mesmo documento, contaria duas vezes.
        substituidoPorId: null,
        uploads: { some: { validado: true, excluidoEm: null, substituidoPorId: null } },
      },
      select: { faseId: true },
    }),
  ]);

  const porFase = new Map<string, number>();
  let semFase = 0;
  for (const d of documentos) {
    if (d.faseId) porFase.set(d.faseId, (porFase.get(d.faseId) ?? 0) + 1);
    else semFase++;
  }
  return {
    fases: catalogo.map((f) => ({ ...f, documentos: porFase.get(f.id) ?? 0 })),
    semFase,
    total: documentos.length,
  };
}
