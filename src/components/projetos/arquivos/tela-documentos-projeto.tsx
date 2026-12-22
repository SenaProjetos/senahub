import { can, podeAtuarEmDisciplinaAlheia } from "@/lib/permissions";
import type { SessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { ehAdminDoCiclo, restritoALiberadoObra } from "@/modules/uploads/ciclo/acesso";
import type { projetoVisivel } from "@/modules/planejamento/queries";
import { arvoreArquivosProjeto } from "@/modules/projetos/arquivos/queries";
import {
  lixeiraDoProjeto,
  pedidosExclusaoPendentesDoProjeto,
  opcoesFiltroDocumentos,
} from "@/modules/uploads/queries";
import {
  CAMPOS_ORDENACAO_DOC,
  campoOrdenacaoDocValido,
  listarDocumentosAgrupados,
  opcoesMetadadosDocumento,
  contagemDocumentosPorFase,
  arvoreNavegacaoDocumentos,
  contagemPorSituacao,
  FASE_SEM,
  type LinhaDoc,
} from "@/modules/uploads/documentos-agrupados";
import { nivelDaPasta } from "@/modules/uploads/pastas-da-lista";
import { ROTULO_SITUACAO, SITUACOES, situacaoValida } from "@/modules/uploads/revisao-marcada";
import { parseListParams, pageCount } from "@/lib/list-params";
import { porPaginaDaLista } from "@/modules/usuarios/preferencias/por-pagina";
import { getPreferencias } from "@/modules/usuarios/preferencias/queries";
import { resolverColunasVisiveis, CHAVE_PREF_COLUNAS, idsOcultaveis } from "@/modules/uploads/colunas-documento";
import { nomenclaturaDoProjeto, nomenclaturaGlobal, resolverNomenclatura } from "@/modules/projetos/nomenclatura/queries";
import { listarVersoesPublicadas } from "@/modules/projetos/nomenclatura/versoes-queries";
import { catalogosPrancha, catalogosPranchaConfig } from "@/modules/projetos/pranchas/queries";
import {
  carregarCatalogosNomenclaturaDaVersao,
  carregarExtensoesNomenclatura,
  catalogoPorDisciplinaDoProjeto,
} from "@/modules/uploads/nomenclatura/queries";
import {
  recebidosDoProjeto,
  geralDoProjeto,
  baseArquitetonicaDoProjeto,
  clienteDoProjeto,
  emailClienteDoProjeto,
} from "@/modules/documentos-cliente/queries";
import { podeGerirDocumento } from "@/modules/documentos-cliente/acesso";
import type { DocumentoExistente } from "@/components/projetos/arquivos/enviar-documentos-dialog";
import { podeVerTodasDisciplinas, podeEnviarArquivo } from "@/modules/arquivos/acesso";
import type { ArquivoExistente } from "@/modules/uploads/revisao-nova";
import { fasesParaLink, linksArquivosDoProjeto } from "@/modules/projetos/arquivos/link-publico";
import type { LinkData } from "@/components/projetos/link-publico-arquivos-dialog";
import { listarArtsDoProjeto } from "@/modules/projetos/art/queries";
import { DocumentosShell, type MolduraDiretorio } from "@/components/projetos/arquivos/documentos-shell";
import { acompanhamentoParaTela } from "@/modules/projetos/acompanhamento/queries";
import { areaValida, type AreaDisponivel } from "@/modules/uploads/areas-projeto";
import { versoesDoModeloFederado } from "@/modules/coordenacao/federado/service";
import { listarListasDocumentos, podeGerirListasDocumentos } from "@/modules/uploads/listas-queries";
import { lerConfigQrPrancha } from "@/modules/uploads/qr-prancha/dados";
import { QrPranchaProvider } from "@/components/qr-prancha/qr-prancha-contexto";

/** Linha do banco → formato que o gerenciador de links entende (datas em ISO). */
export function paraLinkData(l: {
  id: string;
  nome: string | null;
  escopo: string;
  token: string;
  ativo: boolean;
  expiraEm: Date | null;
  disciplinaIds: string[];
  uploadIds: string[];
  agruparPorFase: boolean;
  faseIds: string[];
  incluirSemFase: boolean;
  porSituacao: boolean;
}): LinkData {
  return {
    id: l.id,
    nome: l.nome,
    escopo: l.escopo as LinkData["escopo"],
    token: l.token,
    ativo: l.ativo,
    expiraEm: l.expiraEm ? l.expiraEm.toISOString() : null,
    disciplinaIds: l.disciplinaIds,
    uploadIds: l.uploadIds,
    agruparPorFase: l.agruparPorFase,
    faseIds: l.faseIds,
    incluirSemFase: l.incluirSemFase,
    porSituacao: l.porSituacao,
  };
}

export type ProjetoDaTela = NonNullable<Awaited<ReturnType<typeof projetoVisivel>>>;

/** Parâmetros da URL que a tela lê (os mesmos na aba do projeto e no diretório geral). */
export type ParamsTelaDocumentos = {
  disciplinaId?: string;
  /** Atalho do card da disciplina: abre o diálogo de envio já na chegada. */
  enviar?: string;
  listaId?: string;
  area?: string;
  /** Pasta do cliente (`compartilhado` | `liberado_obra`): a mesma navegação, só com o que foi marcado. */
  situacao?: string;
  /** Raiz do Desenvolvimento (`desenvolvimento`): a pasta-mãe onde a equipe trabalha. */
  pasta?: string;
  q?: string;
  ext?: string;
  autor?: string;
  periodo?: string;
  val?: string;
  fase?: string;
  status?: string;
  tipo?: string;
  papel?: string;
  catExt?: string;
  pacote?: string;
  sub?: string;
  /** `1` = só documentos com revisão marcada "Em revisão" (link do aviso ao projetista). */
  emRevisao?: string;
  page?: string;
  pageSize?: string;
  sort?: string;
  dir?: string;
};

/**
 * A tela de documentos de UM projeto — a aba Arquivos inteira: consultas, permissões e a casca.
 * Mora aqui, fora da página, porque o diretório geral (/arquivos) mostra exatamente esta tela
 * quando se abre um projeto (pedido do dono, 2026-09-29: "/arquivos deve sempre seguir o padrão
 * de /projetos/id/arquivos"). Um só lugar: o que mudar na aba vale nos dois.
 *
 * Quem chama já validou que `user` enxerga `projeto` (`projetoVisivel`). `moldura` é o que o
 * diretório acrescenta por cima: a árvore de ano → projeto e o começo da trilha.
 */
export async function TelaDocumentosProjeto({
  user,
  projeto,
  sp,
  moldura,
}: {
  user: SessionUser;
  projeto: ProjetoDaTela;
  sp: ParamsTelaDocumentos;
  moldura?: MolduraDiretorio;
}) {
  const id = projeto.id;
  // `ehGlobal` aqui é ESCRITA (enviar em qualquer disciplina), não escopo: é o par
  // `projetos:atuar_disciplina_alheia`. Excluir documento é outro par (`arquivos:excluir`).
  const [veTodas, podeEnviarCap, ehGlobal, podeExcluirDocumento] = await Promise.all([
    podeVerTodasDisciplinas(user),
    podeEnviarArquivo(user),
    podeAtuarEmDisciplinaAlheia(user),
    can(user, "arquivos", "excluir"),
  ]);
  const [arvore, podeVerGeral, podeGerirGeral, podeValidar, nomenclatura, recebidos, baseArquitetonica, clienteId, podeGerirRecebidos, podeGerirLink, linksPublicos, clienteEmail, catalogos] =
    await Promise.all([
      arvoreArquivosProjeto(id, user.id, ehGlobal, { veTodas, podeEnviarCap }),
      can(user, "arquivos_gerais", "ver"),
      can(user, "arquivos_gerais", "gerir"),
      can(user, "uploads", "validar"),
      resolverNomenclatura(id),
      recebidosDoProjeto(id, { incluirCompartilhadosDoGeral: true }),
      baseArquitetonicaDoProjeto(id),
      clienteDoProjeto(id),
      podeGerirDocumento(user, { projetoId: id }),
      can(user, "projetos", "gerir"),
      linksArquivosDoProjeto(id),
      emailClienteDoProjeto(id),
      catalogosPrancha(id),
    ]);
  const arts = await listarArtsDoProjeto(id);
  // Filtro de fase do link (F4): só quem gere o link abre o diálogo, então só ele paga a consulta.
  const fasesLink = podeGerirLink ? await fasesParaLink(id) : undefined;
  // E-mail de acompanhamento ao cliente (Lote 3): só quem gere o projeto paga a consulta.
  const acompanhamento = podeGerirLink ? await acompanhamentoParaTela(id) : null;
  const baseUrl = process.env.APP_URL ?? "";
  // Pasta "Geral" (Documento origem=interno) só é carregada p/ quem tem `arquivos_gerais:ver`.
  const geral = podeVerGeral ? await geralDoProjeto(id) : [];
  // Lixeira do projeto: só admin (gate da action) — os demais recebem lista vazia.
  const ehAdmin = user.superUsuario;
  const lixeira = ehAdmin ? await lixeiraDoProjeto(id) : [];
  // Pedidos de exclusão pendentes: o admin vê todos (é quem decide); os demais só o
  // próprio pedido, pra não expor que outra pessoa quer excluir aquele arquivo.
  const exclusoesPendentes = await pedidosExclusaoPendentesDoProjeto(id, ehAdmin ? undefined : user.id);

  // Badge IFC abre a aba Coordenação (viewer BIM): sem a permissão, o badge vira download.
  // `arquivos:excluir` espelha na UI o gate da action (admin OU capability concedida).
  const [podeCoordenacao, podeExcluirCap, podeEditarMetadados, podeAlterarStatus, listas, podeGerirListas] = await Promise.all([
    can(user, "coordenacao", "ver"),
    can(user, "arquivos", "excluir"),
    can(user, "arquivos", "editar_metadados"),
    can(user, "arquivos", "alterar_status"),
    listarListasDocumentos({ projetoId: id, userId: user.id, veTodas }),
    podeGerirListasDocumentos(user, id),
  ]);
  // Ciclo documental (ISO 19650): publicar/devolver, bloquear/restringir, a restrição "só liberado para
  // obra" (I9) e a configuração do projeto, que é só do admin (D8).
  const [podePublicar, podeBloquear, restritoObra] = await Promise.all([
    can(user, "arquivos", "publicar"),
    can(user, "arquivos", "bloquear"),
    restritoALiberadoObra(user),
  ]);
  // Sem linha de configuração vale o padrão do serviço (`configDoProjeto`): só o envio ao cliente nasce ligado.
  const configGravada = await prisma.configDocumentosProjeto.findUnique({
    where: { projetoId: id },
    select: {
      liberarObraAutomaticamente: true,
      permitirPublicarComPendencias: true,
      diasAlertaCompartilhado: true,
      enviarAoClienteAutomaticamente: true,
    },
  });
  const valoresCiclo = configGravada ?? {
    liberarObraAutomaticamente: false,
    permitirPublicarComPendencias: false,
    diasAlertaCompartilhado: 7,
    enviarAoClienteAutomaticamente: true,
  };
  const configCiclo = ehAdminDoCiclo(user) ? valoresCiclo : null;
  const podeExcluirArquivo = ehAdmin || podeExcluirCap;
  // Modelo federado (spec 2026-10-04 D6): quem vê a Compatibilização vê a pasta, sem a muralha por disciplina.
  const modeloFederado = podeCoordenacao ? await versoesDoModeloFederado(id) : [];
  const podeGerirFederado = podeCoordenacao && (await can(user, "coordenacao", "gerir"));
  // Só o que o resto do bloco precisa antes da árvore de navegação existir: o total de cada
  // disciplina passou a vir DELA (ver `disciplinasArvore`, mais abaixo).
  const disciplinasDoProjeto = arvore.disciplinas.map((d) => ({
    id: d.id,
    nome: d.nome,
    status: d.status,
    podeEnviar: d.podeEnviar,
  }));
  // Motor de nomenclatura no diálogo de envio (F3): o mesmo vocabulário/catálogo que a rota
  // usa, para a sugestão na tela e a gravação no servidor não divergirem.
  // Desde a nomenclatura versionada, o catálogo é o da versão do padrão do projeto.
  const [
    catalogosNomenclatura,
    extensoesNomenclatura,
    catalogoPorDisciplina,
    nomenclaturaProjeto,
    nomenclaturaDoEscritorio,
    siglasProjeto,
    podeEditarNomenclatura,
  ] = await Promise.all([
    carregarCatalogosNomenclaturaDaVersao(id, nomenclatura.versao?.numero ?? 1),
    carregarExtensoesNomenclatura(),
    catalogoPorDisciplinaDoProjeto(id),
    nomenclaturaDoProjeto(id),
    nomenclaturaGlobal(),
    catalogosPranchaConfig(id),
    can(user, "configuracoes", "gerir"),
  ]);
  const versoesNomenclatura = await listarVersoesPublicadas();
  const disciplinasEnviaveis = arvore.disciplinas
    .filter((d) => d.podeEnviar)
    .map((d) => ({
      id: d.id,
      nome: d.nome,
      sigla: d.sigla,
      usaPastas: d.usaPastas,
      pastas: d.pastas,
      catalogoId: catalogoPorDisciplina[d.id] ?? null,
    }));
  // Documentos vivos por disciplina — alimentam a sugestão "nova versão de" quando só o
  // sufixo de cópia do nome mudou (backup do AltoQi) ou o arquivo foi renumerado.
  // `local` (pacote ou `pasta:<id>`) viaja junto porque a nova versão tem de cair no MESMO
  // destino do documento: a rota recusa o cruzamento, e o diálogo não deve nem oferecer.
  const documentosPorDisciplina: Record<string, DocumentoExistente[]> = Object.fromEntries(
    arvore.disciplinas.map((d) => {
      const porId = new Map<string, DocumentoExistente>();
      const comLocal = [
        ...d.arquivos.map((arquivo) => ({ arquivo, local: arquivo.pacote as string })),
        ...d.arquivosPasta.map((arquivo) => ({ arquivo, local: `pasta:${arquivo.pastaId}` })),
      ];
      for (const { arquivo, local } of comLocal) {
        const documentoId = arquivo.documentoCanonicoId ?? arquivo.documentoId;
        if (documentoId && !porId.has(documentoId)) porId.set(documentoId, { id: documentoId, nomeArquivo: arquivo.nome, local });
      }
      return [d.id, [...porId.values()]];
    }),
  );
  const existentesPorDisciplina: Record<string, ArquivoExistente[]> = Object.fromEntries(
    arvore.disciplinas.map((d) => [
      d.id,
      [
        ...d.arquivos.map((arquivo) => ({
          nome: arquivo.nome,
          pacote: arquivo.pacote,
          pastaId: null,
          versao: arquivo.versao,
        })),
        ...d.arquivosPasta.map((arquivo) => ({
          nome: arquivo.nome,
          pacote: null,
          pastaId: arquivo.pastaId,
          versao: arquivo.versao,
        })),
      ],
    ]),
  );
  // Seleção do painel esquerdo: id inválido/de outro projeto cai em "todas" — a árvore já
  // veio filtrada pela muralha por disciplina, então filtrar por ela nunca amplia o escopo.
  const selecionadaId =
    sp?.disciplinaId && disciplinasDoProjeto.some((d) => d.id === sp.disciplinaId) ? sp.disciplinaId : null;
  const listaSelecionadaId = sp?.listaId && listas.some((lista) => lista.id === sp.listaId) ? sp.listaId : null;
  const preenchido = (v: unknown) => typeof v === "string" && v.trim() !== "";
  // Fase e formato são também as pastas da árvore; o resto é busca/filtro de verdade.
  const filtrosAlemDaPasta = [
    sp?.q, sp?.autor, sp?.periodo, sp?.val, sp?.status,
    sp?.tipo, sp?.papel, sp?.catExt, sp?.pacote, sp?.sub, sp?.emRevisao === "1" ? "1" : undefined,
  ].filter(preenchido).length;
  const filtrosAtivos = filtrosAlemDaPasta + [sp?.ext, sp?.fase].filter(preenchido).length;
  const selecaoPasta = { disciplinaId: selecionadaId, fase: sp?.fase ?? null, ext: sp?.ext ?? null };
  // Pasta do cliente (reunião de 29/09/2026): filtro por cima da navegação, não um lugar à parte.
  // I9: quem só enxerga o liberado para obra fica SEMPRE na pasta "Liberado para obra" — a mesma regra
  // (e o mesmo recorte) que o link público usa para essa pasta.
  const situacao = restritoObra ? "liberado_obra" : situacaoValida(sp?.situacao);
  // Navegação por pastas (como no Google Drive): cada nível lista só o que está DIRETAMENTE
  // nele. Raiz e fase só têm subpastas; a disciplina tem as fases e, soltos, os documentos sem
  // fase; a pasta de formato, os documentos com só aquele arquivo. Com busca, filtro ou lista,
  // `nivel` é null e a lista volta a ser o resultado corrido de sempre.
  const nivel = listaSelecionadaId === null && filtrosAlemDaPasta === 0 ? nivelDaPasta(selecaoPasta) : null;
  // Filtro, ordenação e recorte acontecem no Postgres (F1-PR10): projeto com milhares de
  // arquivos não pode trafegar inteiro até o client a cada carga da tela.
  const filtros = {
    disciplinaId: selecionadaId,
    listaId: listaSelecionadaId,
    q: sp?.q,
    ext: sp?.ext,
    autor: sp?.autor,
    periodo: sp?.periodo,
    validado: sp?.val,
    fase: nivel === "disciplina" ? FASE_SEM : sp?.fase,
    status: sp?.status,
    tipo: sp?.tipo,
    papel: sp?.papel,
    catExt: sp?.catExt,
    pacote: sp?.pacote,
    sub: sp?.sub,
    situacao,
    emRevisao: sp?.emRevisao === "1",
  };
  const lp = parseListParams(sp ?? {}, {
    sortFields: CAMPOS_ORDENACAO_DOC,
    // Padrão da lista é o Nº da prancha (crescente); só muda quando a pessoa clica numa coluna.
    defaultSort: "numero",
    defaultDir: "asc",
    defaultPageSize: await porPaginaDaLista("documentos", 24),
  });
  const [pagina, opcoes, opcoesMetadados, documentosPorFase, arvoreNavegacao, porSituacao] = await Promise.all([
    nivel === "raiz" || nivel === "fase"
      ? Promise.resolve({ total: 0, pagina: 1, linhas: [] as LinhaDoc[] })
      : listarDocumentosAgrupados({
      // Um id só: a aba do projeto não muda de escopo. A consulta passou a aceitar um
      // conjunto para o diretório geral reusar a mesma regra (ver `normalizarEscopoProjetos`).
      projetoIds: [id],
      userId: user.id,
      veTodas,
      ehGlobal,
      podeEnviarCap,
      podeEditarMetadados,
      podeAlterarStatus,
      podePublicar,
      podeBloquear,
      podeReemitir: ehAdminDoCiclo(user),
      filtros,
      skip: lp.skip,
      take: lp.take,
      sort: campoOrdenacaoDocValido(lp.sort),
      dir: lp.dir,
      formatoDosArquivos: nivel === "formato" ? (sp?.ext ?? undefined) : undefined,
    }),
    opcoesFiltroDocumentos({ projetoId: id, userId: user.id, veTodas, disciplinaId: selecionadaId }),
    opcoesMetadadosDocumento(id),
    contagemDocumentosPorFase({ projetoId: id, userId: user.id, veTodas, disciplinaId: selecionadaId }),
    // Árvore do painel esquerdo: fases e formatos de TODAS as disciplinas visíveis (não do
    // recorte da página) — é navegação, tem de continuar mostrando para onde ir.
    arvoreNavegacaoDocumentos({ projetoIds: [id], userId: user.id, veTodas, somenteRevisaoAtual: true, situacao }),
    // O número das pastas do cliente: na raiz da lista e, sempre, no painel lateral.
    contagemPorSituacao({ projetoIds: [id], userId: user.id, veTodas }),
  ]);
  // FONTE ÚNICA da contagem de documentos: `DocumentoDisciplina`, via árvore de navegação.
  //
  // Antes o total da disciplina era reconstruído a partir dos uploads
  // (`Set(documentoId ?? uploadId)`), enquanto fase e extensão já contavam documentos — dois
  // caminhos para a mesma unidade, que só não divergiam por sorte. Verificado em 2026-09-17:
  // os dois conjuntos batem id a id (145 documentos no dev, 49 disciplinas, com e sem muralha).
  //
  // Soma as FASES, nunca as extensões: um documento tem uma fase só, mas aparece em todas as
  // extensões dos seus arquivos (PDF+DWG conta nos dois) — somar extensões inflaria o número.
  //
  // Upload órfão (`documentoId: null`) deixa de ser contado. Era o único caso em que os dois
  // caminhos divergiam; a produção foi consultada em 2026-09-17 e tem ZERO.
  //
  // ATENÇÃO: órfão novo AINDA pode nascer. A rota de upload sempre grava `documentoId`, mas o
  // `autoStore` das Ferramentas (`modules/ferramentas/auto-store.ts`) cria Upload sem documento
  // nem revisão. Esse arquivo já não aparecia na tabela (que lista documentos) e agora também
  // não entra neste número — o comportamento fica coerente, mas o arquivo segue invisível na
  // aba. A correção é o autoStore passar pelo mesmo `chaveDocumento` da rota;
  // `scripts/reconciliar-uploads-orfaos.ts` conserta os que já existirem.
  const totalPorDisciplina = new Map(
    arvoreNavegacao.map((a) => [a.disciplinaId, a.fases.reduce((soma, f) => soma + f.total, 0)]),
  );
  const disciplinasArvore = disciplinasDoProjeto
    .map((d) => ({
      ...d,
      total: totalPorDisciplina.get(d.id) ?? 0,
    }))
    // Dentro da pasta do cliente só as disciplinas que têm algo lá — a raiz não convida a enviar.
    .filter((d) => situacao === null || d.total > 0);
  const situacoes = SITUACOES.filter((s) => !restritoObra || s === "liberado_obra").map((s) => ({
    id: s,
    rotulo: ROTULO_SITUACAO[s],
    total: porSituacao[s],
  }));
  const totalDocumentos = disciplinasArvore.reduce((soma, d) => soma + d.total, 0);
  // Colunas visíveis: preferência do USUÁRIO (vale em qualquer projeto), resolvida no
  // servidor para a tabela já nascer com o recorte certo — sem piscar mostrando tudo.
  const prefs = await getPreferencias(user.id);
  const colunas = resolverColunasVisiveis(prefs[CHAVE_PREF_COLUNAS]);
  const colunasOcultas = idsOcultaveis().filter((id) => !colunas.has(id));

  // Áreas do projeto (paridade com o explorer antigo): Recebidos, Base, Geral, ARTs e
  // Lixeira. Cada uma só é listada para quem pode vê-la — a permissão já foi resolvida
  // acima, aqui só decide a visibilidade do item de navegação.
  const areaSelecionada = areaValida(sp?.area);
  const areasDoProjeto: AreaDisponivel[] = [
    { id: "recebidos", total: recebidos.length, visivel: recebidos.length > 0 || podeGerirRecebidos },
    { id: "base", total: baseArquitetonica.length, visivel: true },
    { id: "geral", total: geral.length, visivel: podeVerGeral },
    { id: "arts", total: arts.length, visivel: arts.length > 0 },
    { id: "lixeira", total: lixeira.length, visivel: ehAdmin },
    { id: "federado", total: modeloFederado.length, visivel: modeloFederado.length > 0 },
  ];
  // I9: a equipe de obra só vê o que foi liberado — nenhuma outra área do projeto.
  const areas = restritoObra ? areasDoProjeto.map((a) => ({ ...a, visivel: false })) : areasDoProjeto;
  const qrAtivo = (await lerConfigQrPrancha()).ativo;

  return (
    <QrPranchaProvider ativo={qrAtivo}>
      <DocumentosShell
        moldura={moldura}
        projeto={projeto}
        exclusoesPendentes={new Set(exclusoesPendentes)}
        configCiclo={configCiclo}
        envioAutomaticoAoCliente={valoresCiclo.enviarAoClienteAutomaticamente}
        areas={areas}
        areaSelecionada={areaSelecionada}
        situacao={situacao}
        pasta={sp?.pasta ?? null}
        situacoes={situacoes}
        dadosAreas={{
          projetoId: id,
          clienteId,
          recebidos,
          baseArquitetonica,
          geral,
          arts,
          lixeira,
          podeGerirRecebidos,
          podeGerirGeral,
          podeExcluirDocumento,
          modeloFederado,
          podeGerirFederado,
        }}
        nomenclatura={{
          projeto: nomenclaturaProjeto,
          global: nomenclaturaDoEscritorio,
          siglasProjeto,
          podeEditar: podeEditarNomenclatura,
          versoes: versoesNomenclatura,
          versaoAtualId: nomenclatura.versao?.id ?? null,
          personalizado: nomenclatura.personalizado,
        }}
        acompanhamento={acompanhamento}
        linkPublico={
          podeGerirLink
            ? {
                disciplinas: arvore.disciplinas.map((d) => ({ id: d.id, nome: d.nome })),
                baseUrl,
                clienteEmail,
                links: linksPublicos.map(paraLinkData),
                fasesLink,
              }
            : null
        }
        disciplinas={disciplinasArvore}
        linhas={pagina.linhas}
        extensoes={opcoes.extensoes}
        autores={opcoes.autores}
        tipos={opcoesMetadados.tipos}
        papeis={opcoesMetadados.papeis}
        subs={opcoesMetadados.subs}
        categoriasExtensao={opcoes.categoriasExtensao}
        pacotes={opcoes.pacotes}
        temFiltroAtivo={filtrosAtivos > 0}
        nivel={nivel}
        colunas={colunas}
        colunasOcultas={colunasOcultas}
        totalDocumentos={totalDocumentos}
        totalFiltrado={pagina.total}
        arvore={arvoreNavegacao}
        selecao={{ disciplinaId: selecionadaId, fase: sp?.fase ?? null, ext: sp?.ext ?? null }}
        listas={listas}
        listaSelecionadaId={listaSelecionadaId}
        podeGerirListas={podeGerirListas}
        paginacao={{ page: pagina.pagina, pageCount: pageCount(pagina.total, lp.pageSize), pageSize: lp.pageSize }}
        abrirEnvio={sp?.enviar === "1" && disciplinasEnviaveis.length > 0}
        dadosUploader={
          disciplinasEnviaveis.length > 0
            ? {
                disciplinas: disciplinasEnviaveis,
                nomenclatura,
                existentesPorDisciplina,
                fases: catalogos.fase,
                tipos: catalogos.tipo,
                codigoProjeto: projeto.codigo,
                projeto: { id: projeto.id, codigo: projeto.codigo, ano: projeto.ano, sequencial: projeto.sequencial },
                catalogosNomenclatura,
                extensoesNomenclatura,
                documentosPorDisciplina,
                podeEditarMetadados,
              }
            : null
        }
        fases={opcoesMetadados.fases}
        documentosPorFase={documentosPorFase}
        status={opcoesMetadados.status}
        podeCoordenacao={podeCoordenacao}
        podeValidar={podeValidar}
        podeExcluir={podeExcluirArquivo}
        podeSolicitarExclusao={!podeExcluirArquivo}
      />
    </QrPranchaProvider>
  );
}
