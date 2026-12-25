/**
 * Smoke do estudo de vento em galpão (NBR 6123:2023, plano docs/superpowers/plans/2026-12-22-vento-galpao-fase1.md) contra
 * o banco de dev. O vitest cobre o motor e as regras puras; aqui vai o caminho com I/O de verdade:
 * - o estudo `vento_galpao` criado pelo serviço, o galpão do memorial vento0 gravado e relido;
 * - a memória montada pelo serviço, com os números do motor;
 * - a recusa com pendência (estudo em branco), sem a aprovação do RT nas leituras de tabela e com confirmação caducada
 *   (escolhas e cpi mudados depois de confirmados); as leituras são aprovadas antes da memória e do PDF;
 * - com o motor em validação, o tipo fica invisível para quem não tem `ferramentas:gerir` (criar, gravar, memória);
 * - o PDF nos arquivos do projeto (pulado sem o Chrome; `--exigir-pdf` transforma o pulo em falha).
 *
 * Os serviços usam o cliente global do Prisma e o disco, então tudo é criado com um prefixo único e apagado no `finally`
 * (linhas e arquivos), que também confere que nada sobrou. O terreno (folhas do ANADEM) fica de fora: S1 plano.
 *
 * Uso: npm run smoke:vento-galpao
 *      npm run smoke:vento-galpao -- --exigir-pdf
 *
 * Antes de começar, apaga o que uma execução morta deixou: só linhas com o prefixo `SMKGALPAO_` de mais de uma hora.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";

import { prisma } from "../src/lib/prisma";
import type { SessionUser } from "../src/lib/session";
import { lerArquivo, resolverCaminho } from "../src/lib/storage";
import { MOTIVO_ALTERADO_POR_OUTRA_PESSOA, situacaoDoMotor, TIPO_ESTUDO_VENTO_GALPAO } from "../src/modules/estudos/acesso";
import { memoriaDoEstudoVentoGalpao } from "../src/modules/estudos/memoria";
import { estudoDoProjeto, tiposLiberadosParaPessoa } from "../src/modules/estudos/queries";
import { criarEstudo, MOTIVO_NAO_LIBERADO, salvarEstudo } from "../src/modules/estudos/service";
import type { ConteudoGalpao } from "../src/modules/estudos/vento-galpao/conteudo";
import {
  aprovarLeituras,
  calculoDoEstudo,
  confirmarItem,
  leiturasDoEstudo,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
} from "../src/modules/estudos/vento-galpao/entrada-do-estudo";
import { salvarMemoriaVentoGalpaoNosArquivos } from "../src/modules/estudos/vento-galpao/salvar-memoria";
import { CATEGORIA_MEMORIA } from "../src/modules/estudos/vento/salvar-memoria";
import { ITENS_CONFIRMAVEIS } from "../src/modules/ferramentas/calc/vento/confirmacoes";
import { calcularGalpao } from "../src/modules/ferramentas/calc/vento/estruturas/galpao/calcular";
import { GALPAO_DE_TESTE } from "../src/modules/ferramentas/calc/vento/estruturas/galpao/galpao-de-teste";
import { exigeJustificativa, PENDENCIA_LEITURAS } from "../src/modules/ferramentas/calc/vento/estruturas/leituras";
import { MemoriaBloqueadaError } from "../src/modules/ferramentas/export-util";

function garantirAmbienteDev() {
  let nome = "";
  try {
    nome = new URL(process.env.DATABASE_URL ?? "").pathname.replace(/^\//, "");
  } catch {
    /* cai na recusa abaixo */
  }
  if (!/(_remake|_dev|_test|_vscode)$/i.test(nome) || process.env.NODE_ENV === "production") {
    throw new Error(`RECUSADO: o banco "${nome}" não parece de DEV. O smoke cria e apaga projeto de teste.`);
  }
}

let falhas = 0;
const pulados: string[] = [];
const EXIGIR_PDF = process.argv.includes("--exigir-pdf");
const PREFIXO = "SMKGALPAO_";
function check(nome: string, ok: boolean, detalhe?: unknown) {
  console.log(`${ok ? "[OK]" : "[FALHA]"} ${nome}${!ok && detalhe !== undefined ? ` — ${JSON.stringify(detalhe)}` : ""}`);
  if (!ok) falhas++;
}
function pular(nome: string, motivo: string) {
  if (EXIGIR_PDF) {
    check(`${nome} (pedido com --exigir-pdf)`, false, motivo);
    return;
  }
  pulados.push(nome);
  console.log(`[PULADO] ${nome} — ${motivo}`);
}
/** A mensagem do erro (e se era a `MemoriaBloqueadaError`), ou null quando a promessa cumpriu. */
async function erroDe(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}
/** A promessa lançou a `MemoriaBloqueadaError` com a frase das pendências (e, quando dado, também o trecho). */
async function bloqueada(p: Promise<unknown>, trecho?: string): Promise<boolean> {
  try {
    await p;
    return false;
  } catch (e) {
    return (
      e instanceof MemoriaBloqueadaError && e.message.startsWith(MOTIVO_PENDENCIAS_NA_MEMORIA) && (!trecho || e.message.includes(trecho))
    );
  }
}

const pastaDoCliente = (clienteId: string) => `documentos/${clienteId}`;
const perto = (a: number, b: number, tolerancia: number) => Math.abs(a - b) <= tolerancia;

async function main() {
  garantirAmbienteDev();
  await limparSobrasAntigas();
  const tag = `${PREFIXO}${Date.now()}`;
  const admin = await prisma.user.findFirst({
    where: { superUsuario: true, ativo: true, tipo: "interno" },
    select: { id: true, name: true, email: true },
  });
  if (!admin) throw new Error("Banco de dev sem superusuário interno ativo: rode `npm run db:seed`.");
  const user = { ...admin, tipo: "interno", superUsuario: true, ativo: true } as unknown as SessionUser;
  const criados = { usuarios: [] as string[], clientes: [] as string[], projetos: [] as string[] };

  try {
    // ─── Cadastro de teste ───────────────────────────────────────────────────────────────────────────────────────
    // Responsável de uma disciplina do projeto, sem `ferramentas:gerir`: com o motor em validação, nada do galpão é dele.
    const semGestao = await prisma.user.create({
      data: {
        name: `${tag}_sem_gestao`, email: `${tag.toLowerCase()}_sem_gestao@smoke.local`, tipo: "interno", contratacao: "pj", ativo: true,
        perfil: { connect: { chave: "projetista_pj" } },
      },
      select: { id: true, name: true, email: true },
    });
    criados.usuarios.push(semGestao.id);
    await prisma.permissaoUsuario.create({ data: { userId: semGestao.id, recurso: "ferramentas", acao: "usar", permitido: true, motivo: tag } });
    const pessoaSemGestao = { ...semGestao, tipo: "interno", superUsuario: false, ativo: true } as unknown as SessionUser;

    const cliente = await prisma.cliente.create({ data: { nome: `${tag}_cliente` }, select: { id: true } });
    criados.clientes.push(cliente.id);
    const sequencial = Number(String(Date.now()).slice(-6));
    const projeto = await prisma.projeto.create({
      data: {
        codigo: `VG${sequencial}`, ano: 1900, sequencial, nome: `${tag}_projeto`, clienteId: cliente.id,
        membros: { create: [{ userId: semGestao.id }] },
      },
      select: { id: true },
    });
    criados.projetos.push(projeto.id);
    await prisma.disciplina.create({
      data: { projetoId: projeto.id, disciplinaTextoLegado: "Estrutural", responsaveis: { create: [{ userId: semGestao.id }] } },
    });

    // ─── Motor em validação: o tipo fica invisível para quem não gere as ferramentas ─────────────────────────────
    const emValidacao = situacaoDoMotor(TIPO_ESTUDO_VENTO_GALPAO) === "em_validacao";
    check("o motor do galpão está em validação (o registry não tem a ficha assinada)", emValidacao);
    check("quem gere as ferramentas vê o tipo vento_galpao", (await tiposLiberadosParaPessoa(user)).includes(TIPO_ESTUDO_VENTO_GALPAO));
    const tiposDele = await tiposLiberadosParaPessoa(pessoaSemGestao);
    check("sem ferramentas:gerir, o tipo vento_galpao não aparece entre os liberados", !tiposDele.includes(TIPO_ESTUDO_VENTO_GALPAO), tiposDele);
    const criarDele = await erroDe(criarEstudo(pessoaSemGestao, { projetoId: projeto.id, nome: `${tag} dele`, tipo: TIPO_ESTUDO_VENTO_GALPAO }));
    check("sem ferramentas:gerir, criar um estudo de galpão é recusado (motor em validação)", criarDele === MOTIVO_NAO_LIBERADO, criarDele);

    // ─── Criar e gravar o galpão do memorial ─────────────────────────────────────────────────────────────────────
    const nome = `${tag} Galpão`;
    const { id } = await criarEstudo(user, { projetoId: projeto.id, nome, tipo: TIPO_ESTUDO_VENTO_GALPAO });
    const ler = async (): Promise<{ doc: ConteudoGalpao; versao: number }> => {
      const e = await estudoDoProjeto(projeto.id, id);
      if (e?.tipo !== TIPO_ESTUDO_VENTO_GALPAO || !e.conteudo) throw new Error("O estudo de vento em galpão não abriu do banco.");
      return { doc: e.conteudo, versao: e.versao };
    };
    const gravar = async (doc: ConteudoGalpao) => {
      const { versao } = await ler();
      await salvarEstudo(user, { id, versao, nome, conteudo: doc });
      return (await ler()).doc;
    };
    const novo = await ler();
    check("criar: estudo de galpão em branco, versão 1, sem categoria nem classe", novo.versao === 1 && novo.doc.geometria.a === null && novo.doc.categoria === null && novo.doc.classe === null);
    check("criar: a memória de um estudo em branco é recusada (pendências)", await bloqueada(memoriaDoEstudoVentoGalpao(user, id)));
    const salvarVazio = await erroDe(salvarMemoriaVentoGalpaoNosArquivos(user, id));
    check("criar: salvar nos arquivos um estudo em branco é recusado com a frase das pendências", salvarVazio === MOTIVO_PENDENCIAS_NA_MEMORIA, salvarVazio);

    const E = GALPAO_DE_TESTE;
    const em = new Date().toISOString();
    const preenchido: ConteudoGalpao = {
      ...novo.doc,
      local: { latitude: -8.05, longitude: -34.9, norteGraus: 0, deOndeVeio: "digitado" },
      v0: { sugerido: null, valor: E.v0 },
      categoria: E.categoria,
      classe: E.classe,
      grupoS3: E.grupoS3,
      reduzirS3Vedacao: E.reduzirS3Vedacao,
      geometria: {
        cobertura: E.cobertura,
        a: E.a,
        b: E.b,
        h: E.h,
        platibanda: E.platibanda,
        inclinacao: { modo: E.inclinacao.modo, valor: E.inclinacao.valor },
        espacamentoPorticos: E.espacamentoPorticos,
        tercasCobertura: E.tercasCobertura,
        tercasFechamento: E.tercasFechamento,
      },
      cpi: { tipo: "quatro_faces" },
      modoQ: E.modoQ,
      cortes: [],
      ct: E.ct,
      altaTurbulencia: E.altaTurbulencia,
    };
    const confirmarTudo = (doc: ConteudoGalpao) => ITENS_CONFIRMAVEIS.reduce((d, item) => confirmarItem(d, item, tag, em), doc);
    const aConfirmar = (doc: ConteudoGalpao) =>
      calculoDoEstudo(doc).pendencias.filter((p) => p.codigo === "nao_confirmado").map((p) => p.alvo);
    check(
      "sem confirmar: V0, S1 das quatro direções, escolhas, cpi e, por último, as leituras de tabela pedem confirmação",
      aConfirmar(preenchido).join() === "v0,s1_0,s1_90,s1_180,s1_270,escolhas,cpi,leituras_tabela",
      aConfirmar(preenchido),
    );
    check("sem confirmar: a memória é recusada", await bloqueada(memoriaDoEstudoVentoGalpao(user, id)));
    const confirmado = await gravar(confirmarTudo(preenchido));
    const pendentes = calculoDoEstudo(confirmado).pendencias.map((p) => `${p.codigo}:${p.alvo}`);
    check("tudo confirmado, gravado e relido: só falta a aprovação das leituras", pendentes.join() === "nao_confirmado:leituras_tabela", pendentes);
    check(
      "sem a aprovação das leituras: a memória é recusada, com a frase das leituras",
      await bloqueada(memoriaDoEstudoVentoGalpao(user, id), PENDENCIA_LEITURAS),
    );
    const salvarSemAprovacao = await erroDe(salvarMemoriaVentoGalpaoNosArquivos(user, id));
    check("sem a aprovação das leituras: salvar nos arquivos é recusado", salvarSemAprovacao === MOTIVO_PENDENCIAS_NA_MEMORIA, salvarSemAprovacao);
    const leituras = leiturasDoEstudo(confirmado);
    check(
      "vento0: leituras da Tab. 6 (A3/B3) e da Tab. 7 (Ce, IJ, cpe médio), sem extrapolação: a justificativa não é exigida",
      leituras.map((l) => l.chave).join() === "tab6.a3b3,tab7.ce,tab7.ij,tab7.cpe" && !exigeJustificativa(leituras),
      leituras.map((l) => `${l.chave}:${l.tipo}`),
    );
    const pronto = await gravar(aprovarLeituras(confirmado, admin.name, em, ""));
    const pendencias = calculoDoEstudo(pronto).pendencias.map((p) => `${p.codigo}:${p.alvo}`);
    check(
      "leituras aprovadas, gravadas e relidas: zero pendências, com o nome de quem aprovou",
      pendencias.length === 0 && pronto.confirmacoes.leituras_tabela?.por === admin.name,
      pendencias,
    );

    // ─── O resultado do estudo é o do motor, com os números do memorial vento0 ───────────────────────────────────
    const calc = calculoDoEstudo(pronto);
    check("a entrada montada do estudo é a do memorial (GALPAO_DE_TESTE)", JSON.stringify(calc.entrada) === JSON.stringify(E), calc.entrada);
    const r = calc.resultado;
    const direto = calcularGalpao(E);
    check("o resultado do estudo é o de calcularGalpao na mesma entrada", !!r && JSON.stringify(r) === JSON.stringify(direto));
    const grupo = (caso: string) => r?.porticos.find((p) => p.caso === caso)?.grupos[1];
    const barra = (caso: string, nomeBarra: string) => grupo(caso)?.cargas.find((c) => c.barra === nomeBarra)?.trechos[0]?.kNm ?? NaN;
    const q = r?.casos[0]?.zonas[0]?.q ?? NaN;
    check("q da estrutura = 510,2 N/m² (memorial: 510,3)", perto(q, 510.2, 0.05), q);
    check("0° com cpi −0,3, pórtico em x = 5 m: −1,276 kN/m", perto(barra("0|-0.3", "coluna_y0"), -1.276, 0.0005), barra("0|-0.3", "coluna_y0"));
    check("0° com cpi 0, mesmo pórtico: −2,041 kN/m", perto(barra("0|0", "agua_1"), -2.041, 0.0005), barra("0|0", "agua_1"));
    check("90° com cpi 0: água de barlavento (EF) −2,755 kN/m", perto(barra("90|0", "agua_1"), -2.755, 0.0005), barra("90|0", "agua_1"));
    check("90° com cpi 0: coluna de barlavento (A) +1,786 kN/m", perto(barra("90|0", "coluna_y0"), 1.786, 0.0005), barra("90|0", "coluna_y0"));
    const atrito0 = r?.atrito.find((a) => a.direcao === 0)?.total ?? NaN;
    check("atrito a 0° = 6,857 kN", perto(atrito0, 6.857, 0.0005), atrito0);

    // ─── Memória pelo serviço ────────────────────────────────────────────────────────────────────────────────────
    const memoria = await memoriaDoEstudoVentoGalpao(user, id);
    const texto = JSON.stringify(memoria?.doc ?? null);
    check(
      "memória pelo serviço: sai, com o nome do estudo, a marca de validação e as seções do galpão",
      !!memoria && memoria.doc.titulo === nome && (memoria.doc.subtitulo ?? "").includes("EM VALIDAÇÃO") && memoria.doc.secoes.length > 5,
      memoria?.doc.secoes.map((s) => s.titulo),
    );
    check("memória: traz as cargas do memorial (−1,276 e −2,755 kN/m)", texto.includes("1,276") && texto.includes("2,755"));
    check("memória: traz a aprovação do RT nas leituras, com o nome", texto.includes(`Ciente e aprovado pelo responsável técnico: ${admin.name}`));
    const memoriaDele = await erroDe(memoriaDoEstudoVentoGalpao(pessoaSemGestao, id));
    check("sem ferramentas:gerir, a memória do estudo é recusada (motor em validação)", memoriaDele === MOTIVO_NAO_LIBERADO, memoriaDele);
    const { versao } = await ler();
    const gravarDele = await erroDe(salvarEstudo(pessoaSemGestao, { id, versao, nome: "perdido", conteudo: pronto }));
    check("sem ferramentas:gerir, gravar o estudo é recusado, mesmo sendo responsável de disciplina", gravarDele === MOTIVO_NAO_LIBERADO, gravarDele);
    const velha = await erroDe(salvarEstudo(user, { id, versao: versao - 1, nome: "perdido", conteudo: pronto }));
    check("versão velha: recusada com a explicação", velha === MOTIVO_ALTERADO_POR_OUTRA_PESSOA, velha);
    check("as recusas não gravaram nada", (await ler()).versao === versao);

    // ─── Confirmação caducada ────────────────────────────────────────────────────────────────────────────────────
    const documentos = () => prisma.documento.count({ where: { projetoId: projeto.id } });
    const outroS3 = await gravar({ ...pronto, grupoS3: "2" });
    check("S3 mudado depois de confirmado: só as escolhas pedem confirmação de novo", aConfirmar(outroS3).join() === "escolhas", aConfirmar(outroS3));
    check("S3 mudado: a memória é recusada", await bloqueada(memoriaDoEstudoVentoGalpao(user, id)));
    const salvarCaducado = await erroDe(salvarMemoriaVentoGalpaoNosArquivos(user, id));
    check("S3 mudado: salvar nos arquivos é recusado", salvarCaducado === MOTIVO_PENDENCIAS_NA_MEMORIA, salvarCaducado);

    const outroCpi = await gravar({ ...pronto, cpi: { tipo: "estanque" } });
    check("cpi mudado depois de confirmado: só o cpi pede confirmação de novo", aConfirmar(outroCpi).join() === "cpi", aConfirmar(outroCpi));
    check("cpi mudado: a memória é recusada", await bloqueada(memoriaDoEstudoVentoGalpao(user, id)));
    check("as recusas não criaram documento", (await documentos()) === 0);

    // ─── PDF nos arquivos do projeto ─────────────────────────────────────────────────────────────────────────────
    const voltou = await gravar(pronto);
    check("valores de volta ao confirmado: zero pendências", calculoDoEstudo(voltou).pendencias.length === 0);
    const chrome = process.env.CHROME_PATH;
    if (!chrome || !existsSync(chrome)) {
      pular("memória nos arquivos do projeto", "sem o Chrome neste computador (CHROME_PATH)");
    } else {
      const s = await salvarMemoriaVentoGalpaoNosArquivos(user, id);
      const doc = await prisma.documento.findUnique({ where: { id: s.documentoId }, include: { versoes: true } });
      check(
        "memória: um Documento do projeto, origem interna, categoria Memórias de cálculo",
        doc?.projetoId === projeto.id && doc.clienteId === cliente.id && doc.origem === "interno" && doc.categoria === CATEGORIA_MEMORIA && (await documentos()) === 1,
        doc,
      );
      const v = doc?.versoes[0];
      const pdf = v ? await lerArquivo(v.caminho) : Buffer.alloc(0);
      const hash = createHash("sha256").update(pdf).digest("hex");
      check(
        "memória: versão 1 com o PDF no disco, do tamanho e com o hash gravados",
        doc?.versoes.length === 1 && v?.numero === 1 && pdf.subarray(0, 5).toString() === "%PDF-" && pdf.length === v.tamanho && hash === v.hashSha256,
        v,
      );
    }
  } finally {
    await limpar(tag, criados);
  }

  if (falhas > 0) console.log(`\n${falhas} FALHA(S)`);
  else if (pulados.length > 0) {
    console.log(
      `\nINCOMPLETO — ${pulados.length} caso(s) NÃO rodado(s): ${pulados.join("; ")}. O resto passou. ` +
        "Para exigir o caso do PDF, rode com --exigir-pdf num computador com o Chrome (CHROME_PATH).",
    );
  } else console.log("\nTUDO CERTO");
  process.exitCode = falhas === 0 ? 0 : 1;
}

type Criados = { usuarios: string[]; clientes: string[]; projetos: string[] };

/** Sobras de execuções mortas: as linhas com o prefixo do smoke e carimbo de mais de uma hora. */
async function limparSobrasAntigas() {
  const limite = Date.now() - 60 * 60 * 1000;
  const comPrefixo = { startsWith: PREFIXO };
  const nomes = [
    ...(await prisma.user.findMany({ where: { name: comPrefixo }, select: { name: true } })).map((x) => x.name),
    ...(await prisma.cliente.findMany({ where: { nome: comPrefixo }, select: { nome: true } })).map((x) => x.nome),
    ...(await prisma.projeto.findMany({ where: { nome: comPrefixo }, select: { nome: true } })).map((x) => x.nome),
  ];
  const tags = [...new Set(nomes.map((n) => new RegExp(`^${PREFIXO}(\\d+)`).exec(n ?? "")?.[0]).filter((t): t is string => !!t))]
    .filter((t) => Number(t.slice(PREFIXO.length)) < limite);
  for (const antiga of tags) {
    const doTag = { startsWith: antiga };
    const criados: Criados = {
      usuarios: (await prisma.user.findMany({ where: { name: doTag }, select: { id: true } })).map((x) => x.id),
      clientes: (await prisma.cliente.findMany({ where: { nome: doTag }, select: { id: true } })).map((x) => x.id),
      projetos: (await prisma.projeto.findMany({ where: { nome: doTag }, select: { id: true } })).map((x) => x.id),
    };
    console.log(`Sobras da execução ${antiga}: apagando.`);
    await limpar(antiga, criados, `sobras de ${antiga} apagadas`);
  }
}

/** Apaga as linhas e os arquivos do smoke e confere que nada sobrou. Um passo que falha não impede os outros. */
async function limpar(tag: string, criados: Criados, rotulo = "limpeza: nenhuma linha e nenhum arquivo do smoke ficou") {
  const passo = async (nome: string, fn: () => Promise<unknown>) => {
    const erro = await erroDe(fn());
    if (erro) console.error(`limpeza (${nome}): ${erro}`);
  };
  const pastas = criados.clientes.map(pastaDoCliente);
  await passo("documentos", () => prisma.documento.deleteMany({ where: { projetoId: { in: criados.projetos } } }));
  // O projeto leva em cascata os estudos e as disciplinas.
  await passo("projetos", () => prisma.projeto.deleteMany({ where: { id: { in: criados.projetos } } }));
  await passo("clientes", () => prisma.cliente.deleteMany({ where: { id: { in: criados.clientes } } }));
  await passo("usuários", () => prisma.user.deleteMany({ where: { id: { in: criados.usuarios } } }));
  for (const p of pastas) await passo(`pasta ${p}`, () => fs.rm(resolverCaminho(p), { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }));

  const projetoId = { in: criados.projetos };
  const noCliente = pastas.map((p) => ({ caminho: { startsWith: `${p}/` } }));
  const sobras = {
    usuarios: await prisma.user.count({ where: { name: { startsWith: tag } } }),
    permissoes: await prisma.permissaoUsuario.count({ where: { motivo: tag } }),
    clientes: await prisma.cliente.count({ where: { nome: { startsWith: tag } } }),
    projetos: await prisma.projeto.count({ where: { nome: { startsWith: tag } } }),
    disciplinas: await prisma.disciplina.count({ where: { projetoId } }),
    estudos: await prisma.estudoProjeto.count({ where: { nome: { startsWith: tag } } }),
    documentos: await prisma.documento.count({ where: { OR: [{ projetoId }, { nome: { contains: tag } }] } }),
    versoes: noCliente.length ? await prisma.documentoVersao.count({ where: { OR: noCliente } }) : 0,
    pastas: pastas.filter((p) => existsSync(resolverCaminho(p))).length,
  };
  check(rotulo, Object.values(sobras).every((n) => n === 0), sobras);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
