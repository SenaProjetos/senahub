import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { auth } from "../src/lib/auth";
import type { DocSchema } from "../src/modules/documentos/schema";
import { docVazio, novoId } from "../src/modules/documentos/doc-base";
import { modelosDeFabrica } from "../src/modules/documentos/modelos-fabrica-contrato";
import { MODALIDADES_PADRAO } from "../src/modules/licitacoes/modalidade";
import { semearEscalaContratacaoPadrao } from "./escalas-padrao";
import { feriadosNacionais } from "../src/modules/rh/feriados/queries";
import { seedPerfisAcesso } from "./seed-perfis-acesso";
import { seedPropostaComposta } from "./seed-proposta-composta";
import { seedModeloBriefing } from "./seed-modelo-briefing";
import { semearCatalogoDisciplinas, semearEapCatalogo, semearListaMestre } from "./seed-catalogos";
import { semearSiglasFaltantes } from "../src/modules/uploads/nomenclatura/siglas-service";
import { carregarDicionario, textoDoRelatorio } from "../src/modules/planejamento/dicionario/carga-service";
import { MODELOS_CICLO_PADRAO } from "../src/modules/rh/ciclo/modelos-padrao";
import type { Prisma } from "../src/generated/prisma/client";
import type { EstagioNegociacao } from "../src/generated/prisma/enums";

const ADMIN_EMAIL = "tadrio@senaprojetos.com.br";
const ADMIN_NAME = "Tádrio";
const ADMIN_SENHA_INICIAL = "SenaHub@2026";

/**
 * Categorias do cofre de Acessos (§10 da spec).
 *
 * Vai no `db:seed`, não no seed de DEMO: sem nenhuma categoria o formulário de acesso não
 * consegue ser submetido — o campo é obrigatório —, então o módulo chega em produção travado.
 * Foi exatamente o que aconteceu no deploy de 2026-08-30.
 *
 * `update: {}` de propósito, como CERTIDAO_TIPOS: renomear ou desativar categoria é ato de quem
 * gere o cofre pela tela; o seed só garante que os itens-base existam. Rodar de novo não desfaz
 * o que o admin ajustou.
 *
 * Os nomes casam com `CATEGORIAS_PUBLICAS` e com `iconeDaCategoria`/`corDaCategoria`
 * (`modules/acessos/labels.ts`), que fazem match FROUXO por nome — renomear "CREA" para
 * "Conselhos" continua pegando o ícone certo, mas trocar por algo sem relação cai no genérico.
 */
const CREDENCIAL_CATEGORIAS = [
  { nome: "Corpo de Bombeiros", icone: "Flame" },
  { nome: "CREA", icone: "Landmark" },
  { nome: "Prefeitura", icone: "Building2" },
  { nome: "Governo", icone: "Globe" },
  { nome: "Software", icone: "Monitor" },
  { nome: "Plataforma", icone: "Globe" },
  { nome: "Cliente", icone: "Briefcase" },
  { nome: "Serviço", icone: "Briefcase" },
  { nome: "Outros", icone: "KeyRound" },
];

/**
 * Plano de contas inicial. Códigos usados na auto-categorização de pagamentos. `chave` é a
 * identidade estável (o código é editável); `prioridadePadrao` é a decisão D3 do planejador de
 * caixa. Banco já no ar recebe as duas pela migração 20260930120000 — aqui é só instalação nova.
 */
const PLANO_CONTAS: {
  codigo: string;
  chave: string;
  nome: string;
  tipo: "receita" | "despesa";
  pai?: string;
  prioridadePadrao?: "p1" | "p2" | "p3" | "p4";
  /** Ponto de equilíbrio: a raiz "Despesas" é fixa e as filhas herdam; as que acompanham o faturamento são variáveis. */
  tipoCusto?: "fixo" | "variavel";
}[] = [
  { codigo: "1", chave: "receita", nome: "Receitas", tipo: "receita" },
  { codigo: "1.01", chave: "receita_projetos_particulares", nome: "Projetos particulares", tipo: "receita", pai: "1" },
  { codigo: "1.02", chave: "receita_licitacoes", nome: "Licitações", tipo: "receita", pai: "1" },
  { codigo: "1.03", chave: "receita_outras", nome: "Outras receitas", tipo: "receita", pai: "1" },
  { codigo: "2", chave: "despesa", nome: "Despesas", tipo: "despesa", tipoCusto: "fixo" },
  { codigo: "2.01", chave: "despesa_projetistas_pj", nome: "Projetistas PJ", tipo: "despesa", pai: "2", prioridadePadrao: "p2", tipoCusto: "variavel" },
  { codigo: "2.02", chave: "despesa_freelancers", nome: "Freelancers", tipo: "despesa", pai: "2", prioridadePadrao: "p2", tipoCusto: "variavel" },
  { codigo: "2.03", chave: "despesa_folha_clt", nome: "Folha CLT", tipo: "despesa", pai: "2", prioridadePadrao: "p1" },
  { codigo: "2.04", chave: "despesa_estagiarios", nome: "Estagiários", tipo: "despesa", pai: "2", prioridadePadrao: "p2" },
  { codigo: "2.05", chave: "despesa_fornecedores", nome: "Fornecedores externos", tipo: "despesa", pai: "2", prioridadePadrao: "p3", tipoCusto: "variavel" },
  { codigo: "2.06", chave: "despesa_administrativas", nome: "Despesas administrativas", tipo: "despesa", pai: "2", prioridadePadrao: "p3" },
  { codigo: "2.07", chave: "despesa_impostos", nome: "Impostos", tipo: "despesa", pai: "2", prioridadePadrao: "p1", tipoCusto: "variavel" },
  { codigo: "2.08", chave: "despesa_pro_labore", nome: "Pró-labore / retiradas", tipo: "despesa", pai: "2", prioridadePadrao: "p2" },
  // 2.09 também é criada pela migração 20260914120000_art_taxa_financeiro.
  { codigo: "2.09", chave: "despesa_art_rrt", nome: "Taxas de ART/RRT", tipo: "despesa", pai: "2", prioridadePadrao: "p3", tipoCusto: "variavel" },
  // Subcategorias da folha (R4 do rateio). Também criadas pela migração 20261011150000_rateio_r2_r5 em
  // banco que já tinha as mães; aqui, para banco novo (migrations rodam antes do seed).
  { codigo: "2.03.01", chave: "despesa_folha_salarios", nome: "Salários", tipo: "despesa", pai: "2.03", prioridadePadrao: "p1" },
  { codigo: "2.03.02", chave: "despesa_folha_fgts", nome: "FGTS", tipo: "despesa", pai: "2.03", prioridadePadrao: "p1" },
  { codigo: "2.03.03", chave: "despesa_folha_decimo_terceiro", nome: "13º salário", tipo: "despesa", pai: "2.03", prioridadePadrao: "p1" },
  { codigo: "2.03.04", chave: "despesa_folha_ferias", nome: "Férias", tipo: "despesa", pai: "2.03", prioridadePadrao: "p1" },
  { codigo: "2.03.05", chave: "despesa_folha_rescisoes", nome: "Rescisões e aviso prévio", tipo: "despesa", pai: "2.03", prioridadePadrao: "p1" },
  { codigo: "2.03.06", chave: "despesa_folha_vale_transporte", nome: "Vale-transporte", tipo: "despesa", pai: "2.03", prioridadePadrao: "p2" },
  { codigo: "2.03.07", chave: "despesa_folha_vale_refeicao", nome: "Vale-refeição", tipo: "despesa", pai: "2.03", prioridadePadrao: "p2" },
  { codigo: "2.04.01", chave: "despesa_estagio_bolsa", nome: "Bolsa", tipo: "despesa", pai: "2.04", prioridadePadrao: "p2" },
  { codigo: "2.04.02", chave: "despesa_estagio_taxa_agente", nome: "Taxa do agente (IEL)", tipo: "despesa", pai: "2.04", prioridadePadrao: "p3" },
];

const FORMAS_PAGAMENTO = ["PIX", "Transferência", "Boleto", "Dinheiro", "Cartão"];
const CENTROS_CUSTO = ["Operacional", "Administrativo", "Comercial"];

const RUBRICAS: { nome: string; tipo: "provento" | "desconto" }[] = [
  { nome: "Salário base", tipo: "provento" },
  { nome: "Horas extras", tipo: "provento" },
  { nome: "Bonificação", tipo: "provento" },
  { nome: "INSS", tipo: "desconto" },
  { nome: "IRRF", tipo: "desconto" },
  { nome: "Vale-transporte", tipo: "desconto" },
  { nome: "Adiantamento", tipo: "desconto" },
  { nome: "Faltas", tipo: "desconto" },
  // Pagos por fora do holerite do contador; lançados à mão (ver modules/rh/folha/rubricas-manuais.ts).
  { nome: "Auxílio transporte", tipo: "provento" },
  { nome: "Auxílio alimentação", tipo: "provento" },
];

const TAREFA_STATUS = [
  { nome: "A fazer", cor: "#8B7FC7", concluido: false },
  { nome: "Em andamento", cor: "#4E9BB0", concluido: false },
  { nome: "Em revisão", cor: "#B0507A", concluido: false },
  { nome: "Concluído", cor: "#5FA083", concluido: true },
  // Terminal, mas NÃO conta como concluída (não libera dependentes nem entra em métrica de conclusão).
  { nome: "Cancelada", cor: "#6E838B", concluido: false },
];

const CERTIDAO_TIPOS: { nome: string; obrigatoria: boolean }[] = [
  { nome: "Certidão Regularidade Fiscal Federal", obrigatoria: true },
  { nome: "Certidão Regularidade Fiscal Estadual", obrigatoria: true },
  { nome: "Certidão Regularidade Fiscal Municipal", obrigatoria: true },
  { nome: "Certidão de Regularidade do FGTS", obrigatoria: true },
  { nome: "Certidão Negativa de Débitos Trabalhistas", obrigatoria: true },
  { nome: "Certidão Improbidade Administrativa e Inelegibilidade", obrigatoria: false },
  { nome: "Inscrição Municipal (CIM)", obrigatoria: false },
  { nome: "Certidão Isenção Inscrição Estadual", obrigatoria: false },
  { nome: "Certidão Simplificada Jucepe", obrigatoria: false },
  { nome: "Certidão Falimentar", obrigatoria: false },
  { nome: "Balanço Patrimonial", obrigatoria: false },
  { nome: "Livro Digital", obrigatoria: false },
];

// Catálogo mínimo de cargos. "Sócio" é RÓTULO — não concede acesso nenhum (isso é `Socio`+perfil).
// O RH edita/arquiva/reordena pela tela; por isso o upsert abaixo nunca sobrescreve `ordem`.
const CARGOS_BASE = ["Sócio", "Diretor", "Coordenador", "Engenheiro", "Arquiteto", "Projetista", "Estagiário", "Analista Administrativo"];

// Departamentos-base, com o setor-pai sugerido. `setor` null = a definir pelo RH.
const DEPARTAMENTOS_BASE: { nome: string; setor: "diretoria" | "administrativo" | "juridico" | "engenharia" | "ti" | null }[] = [
  { nome: "Projetos", setor: "engenharia" },
  { nome: "Orçamento", setor: "engenharia" },
  { nome: "Financeiro", setor: "administrativo" },
  { nome: "Pessoal", setor: "administrativo" },
];

// ── CRM (Fase 1b, docs/crm/04-plano-fases.md F1.6) ────────────────────────────
// Listas iniciais aprovadas pelo dono em 2026-08-14, derivadas dos empreendimentos reais em
// produção (EDIF. ISA BEACH/MARMARES/BELA BEACH, RES. PLINIO PAIVA, CAPIBA MALL…).
// Todas são config-driven: editáveis na tela depois, e o seed NÃO desfaz edição do usuário
// (`update: {}` — mesmo padrão de MODALIDADES_PADRAO).

const TIPOS_EMPREENDIMENTO = [
  "Residencial multifamiliar",
  "Residencial unifamiliar",
  "Comercial / Corporativo",
  "Shopping / Varejo",
  "Industrial / Galpão",
  "Hotelaria",
  "Saúde",
  "Educacional",
  "Institucional",
  "Outro",
];

/// `exigeConcorrente` liga o campo de nome do concorrente na UI ao escolher o motivo.
const MOTIVOS_PERDA: { nome: string; exigeConcorrente: boolean }[] = [
  { nome: "Preço acima do orçamento", exigeConcorrente: false },
  { nome: "Prazo incompatível", exigeConcorrente: false },
  { nome: "Perdemos para concorrente", exigeConcorrente: true },
  { nome: "Sem verba / adiado", exigeConcorrente: false },
  { nome: "Escopo fora da atuação", exigeConcorrente: false },
  { nome: "Cliente não retornou", exigeConcorrente: false },
  { nome: "Cancelado pelo cliente", exigeConcorrente: false },
  { nome: "Outro", exigeConcorrente: false },
];

const CANAIS_AQUISICAO = [
  "Indicação",
  "Site",
  "LinkedIn / Sales Navigator",
  "Feira / Evento",
  "Anúncio",
  "Cliente recorrente",
  "Prospecção ativa",
  "Outro",
];

const SEGMENTOS = [
  "Incorporadora",
  "Construtora",
  "Indústria",
  "Varejo",
  "Saúde",
  "Educação",
  "Setor público",
  "Outro",
];

/// Probabilidade padrão por estágio (ADR-12 / 02-schema.md §2.14). Os estágios terminais
/// (PERDIDO/EM_ESPERA/CANCELADO) ficam de fora de propósito: não são ponto do funil, e a
/// probabilidade deles é resolvida no serviço.
const PROBABILIDADES_ESTAGIO: { estagio: EstagioNegociacao; probabilidade: number }[] = [
  { estagio: "LEVANTAMENTO", probabilidade: 20 },
  { estagio: "ORCAMENTO", probabilidade: 35 },
  { estagio: "PROPOSTA_ENVIADA", probabilidade: 55 },
  { estagio: "NEGOCIACAO", probabilidade: 75 },
  { estagio: "CONTRATADO", probabilidade: 100 },
];

const FUNIL_ETAPAS = [
  { nome: "Orçamento", cor: "#8B7FC7" },
  { nome: "Em negociação", cor: "#4E9BB0" },
  { nome: "Proposta enviada", cor: "#C29A4B" },
  { nome: "Contratado", cor: "#5FA083" },
  { nome: "Perdido", cor: "#6E838B" },
];

const ONBOARDING_PADRAO = {
  nome: "Admissão padrão",
  itens: [
    "Assinar contrato de trabalho",
    "Entregar documentos pessoais (RG, CPF, comprovante de residência)",
    "Criar acesso ao SenaHub",
    "Configurar e-mail corporativo",
    "Apresentar equipe e projetos ativos",
    "Treinamento nos padrões de projeto da empresa",
    "Configurar softwares (CAD/BIM)",
  ],
};


/**
 * Status documental (item 26 da spec). Nove estados sugeridos pela própria spec, ordenados
 * como o fluxo real de uma prancha. `final` marca o que não deve mais receber revisão.
 *
 * `update` preserva `cor` e `ativo` de propósito: renomear/recolorir é ato de quem gere o
 * catálogo pela tela — o seed só garante que os itens-base existam (mesma regra de
 * CERTIDAO_TIPOS e CARGOS_BASE).
 */
const DOCUMENTO_STATUS = [
  { nome: "Em elaboração", chave: "em_elaboracao", cor: "neutro", final: false },
  { nome: "Enviado", chave: "enviado", cor: "aguardando", final: false },
  { nome: "Em análise", chave: "em_analise", cor: "andamento", final: false },
  { nome: "Correção solicitada", chave: "correcao_solicitada", cor: "revisao", final: false },
  { nome: "Aprovado", chave: "aprovado", cor: "aprovado", final: false },
  { nome: "Aprovado com ressalvas", chave: "aprovado_ressalvas", cor: "entregue", final: false },
  // Reunião de 29/09/2026: o que foi mandado ao cliente para análise (pasta "Compartilhado" do link).
  { nome: "Compartilhado", chave: "compartilhado", cor: "info", final: false },
  { nome: "Liberado para obra", chave: "liberado_obra", cor: "primario", final: false },
  { nome: "Obsoleto", chave: "obsoleto", cor: "neutro", final: true },
  { nome: "Arquivado", chave: "arquivado", cor: "neutro", final: true },
];

/**
 * Catálogo que o usuário mantém pela tela só é semeado com a tabela vazia (instalação nova, ou
 * lista que alguém esvaziou por inteiro). Garantir item a item, pelo nome, trazia de volta a cada
 * deploy o que foi excluído e duplicava o que foi renomeado. Item padrão novo para bancos que já
 * estão no ar vai por migration. Mesma regra de `seed-catalogos.ts`.
 */
async function semearSeVazio(
  contar: () => Promise<number>,
  criar: () => Promise<{ count: number }>,
): Promise<string> {
  const existentes = await contar();
  if (existentes > 0) return `sem mudança (${existentes} já no banco)`;
  const { count } = await criar();
  return `semeado na instalação (${count} itens)`;
}

async function main() {
  // 1) Admin
  const existing = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } });

  if (!existing) {
    const ctx = await auth.$context;
    const hash = await ctx.password.hash(ADMIN_SENHA_INICIAL);

    const user = await prisma.user.create({
      data: {
        name: ADMIN_NAME,
        email: ADMIN_EMAIL,
        emailVerified: true,
        tipo: "interno",
        ativo: true,
        mustChangePassword: true,
      },
    });

    await prisma.account.create({
      data: {
        userId: user.id,
        providerId: "credential",
        accountId: user.id,
        password: hash,
      },
    });

    console.log(`✔ Admin criado: ${ADMIN_EMAIL} (senha inicial: ${ADMIN_SENHA_INICIAL}, troca obrigatória)`);
  } else {
    console.log(`• Admin já existe: ${ADMIN_EMAIL}`);
  }

  // 2) Permissões base: não há mais tabela a semear. `PERMISSOES_BASE` (src/lib/permissoes-base.ts)
  // é lida direto por `canRole` (piso de sócio) e por `seedPerfisAcesso` (passo 12) — Onda F, F1.

  // 3) Catálogos editáveis pela tela (disciplinas e Lista Mestre): semeados só em instalação
  // nova — ver `seed-catalogos.ts` pro porquê.
  const disciplinas = await semearCatalogoDisciplinas(prisma);
  console.log(
    disciplinas.criadas > 0
      ? `✔ Catálogo de disciplinas criado (${disciplinas.criadas}).`
      : `✔ Catálogo de disciplinas já existe (${disciplinas.existentes}) — mantido como está.`,
  );
  for (const lm of await semearListaMestre(prisma)) {
    console.log(
      lm.criadas > 0
        ? `✔ Lista Mestre (${lm.categoria}): ${lm.criadas} sigla(s) criada(s).`
        : `✔ Lista Mestre (${lm.categoria}): já existe (${lm.existentes}) — mantida como está.`,
    );
  }
  // Classificadores da EAP (Doc 02): TAT, SIS, ORG corporativos + a base de LOC, que cada
  // projeto estende. Mesma regra — categoria vazia semeia, categoria com conteúdo é da tela.
  for (const ec of await semearEapCatalogo(prisma)) {
    console.log(
      ec.criadas > 0
        ? `✔ Classificadores da EAP (${ec.categoria}): ${ec.criadas} criado(s).`
        : `✔ Classificadores da EAP (${ec.categoria}): já existe (${ec.existentes}) — mantido como está.`,
    );
  }
  // Siglas por versão (F1 da nomenclatura versionada): item de catálogo sem nenhuma linha em
  // `SiglaNomenclatura` ganha as da v1 a partir das colunas. Só instalação nova tem o que criar;
  // banco no ar já foi preenchido pela migration e é mantido pelo espelho das telas.
  const siglas = await semearSiglasFaltantes(prisma);
  console.log(`✔ Siglas de nomenclatura: ${siglas.criadas} criada(s) para itens sem sigla.`);
  // Dicionário de tarefas: DEPOIS das siglas — a disciplina de cada item é achada pela sigla oficial da versão vigente
  // (em instalação nova, antes delas toda tarefa seria pulada). Cria só o que falta; nunca altera — depois é a tela.
  console.log(textoDoRelatorio(await carregarDicionario(prisma, { gravar: true }), true));


  // 4) Plano de contas (cria pais antes das filhas — array já ordenado).
  // Continua garantido conta a conta, ao contrário dos outros catálogos: o código busca contas
  // pelo `codigo` (1.01, 1.02, 1.03, 2.01–2.05, 2.09) e falha sem elas, com uma mensagem que
  // manda rodar o seed. Mas `update` fica vazio: nome, ordem e conta-pai são do financeiro, e o
  // seed os sobrescrevia a cada deploy.
  const idsPorCodigo = new Map<string, string>();
  for (let i = 0; i < PLANO_CONTAS.length; i++) {
    const c = PLANO_CONTAS[i];
    // A identidade é a CHAVE: conta renumerada em Cadastros (chave igual, código outro) não ganha gêmea —
    // criar pelo código esbarraria no único da chave.
    const porChave = await prisma.categoriaFinanceira.findFirst({ where: { chave: c.chave }, select: { id: true, paiId: true } });
    const cat = porChave ?? await prisma.categoriaFinanceira.upsert({
      where: { codigo: c.codigo },
      create: {
        codigo: c.codigo,
        chave: c.chave,
        nome: c.nome,
        tipo: c.tipo,
        ordem: i,
        paiId: c.pai ? idsPorCodigo.get(c.pai) : null,
        prioridadePadrao: c.prioridadePadrao ?? null,
        tipoCusto: c.tipoCusto ?? null,
      },
      update: {},
    });
    // Exceção: conta-filha SEM pai é resto de migration (a 2.09 nasce antes da conta "2" em
    // banco novo, porque migrations rodam antes do seed) — essa o seed religa.
    if (c.pai && cat.paiId === null) {
      await prisma.categoriaFinanceira.update({ where: { id: cat.id }, data: { paiId: idsPorCodigo.get(c.pai) } });
    }
    idsPorCodigo.set(c.codigo, cat.id);
  }
  console.log(`✔ ${PLANO_CONTAS.length} contas no plano de contas.`);

  // 4b) Categorias do sistema que nascem por migration (C4, retenções na nota). Em banco NOVO as migrations rodam antes
  // do seed, sem as raízes, e pulam a criação: o seed as garante pela chave, debaixo da raiz, no próximo código livre.
  // Create-only — banco que já as tem (produção) não muda.
  const SISTEMA_POR_CHAVE = [
    { chave: "receita_retencao_feita", nome: "Retenção feita na nota (a recolher)", raiz: "receita", prioridadePadrao: null },
    { chave: "despesa_retencao_sofrida", nome: "Retenção sofrida na nota (a compensar)", raiz: "despesa", prioridadePadrao: null },
    { chave: "despesa_imposto_retido_a_recolher", nome: "Impostos retidos a recolher", raiz: "despesa", prioridadePadrao: "p1" as const },
  ];
  for (const s of SISTEMA_POR_CHAVE) {
    if (await prisma.categoriaFinanceira.findFirst({ where: { chave: s.chave }, select: { id: true } })) continue;
    const raiz = await prisma.categoriaFinanceira.findFirst({ where: { chave: s.raiz }, select: { id: true, codigo: true, tipo: true } });
    if (!raiz) continue;
    let n = 1;
    while (await prisma.categoriaFinanceira.findUnique({ where: { codigo: `${raiz.codigo}.${String(n).padStart(2, "0")}` }, select: { id: true } })) n++;
    await prisma.categoriaFinanceira.create({
      data: {
        codigo: `${raiz.codigo}.${String(n).padStart(2, "0")}`,
        chave: s.chave,
        nome: s.nome,
        tipo: raiz.tipo,
        natureza: "fora_do_resultado",
        paiId: raiz.id,
        ordem: 100 + n,
        prioridadePadrao: s.prioridadePadrao,
      },
    });
  }

  // 5–6) Formas de pagamento e centros de custo (editáveis em Cadastros)
  const formas = await semearSeVazio(() => prisma.formaPagamento.count(), () =>
    prisma.formaPagamento.createMany({ data: FORMAS_PAGAMENTO.map((nome, ordem) => ({ nome, ordem })) }),
  );
  const centros = await semearSeVazio(() => prisma.centroCusto.count(), () =>
    prisma.centroCusto.createMany({ data: CENTROS_CUSTO.map((nome, ordem) => ({ nome, ordem })) }),
  );
  console.log(`✔ Formas de pagamento ${formas}, centros de custo ${centros}.`);

  // 7) Rubricas da folha
  for (let i = 0; i < RUBRICAS.length; i++) {
    await prisma.rubricaFolha.upsert({
      where: { nome: RUBRICAS[i].nome },
      create: { nome: RUBRICAS[i].nome, tipo: RUBRICAS[i].tipo, ordem: i },
      update: { ordem: i },
    });
  }

  // 8) Template de onboarding padrão
  const tpl = await prisma.onboardingTemplate.upsert({
    where: { nome: ONBOARDING_PADRAO.nome },
    create: { nome: ONBOARDING_PADRAO.nome },
    update: {},
  });
  const itensExistentes = await prisma.onboardingTemplateItem.count({ where: { templateId: tpl.id } });
  if (itensExistentes === 0) {
    await prisma.onboardingTemplateItem.createMany({
      data: ONBOARDING_PADRAO.itens.map((descricao, i) => ({
        templateId: tpl.id,
        descricao,
        ordem: i,
      })),
    });
  }
  // 8a) Listas-modelo de entrada e saída (Gestão de Pessoas F4): create-only pelo nome — depois
  // de criadas, quem manda é a tela de /rh/admin.
  for (const modelo of MODELOS_CICLO_PADRAO) {
    const existente = await prisma.onboardingTemplate.findUnique({ where: { nome: modelo.nome }, select: { id: true } });
    if (existente) continue;
    await prisma.onboardingTemplate.create({
      data: {
        nome: modelo.nome,
        tipo: modelo.tipo,
        publico: modelo.publico,
        itens: {
          create: modelo.itens.map((it, i) => ({
            descricao: it.descricao,
            ordem: i,
            responsavel: it.responsavel,
            prazoDias: it.prazoDias,
            patrimonio: it.patrimonio ?? false,
          })),
        },
      },
    });
  }
  console.log(`✔ ${RUBRICAS.length} rubricas, template de onboarding e ${MODELOS_CICLO_PADRAO.length} listas de entrada/saída garantidos.`);

  // 8a.2) Catálogo de competências (F2): só o que o dono nomeou (COSCIP-PE). O resto a Engenharia
  // propõe pela tela e o RH publica — o spec proíbe semear catálogo não validado. Create-only.
  await prisma.habilidade.upsert({
    where: { nome: "COSCIP-PE" },
    create: { nome: "COSCIP-PE", categoria: "norma", publicada: true },
    update: {},
  });

  // 8b) Status de tarefas + tipos de certidão (O5)
  for (let i = 0; i < TAREFA_STATUS.length; i++) {
    await prisma.tarefaStatus.upsert({
      where: { nome: TAREFA_STATUS[i].nome },
      create: { ...TAREFA_STATUS[i], ordem: i },
      update: { ordem: i, concluido: TAREFA_STATUS[i].concluido },
    });
  }
  // Tipos de certidão e categorias de acesso são mantidos pela tela (/certidoes → Gerenciar tipos,
  // /acessos): só semeados com a tabela vazia — ver `semearSeVazio`. As categorias de acesso
  // continuam garantidas na prática: sem nenhuma o formulário não submete (deploy de 2026-08-30),
  // e tabela vazia é justamente o caso em que o seed volta a criá-las.
  const tiposCertidao = await semearSeVazio(() => prisma.certidaoTipo.count(), () =>
    prisma.certidaoTipo.createMany({ data: CERTIDAO_TIPOS }),
  );
  const categoriasAcesso = await semearSeVazio(() => prisma.credencialCategoria.count(), () =>
    prisma.credencialCategoria.createMany({ data: CREDENCIAL_CATEGORIAS }),
  );
  console.log(
    `✔ ${TAREFA_STATUS.length} status de tarefa, tipos de certidão ${tiposCertidao}, ` +
      `categorias de acesso ${categoriasAcesso}.`,
  );

  // 8c) Status documental (Fase 2 de Documentos) — catálogo do status de cada documento,
  // distinto do status da disciplina (enum) e do status de tarefa (acima).
  for (let i = 0; i < DOCUMENTO_STATUS.length; i++) {
    // `chave` é identidade (a automação procura por ela), então o update a garante; `cor` não.
    await prisma.documentoStatus.upsert({
      where: { nome: DOCUMENTO_STATUS[i].nome },
      create: { ...DOCUMENTO_STATUS[i], ordem: i },
      update: { ordem: i, final: DOCUMENTO_STATUS[i].final, chave: DOCUMENTO_STATUS[i].chave },
    });
  }
  console.log(`✔ ${DOCUMENTO_STATUS.length} status documentais garantidos.`);

  // 8b) Catálogos de RH (cargo/departamento). Reordenar, renomear, arquivar e excluir são atos do
  // RH pela tela — só semeados com a tabela vazia, senão um cargo renomeado voltaria com o nome
  // antigo no deploy seguinte.
  const cargos = await semearSeVazio(() => prisma.cargo.count(), () =>
    prisma.cargo.createMany({ data: CARGOS_BASE.map((nome, ordem) => ({ nome, ordem })) }),
  );
  const departamentos = await semearSeVazio(() => prisma.departamento.count(), () =>
    prisma.departamento.createMany({
      data: DEPARTAMENTOS_BASE.map((d, ordem) => ({ nome: d.nome, setor: d.setor, ordem })),
    }),
  );
  console.log(`✔ Cargos ${cargos}, departamentos ${departamentos}.`);

  // 9) Etapas do funil comercial. Garantidas pelo nome, não semeadas uma vez só: o código
  // reconhece a etapa de perda PELO NOME (`etapaEhPerdido`) e `jornada.ts` mapeia estágio →
  // nome. `update` vazio para não desfazer a ordem que o comercial montou na tela.
  for (let i = 0; i < FUNIL_ETAPAS.length; i++) {
    await prisma.funilEtapa.upsert({
      where: { nome: FUNIL_ETAPAS[i].nome },
      create: { nome: FUNIL_ETAPAS[i].nome, cor: FUNIL_ETAPAS[i].cor, ordem: i },
      update: {},
    });
  }
  console.log(`✔ ${FUNIL_ETAPAS.length} etapas do funil comercial.`);

  // 9-bis) Modelo padrão do briefing de inputs (Lote 4). CREATE-ONLY: a edição da gestão vale mais que o deploy.
  const mb = await seedModeloBriefing(prisma);
  console.log(`✔ Modelo padrão do briefing: ${mb.criado ? "criado" : "já existia"}.`);

  // 9a) Biblioteca de cláusulas e modelos de proposta (ADR-0006). CREATE-ONLY por slug: a gestão
  // edita o texto na tela e o deploy não pode desfazer a edição.
  const pc = await seedPropostaComposta(prisma);
  console.log(
    `✔ Proposta composta: ${pc.clausulasCriadas} cláusula(s) criada(s) (${pc.clausulasExistentes} já existiam), ` +
      `${pc.modelosCriados} modelo(s) criado(s) (${pc.modelosExistentes} já existiam), ` +
      `layout do documento ${pc.documentoCriado ? "criado" : "já existia"}.`,
  );
  if (pc.disciplinasNaoEncontradas.length > 0) {
    console.log(
      `  ⚠ disciplina do catálogo não encontrada (cláusula entrou sem disciplina): ${pc.disciplinasNaoEncontradas.join(", ")}`,
    );
  }

  // 9b) Modalidades de licitação (editável em Configurações, que também tem o botão
  // "restaurar padrões" — `semearModalidadesPadrao`, para quem quiser a lista de volta).
  const modalidades = await semearSeVazio(() => prisma.modalidade.count(), () =>
    prisma.modalidade.createMany({ data: MODALIDADES_PADRAO.map((nome, ordem) => ({ nome, ordem })) }),
  );
  console.log(`✔ Modalidades de licitação ${modalidades}.`);

  // 9c) Catálogos do CRM (F1.6). Editáveis na tela, então cada lista só é semeada vazia —
  // um item renomeado voltaria com o nome antigo se o seed garantisse item a item.
  const tipos = await semearSeVazio(() => prisma.tipoEmpreendimento.count(), () =>
    prisma.tipoEmpreendimento.createMany({ data: TIPOS_EMPREENDIMENTO.map((nome, ordem) => ({ nome, ordem })) }),
  );
  const motivos = await semearSeVazio(() => prisma.motivoPerda.count(), () =>
    prisma.motivoPerda.createMany({
      data: MOTIVOS_PERDA.map((m, ordem) => ({ nome: m.nome, ordem, exigeConcorrente: m.exigeConcorrente })),
    }),
  );
  const canais = await semearSeVazio(() => prisma.canalAquisicao.count(), () =>
    prisma.canalAquisicao.createMany({ data: CANAIS_AQUISICAO.map((nome, ordem) => ({ nome, ordem })) }),
  );
  const segmentos = await semearSeVazio(() => prisma.segmento.count(), () =>
    prisma.segmento.createMany({ data: SEGMENTOS.map((nome, ordem) => ({ nome, ordem })) }),
  );
  // Probabilidade por estágio: `estagio` é a PK (enum), então o upsert é por ela.
  for (const p of PROBABILIDADES_ESTAGIO) {
    await prisma.probabilidadeEstagio.upsert({
      where: { estagio: p.estagio },
      create: p,
      update: {},
    });
  }
  console.log(
    `✔ CRM: tipos de empreendimento ${tipos}, motivos de perda ${motivos}, canais ${canais}, ` +
      `segmentos ${segmentos}, ${PROBABILIDADES_ESTAGIO.length} probabilidades.`,
  );

  // 10) Modelos de documento exemplo (Estúdio de Documentos). Procura por FONTE, não pelo nome:
  // por nome, um exemplo renomeado ou excluído no Estúdio voltava no deploy seguinte. Quem já tem
  // qualquer modelo daquela fonte não precisa do exemplo.
  const existeModeloProjeto = await prisma.documentoModelo.findFirst({
    where: { fonte: "projeto" },
  });
  if (!existeModeloProjeto) {
    const schema = modeloExemploProjeto();
    await prisma.documentoModelo.create({
      data: {
        nome: "Relatório do projeto (exemplo)",
        tipo: "relatorio",
        fonte: "projeto",
        schemaJson: schema as unknown as Prisma.InputJsonValue,
      },
    });
    console.log("✔ Modelo de documento exemplo (projeto) criado.");
  }

  const existeModeloLicitacao = await prisma.documentoModelo.findFirst({
    where: { fonte: "licitacao" },
  });
  if (!existeModeloLicitacao) {
    const schema = modeloExemploLicitacao();
    await prisma.documentoModelo.create({
      data: {
        nome: "Relatório de licitação (exemplo)",
        tipo: "relatorio",
        fonte: "licitacao",
        schemaJson: schema as unknown as Prisma.InputJsonValue,
      },
    });
    console.log("✔ Modelo de documento exemplo (licitação) criado.");
  }

  // 10b) Modelos de fábrica de contrato (Fase E5) — CLT/estágio/PJ/cliente prontos no Estúdio.
  // Só entram enquanto não houver NENHUM modelo de contrato: o nome "[Fábrica] ..." é só a semente
  // inicial, e o jurídico renomeia/exclui à vontade sem o deploy trazer a cópia de volta.
  const temModeloContrato = await prisma.documentoModelo.findFirst({ where: { fonte: "contrato" } });
  for (const m of temModeloContrato ? [] : modelosDeFabrica()) {
    await prisma.documentoModelo.create({
      data: {
        nome: m.nome,
        tipo: "contrato",
        fonte: "contrato",
        schemaJson: m.schema as unknown as Prisma.InputJsonValue,
      },
    });
    console.log(`✔ Modelo de fábrica "${m.nome}" criado.`);
  }

  // 11) Escala padrão por contratação (corrige a jornada legal do estágio — 6h/dia)
  await semearEscalaContratacaoPadrao();

  // 12) Perfis de acesso semente (Onda B) — espelha `PERMISSOES_BASE` em PerfilAcesso.
  // Autorização real segue 100% em `role` até a Onda D; isto só prepara o dado.
  const { perfis } = await seedPerfisAcesso(prisma);
  console.log(`✔ ${perfis.length} perfil(is) de acesso semeado(s): ${perfis.map((p) => p.chave).join(", ")}.`);

  // 13) Feriados nacionais do ano corrente e do próximo.
  // Antes só existiam se um admin clicasse "Importar feriados nacionais". Sem eles
  // todo feriado vira dia útil e infla as horas ESPERADAS de todo colaborador no
  // banco de horas. Semear só o ano corrente reintroduziria o problema em 1º/jan.
  const anoAtual = new Date().getFullYear();
  const anosFeriado = [anoAtual, anoAtual + 1];
  let datasFeriado = 0;
  // Ano a ano, e só se o ano ainda não tem nenhum feriado nacional: garantir data a data trazia
  // de volta, a cada deploy, o feriado que o admin excluiu de propósito.
  for (const ano of anosFeriado) {
    const jaTem = await prisma.feriado.count({
      where: { tipo: "nacional", data: { gte: new Date(Date.UTC(ano, 0, 1)), lt: new Date(Date.UTC(ano + 1, 0, 1)) } },
    });
    if (jaTem > 0) continue;
    const r = await prisma.feriado.createMany({
      data: feriadosNacionais(ano).map((f) => ({ data: f.data, nome: f.nome, tipo: "nacional" })),
      skipDuplicates: true,
    });
    datasFeriado += r.count;
  }
  console.log(`✔ ${datasFeriado} feriado(s) nacional(is) criado(s) (${anosFeriado.join(", ")}).`);
}

/** Layout exemplo: timbrado + dados do projeto + tabela de disciplinas + total. */
function modeloExemploProjeto(): DocSchema {
  const doc = docVazio();
  const estilo = (extra: Partial<DocSchema["bandas"][0]["elementos"][0]["estilo"]> = {}) => ({
    fontSize: 12,
    bold: false,
    italic: false,
    align: "left" as const,
    color: "",
    bg: "",
    borderW: 0,
    borderColor: "#1C2D58",
    radius: 0,
    fontFamily: "",
    borderStyle: "solida" as const,
    ...extra,
  });
  const el = (
    tipo: "label" | "campo" | "linha" | "retangulo" | "imagem",
    x: number,
    y: number,
    w: number,
    h: number,
    texto: string,
    e: Partial<ReturnType<typeof estilo>> = {},
  ) => ({ id: novoId(), tipo, x, y, w, h, texto, estilo: estilo(e), visivel: true, travado: false });

  doc.bandas = [
    {
      id: novoId(),
      tipo: "cabecalho",
      altura: 168,
      elementos: [
        el("imagem", 0, 8, 180, 48, "/MARCA/logo_completa_light.svg"),
        el("label", 0, 72, 420, 34, "RELATÓRIO DO PROJETO", { fontSize: 24, bold: true, color: "#1C2D58" }),
        el("campo", 0, 110, 420, 20, "[Codigo] · [Nome]", { fontSize: 13, color: "#576980" }),
        el("campo", 478, 72, 220, 18, "Cliente: [ClienteNome]", { fontSize: 11, align: "right" }),
        el("campo", 478, 92, 220, 18, "[ClienteDocumento]", { fontSize: 11, align: "right", color: "#6E838B" }),
        el("campo", 478, 112, 220, 18, "Emitido em [Hoje]", { fontSize: 11, align: "right", color: "#6E838B" }),
        el("linha", 0, 152, 698, 2, "", { bg: "#1C2D58" }),
      ],
    },
    {
      id: novoId(),
      tipo: "cabecalhoPagina",
      altura: 28,
      elementos: [
        el("retangulo", 0, 0, 698, 26, "", { bg: "#1C2D58" }),
        el("label", 8, 4, 300, 18, "Disciplina", { bold: true, color: "#FFFFFF", fontSize: 11 }),
        el("label", 320, 4, 120, 18, "Status", { bold: true, color: "#FFFFFF", fontSize: 11 }),
        el("label", 460, 4, 110, 18, "Responsáveis", { bold: true, color: "#FFFFFF", fontSize: 11 }),
        el("label", 590, 4, 100, 18, "Valor", { bold: true, color: "#FFFFFF", fontSize: 11, align: "right" }),
      ],
    },
    {
      id: novoId(),
      tipo: "detalhe",
      altura: 26,
      elementos: [
        el("campo", 8, 4, 300, 18, "[Disciplina]", { fontSize: 11 }),
        el("campo", 320, 4, 120, 18, "[Status]", { fontSize: 11, color: "#576980" }),
        el("campo", 460, 4, 110, 18, "[Responsaveis]", { fontSize: 10, color: "#6E838B" }),
        el("campo", 590, 4, 100, 18, "[Valor:c2]", { fontSize: 11, align: "right" }),
        el("linha", 0, 24, 698, 1, "", { bg: "#CACAC8" }),
      ],
    },
    {
      id: novoId(),
      tipo: "rodape",
      altura: 120,
      elementos: [
        el("label", 380, 12, 200, 22, "Total das disciplinas", { bold: true, align: "right" }),
        el("campo", 590, 12, 100, 22, "[Sum(Valor):c2]", { bold: true, align: "right", fontSize: 13 }),
        el("linha", 0, 64, 240, 1, "", { bg: "#1C2D58" }),
        el("label", 0, 70, 240, 16, "Assinatura / Responsável técnico", { fontSize: 10, color: "#6E838B" }),
        el("campo", 478, 70, 220, 16, "Sena Projetos · [Hoje]", { fontSize: 10, align: "right", color: "#6E838B" }),
      ],
    },
  ];
  return doc;
}

/** Layout exemplo: timbrado + dados da licitação + tabela de medições + totais. */
function modeloExemploLicitacao(): DocSchema {
  const doc = docVazio();
  const estilo = (extra: Partial<DocSchema["bandas"][0]["elementos"][0]["estilo"]> = {}) => ({
    fontSize: 12,
    bold: false,
    italic: false,
    align: "left" as const,
    color: "",
    bg: "",
    borderW: 0,
    borderColor: "#1C2D58",
    radius: 0,
    fontFamily: "",
    borderStyle: "solida" as const,
    ...extra,
  });
  const el = (
    tipo: "label" | "campo" | "linha" | "retangulo",
    x: number,
    y: number,
    w: number,
    h: number,
    texto: string,
    e: Partial<ReturnType<typeof estilo>> = {},
  ) => ({ id: novoId(), tipo, x, y, w, h, texto, estilo: estilo(e), visivel: true, travado: false });

  doc.bandas = [
    {
      id: novoId(),
      tipo: "cabecalho",
      altura: 160,
      elementos: [
        el("label", 0, 8, 420, 32, "RELATÓRIO DE LICITAÇÃO", { fontSize: 22, bold: true, color: "#1C2D58" }),
        el("campo", 0, 44, 520, 18, "[Orgao]", { fontSize: 12, color: "#576980" }),
        el("campo", 0, 66, 520, 18, "Edital nº [NumeroEdital] · [Modalidade]", { fontSize: 11, color: "#6E838B" }),
        el("campo", 0, 88, 520, 18, "Prazo da proposta: [PrazoProposta]", { fontSize: 11, color: "#6E838B" }),
        el("campo", 0, 110, 300, 18, "Contrato: [NumeroContrato]", { fontSize: 11 }),
        el("campo", 320, 110, 260, 18, "Status: [Status]", { fontSize: 11, align: "right" }),
        el("campo", 480, 44, 120, 18, "Emitido em [Hoje]", { fontSize: 11, align: "right", color: "#6E838B" }),
        el("linha", 0, 144, 698, 2, "", { bg: "#1C2D58" }),
      ],
    },
    {
      id: novoId(),
      tipo: "cabecalhoPagina",
      altura: 28,
      elementos: [
        el("retangulo", 0, 0, 698, 26, "", { bg: "#1C2D58" }),
        el("label", 8, 4, 60, 18, "Nº", { bold: true, color: "#FFFFFF", fontSize: 11 }),
        el("label", 80, 4, 380, 18, "Descrição", { bold: true, color: "#FFFFFF", fontSize: 11 }),
        el("label", 472, 4, 110, 18, "Data", { bold: true, color: "#FFFFFF", fontSize: 11 }),
        el("label", 590, 4, 100, 18, "Valor", { bold: true, color: "#FFFFFF", fontSize: 11, align: "right" }),
      ],
    },
    {
      id: novoId(),
      tipo: "detalhe",
      altura: 26,
      elementos: [
        el("campo", 8, 4, 60, 18, "[Numero]", { fontSize: 11 }),
        el("campo", 80, 4, 380, 18, "[Descricao]", { fontSize: 11 }),
        el("campo", 472, 4, 110, 18, "[Data]", { fontSize: 11, color: "#576980" }),
        el("campo", 590, 4, 100, 18, "[Valor:c2]", { fontSize: 11, align: "right" }),
        el("linha", 0, 24, 698, 1, "", { bg: "#CACAC8" }),
      ],
    },
    {
      id: novoId(),
      tipo: "rodape",
      altura: 100,
      elementos: [
        el("label", 380, 8, 200, 22, "Total medido", { align: "right", color: "#6E838B" }),
        el("campo", 590, 8, 100, 22, "[TotalMedido:c2]", { align: "right" }),
        el("label", 380, 32, 200, 22, "Valor homologado", { bold: true, align: "right" }),
        el("campo", 590, 32, 100, 22, "[ValorHomologado:c2]", { bold: true, align: "right", fontSize: 13 }),
        el("linha", 0, 68, 698, 1, "", { bg: "#CACAC8" }),
        el("campo", 0, 76, 698, 16, "Saldo contratual: [SaldoContratual:c2] · Vigência: [VigenciaFim]", { fontSize: 10, color: "#6E838B" }),
      ],
    },
  ];
  return doc;
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
