/**
 * Smoke do estudo de vento em cobertura em arco (NBR 6123:2023, 6.2.3; aberto pela extensão de 7.2; spec
 * docs/superpowers/specs/2026-12-24-vento-arco-design.md §6) contra o banco de dev. O vitest cobre o motor e as regras puras;
 * aqui vai o caminho com I/O de verdade:
 * - com o motor em validação, o tipo `vento_arco` fica invisível para quem não tem `ferramentas:gerir` (criar, gravar, memória);
 * - o arco fechado do memorial `vento2` gravado e relido, com os números do motor e a memória pelo serviço;
 * - a recusa com a aprovação das leituras de tabela pendente (memória e salvar nos arquivos);
 * - a aprovação que caduca quando a geometria muda;
 * - a recusa da aprovação sem justificativa quando há extrapolação (na regra e no servidor, com uma aprovação forjada);
 * - um arco aberto (cpi +0,8 e −0,3, caso para baixo pela Tab. 25 equivalente), e o caso para baixo `informado` gravado e
 *   relido, com a aprovação que caduca quando um coeficiente muda;
 * - o PDF nos arquivos do projeto (pulado sem o Chrome; `--exigir-pdf` transforma o pulo em falha).
 *
 * Os serviços usam o cliente global do Prisma e o disco, então tudo é criado com um prefixo único e apagado no `finally`
 * (linhas e arquivos), que também confere que nada sobrou. O terreno (folhas do ANADEM) fica de fora: S1 plano.
 *
 * Uso: npm run smoke:vento-arco
 *      npm run smoke:vento-arco -- --exigir-pdf
 *
 * Antes de começar, apaga o que uma execução morta deixou: só linhas com o prefixo `SMKARCO_` de mais de uma hora.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";

import { prisma } from "../src/lib/prisma";
import type { SessionUser } from "../src/lib/session";
import { lerArquivo, resolverCaminho } from "../src/lib/storage";
import { MOTIVO_ALTERADO_POR_OUTRA_PESSOA, situacaoDoMotor, TIPO_ESTUDO_VENTO_ARCO } from "../src/modules/estudos/acesso";
import { memoriaDoEstudoVentoArco } from "../src/modules/estudos/memoria";
import { estudoDoProjeto, tiposLiberadosParaPessoa } from "../src/modules/estudos/queries";
import { criarEstudo, MOTIVO_NAO_LIBERADO, salvarEstudo } from "../src/modules/estudos/service";
import type { ConteudoArco } from "../src/modules/estudos/vento-arco/conteudo";
import {
  aprovarLeituras,
  calculoDoEstudo,
  confirmarItem,
  leiturasDoEstudo,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
} from "../src/modules/estudos/vento-arco/entrada-do-estudo";
import { salvarMemoriaVentoArcoNosArquivos } from "../src/modules/estudos/vento-arco/salvar-memoria";
import { CATEGORIA_MEMORIA } from "../src/modules/estudos/vento/salvar-memoria";
import { ITENS_CONFIRMAVEIS } from "../src/modules/ferramentas/calc/vento/confirmacoes";
import { ARCO_DE_TESTE } from "../src/modules/ferramentas/calc/vento/estruturas/arco/arco-de-teste";
import { calcularArco, type ResultadoArco } from "../src/modules/ferramentas/calc/vento/estruturas/arco/calcular";
import { TEXTO_EXTENSAO_ABERTO } from "../src/modules/ferramentas/calc/vento/estruturas/arco/casos";
import {
  assinaturaDasLeituras,
  exigeJustificativa,
  motivoParaAprovarLeituras,
  PENDENCIA_LEITURAS,
  situacaoDasLeituras,
} from "../src/modules/ferramentas/calc/vento/estruturas/leituras";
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
const PREFIXO = "SMKARCO_";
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
/** A mensagem do erro de uma função síncrona, ou null quando ela não lançou. */
function erroSincrono(fn: () => unknown): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}
/** A promessa lançou a `MemoriaBloqueadaError` com a frase das pendências (e, quando dada, também o trecho). */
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

/** O c de cada uma das seis partes de um caso de 90° (um pano por parte). */
const cDasPartes = (r: ResultadoArco | null, caso: string) =>
  r?.casos.find((c) => c.id === caso)?.panos.map((p) => Math.round(p.c * 100) / 100) ?? [];
/** A carga normal w (kN/m) de uma corda no pórtico interno (largura de 5 m) de um caso. */
const wInterno = (r: ResultadoArco | null, caso: string, parte: number) =>
  r?.porticos
    .find((p) => p.caso === caso)
    ?.grupos.find((g) => perto(g.largura, 5, 1e-9))
    ?.cargas.find((c) => c.parte === parte)?.w ?? NaN;

const JUSTIFICATIVA =
  "Arco aberto de quadra: extensão de 7.2 aceita no parecer de 2026-12-24 (D1) e caso para baixo pelo critério do RT.";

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
    // Responsável de uma disciplina do projeto, sem `ferramentas:gerir`: com o motor em validação, nada do arco é dele.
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
        codigo: `VA${sequencial}`, ano: 1900, sequencial, nome: `${tag}_projeto`, clienteId: cliente.id,
        membros: { create: [{ userId: semGestao.id }] },
      },
      select: { id: true },
    });
    criados.projetos.push(projeto.id);
    await prisma.disciplina.create({
      data: { projetoId: projeto.id, disciplinaTextoLegado: "Estrutural", responsaveis: { create: [{ userId: semGestao.id }] } },
    });
    const TIPO = TIPO_ESTUDO_VENTO_ARCO;

    // ─── Motor em validação: criar com e sem ferramentas:gerir ───────────────────────────────────────────────────
    check("o motor do arco está em validação (o registry não tem a ficha assinada)", situacaoDoMotor(TIPO) === "em_validacao");
    check("quem gere as ferramentas vê o tipo vento_arco", (await tiposLiberadosParaPessoa(user)).includes(TIPO));
    const tiposDele = await tiposLiberadosParaPessoa(pessoaSemGestao);
    check("sem ferramentas:gerir, o tipo vento_arco não aparece entre os liberados", !tiposDele.includes(TIPO), tiposDele);
    const criarDele = await erroDe(criarEstudo(pessoaSemGestao, { projetoId: projeto.id, nome: `${tag} dele`, tipo: TIPO }));
    check("sem ferramentas:gerir, criar um estudo de arco é recusado (motor em validação)", criarDele === MOTIVO_NAO_LIBERADO, criarDele);
    check("a recusa não criou estudo", (await prisma.estudoProjeto.count({ where: { projetoId: projeto.id } })) === 0);

    // ─── Ajudantes de leitura e gravação ─────────────────────────────────────────────────────────────────────────
    const lerDe = async (estudoId: string): Promise<{ doc: ConteudoArco; versao: number }> => {
      const e = await estudoDoProjeto(projeto.id, estudoId);
      if (e?.tipo !== TIPO || !e.conteudo) throw new Error("O estudo de vento em cobertura em arco não abriu do banco.");
      return { doc: e.conteudo, versao: e.versao };
    };
    const gravarEm = async (estudoId: string, nomeEstudo: string, doc: ConteudoArco) => {
      const { versao } = await lerDe(estudoId);
      await salvarEstudo(user, { id: estudoId, versao, nome: nomeEstudo, conteudo: doc });
      return (await lerDe(estudoId)).doc;
    };
    const em = new Date().toISOString();
    const confirmarTudo = (doc: ConteudoArco) => ITENS_CONFIRMAVEIS.reduce((d, item) => confirmarItem(d, item, tag, em), doc);
    const aConfirmar = (doc: ConteudoArco) =>
      calculoDoEstudo(doc).pendencias.filter((p) => p.codigo === "nao_confirmado").map((p) => p.alvo);
    const documentos = () => prisma.documento.count({ where: { projetoId: projeto.id } });

    // ─── Fechado: o arco do memorial vento2 ──────────────────────────────────────────────────────────────────────
    const nome = `${tag} Arco fechado`;
    const { id } = await criarEstudo(user, { projetoId: projeto.id, nome, tipo: TIPO });
    const ler = () => lerDe(id);
    const gravar = (doc: ConteudoArco) => gravarEm(id, nome, doc);

    const novo = await ler();
    check(
      "criar (com ferramentas:gerir): estudo em branco, versão 1, fechado, Tab. 25 no caso para baixo, sem categoria nem classe",
      novo.versao === 1 &&
        novo.doc.condicao === "fechado" &&
        novo.doc.casoParaBaixo.tipo === "tab25" &&
        novo.doc.geometria.a === null &&
        novo.doc.categoria === null &&
        novo.doc.classe === null,
    );
    check("criar: a memória de um estudo em branco é recusada (pendências)", await bloqueada(memoriaDoEstudoVentoArco(user, id)));
    const salvarVazio = await erroDe(salvarMemoriaVentoArcoNosArquivos(user, id));
    check("criar: salvar nos arquivos um estudo em branco é recusado com a frase das pendências", salvarVazio === MOTIVO_PENDENCIAS_NA_MEMORIA, salvarVazio);

    const E = ARCO_DE_TESTE;
    const preenchido: ConteudoArco = {
      ...novo.doc,
      local: { ...novo.doc.local, latitude: -8.05, longitude: -34.9, norteGraus: 0, deOndeVeio: "digitado" },
      v0: { sugerido: null, valor: E.v0 },
      categoria: E.categoria,
      classe: E.classe,
      grupoS3: E.grupoS3,
      reduzirS3Vedacao: E.reduzirS3Vedacao,
      condicao: "fechado",
      geometria: {
        a: E.a,
        b: E.b,
        h: E.h,
        f: E.f,
        espacamentoPorticos: E.espacamentoPorticos,
        tercasCobertura: E.tercasCobertura,
        tercasFechamento: E.tercasFechamento,
        abas: { longitudinal: 0, transversal: 0 },
      },
      cpi: { tipo: "quatro_faces" },
      ct: E.ct,
    };
    check(
      "sem confirmar: V0, S1 das quatro direções, escolhas, cpi e, por último, as leituras de tabela pedem confirmação",
      aConfirmar(preenchido).join() === "v0,s1_0,s1_90,s1_180,s1_270,escolhas,cpi,leituras_tabela",
      aConfirmar(preenchido),
    );
    const confirmado = await gravar(confirmarTudo(preenchido));
    const pendentes = calculoDoEstudo(confirmado).pendencias.map((p) => `${p.codigo}:${p.alvo}`);
    check(
      "vento2 confirmado, gravado e relido: só falta a aprovação das leituras",
      pendentes.join() === "nao_confirmado:leituras_tabela",
      pendentes,
    );
    check(
      "a pendência das leituras tem a frase da aprovação do RT",
      calculoDoEstudo(confirmado).pendencias.some((p) => p.alvo === "leituras_tabela" && p.mensagem === PENDENCIA_LEITURAS),
    );
    check(
      "aprovação pendente: a memória é recusada, com a frase das leituras",
      await bloqueada(memoriaDoEstudoVentoArco(user, id), PENDENCIA_LEITURAS),
    );
    const salvarSemAprovacao = await erroDe(salvarMemoriaVentoArcoNosArquivos(user, id));
    check("aprovação pendente: salvar nos arquivos é recusado", salvarSemAprovacao === MOTIVO_PENDENCIAS_NA_MEMORIA, salvarSemAprovacao);

    const leituras = leiturasDoEstudo(confirmado);
    check(
      "vento2: leituras da Tab. 15 (partes 1 e 2) e da Tab. 6 (A3/B3), todas interpolação, sem justificativa exigida",
      leituras.map((l) => `${l.chave}:${l.tipo}`).join() === "tab15.p1:interpolacao,tab15.p2:interpolacao,tab6.a3b3:interpolacao" &&
        !exigeJustificativa(leituras),
      leituras.map((l) => `${l.chave}:${l.tipo}`),
    );
    check(
      "vento2: parte 1 lida entre h/b 1/8 e 1/4 na linha f/b = 1/10, −1,12",
      leituras[0]?.base === "h/b 1/8 e 1/4; f/b = 1/10" && leituras[0]?.resultado === "−1,12",
      leituras[0],
    );
    const pronto = await gravar(aprovarLeituras(confirmado, admin.name, em, ""));
    check(
      "leituras aprovadas, gravadas e relidas: zero pendências, com o nome de quem aprovou",
      calculoDoEstudo(pronto).pendencias.length === 0 && pronto.confirmacoes.leituras_tabela?.por === admin.name,
      calculoDoEstudo(pronto).pendencias,
    );

    // ─── O resultado do estudo é o do motor, com os números do memorial vento2 ───────────────────────────────────
    const calc = calculoDoEstudo(pronto);
    check("a entrada montada do estudo é a do memorial (ARCO_DE_TESTE)", JSON.stringify(calc.entrada) === JSON.stringify(E), calc.entrada);
    const r = calc.resultado;
    check("o resultado do estudo é o de calcularArco na mesma entrada", !!r && JSON.stringify(r) === JSON.stringify(calcularArco(E)));
    check("vento2: R = 39 m, f/b = 0,1, h/b = 0,2", perto(r?.geometria.R ?? NaN, 39, 1e-9) && perto(r?.geometria.fb ?? NaN, 0.1, 1e-12), r?.geometria.R);
    const q = r?.q?.[90].estrutura.q ?? NaN;
    check("vento2: q da estrutura no topo (z = 9 m) = 519,9 N/m² (memorial 0,52 kN/m²)", perto(q, 519.9, 0.05), q);
    check(
      "vento2: 90° com cpi 0, Tab. 15 = −1,12 −0,46 −0,40 −0,40 −0,40 −0,30",
      cDasPartes(r, "90|0").join() === "-1.12,-0.46,-0.4,-0.4,-0.4,-0.3",
      cDasPartes(r, "90|0"),
    );
    check("vento2: pórtico interno, parte 1, cpi 0 = −2,911 kN/m (memorial −2,912)", perto(wInterno(r, "90|0", 1), -2.911, 0.0005), wInterno(r, "90|0", 1));
    check("vento2: pórtico interno, parte 1, cpi −0,3 = −2,132 kN/m", perto(wInterno(r, "90|-0.3", 1), -2.132, 0.0005), wInterno(r, "90|-0.3", 1));
    const a1a2 = r?.casos.find((c) => c.id === "0|0")?.panos.find((p) => p.parte === 1 && p.x0 === 0);
    check("vento2: 0° com cpi 0, faixa A1+A2 = −0,8 · −0,416 kN/m²", perto(a1a2?.c ?? NaN, -0.8, 1e-9) && perto((a1a2?.pressao ?? NaN) / 1000, -0.416, 0.0005), a1a2);
    check("vento2: 0° com cpi 0, pórtico em x = 5 m = −2,080 kN/m", perto(wInterno(r, "0|0", 1), -2.08, 0.0005), wInterno(r, "0|0", 1));
    const terca = r?.tercas[0]?.cima ?? NaN;
    check("vento2: terça do arranque (parte 1) ↑ −1,517 kN/m, com o q classe A (memorial −1,456 com o q da estrutura)", perto(terca, -1.517, 0.0005), terca);

    // ─── Memória pelo serviço ────────────────────────────────────────────────────────────────────────────────────
    const memoria = await memoriaDoEstudoVentoArco(user, id);
    const texto = JSON.stringify(memoria?.doc ?? null);
    check(
      "memória pelo serviço: sai, com o nome do estudo, a marca de validação e as seções",
      !!memoria && memoria.doc.titulo === nome && (memoria.doc.subtitulo ?? "").includes("EM VALIDAÇÃO") && memoria.doc.secoes.length > 5,
      memoria?.doc.secoes.map((s) => s.titulo),
    );
    check("memória: traz a carga do memorial (−2,911 kN/m) e a leitura −1,12", texto.includes("2,911") && texto.includes("1,12"));
    check(
      "memória: traz a aprovação do RT com o nome de quem aprovou",
      texto.includes(`Ciente e aprovado pelo responsável técnico: ${admin.name}`),
    );
    const memoriaDele = await erroDe(memoriaDoEstudoVentoArco(pessoaSemGestao, id));
    check("sem ferramentas:gerir, a memória do estudo é recusada (motor em validação)", memoriaDele === MOTIVO_NAO_LIBERADO, memoriaDele);
    const salvarDele = await erroDe(salvarMemoriaVentoArcoNosArquivos(pessoaSemGestao, id));
    check("sem ferramentas:gerir, salvar a memória nos arquivos é recusado", salvarDele === MOTIVO_NAO_LIBERADO, salvarDele);
    const { versao } = await ler();
    const gravarDele = await erroDe(salvarEstudo(pessoaSemGestao, { id, versao, nome: "perdido", conteudo: pronto }));
    check("sem ferramentas:gerir, gravar o estudo é recusado, mesmo sendo responsável de disciplina", gravarDele === MOTIVO_NAO_LIBERADO, gravarDele);
    const velha = await erroDe(salvarEstudo(user, { id, versao: versao - 1, nome: "perdido", conteudo: pronto }));
    check("versão velha: recusada com a explicação", velha === MOTIVO_ALTERADO_POR_OUTRA_PESSOA, velha);
    check("as recusas não gravaram nada", (await ler()).versao === versao);

    // ─── A aprovação caduca quando a geometria muda ──────────────────────────────────────────────────────────────
    const outraAltura = await gravar({ ...pronto, geometria: { ...pronto.geometria, h: 7 } });
    check(
      "h mudado depois da aprovação: só as leituras pedem aprovação de novo (a lista mudou)",
      aConfirmar(outraAltura).join() === "leituras_tabela" &&
        situacaoDasLeituras(leiturasDoEstudo(outraAltura), outraAltura.confirmacoes.leituras_tabela) === "mudou",
      aConfirmar(outraAltura),
    );
    check("h mudado: a memória é recusada", await bloqueada(memoriaDoEstudoVentoArco(user, id), PENDENCIA_LEITURAS));
    const salvarCaducado = await erroDe(salvarMemoriaVentoArcoNosArquivos(user, id));
    check("h mudado: salvar nos arquivos é recusado", salvarCaducado === MOTIVO_PENDENCIAS_NA_MEMORIA, salvarCaducado);
    check("as recusas não criaram documento", (await documentos()) === 0);

    // ─── Extrapolação: a aprovação sem justificativa é recusada ──────────────────────────────────────────────────
    const nomeEx = `${tag} Arco abatido`;
    const { id: idEx } = await criarEstudo(user, { projetoId: projeto.id, nome: nomeEx, tipo: TIPO });
    const baseEx = (await lerDe(idEx)).doc;
    // f/b = 0,05 < 1/10: fora da Tab. 15, vale a linha extrema (f/b = 1/10).
    const abatido = confirmarTudo({ ...preenchido, confirmacoes: baseEx.confirmacoes, geometria: { ...preenchido.geometria, f: 1.5 } });
    const leiturasEx = leiturasDoEstudo(abatido);
    check(
      "f/b = 0,05: as seis partes da Tab. 15 são extrapolação, e a aprovação exige justificativa",
      leiturasEx.filter((l) => l.chave.startsWith("tab15.") && l.tipo === "extrapolacao").length === 6 && exigeJustificativa(leiturasEx),
      leiturasEx.map((l) => `${l.chave}:${l.tipo}`),
    );
    const motivo = motivoParaAprovarLeituras(leiturasEx, "");
    check("aprovar sem justificativa: recusado com a frase da regra", !!motivo && erroSincrono(() => aprovarLeituras(abatido, admin.name, em, "")) === motivo, motivo);
    check(
      "aprovar com justificativa curta (menos de 20 caracteres sem os espaços das pontas): recusado",
      erroSincrono(() => aprovarLeituras(abatido, admin.name, em, "   curta demais   ")) === motivo,
    );
    // Uma aprovação forjada sem justificativa (assinatura certa) gravada pelo servidor continua pendente.
    const forjado = await gravarEm(idEx, nomeEx, {
      ...abatido,
      confirmacoes: { ...abatido.confirmacoes, leituras_tabela: { assinatura: assinaturaDasLeituras(leiturasEx), por: admin.name, em } },
    });
    check(
      "aprovação gravada sem justificativa com extrapolação: o servidor a trata como pendente (sem justificativa)",
      situacaoDasLeituras(leiturasDoEstudo(forjado), forjado.confirmacoes.leituras_tabela) === "sem_justificativa" &&
        aConfirmar(forjado).join() === "leituras_tabela",
      aConfirmar(forjado),
    );
    check("aprovação sem justificativa: a memória é recusada", await bloqueada(memoriaDoEstudoVentoArco(user, idEx), PENDENCIA_LEITURAS));
    const justificadoEx = await gravarEm(idEx, nomeEx, aprovarLeituras(abatido, admin.name, em, JUSTIFICATIVA));
    check(
      "aprovação com justificativa gravada e relida: zero pendências, justificativa guardada",
      calculoDoEstudo(justificadoEx).pendencias.length === 0 && justificadoEx.confirmacoes.leituras_tabela?.justificativa === JUSTIFICATIVA,
      calculoDoEstudo(justificadoEx).pendencias,
    );
    const memoriaEx = JSON.stringify((await memoriaDoEstudoVentoArco(user, idEx))?.doc ?? null);
    check("memória com extrapolação: traz a justificativa do RT", memoriaEx.includes(JUSTIFICATIVA));

    // ─── Aberto: cpi +0,8 e −0,3, caso para baixo pela Tab. 25 equivalente ───────────────────────────────────────
    const nomeAb = `${tag} Arco aberto`;
    const { id: idAb } = await criarEstudo(user, { projetoId: projeto.id, nome: nomeAb, tipo: TIPO });
    const baseAb = (await lerDe(idAb)).doc;
    const aberto: ConteudoArco = { ...preenchido, confirmacoes: baseAb.confirmacoes, condicao: "aberto" };
    check(
      "aberto sem confirmar: V0, S1, escolhas e as leituras (o cpi é fixo, não se confirma)",
      aConfirmar(aberto).join() === "v0,s1_0,s1_90,s1_180,s1_270,escolhas,leituras_tabela",
      aConfirmar(aberto),
    );
    const leiturasAb = leiturasDoEstudo(aberto);
    check(
      "aberto: leituras da Tab. 15, da extensão de 7.2 e do caso para baixo; a aprovação exige justificativa",
      ["tab15.p1", "ext.72", "baixo"].every((c) => leiturasAb.some((l) => l.chave === c)) &&
        leiturasAb.find((l) => l.chave === "ext.72")?.texto === TEXTO_EXTENSAO_ABERTO &&
        exigeJustificativa(leiturasAb),
      leiturasAb.map((l) => `${l.chave}:${l.tipo}`),
    );
    const prontoAb = await gravarEm(idAb, nomeAb, aprovarLeituras(confirmarTudo(aberto), admin.name, em, JUSTIFICATIVA));
    const calcAb = calculoDoEstudo(prontoAb);
    check("aberto confirmado e aprovado, gravado e relido: zero pendências", calcAb.pendencias.length === 0, calcAb.pendencias);
    const rAb = calcAb.resultado;
    check(
      "aberto: 90° com cpi +0,8 = −1,92 −1,26 −1,20 −1,20 −1,20 −1,10",
      cDasPartes(rAb, "90|0.8").join() === "-1.92,-1.26,-1.2,-1.2,-1.2,-1.1",
      cDasPartes(rAb, "90|0.8"),
    );
    const p1Ab = rAb?.casos.find((c) => c.id === "90|0.8")?.panos[0]?.pressao ?? NaN;
    check(
      "aberto: parte 1 com cpi +0,8 = −0,998 kN/m² e −4,991 kN/m no pórtico interno",
      perto(p1Ab / 1000, -0.998, 0.0005) && perto(wInterno(rAb, "90|0.8", 1), -4.991, 0.0005),
      [p1Ab, wInterno(rAb, "90|0.8", 1)],
    );
    check(
      "aberto: 90° com cpi −0,3 = −0,82 −0,16 −0,10 −0,10 −0,10 0",
      cDasPartes(rAb, "90|-0.3").join() === "-0.82,-0.16,-0.1,-0.1,-0.1,0",
      cDasPartes(rAb, "90|-0.3"),
    );
    check(
      "aberto: caso para baixo pela Tab. 25 equivalente (tgθeq = 0,2) = +1,08 nas partes 1–3 e +0,10 nas 4–6",
      cDasPartes(rAb, "90|baixo").join() === "1.08,1.08,1.08,0.1,0.1,0.1",
      cDasPartes(rAb, "90|baixo"),
    );
    const atritoAb = rAb?.atrito?.metodo === "7.2.2" ? rAb.atrito.direcoes[0] : undefined;
    check(
      "aberto: atrito 7.2.2 Ft = 311,94 kN, 19,50 kN nas extremidades e 38,99 kN nos intermediários",
      perto((atritoAb?.ft ?? NaN) / 1000, 311.94, 0.01) &&
        perto((atritoAb?.porPortico[0]?.ft ?? NaN) / 1000, 19.5, 0.01) &&
        perto((atritoAb?.porPortico[4]?.ft ?? NaN) / 1000, 38.99, 0.01),
      atritoAb,
    );
    const textoAb = JSON.stringify((await memoriaDoEstudoVentoArco(user, idAb))?.doc ?? null);
    check(
      "memória do aberto: traz a extensão de 7.2 por extenso e a justificativa",
      textoAb.includes("Extensão interpretativa do item 7.2") && textoAb.includes(JUSTIFICATIVA),
    );

    // ─── Aberto: caso para baixo informado pelo RT ───────────────────────────────────────────────────────────────
    const informado: ConteudoArco = { ...prontoAb, casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.2 } };
    check(
      "trocar para coeficientes informados: as escolhas e as leituras pedem confirmação de novo",
      aConfirmar(informado).join() === "escolhas,leituras_tabela",
      aConfirmar(informado),
    );
    const informadoPronto = await gravarEm(
      idAb,
      nomeAb,
      aprovarLeituras(confirmarItem(informado, "escolhas", tag, em), admin.name, em, JUSTIFICATIVA),
    );
    const cb = informadoPronto.casoParaBaixo;
    check(
      "informado gravado e relido: 0,5 nas partes 1–3 e 0,2 nas 4–6, zero pendências",
      cb.tipo === "informado" && cb.partes1a3 === 0.5 && cb.partes4a6 === 0.2 && calculoDoEstudo(informadoPronto).pendencias.length === 0,
      [cb, calculoDoEstudo(informadoPronto).pendencias],
    );
    const rInf = calculoDoEstudo(informadoPronto).resultado;
    const panosInf = rInf?.casos.find((c) => c.id === "90|baixo")?.panos ?? [];
    check(
      "informado: +0,260 kN/m² nas partes 1–3, +0,104 nas 4–6 e +1,300 kN/m no pórtico interno (parte 1)",
      perto((panosInf[0]?.pressao ?? NaN) / 1000, 0.26, 0.0005) &&
        perto((panosInf[5]?.pressao ?? NaN) / 1000, 0.104, 0.0005) &&
        perto(wInterno(rInf, "90|baixo", 1), 1.3, 0.0005),
      panosInf.map((p) => p.pressao),
    );
    const leituraBaixo = leiturasDoEstudo(informadoPronto).find((l) => l.chave === "baixo");
    check(
      "informado: a leitura do caso para baixo diz os coeficientes do RT",
      leituraBaixo?.tipo === "extensao" && (leituraBaixo.entrada ?? "").includes("partes 1–3 = 0,5"),
      leituraBaixo,
    );
    const outroCoef = await gravarEm(idAb, nomeAb, { ...informadoPronto, casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.3 } });
    check(
      "coeficiente mudado depois da aprovação: a aprovação das leituras (e as escolhas) caducam",
      aConfirmar(outroCoef).join() === "escolhas,leituras_tabela" &&
        situacaoDasLeituras(leiturasDoEstudo(outroCoef), outroCoef.confirmacoes.leituras_tabela) === "mudou",
      aConfirmar(outroCoef),
    );
    check("coeficiente mudado: a memória é recusada", await bloqueada(memoriaDoEstudoVentoArco(user, idAb), PENDENCIA_LEITURAS));
    check("as recusas não criaram documento", (await documentos()) === 0);

    // ─── PDF nos arquivos do projeto ─────────────────────────────────────────────────────────────────────────────
    const voltou = await gravar(pronto);
    check("fechado de volta ao aprovado: zero pendências", calculoDoEstudo(voltou).pendencias.length === 0);
    const chrome = process.env.CHROME_PATH;
    if (!chrome || !existsSync(chrome)) {
      pular("memória nos arquivos do projeto", "sem o Chrome neste computador (CHROME_PATH)");
    } else {
      const s = await salvarMemoriaVentoArcoNosArquivos(user, id);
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
