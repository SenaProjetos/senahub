/**
 * Smoke do estudo de vento em cobertura isolada (NBR 6123:2023, 7.2; plano
 * docs/superpowers/plans/2026-12-23-vento-cobertura-isolada-fase2.md) contra o banco de dev. O vitest cobre o motor e as
 * regras puras; aqui vai o caminho com I/O de verdade:
 * - com o motor em validação, criar o estudo `vento_cobertura_isolada` com e sem `ferramentas:gerir` (o tipo fica invisível
 *   para quem não gere: criar, gravar, memória);
 * - a cobertura do memorial `vento1` (método 2, edificação fechada com cpi de obstrução) gravada e relida, e um caso dentro
 *   do campo das Tabelas 24/25 (método 1) gravado e relido;
 * - a memória montada pelo serviço, com os números do motor;
 * - a recusa com pendência (estudo em branco), sem a aprovação do RT nas leituras de tabela (método 2; o método 1 não tem
 *   leitura) e com confirmação caducada (escolhas e obstrução mudadas depois de confirmadas); as leituras são aprovadas
 *   antes da memória e do PDF;
 * - o PDF nos arquivos do projeto (pulado sem o Chrome; `--exigir-pdf` transforma o pulo em falha).
 *
 * Os serviços usam o cliente global do Prisma e o disco, então tudo é criado com um prefixo único e apagado no `finally`
 * (linhas e arquivos), que também confere que nada sobrou. O terreno (folhas do ANADEM) fica de fora: S1 plano.
 *
 * Uso: npm run smoke:vento-cobertura-isolada
 *      npm run smoke:vento-cobertura-isolada -- --exigir-pdf
 *
 * Antes de começar, apaga o que uma execução morta deixou: só linhas com o prefixo `SMKCOBISO_` de mais de uma hora.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";

import { prisma } from "../src/lib/prisma";
import type { SessionUser } from "../src/lib/session";
import { lerArquivo, resolverCaminho } from "../src/lib/storage";
import {
  MOTIVO_ALTERADO_POR_OUTRA_PESSOA,
  situacaoDoMotor,
  TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA,
} from "../src/modules/estudos/acesso";
import { memoriaDoEstudoVentoCobertura } from "../src/modules/estudos/memoria";
import { estudoDoProjeto, tiposLiberadosParaPessoa } from "../src/modules/estudos/queries";
import { criarEstudo, MOTIVO_NAO_LIBERADO, salvarEstudo } from "../src/modules/estudos/service";
import type { ConteudoCobertura } from "../src/modules/estudos/vento-cobertura-isolada/conteudo";
import {
  aprovarLeituras,
  calculoDoEstudo,
  confirmarItem,
  leiturasDoEstudo,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
} from "../src/modules/estudos/vento-cobertura-isolada/entrada-do-estudo";
import { salvarMemoriaVentoCoberturaNosArquivos } from "../src/modules/estudos/vento-cobertura-isolada/salvar-memoria";
import { CATEGORIA_MEMORIA } from "../src/modules/estudos/vento/salvar-memoria";
import { ITENS_CONFIRMAVEIS } from "../src/modules/ferramentas/calc/vento/confirmacoes";
import { calcularCoberturaIsolada } from "../src/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/calcular";
import { COBERTURA_DE_TESTE } from "../src/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/cobertura-de-teste";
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
const PREFIXO = "SMKCOBISO_";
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
/** A mensagem do erro, ou null quando a promessa cumpriu. */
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
    // Responsável de uma disciplina do projeto, sem `ferramentas:gerir`: com o motor em validação, nada da cobertura é dele.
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
        codigo: `VC${sequencial}`, ano: 1900, sequencial, nome: `${tag}_projeto`, clienteId: cliente.id,
        membros: { create: [{ userId: semGestao.id }] },
      },
      select: { id: true },
    });
    criados.projetos.push(projeto.id);
    await prisma.disciplina.create({
      data: { projetoId: projeto.id, disciplinaTextoLegado: "Estrutural", responsaveis: { create: [{ userId: semGestao.id }] } },
    });
    const TIPO = TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA;

    // ─── Motor em validação: criar com e sem ferramentas:gerir ───────────────────────────────────────────────────
    check("o motor da cobertura isolada está em validação (o registry não tem a ficha assinada)", situacaoDoMotor(TIPO) === "em_validacao");
    check("quem gere as ferramentas vê o tipo vento_cobertura_isolada", (await tiposLiberadosParaPessoa(user)).includes(TIPO));
    const tiposDele = await tiposLiberadosParaPessoa(pessoaSemGestao);
    check("sem ferramentas:gerir, o tipo vento_cobertura_isolada não aparece entre os liberados", !tiposDele.includes(TIPO), tiposDele);
    const criarDele = await erroDe(criarEstudo(pessoaSemGestao, { projetoId: projeto.id, nome: `${tag} dele`, tipo: TIPO }));
    check("sem ferramentas:gerir, criar um estudo de cobertura isolada é recusado (motor em validação)", criarDele === MOTIVO_NAO_LIBERADO, criarDele);
    check(
      "a recusa não criou estudo",
      (await prisma.estudoProjeto.count({ where: { projetoId: projeto.id } })) === 0,
    );

    // ─── Criar (com ferramentas:gerir) e gravar a cobertura do memorial vento1 ───────────────────────────────────
    const nome = `${tag} Cobertura`;
    const { id } = await criarEstudo(user, { projetoId: projeto.id, nome, tipo: TIPO });
    const lerDe = async (estudoId: string): Promise<{ doc: ConteudoCobertura; versao: number }> => {
      const e = await estudoDoProjeto(projeto.id, estudoId);
      if (e?.tipo !== TIPO || !e.conteudo) throw new Error("O estudo de vento em cobertura isolada não abriu do banco.");
      return { doc: e.conteudo, versao: e.versao };
    };
    const gravarEm = async (estudoId: string, nomeEstudo: string, doc: ConteudoCobertura) => {
      const { versao } = await lerDe(estudoId);
      await salvarEstudo(user, { id: estudoId, versao, nome: nomeEstudo, conteudo: doc });
      return (await lerDe(estudoId)).doc;
    };
    const ler = () => lerDe(id);
    const gravar = (doc: ConteudoCobertura) => gravarEm(id, nome, doc);

    const novo = await ler();
    check(
      "criar (com ferramentas:gerir): estudo em branco, versão 1, sem categoria, classe nem obstrução",
      novo.versao === 1 && novo.doc.geometria.a === null && novo.doc.categoria === null && novo.doc.classe === null && novo.doc.obstrucao === false,
    );
    check("criar: a memória de um estudo em branco é recusada (pendências)", await bloqueada(memoriaDoEstudoVentoCobertura(user, id)));
    const salvarVazio = await erroDe(salvarMemoriaVentoCoberturaNosArquivos(user, id));
    check("criar: salvar nos arquivos um estudo em branco é recusado com a frase das pendências", salvarVazio === MOTIVO_PENDENCIAS_NA_MEMORIA, salvarVazio);

    const E = COBERTURA_DE_TESTE;
    const em = new Date().toISOString();
    const preenchido: ConteudoCobertura = {
      ...novo.doc,
      local: { ...novo.doc.local, latitude: -8.05, longitude: -34.9, norteGraus: 0, deOndeVeio: "digitado" },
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
        inclinacao: { modo: E.inclinacao.modo, valor: E.inclinacao.valor },
        espacamentoPorticos: E.espacamentoPorticos,
        tercas: E.tercas,
        abas: { longitudinal: E.abas.longitudinal, transversal: E.abas.transversal },
      },
      obstrucao: E.obstrucao,
    };
    const confirmarTudo = (doc: ConteudoCobertura) => ITENS_CONFIRMAVEIS.reduce((d, item) => confirmarItem(d, item, tag, em), doc);
    const aConfirmar = (doc: ConteudoCobertura) =>
      calculoDoEstudo(doc).pendencias.filter((p) => p.codigo === "nao_confirmado").map((p) => p.alvo);
    check(
      "sem confirmar: V0, S1 das quatro direções, escolhas, obstrução e as leituras de tabela pedem confirmação (cpi não)",
      aConfirmar(preenchido).join() === "v0,s1_0,s1_90,s1_180,s1_270,escolhas,obstrucao,leituras_tabela",
      aConfirmar(preenchido),
    );
    check("sem confirmar: a memória é recusada", await bloqueada(memoriaDoEstudoVentoCobertura(user, id)));
    const confirmado = await gravar(confirmarTudo(preenchido));
    const pendentes = calculoDoEstudo(confirmado).pendencias.map((p) => `${p.codigo}:${p.alvo}`);
    check("vento1 confirmado, gravado e relido: só falta a aprovação das leituras", pendentes.join() === "nao_confirmado:leituras_tabela", pendentes);
    check(
      "sem a aprovação das leituras: a memória é recusada, com a frase das leituras",
      await bloqueada(memoriaDoEstudoVentoCobertura(user, id), PENDENCIA_LEITURAS),
    );
    const salvarSemAprovacao = await erroDe(salvarMemoriaVentoCoberturaNosArquivos(user, id));
    check("sem a aprovação das leituras: salvar nos arquivos é recusado", salvarSemAprovacao === MOTIVO_PENDENCIAS_NA_MEMORIA, salvarSemAprovacao);
    const leituras = leiturasDoEstudo(confirmado);
    check(
      "vento1 (método 2): as leituras da Tab. 7 do galpão (Ce, IJ, cpe médio), sem a Tab. 6 nem extensão: justificativa não exigida",
      leituras.map((l) => l.chave).join() === "tab7.ce,tab7.ij,tab7.cpe" && !exigeJustificativa(leituras),
      leituras.map((l) => `${l.chave}:${l.tipo}`),
    );
    const pronto = await gravar(aprovarLeituras(confirmado, admin.name, em, ""));
    const pendencias = calculoDoEstudo(pronto).pendencias.map((p) => `${p.codigo}:${p.alvo}`);
    check(
      "leituras aprovadas, gravadas e relidas: zero pendências, com o nome de quem aprovou",
      pendencias.length === 0 && pronto.confirmacoes.leituras_tabela?.por === admin.name,
      pendencias,
    );

    // ─── Método 2: o resultado do estudo é o do motor, com os números do memorial vento1 ─────────────────────────
    const calc = calculoDoEstudo(pronto);
    check("a entrada montada do estudo é a do memorial (COBERTURA_DE_TESTE)", JSON.stringify(calc.entrada) === JSON.stringify(E), calc.entrada);
    const r = calc.resultado;
    check("o resultado do estudo é o de calcularCoberturaIsolada na mesma entrada", !!r && JSON.stringify(r) === JSON.stringify(calcularCoberturaIsolada(E)));
    check("vento1: método 2 (h = 7,5 m < 0,5·ℓ2 = 15 m)", r?.metodo.tipo === "galpao" && r.metodo.motivo.includes("0,5·ℓ2 = 15 m"), r?.metodo);
    const q = r?.q?.[90].estrutura.q ?? NaN;
    check("vento1: q da estrutura no topo = 526 N/m² (memorial 0,526 kN/m²)", perto(q, 526.05, 0.05), q);
    const interno = r?.galpao?.porticos.find((p) => p.caso === "90|0.8")?.grupos.find((g) => g.porticos.length === 7);
    const kNm = (barra: string) => interno?.cargas.find((c) => c.barra === barra)?.trechos[0]?.kNm ?? NaN;
    check("vento1: 90° com cpi +0,8, água de barlavento −4,945 kN/m", perto(kNm("agua_1"), -4.945, 0.0005), kNm("agua_1"));
    check("vento1: 90° com cpi +0,8, água de sotavento −3,156 kN/m", perto(kNm("agua_2"), -3.156, 0.0005), kNm("agua_2"));
    const e0 = r?.galpao?.porticos.find((p) => p.caso === "0|-0.3")?.grupos.map((g) => g.cargas.find((c) => c.barra === "agua_1")?.trechos[0]?.kNm ?? NaN) ?? [];
    check("vento1: 0° com cpi −0,3, zona E/G −1,315 kN/m", e0.some((k) => perto(k, -1.315, 0.0005)), e0);
    const atrito0 = r?.atrito.find((a) => a.direcao === 0);
    const ft = (atrito0?.ft ?? NaN) / 1000;
    check("vento1: atrito 7.2.2 Ft = 315,63 kN", perto(ft, 315.63, 0.01), ft);
    const porPortico = atrito0?.porPortico.map((p) => p.ft / 1000) ?? [];
    check(
      "vento1: atrito pela largura de influência, 19,73 kN nas extremidades e 39,45 kN nos intermediários",
      porPortico.length === 9 && perto(porPortico[0]!, 19.73, 0.01) && perto(porPortico[8]!, 19.73, 0.01) && perto(porPortico[4]!, 39.45, 0.01),
      porPortico,
    );

    // ─── Memória pelo serviço ────────────────────────────────────────────────────────────────────────────────────
    const memoria = await memoriaDoEstudoVentoCobertura(user, id);
    const texto = JSON.stringify(memoria?.doc ?? null);
    check(
      "memória pelo serviço: sai, com o nome do estudo, a marca de validação e as seções",
      !!memoria && memoria.doc.titulo === nome && (memoria.doc.subtitulo ?? "").includes("EM VALIDAÇÃO") && memoria.doc.secoes.length > 5,
      memoria?.doc.secoes.map((s) => s.titulo),
    );
    check("memória: traz as cargas do memorial (−4,945 e −3,156 kN/m)", texto.includes("4,945") && texto.includes("3,156"));
    check("memória: diz o método e o motivo", texto.includes("0,5·ℓ2 = 15 m"));
    check("memória: traz a aprovação do RT nas leituras, com o nome", texto.includes(`Ciente e aprovado pelo responsável técnico: ${admin.name}`));
    const memoriaDele = await erroDe(memoriaDoEstudoVentoCobertura(pessoaSemGestao, id));
    check("sem ferramentas:gerir, a memória do estudo é recusada (motor em validação)", memoriaDele === MOTIVO_NAO_LIBERADO, memoriaDele);
    const salvarDele = await erroDe(salvarMemoriaVentoCoberturaNosArquivos(pessoaSemGestao, id));
    check("sem ferramentas:gerir, salvar a memória nos arquivos é recusado", salvarDele === MOTIVO_NAO_LIBERADO, salvarDele);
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
    check("S3 mudado: a memória é recusada", await bloqueada(memoriaDoEstudoVentoCobertura(user, id)));
    const salvarCaducado = await erroDe(salvarMemoriaVentoCoberturaNosArquivos(user, id));
    check("S3 mudado: salvar nos arquivos é recusado", salvarCaducado === MOTIVO_PENDENCIAS_NA_MEMORIA, salvarCaducado);

    const comObstrucao = await gravar({ ...pronto, obstrucao: true });
    check("obstrução marcada depois de confirmada: só a obstrução pede confirmação de novo", aConfirmar(comObstrucao).join() === "obstrucao", aConfirmar(comObstrucao));
    check(
      "obstrução marcada: o método é o 2, pelo motivo da obstrução",
      calculoDoEstudo(comObstrucao).resultado?.metodo.motivo.startsWith("pode haver obstrução") === true,
      calculoDoEstudo(comObstrucao).resultado?.metodo,
    );
    check("obstrução com a confirmação caducada: a memória é recusada", await bloqueada(memoriaDoEstudoVentoCobertura(user, id)));
    const salvarObstrucao = await erroDe(salvarMemoriaVentoCoberturaNosArquivos(user, id));
    check("obstrução com a confirmação caducada: salvar nos arquivos é recusado", salvarObstrucao === MOTIVO_PENDENCIAS_NA_MEMORIA, salvarObstrucao);
    check("as recusas não criaram documento", (await documentos()) === 0);

    // ─── Método 1: uma cobertura alta, dentro do campo da Tabela 25 ──────────────────────────────────────────────
    const nome1 = `${tag} Tabelas`;
    const { id: id1 } = await criarEstudo(user, { projetoId: projeto.id, nome: nome1, tipo: TIPO });
    const base1 = (await lerDe(id1)).doc;
    const alta: ConteudoCobertura = { ...preenchido, confirmacoes: base1.confirmacoes, geometria: { ...preenchido.geometria, h: 16 } };
    const pronto1 = await gravarEm(id1, nome1, confirmarTudo(alta));
    const calc1 = calculoDoEstudo(pronto1);
    check(
      "método 1 gravado e relido: zero pendências, sem leituras de tabela (as Tabelas 24/25 são fórmula) e sem aprovação a pedir",
      calc1.pendencias.length === 0 && leiturasDoEstudo(pronto1).length === 0,
      calc1.pendencias,
    );
    const r1 = calc1.resultado;
    check("método 1: h = 16 m ≥ 15 m, Tabela 25", r1?.metodo.tipo === "tabelas" && r1.metodo.motivo.includes("Tabela 25"), r1?.metodo);
    const c1 = r1?.tabelas?.casos.find((c) => c.id === "90|C1");
    const c2 = r1?.tabelas?.casos.find((c) => c.id === "90|C2");
    const cp = (c: typeof c1, agua: string) => c?.panos.find((p) => p.agua === agua)?.cp ?? NaN;
    check("método 1: carregamento 1, cpb 0,937 e cps −0,078 (memorial 0,94 / −0,08)", perto(cp(c1, "agua_1"), 0.937, 0.0005) && perto(cp(c1, "agua_2"), -0.078, 0.0005), [cp(c1, "agua_1"), cp(c1, "agua_2")]);
    check("método 1: carregamento 2, cpb −0,656 e cps −1,0 (memorial −0,66 / −1,0)", perto(cp(c2, "agua_1"), -0.656, 0.0005) && perto(cp(c2, "agua_2"), -1, 1e-9), [cp(c2, "agua_1"), cp(c2, "agua_2")]);
    const g1 = r1?.tabelas?.porticos.find((p) => p.caso === "90|C1")?.grupos.find((g) => g.porticos.length === 7);
    const ag1 = g1?.cargas.find((c) => c.barra === "agua_1")?.inicio ?? NaN;
    check("método 1: 90° carregamento 1, pórtico interno, água de barlavento +2,763 kN/m (↓)", perto(ag1, 2.763, 0.0005), ag1);
    check("método 1: atrito 7.2.2 também (Ft = 353,77 kN com q 589,6 N/m²)", perto((r1?.atrito[0]?.ft ?? NaN) / 1000, 353.77, 0.01), r1?.atrito[0]);
    const memoria1 = await memoriaDoEstudoVentoCobertura(user, id1);
    const texto1 = JSON.stringify(memoria1?.doc ?? null);
    check("método 1: a memória sai pelo serviço, com a Tabela 25 e a carga 2,763 kN/m", !!memoria1 && texto1.includes("Tabela 25") && texto1.includes("2,763"));

    // ─── PDF nos arquivos do projeto ─────────────────────────────────────────────────────────────────────────────
    const voltou = await gravar(pronto);
    check("valores de volta ao confirmado: zero pendências", calculoDoEstudo(voltou).pendencias.length === 0);
    const chrome = process.env.CHROME_PATH;
    if (!chrome || !existsSync(chrome)) {
      pular("memória nos arquivos do projeto", "sem o Chrome neste computador (CHROME_PATH)");
    } else {
      const s = await salvarMemoriaVentoCoberturaNosArquivos(user, id);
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
