/**
 * Dados de demonstração — simula o sistema "em uso corrente".
 * Vários clientes, projetos, propostas, leads, lançamentos (6 meses), folha,
 * EAP, recursos, tarefas, agenda, jurídico, licitações, suporte, chat e snapshots.
 *
 * IDEMPOTENTE: limpa os dados de negócio (preserva seed/catálogos + admin) e recria.
 * Uso:  npm run seed:demo
 *
 * Usuários demo (senha única, sem troca obrigatória): Demo@2026
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { addDays, subDays, subMonths } from "date-fns";
import { aplicarVinculo } from "../src/modules/usuarios/vinculo/service";
import type { Contratacao, Setor } from "../src/generated/prisma/client";
import { prisma } from "../src/lib/prisma";
import { auth } from "../src/lib/auth";
import { proximoCodigoProjeto } from "../src/modules/projetos/numbering";
import { reservarIdsParaLinhas } from "../src/modules/planejamento/id-corporativo";
import { ensureCanalGeral, ensureCanaisProjeto } from "../src/modules/chat/service";
import { calcularEncargos, type Faixa } from "../src/lib/encargos";
import type { StatusDisciplina } from "../src/generated/prisma/client";

const SENHA = "Demo@2026";
const hoje = new Date();
const dia = (offset: number) => addDays(hoje, offset);
const dataDate = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

async function limpar() {
  // Ordem FK-safe (filhos → pais). Preserva catálogos do seed e o admin.
  // Ponto/banco/rateio + PJ (antes dos pais projeto/disciplina/user).
  await prisma.rateioHora.deleteMany({});
  await prisma.bancoHorasMensal.deleteMany({});
  await prisma.sessaoTrabalho.deleteMany({});
  // Ponto v2: batidas + workflow de ajuste + aceites + escalas de usuário
  // (EscalaContratacao é catálogo por contratação, preservado como os demais catálogos).
  await prisma.ajustePonto.deleteMany({});
  await prisma.espelhoAceite.deleteMany({});
  await prisma.alertaPontoEnviado.deleteMany({});
  await prisma.batida.deleteMany({});
  await prisma.escalaUsuario.deleteMany({});
  await prisma.notaFiscalPJHistorico.deleteMany({});
  await prisma.notaFiscalPJ.deleteMany({});
  await prisma.folhaProjetista.deleteMany({});
  await prisma.mensagem.deleteMany({});
  await prisma.canalMembro.deleteMany({});
  await prisma.canal.deleteMany({});
  await prisma.atividadeLead.deleteMany({});
  await prisma.propostaVisualizacao.deleteMany({});
  await prisma.propostaVersao.deleteMany({});
  await prisma.propostaCondicao.deleteMany({});
  await prisma.propostaItem.deleteMany({});
  await prisma.proposta.deleteMany({});
  await prisma.lead.deleteMany({});
  await prisma.metaComercial.deleteMany({});
  await prisma.holeriteItem.deleteMany({});
  await prisma.holerite.deleteMany({});
  await prisma.medicaoLicitacao.deleteMany({});
  await prisma.docLicitacaoVersao.deleteMany({});
  await prisma.documentoLicitacao.deleteMany({});
  await prisma.licitacao.deleteMany({});
  await prisma.docJuridicoVersao.deleteMany({});
  await prisma.documentoJuridico.deleteMany({});
  await prisma.certidao.deleteMany({});
  await prisma.ticketMensagem.deleteMany({});
  await prisma.ticketSuporte.deleteMany({});
  await prisma.compromisso.deleteMany({});
  await prisma.alocacao.deleteMany({});
  await prisma.recurso.deleteMany({});
  await prisma.eapDependencia.deleteMany({});
  await prisma.eapTarefa.deleteMany({});
  await prisma.tarefaDependencia.deleteMany({});
  await prisma.tarefaItem.deleteMany({});
  await prisma.tarefaResponsavel.deleteMany({});
  await prisma.tarefa.deleteMany({});
  await prisma.pagamentoProjetista.deleteMany({});
  await prisma.upload.deleteMany({});
  await prisma.revisaoDisciplina.deleteMany({});
  await prisma.disciplinaResponsavel.deleteMany({});
  await prisma.disciplina.deleteMany({});
  await prisma.folhaPagamento.deleteMany({});
  // Cenários do planejador: o autor é usuário demo (FK Restrict); os ajustes caem por cascade.
  await prisma.cenarioFinanceiro.deleteMany({});
  // Movimentos de caixinha: o autor é usuário demo (FK Restrict). As caixinhas em si são da migração
  // (chave estável) e ficam; o lançamento solta a caixinha por SET NULL.
  await prisma.movimentoCaixinha.deleteMany({});
  // Compromissos recorrentes: a FK do lançamento é SET NULL, então some junto com os lançamentos demo.
  await prisma.compromissoRecorrente.deleteMany({});
  await prisma.lancamento.deleteMany({});
  await prisma.projetoMembro.deleteMany({});
  await prisma.projeto.deleteMany({});
  await prisma.contatoCliente.deleteMany({});
  // Conta de obra "do cliente" segura o cliente (FK Restrict): sai antes; o usuário cai logo abaixo.
  await prisma.contaObra.deleteMany({});
  await prisma.cliente.deleteMany({});
  await prisma.qualidadeSnapshot.deleteMany({});
  await prisma.dashboardSnapshot.deleteMany({});
  await prisma.encargoFaixa.deleteMany({});
  await prisma.transacaoBancaria.deleteMany({});
  await prisma.extratoBancario.deleteMany({});
  await prisma.contaBancaria.deleteMany({});
  // Pedidos do dicionário de tarefas: o solicitante é `Restrict` — sem isto o apagar dos usuários falharia.
  await prisma.solicitacaoTarefaDicionario.deleteMany({});
  // Usuários demo (tudo que não é o admin). Sessions/accounts caem por cascade.
  await prisma.user.deleteMany({ where: { superUsuario: false } });
  // PessoaJuridica só após remover os users que a referenciam (User.pjId).
  await prisma.pessoaJuridica.deleteMany({});
}

/** Gerador pseudoaleatório determinístico (LCG) — dados reprodutíveis entre execuções. */
function rng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Dias úteis (seg–sex) de um mês (mes0 = 0–11). */
function diasUteisMes(ano: number, mes0: number): number {
  let n = 0;
  const dias = new Date(ano, mes0 + 1, 0).getDate();
  for (let d = 1; d <= dias; d++) {
    const wd = new Date(ano, mes0, d).getDay();
    if (wd >= 1 && wd <= 5) n++;
  }
  return n;
}

/** Papéis do demo (nome só de roteiro) → vínculo + perfil de acesso da semente. Sem papel no banco (Onda F). */
const DEMO: Record<string, { contratacao: Contratacao | null; setor: Setor; perfil: string }> = {
  supervisor: { contratacao: "clt", setor: "engenharia", perfil: "coordenador" },
  administrativo: { contratacao: "clt", setor: "administrativo", perfil: "administrativo" },
  projetista_pj: { contratacao: "pj", setor: "engenharia", perfil: "projetista_pj" },
  clt: { contratacao: "clt", setor: "engenharia", perfil: "clt" },
  estagiario: { contratacao: "estagio", setor: "engenharia", perfil: "estagiario" },
  freelancer: { contratacao: "autonomo_rpa", setor: "engenharia", perfil: "freelancer" },
  cliente: { contratacao: null, setor: "engenharia", perfil: "portal_cliente" },
};

async function criarUsuario(name: string, email: string, role: string, clienteId?: string) {
  const ctx = await auth.$context;
  const hash = await ctx.password.hash(SENHA);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      emailVerified: true,
      tipo: role === "cliente" ? "externo" : "interno",
      ativo: true,
      mustChangePassword: false,
      clienteId: clienteId ?? null,
    },
  });
  await prisma.account.create({
    data: { userId: user.id, providerId: "credential", accountId: user.id, password: hash },
  });
  const demo = DEMO[role];
  if (demo) {
    const perfil = await prisma.perfilAcesso.findUnique({ where: { chave: demo.perfil }, select: { id: true } });
    if (perfil) await prisma.user.update({ where: { id: user.id }, data: { perfilId: perfil.id } });
    if (demo.contratacao) {
      await aplicarVinculo(prisma, user.id, { contratacao: demo.contratacao, setor: demo.setor, dataInicio: subMonths(new Date(), 12) });
    }
  }
  return user;
}

/**
 * Barreira (N6): este script APAGA todos os lançamentos, folha, projetos e clientes antes de recriar.
 * Roda só se o nome do banco parecer de dev (mesma regra do seed-crm-volume) e fora de
 * NODE_ENV=production — banco desconhecido é perigoso por padrão.
 */
function garantirAmbienteDev(): void {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL ausente — abortando por segurança.");
  let dbNome: string;
  try {
    dbNome = new URL(url).pathname.replace(/^\//, "");
  } catch {
    throw new Error("DATABASE_URL malformada — abortando por segurança.");
  }
  if (!/(_remake|_dev|_test|_vscode)$/i.test(dbNome) || process.env.NODE_ENV === "production") {
    throw new Error(
      `RECUSADO: o banco "${dbNome}" não parece de DEV (esperava nome terminando em _remake, _dev, _test ou _vscode) ` +
        `ou NODE_ENV=production. O seed:demo apaga os dados de negócio — nunca rode contra produção.`,
    );
  }
}

async function main() {
  garantirAmbienteDev();
  const admin = await prisma.user.findFirst({ where: { superUsuario: true } });
  if (!admin) throw new Error("Admin não encontrado — rode o seed base antes (npm run db:seed).");

  console.log("Limpando dados de negócio…");
  await limpar();

  // ── Usuários internos ───────────────────────────────────────
  const supervisor = await criarUsuario("Helena Marques", "helena@demo.senahub", "supervisor");
  const administrativo = await criarUsuario("Paulo Ramos", "paulo@demo.senahub", "administrativo");
  const ana = await criarUsuario("Ana Silva", "ana@demo.senahub", "projetista_pj");
  const bruno = await criarUsuario("Bruno Costa", "bruno@demo.senahub", "projetista_pj");
  const carla = await criarUsuario("Carla Dias", "carla@demo.senahub", "clt");
  const diego = await criarUsuario("Diego Melo", "diego@demo.senahub", "estagiario");
  const elis = await criarUsuario("Elis Rocha", "elis@demo.senahub", "freelancer");
  const projetistas = [ana, bruno, elis];
  const internos = [admin, supervisor, administrativo, ana, bruno, carla, diego, elis];

  // ── Clientes ────────────────────────────────────────────────
  const clientesData = [
    { tipo: "PJ", nome: "Construtora Alfa Ltda", nomeFantasia: "Alfa", documento: "12.345.678/0001-90", email: "contato@alfa.com", telefone: "(62) 3211-0001", cidade: "Goiânia", uf: "GO", logradouro: "Av. T-63", numero: "1200" },
    { tipo: "PJ", nome: "Incorporadora Beta S.A.", nomeFantasia: "Beta", documento: "98.765.432/0001-10", email: "obras@beta.com", telefone: "(62) 3211-0002", cidade: "Aparecida de Goiânia", uf: "GO", logradouro: "Rua 10", numero: "55" },
    { tipo: "PJ", nome: "Prefeitura de São José", documento: "11.222.333/0001-44", email: "engenharia@saojose.gov.br", cidade: "São José", uf: "GO" },
    { tipo: "PF", nome: "João Pereira", documento: "123.456.789-00", email: "joao.pereira@email.com", telefone: "(62) 99999-1111", cidade: "Goiânia", uf: "GO" },
    { tipo: "PF", nome: "Maria Santos", documento: "987.654.321-00", email: "maria.santos@email.com", telefone: "(62) 99999-2222", cidade: "Anápolis", uf: "GO" },
    { tipo: "PJ", nome: "Loteamentos Sul Empreendimentos", nomeFantasia: "Sul Loteamentos", documento: "44.555.666/0001-77", email: "projetos@sul.com", cidade: "Senador Canedo", uf: "GO" },
  ] as const;
  const clientes: { id: string; nome: string; cidade: string | null }[] = [];
  for (const c of clientesData) {
    clientes.push(await prisma.cliente.create({ data: { ...c, tipo: c.tipo as never } }));
  }

  // Usuários de portal (cliente) vinculados
  await criarUsuario("Portal Alfa", "portal@alfa.com", "cliente", clientes[0].id);
  await criarUsuario("Portal Beta", "portal@beta.com", "cliente", clientes[1].id);

  // ── Categorias / contas ─────────────────────────────────────
  const cats = await prisma.categoriaFinanceira.findMany({ select: { id: true, codigo: true, tipo: true } });
  const catReceita = cats.filter((c) => c.tipo === "receita" && c.codigo.includes("."));
  const catDespesa = cats.filter((c) => c.tipo === "despesa" && c.codigo.includes("."));
  const pickR = (i: number) => catReceita[i % catReceita.length].id;
  const pickD = (i: number) => catDespesa[i % catDespesa.length].id;

  const contaCorrente = await prisma.contaBancaria.create({
    data: { nome: "Conta Corrente — Banco do Brasil", tipo: "corrente", banco: "001", saldoInicial: 85000, padrao: true, ordem: 0 },
  });
  await prisma.contaBancaria.create({
    data: { nome: "Poupança — Caixa", tipo: "poupanca", banco: "104", saldoInicial: 40000, ordem: 1 },
  });

  // ── Projetos + disciplinas + responsáveis + membros ─────────
  // Nomes CANÔNICOS do catálogo (prisma/seed.ts → DISCIPLINAS_CATALOGO). O vínculo
  // Disciplina→DisciplinaCatalogo é por nome (texto, sem FK), então divergir aqui gera disciplina
  // órfã: sem sigla, sem numeração, e a pasta no storage sai com o nome inteiro em vez de "EST".
  const DISC = ["Estrutural", "Hidrossanitário", "Elétrico", "Arquitetura", "Fundações", "Incêndio (PPCI)"];
  const STATUSES: StatusDisciplina[] = ["aguardando", "em_andamento", "em_revisao", "entregue", "aprovado"];
  const projetosDef = [
    { nome: "Residencial Vila Real", cli: 0, sit: "em_andamento", area: 320, discs: 4, prazo: 40 },
    { nome: "Centro Logístico Anhanguera", cli: 1, sit: "em_andamento", area: 1800, discs: 5, prazo: 70 },
    { nome: "Ed. Comercial Faria Lima", cli: 1, sit: "em_andamento", area: 950, discs: 3, prazo: 25 },
    { nome: "Galpão Industrial Jundiaí", cli: 5, sit: "em_andamento", area: 2400, discs: 3, prazo: 12 },
    { nome: "Hospital Municipal Norte", cli: 2, sit: "em_andamento", area: 5200, discs: 6, prazo: 90 },
    { nome: "Casa Alto Padrão — João", cli: 3, sit: "em_andamento", area: 480, discs: 4, prazo: 55 },
    { nome: "Reforma Comercial — Maria", cli: 4, sit: "concluido", area: 140, discs: 2, prazo: -30 },
    { nome: "Loteamento Sul Fase 1", cli: 5, sit: "arquivado", area: 12000, discs: 3, prazo: -120 },
  ];
  const projetos: { id: string; nome: string; clienteId: string; disciplinas: { id: string }[] }[] = [];
  for (let pi = 0; pi < projetosDef.length; pi++) {
    const d = projetosDef[pi];
    const projeto = await prisma.$transaction(async (tx) => {
      const { ano, sequencial, codigo } = await proximoCodigoProjeto(tx);
      return tx.projeto.create({
        data: {
          ano,
          sequencial,
          codigo,
          tipo: "particular",
          situacao: d.sit as never,
          nome: d.nome,
          clienteId: clientes[d.cli].id,
          areaM2: d.area,
          prazoContrato: dia(d.prazo),
          prazoPlanejado: dia(d.prazo),
          endereco: `Quadra ${pi + 1}, Lote ${10 + pi} — ${clientes[d.cli].cidade ?? "Goiânia"}/GO`,
          disciplinas: {
            create: Array.from({ length: d.discs }, (_, j) => ({
              disciplinaTextoLegado: DISC[j % DISC.length],
              status: STATUSES[(pi + j) % STATUSES.length],
              valor: 4000 + ((pi + j) % 5) * 1500,
              prazo: dia(d.prazo - j * 5),
              ordem: j,
            })),
          },
        },
        include: { disciplinas: true },
      });
    });
    // responsáveis + membros
    for (let j = 0; j < projeto.disciplinas.length; j++) {
      await prisma.disciplinaResponsavel.create({
        data: { disciplinaId: projeto.disciplinas[j].id, userId: projetistas[(pi + j) % projetistas.length].id },
      });
    }
    await prisma.projetoMembro.createMany({
      data: [
        { projetoId: projeto.id, userId: supervisor.id },
        { projetoId: projeto.id, userId: projetistas[pi % projetistas.length].id },
      ],
      skipDuplicates: true,
    });
    projetos.push(projeto);
  }

  // ── Lançamentos (6 meses) ───────────────────────────────────
  let nLanc = 0;
  for (let m = 5; m >= 0; m--) {
    const base = subMonths(hoje, m);
    const ano = base.getFullYear();
    const mes = base.getMonth();
    // receitas confirmadas (entradas) + previstas
    for (let k = 0; k < 3; k++) {
      const valor = 18000 + ((m + k) % 4) * 9000;
      const data = dataDate(new Date(ano, mes, 5 + k * 7));
      await prisma.lancamento.create({
        data: {
          tipo: "receita",
          descricao: `Recebimento ${projetos[(m + k) % projetos.length].nome}`,
          valor,
          valorEfetivo: valor,
          status: "confirmado",
          data,
          dataConfirmacao: data,
          categoriaId: pickR(k),
          contaId: contaCorrente.id,
          projetoId: projetos[(m + k) % projetos.length].id,
          autorId: admin.id,
        },
      });
      nLanc++;
    }
    // despesas confirmadas
    for (let k = 0; k < 3; k++) {
      const valor = 6000 + ((m + k) % 5) * 2500;
      const data = dataDate(new Date(ano, mes, 8 + k * 6));
      await prisma.lancamento.create({
        data: {
          tipo: "despesa",
          descricao: ["Aluguel", "Salários", "Software/licenças", "Marketing", "Impostos"][k % 5],
          valor,
          valorEfetivo: valor,
          status: "confirmado",
          data,
          dataConfirmacao: data,
          categoriaId: pickD(k),
          contaId: contaCorrente.id,
          autorId: admin.id,
        },
      });
      nLanc++;
    }
  }
  // a receber / a pagar (previstos, futuros) p/ orçamento, fluxo projetado, balanço
  for (let k = 0; k < 6; k++) {
    await prisma.lancamento.create({
      data: {
        tipo: "receita",
        descricao: `A receber — ${projetos[k % projetos.length].nome}`,
        valor: 22000 + k * 4000,
        status: "previsto",
        data: dataDate(dia(7 + k * 9)),
        vencimento: dataDate(dia(7 + k * 9)),
        categoriaId: pickR(k),
        projetoId: projetos[k % projetos.length].id,
        clienteId: projetos[k % projetos.length].clienteId,
        autorId: admin.id,
      },
    });
    await prisma.lancamento.create({
      data: {
        tipo: "despesa",
        descricao: ["Fornecedor", "Encargos", "Serviços"][k % 3] + " a pagar",
        valor: 5000 + k * 1800,
        status: "previsto",
        data: dataDate(dia(5 + k * 8)),
        vencimento: dataDate(dia(5 + k * 8)),
        categoriaId: pickD(k),
        autorId: admin.id,
      },
    });
    nLanc += 2;
  }

  // ── Propostas + leads + meta ────────────────────────────────
  const seq = await prisma.propostaSequencia.upsert({
    where: { ano: hoje.getFullYear() },
    create: { ano: hoje.getFullYear(), ultimo: 0 },
    update: {},
  });
  let ultimoProp = seq.ultimo;
  const statusProp = ["rascunho", "enviada", "aceita", "enviada", "recusada", "aceita"] as const;
  for (let i = 0; i < statusProp.length; i++) {
    ultimoProp++;
    const cli = clientes[i % clientes.length];
    const area = 200 + i * 120;
    await prisma.proposta.create({
      data: {
        ano: hoje.getFullYear(),
        sequencial: ultimoProp,
        numero: `PR-${String(hoje.getFullYear()).slice(2)}${String(ultimoProp).padStart(4, "0")}`,
        titulo: `Proposta — ${cli.nome}`,
        clienteId: cli.id,
        status: statusProp[i] as never,
        areaM2: area,
        validade: dataDate(dia(20)),
        token: randomBytes(16).toString("hex"),
        autorId: admin.id,
        enviadaEm: statusProp[i] !== "rascunho" ? dia(-10 + i) : null,
        aceitaEm: statusProp[i] === "aceita" ? dia(-5 + i) : null,
        itens: {
          create: [
            { disciplinaTextoLegado: "Estrutural", valor: area * 22, ordem: 0 },
            { disciplinaTextoLegado: "Elétrico", valor: area * 11, ordem: 1 },
            { disciplinaTextoLegado: "Hidrossanitário", valor: area * 13, ordem: 2 },
          ],
        },
        condicoes: {
          create: [
            { descricao: "Entrada", tipo: "percentual", valor: 30, ordem: 0 },
            { descricao: "Na entrega", tipo: "percentual", valor: 70, ordem: 1 },
          ],
        },
      },
    });
  }
  await prisma.propostaSequencia.update({ where: { ano: hoje.getFullYear() }, data: { ultimo: ultimoProp } });

  const etapas = await prisma.funilEtapa.findMany({ orderBy: { ordem: "asc" } });
  for (let i = 0; i < 8; i++) {
    const lead = await prisma.lead.create({
      data: {
        nome: `Lead ${["Edifício Aurora", "Galpão Oeste", "Clínica Vida", "Escola Modelo", "Resort Lago", "Condomínio Park", "Indústria Têxtil", "Shopping Centro"][i]}`,
        contato: "Responsável",
        email: `lead${i}@prospecto.com`,
        telefone: "(62) 98888-00" + String(i).padStart(2, "0"),
        origem: ["Indicação", "Site", "Feira", "Anúncio"][i % 4],
        valorEstimado: 30000 + i * 12000,
        etapaId: etapas[i % etapas.length].id,
        observacoes: "Contato inicial realizado.",
      },
    });
    await prisma.atividadeLead.create({
      data: { leadId: lead.id, autorId: administrativo.id, nota: "Primeiro contato e levantamento de necessidades." },
    });
  }
  await prisma.metaComercial.create({
    data: { ano: hoje.getFullYear(), mes: hoje.getMonth() + 1, valor: 150000 },
  });

  // ── Encargos (faixas DEMO) + folha ──────────────────────────
  const faixasInss: Faixa[] = [
    { limite: 1412, aliquota: 7.5, deduzir: 0 },
    { limite: 2666.68, aliquota: 9, deduzir: 0 },
    { limite: 4000.03, aliquota: 12, deduzir: 0 },
    { limite: 7786.02, aliquota: 14, deduzir: 0 },
  ];
  const faixasIrrf: Faixa[] = [
    { limite: 2259.2, aliquota: 0, deduzir: 0 },
    { limite: 2826.65, aliquota: 7.5, deduzir: 169.44 },
    { limite: 3751.05, aliquota: 15, deduzir: 381.44 },
    { limite: 4664.68, aliquota: 22.5, deduzir: 662.77 },
    { limite: 999999, aliquota: 27.5, deduzir: 896.0 },
  ];
  await prisma.encargoFaixa.createMany({
    data: [
      ...faixasInss.map((f, ordem) => ({ tipo: "inss", ordem, limite: f.limite, aliquota: f.aliquota, deduzir: f.deduzir })),
      ...faixasIrrf.map((f, ordem) => ({ tipo: "irrf", ordem, limite: f.limite, aliquota: f.aliquota, deduzir: f.deduzir })),
    ],
  });
  const folha = await prisma.folhaPagamento.create({
    data: { ano: subMonths(hoje, 1).getFullYear(), mes: subMonths(hoje, 1).getMonth() + 1, status: "aberta" },
  });
  for (const [user, salario] of [
    [carla, 6500],
    [diego, 1800],
  ] as const) {
    const enc = calcularEncargos(salario, faixasInss, faixasIrrf);
    await prisma.holerite.create({
      data: {
        folhaId: folha.id,
        userId: user.id,
        itens: {
          create: [
            { descricao: "Salário base", tipo: "provento", valor: salario },
            ...(enc.inss > 0 ? [{ descricao: "INSS", tipo: "desconto" as const, valor: enc.inss }] : []),
            ...(enc.irrf > 0 ? [{ descricao: "IRRF", tipo: "desconto" as const, valor: enc.irrf }] : []),
          ],
        },
      },
    });
  }

  // ── EAP (planejamento) no 1º projeto ────────────────────────
  const projEap = projetos[0];
  const [idMae, idF1, idF2] = await reservarIdsParaLinhas(prisma, ["atv", "atv", "atv"]);
  const mae = await prisma.eapTarefa.create({
    data: { idCorporativo: idMae, projetoId: projEap.id, nome: "Projeto executivo", ordem: 0, inicioPrevisto: dataDate(dia(-20)), fimPrevisto: dataDate(dia(20)), inicioBaseline: dataDate(dia(-20)), fimBaseline: dataDate(dia(10)), progresso: 60 },
  });
  const f1 = await prisma.eapTarefa.create({
    data: { idCorporativo: idF1, projetoId: projEap.id, parentId: mae.id, disciplinaId: projEap.disciplinas[0].id, nome: "Estrutural — cálculo", ordem: 1, inicioPrevisto: dataDate(dia(-15)), fimPrevisto: dataDate(dia(5)), inicioBaseline: dataDate(dia(-15)), fimBaseline: dataDate(dia(0)), progresso: 80 },
  });
  const f2 = await prisma.eapTarefa.create({
    data: { idCorporativo: idF2, projetoId: projEap.id, parentId: mae.id, nome: "Compatibilização", ordem: 2, inicioPrevisto: dataDate(dia(6)), fimPrevisto: dataDate(dia(20)), inicioBaseline: dataDate(dia(1)), fimBaseline: dataDate(dia(12)), progresso: 0 },
  });
  await prisma.eapDependencia.create({ data: { tarefaId: f2.id, predecessoraId: f1.id } });

  // ── Recursos + alocações (com superalocação) ────────────────
  for (const u of [ana, bruno, carla, diego, elis]) {
    const cap = u.id === diego.id || u.id === elis.id ? 0.5 : 1.0;
    const rec = await prisma.recurso.create({ data: { userId: u.id, capacidade: cap, custoHora: cap === 0.5 ? 60 : 120 } });
    // aloca em 2 projetos; ana fica superalocada (70+60 > 100)
    const pcts = u.id === ana.id ? [70, 60] : [50, 30];
    for (let a = 0; a < pcts.length; a++) {
      await prisma.alocacao.create({
        data: { recursoId: rec.id, projetoId: projetos[a % projetos.length].id, percentual: pcts[a] },
      });
    }
  }

  // ── Tarefas (kanban) ────────────────────────────────────────
  const statusTarefa = await prisma.tarefaStatus.findMany({ orderBy: { ordem: "asc" } });
  const tarefasDef = [
    { t: "Revisar memorial estrutural", s: 1, resp: ana },
    { t: "Enviar ART", s: 0, resp: bruno },
    { t: "Compatibilizar elétrico × hidráulico", s: 1, resp: ana },
    { t: "Reunião de início — Hospital", s: 0, resp: supervisor },
    { t: "Fechar proposta Beta", s: 2, resp: administrativo },
    { t: "Aprovar prancha arquitetônica", s: 1, resp: bruno },
  ];
  for (let i = 0; i < tarefasDef.length; i++) {
    const td = tarefasDef[i];
    await prisma.tarefa.create({
      data: {
        titulo: td.t,
        descricao: "Tarefa de exemplo.",
        statusId: statusTarefa[td.s % statusTarefa.length].id,
        projetoId: projetos[i % projetos.length].id,
        prazo: dataDate(dia(3 + i * 2)),
        criadorId: admin.id,
        responsaveis: { create: [{ userId: td.resp.id }] },
        itens: { create: [{ descricao: "Item A", concluido: true, ordem: 0 }, { descricao: "Item B", concluido: false, ordem: 1 }] },
      },
    });
  }

  // ── Agenda ──────────────────────────────────────────────────
  for (let i = 0; i < 3; i++) {
    await prisma.compromisso.create({
      data: {
        titulo: ["Reunião de obra", "Visita técnica", "Apresentação ao cliente"][i],
        local: ["Escritório", "Canteiro", "Online"][i],
        inicio: addDays(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 10 + i), i + 1),
        fim: addDays(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 11 + i), i + 1),
        criadorId: admin.id,
        participantes: {
          create: [
            { userId: admin.id, confirmado: true },
            { userId: projetistas[i % projetistas.length].id, confirmado: i % 2 === 0 ? true : null },
          ],
        },
      },
    });
  }

  // ── Jurídico ────────────────────────────────────────────────
  await prisma.documentoJuridico.create({
    data: { titulo: "Contrato — Vila Real", tipo: "contrato", projetoId: projetos[0].id, clienteId: projetos[0].clienteId },
  });
  await prisma.documentoJuridico.create({
    data: { titulo: "Aditivo — Centro Logístico", tipo: "aditivo", projetoId: projetos[1].id, clienteId: projetos[1].clienteId },
  });
  const tipoCert = await prisma.certidaoTipo.findMany();
  if (tipoCert.length) {
    await prisma.certidao.create({ data: { tipoId: tipoCert[0].id, descricao: "CND Federal", validade: dataDate(dia(8)) } });
    await prisma.certidao.create({ data: { tipoId: tipoCert[Math.min(1, tipoCert.length - 1)].id, descricao: "FGTS", validade: dataDate(dia(40)) } });
    await prisma.certidao.create({ data: { tipoId: tipoCert[Math.min(2, tipoCert.length - 1)].id, descricao: "Trabalhista (vencida)", validade: dataDate(dia(-6)) } });
  }

  // ── Licitações ──────────────────────────────────────────────
  await prisma.licitacao.create({
    data: { titulo: "Pregão 012/2026 — Escola Estadual", orgao: "Secretaria de Educação", modalidade: "Pregão eletrônico", numeroEdital: "012/2026", prazoProposta: dataDate(dia(6)), valorEstimado: 480000, status: "em_andamento" },
  });
  const licGanha = await prisma.licitacao.create({
    data: { titulo: "Concorrência 003/2026 — Ponte Municipal", orgao: "Prefeitura de São José", modalidade: "Concorrência", numeroEdital: "003/2026", valorEstimado: 1200000, status: "ganha" },
  });
  await prisma.medicaoLicitacao.create({
    data: { licitacaoId: licGanha.id, numero: 1, descricao: "Medição 1 — mobilização", valor: 180000, data: dataDate(dia(-10)) },
  });

  // ── Suporte ─────────────────────────────────────────────────
  const tickets = [
    { t: "Não consigo subir arquivo grande", s: "aberto", autor: ana },
    { t: "Erro ao gerar relatório", s: "em_atendimento", autor: bruno },
    { t: "Dúvida sobre banco de horas", s: "resolvido", autor: carla },
  ] as const;
  for (const tk of tickets) {
    await prisma.ticketSuporte.create({
      data: { titulo: tk.t, descricao: "Descrição do problema relatado pelo usuário.", status: tk.s as never, autorId: tk.autor.id },
    });
  }

  // ── Snapshots (qualidade + dashboard) ───────────────────────
  for (let m = 4; m >= 1; m--) {
    const d = subMonths(hoje, m);
    await prisma.qualidadeSnapshot.create({
      data: { ano: d.getFullYear(), mes: d.getMonth() + 1, indice: 30 - m * 4 + (m % 2) * 3, totalDisciplinas: 18 + m, comRevisao: 6 - m },
    });
  }
  for (let d = 6; d >= 1; d--) {
    const dt = dataDate(subDays(hoje, d));
    await prisma.dashboardSnapshot.create({
      data: { dia: dt, projetosAtivos: 5 + (d % 3), receitaPrevista: 120000 + d * 8000, entregasPendentes: 4 + (d % 4), recebidoNoMes: 60000 + d * 5000 },
    });
  }

  // ── Chat (canais + mensagens) ───────────────────────────────
  await ensureCanalGeral();
  for (const p of projetos.slice(0, 4)) await ensureCanaisProjeto(p.id);
  const geral = await prisma.canal.findFirst({ where: { tipo: "geral" } });
  if (geral) {
    const msgs = [
      [admin, "Bom dia, equipe! Semana cheia de entregas."],
      [supervisor, "Pessoal, foco no Hospital Norte essa semana."],
      [ana, "Estrutural do Vila Real em revisão final."],
      [bruno, "Subi as pranchas do Centro Logístico."],
      [administrativo, "Proposta da Beta enviada, aguardando retorno."],
    ] as const;
    for (const [u, txt] of msgs) {
      await prisma.mensagem.create({ data: { canalId: geral.id, autorId: u.id, conteudo: txt } });
    }
  }

  // ── Ponto (6 meses) + banco de horas + rateio de custo ──────
  const recursosMap = new Map<string, number>();
  for (const rec of await prisma.recurso.findMany()) recursosMap.set(rec.userId, Number(rec.custoHora));

  const equipePonto = [
    { u: supervisor, horas: 8, projs: [0, 1, 4] },
    { u: ana, horas: 8, projs: [0, 2] },
    { u: bruno, horas: 8, projs: [1, 3] },
    { u: carla, horas: 8, projs: [4, 5] },
    { u: diego, horas: 6, projs: [0, 1] },
    { u: elis, horas: 4, projs: [2, 5] },
  ];
  // Ponto v2: escala por usuário (seg–sex ativas com as horas do demo; fds folga).
  for (const e of equipePonto) {
    const almoco = e.horas >= 6;
    const fim = 8 + e.horas + (almoco ? 1 : 0); // entrada 08:00 + jornada (+1h almoço)
    for (let ds = 1; ds <= 5; ds++) {
      await prisma.escalaUsuario.create({
        data: {
          userId: e.u.id,
          diaSemana: ds,
          ativo: true,
          entrada: "08:00",
          saida: `${String(fim).padStart(2, "0")}:00`,
          descansos: almoco ? [{ inicio: "12:00", fim: "13:00" }] : [],
          horasDia: e.horas,
          toleranciaMin: 10,
        },
      });
    }
  }

  const sessoes: { userId: string; projetoId: string; inicio: Date; fim: Date }[] = [];
  const workByUserMonth = new Map<string, Map<string, number>>();
  const workByUserProjMonth = new Map<string, Map<string, Map<string, number>>>();
  const acc = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  const inicioPonto = new Date(hoje.getFullYear(), hoje.getMonth() - 5, 1);

  equipePonto.forEach((e, ei) => {
    const rand = rng(1000 + ei * 97);
    workByUserMonth.set(e.u.id, new Map());
    workByUserProjMonth.set(e.u.id, new Map());
    let cursor = new Date(inicioPonto);
    let dayIdx = 0;
    while (cursor <= hoje) {
      const wd = cursor.getDay();
      if (wd >= 1 && wd <= 5) {
        const r = rand();
        let worked = e.horas * 60;
        if (r < 0.05) worked = 0; // falta/folga
        else if (r < 0.22) worked -= 30 + Math.floor(rand() * 60); // saiu cedo
        else if (r < 0.42) worked += 30 + Math.floor(rand() * 90); // hora extra
        if (worked > 0) {
          const proj = projetos[e.projs[dayIdx % e.projs.length]];
          const ym = `${cursor.getFullYear()}-${cursor.getMonth()}`;
          const manha = Math.min(4 * 60, Math.round(worked * 0.55));
          const tarde = worked - manha;
          const dM0 = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 8, 0);
          sessoes.push({ userId: e.u.id, projetoId: proj.id, inicio: dM0, fim: new Date(dM0.getTime() + manha * 60000) });
          if (tarde > 0) {
            const dT0 = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 13, 0);
            sessoes.push({ userId: e.u.id, projetoId: proj.id, inicio: dT0, fim: new Date(dT0.getTime() + tarde * 60000) });
          }
          acc(workByUserMonth.get(e.u.id)!, ym, worked);
          const pm = workByUserProjMonth.get(e.u.id)!;
          if (!pm.has(proj.id)) pm.set(proj.id, new Map());
          acc(pm.get(proj.id)!, ym, worked);
        }
        dayIdx++;
      }
      cursor = addDays(cursor, 1);
    }
  });
  for (let i = 0; i < sessoes.length; i += 500) {
    await prisma.sessaoTrabalho.createMany({ data: sessoes.slice(i, i + 500) });
  }

  // Banco de horas (meses fechados 5..1) + rateio de custo por projeto.
  let nBanco = 0;
  let nRateio = 0;
  for (const e of equipePonto) {
    let acumulado = 0;
    for (let m = 5; m >= 1; m--) {
      const base = subMonths(hoje, m);
      const ano = base.getFullYear();
      const mes0 = base.getMonth();
      const worked = workByUserMonth.get(e.u.id)?.get(`${ano}-${mes0}`) ?? 0;
      const esperado = diasUteisMes(ano, mes0) * e.horas * 60;
      const saldo = worked - esperado;
      acumulado += saldo;
      await prisma.bancoHorasMensal.create({
        data: { userId: e.u.id, ano, mes: mes0 + 1, saldoMinutos: saldo, acumuladoMinutos: acumulado, fechadoEm: new Date(ano, mes0 + 1, 1) },
      });
      nBanco++;
    }
    const custoHora = recursosMap.get(e.u.id) ?? 100;
    const pm = workByUserProjMonth.get(e.u.id);
    if (pm) {
      for (const [projId, byMonth] of pm) {
        for (const [ym, min] of byMonth) {
          const [ano, mes0] = ym.split("-").map(Number);
          if ((hoje.getFullYear() - ano) * 12 + (hoje.getMonth() - mes0) < 1) continue; // só fechados
          await prisma.rateioHora.create({
            data: { userId: e.u.id, projetoId: projId, ano, mes: mes0 + 1, minutos: min, custoHora, custo: (min / 60) * custoHora, fechadoEm: new Date(ano, mes0 + 1, 1) },
          });
          nRateio++;
        }
      }
    }
  }

  // ── PJ: PessoaJuridica + pagamentos de projetistas + notas fiscais ──
  const pj1 = await prisma.pessoaJuridica.create({ data: { cnpj: "21.222.333/0001-01", razaoSocial: "Ana Silva Engenharia ME", nomeFantasia: "AS Estrutural", email: "financeiro@asestrutural.com", telefone: "(62) 99100-0001" } });
  const pj2 = await prisma.pessoaJuridica.create({ data: { cnpj: "33.444.555/0001-02", razaoSocial: "Bruno Costa Projetos EIRELI", nomeFantasia: "BC Projetos", email: "nf@bcprojetos.com", telefone: "(62) 99100-0002" } });
  await prisma.user.update({ where: { id: ana.id }, data: { pjId: pj1.id } });
  await prisma.user.update({ where: { id: bruno.id }, data: { pjId: pj2.id } });

  const respPJ = await prisma.disciplinaResponsavel.findMany({
    where: { disciplina: { status: { in: ["entregue", "aprovado"] } }, user: { contratacao: { in: ["pj", "autonomo_rpa"] } } },
    include: { disciplina: true, user: true },
  });
  let nPag = 0;
  for (let i = 0; i < respPJ.length; i++) {
    const r = respPJ[i];
    const valor = r.disciplina.valor ? Number(r.disciplina.valor) : 5000;
    const pago = i % 2 === 0;
    const lib = dia(-100 + i * 6);
    await prisma.pagamentoProjetista.create({
      data: {
        disciplinaId: r.disciplinaId,
        projetistaId: r.userId,
        valor,
        tipoProfissional: r.user.contratacao === "pj" ? "projetista_pj" : "freelancer",
        status: pago ? "pago" : "pendente",
        liberadoEm: lib,
        pagoEm: pago ? addDays(lib, 10) : null,
      },
    });
    nPag++;
  }

  const statusNF = ["aprovada", "enviada", "aprovada", "enviada"] as const;
  let nNF = 0;
  for (const u of [ana, bruno, elis]) {
    for (let m = 4; m >= 1; m--) {
      const base = subMonths(hoje, m);
      await prisma.notaFiscalPJ.create({
        data: {
          userId: u.id,
          numero: `NF-${base.getFullYear()}${String(base.getMonth() + 1).padStart(2, "0")}-${u.id.slice(0, 4)}`,
          valor: 4000 + (m % 3) * 1500,
          arquivoPath: `pj/${u.id}/nf-${base.getFullYear()}-${base.getMonth() + 1}.pdf`,
          arquivoNome: `NF ${String(base.getMonth() + 1).padStart(2, "0")}-${base.getFullYear()}.pdf`,
          status: statusNF[(m - 1) % statusNF.length],
          createdAt: dataDate(new Date(base.getFullYear(), base.getMonth(), 5)),
        },
      });
      nNF++;
    }
  }

  // ── Resumo ──────────────────────────────────────────────────
  console.log("\n✔ Dados de demonstração criados:");
  console.log(`  ponto: ${sessoes.length} sessões (6 meses) · ${nBanco} fechamentos de banco · ${nRateio} rateios de custo`);
  console.log(`  PJ: 2 pessoas jurídicas · ${nPag} pagamentos de projetistas · ${nNF} notas fiscais`);
  console.log(`  ${internos.length} usuários internos + 2 de portal (cliente)`);
  console.log(`  ${clientes.length} clientes, ${projetos.length} projetos, ${nLanc} lançamentos`);
  console.log(`  6 propostas, 8 leads, folha + EAP + recursos + tarefas + agenda + jurídico + licitações + suporte + snapshots + chat`);
  console.log(`\n  Login dos usuários demo: senha ${SENHA} (sem troca obrigatória)`);
  console.log(`  Ex.: helena@demo.senahub (supervisor), ana@demo.senahub (projetista), portal@alfa.com (cliente)`);
  console.log(`  Admin permanece: tadrio@senaprojetos.com.br`);

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
