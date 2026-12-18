/**
 * Smoke do estudo de vento (NBR 6123:2023, spec docs/superpowers/specs/2026-12-15-calculadora-vento-torres-design.md)
 * contra o banco de dev. O vitest cobre o motor e as regras puras; aqui vai o caminho inteiro com I/O de verdade: os IFCs
 * lidos em processo filho (a estrutura em milímetros, a arquitetura em metros), o documento gravado e relido, as forças
 * contra uma entrada escrita à mão, a confirmação que caduca (V0, cota do terreno), a trava de versão, quem pode gravar,
 * a recusa do IFC de outro projeto, a memória em PDF nos arquivos do projeto e o cálculo da calculadora removida.
 *
 * Os serviços usam o cliente global do Prisma e o disco, então não dá para rodar dentro de uma transação desfeita: tudo é
 * criado com um prefixo único e apagado no `finally` (linhas e arquivos), que também confere que nada sobrou.
 * O terreno (folhas do ANADEM) fica de fora: as folhas podem não estar neste computador.
 *
 * Uso: npm run smoke:vento                  (sem o Chrome, o caso do PDF é PULADO e a última linha diz que ficou incompleto)
 *      npm run smoke:vento -- --exigir-pdf  (o caso do PDF pulado vira falha: saída diferente de zero)
 *
 * Antes de começar, apaga o que uma execução morta (Ctrl+C, queda de energia) deixou: só linhas com o prefixo
 * `SMKVENTO_` de mais de uma hora, para não pegar uma execução que esteja rodando ao mesmo tempo.
 */
import "dotenv/config";
import childProcess from "node:child_process";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";

// O Next espera o AsyncLocalStorage no global; tem de vir antes dos armazenamentos da requisição.
import "next/dist/server/node-environment-baseline";
import { workAsyncStorage } from "next/dist/server/app-render/work-async-storage.external";
import { workUnitAsyncStorage } from "next/dist/server/app-render/work-unit-async-storage.external";
import { RequestCookies } from "next/dist/server/web/spec-extension/cookies";

import { prefixoDoCookie } from "../src/lib/auth-cookie";
import { prisma } from "../src/lib/prisma";
import type { SessionUser } from "../src/lib/session";
import { lerArquivo, resolverCaminho, salvarArquivo } from "../src/lib/storage";
import { MOTIVO_ALTERADO_POR_OUTRA_PESSOA, MOTIVO_SEM_EDICAO, situacaoDoMotor, TIPO_ESTUDO_VENTO } from "../src/modules/estudos/acesso";
import { estudoDoProjeto } from "../src/modules/estudos/queries";
import { criarEstudo, MOTIVO_NAO_LIBERADO, salvarEstudo } from "../src/modules/estudos/service";
import type { ConteudoVento } from "../src/modules/estudos/vento/conteudo";
import {
  aplicarLeituraDosModelos,
  calculoDoEstudo,
  confirmarItem,
  mudarCotaTerreno,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
} from "../src/modules/estudos/vento/entrada-do-estudo";
import { extrairGeometria } from "../src/modules/estudos/vento/extracao";
import { ifcPredioDeTeste } from "../src/modules/estudos/vento/fixture-predio";
import { lerModelosDoEstudo } from "../src/modules/estudos/vento/leitura";
import { MOTIVO_MODELO_FORA_DO_PROJETO } from "../src/modules/estudos/vento/modelos-ifc";
import { CATEGORIA_MEMORIA, nomeDoDocumentoDaMemoria, salvarMemoriaVentoNosArquivos } from "../src/modules/estudos/vento/salvar-memoria";
import { ITENS_CONFIRMAVEIS } from "../src/modules/ferramentas/calc/vento/confirmacoes";
import { calcularEdificio, type EntradaEdificio } from "../src/modules/ferramentas/calc/vento/edificio";
import { DIRECOES } from "../src/modules/ferramentas/calc/vento/tipos";
import { abrirCalculo } from "../src/modules/ferramentas/queries";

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
const PREFIXO = "SMKVENTO_";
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
async function erroDe(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** Conta os processos abertos por `node:child_process` (a leitura do IFC é a única coisa do smoke que abre um). */
let processosAbertos = 0;
const spawnOriginal = childProcess.spawn;
childProcess.spawn = ((...args: Parameters<typeof spawnOriginal>) => {
  processosAbertos++;
  return spawnOriginal(...args);
}) as typeof spawnOriginal;

/**
 * Roda `fn` como uma requisição do Next com a sessão de `token`: `abrirCalculo` lê a sessão do cookie, como na tela. O
 * cookie é o do better-auth (`<token>.<HMAC-SHA256 do token>`).
 */
function comSessao<T>(token: string, fn: () => Promise<T>): Promise<T> {
  const assinatura = createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "").update(token).digest("base64");
  const headers = new Headers({ cookie: `${prefixoDoCookie()}.session_token=${encodeURIComponent(`${token}.${assinatura}`)}` });
  return workAsyncStorage.run({ route: "/smoke-vento" } as never, () =>
    workUnitAsyncStorage.run({ type: "request", phase: "render", headers, cookies: new RequestCookies(headers) } as never, fn),
  );
}

/** Pasta do cliente de teste no storage: os IFCs ficam nela, junto com a memória que o serviço grava ali. */
const pastaDoCliente = (clienteId: string) => `documentos/${clienteId}`;

const PAVIMENTOS = 8;
const PE_DIREITO = 3;
const PLANO = { tipo: "plano" } as const;

/** A entrada do prédio de teste escrita à mão, sem passar pelo estudo: 20 × 10 m, 8 pavimentos de 3 m, topo em 24 m. */
const ENTRADA_A_MAO: EntradaEdificio = {
  v0: 30,
  categoria: "IV",
  grupoS3: "3",
  turbulencia: "baixa",
  vizinhanca: false,
  fv: 1,
  ct: 0.01,
  sistema: "concreto_sem_cortinas",
  cotaTerreno: 0,
  topo: PAVIMENTOS * PE_DIREITO,
  pavimentos: Array.from({ length: PAVIMENTOS }, (_, i) => ({ nome: `Pavimento ${i + 1}`, cota: i * PE_DIREITO })),
  faixas: [{ nome: "Torre", primeiro: 0, ultimo: PAVIMENTOS - 1, larguraU: 20, larguraV: 10 }],
  s1: { 0: PLANO, 90: PLANO, 180: PLANO, 270: PLANO },
  caManual: {},
};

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

  const criados = { usuarios: [] as string[], clientes: [] as string[], projetos: [] as string[], calculos: [] as string[] };

  try {
    // ─── Cadastro de teste ───────────────────────────────────────────────────────────────────────────────────────
    const novoUsuario = async (sufixo: string, permissoes: [string, string][]) => {
      const u = await prisma.user.create({
        data: {
          name: `${tag}_${sufixo}`, email: `${tag.toLowerCase()}_${sufixo}@smoke.local`, tipo: "interno", contratacao: "pj", ativo: true,
          perfil: { connect: { chave: "projetista_pj" } },
        },
        select: { id: true, name: true, email: true, perfilId: true },
      });
      criados.usuarios.push(u.id);
      for (const [recurso, acao] of permissoes) {
        await prisma.permissaoUsuario.create({ data: { userId: u.id, recurso, acao, permitido: true, motivo: tag } });
      }
      return { ...u, tipo: "interno", superUsuario: false, ativo: true } as unknown as SessionUser;
    };
    // Os dois gerem as ferramentas: com o motor em validação, só assim a recusa do `semDisciplina` é por não responder
    // por disciplina nenhuma, e não por o motor estar fechado para ele.
    const responsavel = await novoUsuario("responsavel", [["ferramentas", "gerir"], ["ferramentas", "usar"]]);
    const semDisciplina = await novoUsuario("sem_disciplina", [["ferramentas", "gerir"]]);
    const semGestao = await novoUsuario("sem_gestao", []);

    const cliente = await prisma.cliente.create({ data: { nome: `${tag}_cliente` }, select: { id: true } });
    criados.clientes.push(cliente.id);
    const sequencial = Number(String(Date.now()).slice(-6));
    const novoProjeto = async (sufixo: string, i: number, membros: string[]) => {
      const p = await prisma.projeto.create({
        data: {
          codigo: `${sufixo}${sequencial}`, ano: 1900, sequencial: sequencial + i, nome: `${tag}_${sufixo}`, clienteId: cliente.id,
          membros: { create: membros.map((userId) => ({ userId })) },
        },
        select: { id: true },
      });
      criados.projetos.push(p.id);
      return p;
    };
    const projeto = await novoProjeto("VA", 0, [semDisciplina.id, semGestao.id]);
    const outroProjeto = await novoProjeto("VB", 1, []);

    const novaDisciplina = (projetoId: string, nome: string, responsavelId?: string) =>
      prisma.disciplina.create({
        data: {
          projetoId, disciplinaTextoLegado: nome,
          ...(responsavelId ? { responsaveis: { create: [{ userId: responsavelId }] } } : {}),
        },
        select: { id: true },
      });
    const novoIfc = async (disciplinaId: string, nome: string, conteudo: string) => {
      const salvo = await salvarArquivo(`${pastaDoCliente(cliente.id)}/${disciplinaId}-${nome}`, Buffer.from(conteudo, "utf8"));
      const u = await prisma.upload.create({
        data: {
          disciplinaId, pacote: "A", nomeArquivo: nome, caminho: salvo.caminho, hashSha256: salvo.hashSha256, tamanho: salvo.tamanho,
          autorId: admin.id, versao: 1,
        },
        select: { id: true },
      });
      return u.id;
    };
    const disciplinaEst = await novaDisciplina(projeto.id, "Estrutural", responsavel.id);
    const disciplinaArq = await novaDisciplina(projeto.id, "Arquitetônico");
    const disciplinaAlheia = await novaDisciplina(outroProjeto.id, "Estrutural");
    const predio = { pavimentos: PAVIMENTOS, peDireito: PE_DIREITO } as const;
    const ifcEst = await novoIfc(disciplinaEst.id, "EST.ifc", ifcPredioDeTeste({ ...predio, unidade: "MILLI", semente: "E" }));
    const ifcArq = await novoIfc(disciplinaArq.id, "ARQ.ifc", ifcPredioDeTeste({ ...predio, unidade: "METRE", semente: "A" }));
    const ifcAlheio = await novoIfc(disciplinaAlheia.id, "ALHEIO.ifc", ifcPredioDeTeste({ ...predio, semente: "X" }));

    // ─── Criar e ler os modelos ──────────────────────────────────────────────────────────────────────────────────
    const { id } = await criarEstudo(user, { projetoId: projeto.id, nome: `${tag} Torre`, tipo: TIPO_ESTUDO_VENTO });
    const ler = async (): Promise<{ doc: ConteudoVento; versao: number }> => {
      const e = await estudoDoProjeto(projeto.id, id);
      if (e?.tipo !== "vento" || !e.conteudo) throw new Error("O estudo de vento não abriu do banco.");
      return { doc: e.conteudo, versao: e.versao };
    };
    /** Grava pelo serviço e devolve o que voltou do banco. */
    const gravar = async (doc: ConteudoVento) => {
      const { versao } = await ler();
      await salvarEstudo(user, { id, versao, nome: `${tag} Torre`, conteudo: doc });
      return (await ler()).doc;
    };
    const novo = await ler();
    check("criar: estudo de vento vazio, versão 1", novo.versao === 1 && novo.doc.modelos.geometria.length === 0 && novo.doc.categoria === null);
    check("criar: a memória de um estudo vazio é recusada", (await erroDe(salvarMemoriaVentoNosArquivos(user, id)))?.startsWith(MOTIVO_PENDENCIAS_NA_MEMORIA) === true);

    const recusaEst = await erroDe(lerModelosDoEstudo(user, { estudoId: id, estruturalUploadId: ifcAlheio, arquiteturaUploadId: null }));
    const recusaArq = await erroDe(lerModelosDoEstudo(user, { estudoId: id, estruturalUploadId: ifcEst, arquiteturaUploadId: ifcAlheio }));
    check("IFC de outro projeto: recusado como estrutura e como arquitetura", recusaEst === MOTIVO_MODELO_FORA_DO_PROJETO && recusaArq === MOTIVO_MODELO_FORA_DO_PROJETO, { recusaEst, recusaArq });
    check("IFC de outro projeto: recusado antes de abrir qualquer processo", processosAbertos === 0, processosAbertos);

    const { geometrias } = await lerModelosDoEstudo(user, { estudoId: id, estruturalUploadId: ifcEst, arquiteturaUploadId: ifcArq });
    check("ler os modelos: um processo por IFC (o contador enxerga a leitura)", processosAbertos === 2, processosAbertos);
    const cotas = geometrias.map((g) => g.predios[0]?.pavimentos.map((p) => p.cota));
    const esperadas = ENTRADA_A_MAO.pavimentos.map((p) => p.cota);
    check(
      "ler os modelos: o IFC em milímetros e o em metros dão as mesmas cotas, em metros",
      cotas.length === 2 && cotas.every((c) => c?.length === PAVIMENTOS && c.every((z, i) => perto(z, esperadas[i], 1e-3))),
      cotas,
    );
    const direto = await extrairGeometria(ifcEst);
    check("extrairGeometria: um prédio com topo em 24 m", direto.predios.length === 1 && perto(direto.predios[0].topo, ENTRADA_A_MAO.topo, 1e-3), direto.predios.map((p) => p.topo));

    // ─── Montar o documento, com terreno plano ───────────────────────────────────────────────────────────────────
    const em = new Date().toISOString();
    const preenchido: ConteudoVento = {
      ...aplicarLeituraDosModelos(novo.doc, { geometrias, estruturalUploadId: ifcEst, arquiteturaUploadId: ifcArq, lidoEm: em }),
      local: { latitude: -8.05, longitude: -34.9, norteGraus: 0, deOndeVeio: "digitado" },
      v0: { sugerido: null, valor: ENTRADA_A_MAO.v0 },
      // Todas as escolhas vêm da entrada escrita à mão (não dos padrões do estudo vazio), para a comparação das forças
      // continuar independente se esses padrões mudarem.
      categoria: ENTRADA_A_MAO.categoria,
      grupoS3: ENTRADA_A_MAO.grupoS3,
      turbulencia: ENTRADA_A_MAO.turbulencia,
      vizinhanca: ENTRADA_A_MAO.vizinhanca,
      fv: ENTRADA_A_MAO.fv,
      ct: ENTRADA_A_MAO.ct,
      sistema: ENTRADA_A_MAO.sistema,
    };
    const confirmarTudo = (doc: ConteudoVento) => ITENS_CONFIRMAVEIS.reduce((d, item) => confirmarItem(d, item, tag, em), doc);
    const codigos = (doc: ConteudoVento) => calculoDoEstudo(doc).pendencias.map((p) => `${p.codigo}:${p.alvo}`);
    /** O que falta confirmar, na ordem da tela. */
    const aConfirmar = (doc: ConteudoVento) => codigos(doc).filter((c) => c.startsWith("nao_confirmado:")).map((c) => c.split(":")[1]);

    check("sem confirmar: os 10 itens são pendência", aConfirmar(preenchido).length === ITENS_CONFIRMAVEIS.length, aConfirmar(preenchido));
    const pronto = await gravar(confirmarTudo(preenchido));
    check("tudo confirmado, gravado e relido: zero pendências", codigos(pronto).length === 0, codigos(pronto));

    // ─── Forças ──────────────────────────────────────────────────────────────────────────────────────────────────
    const doEstudo = calculoDoEstudo(pronto).resultado;
    const aMao = calcularEdificio(ENTRADA_A_MAO);
    const iguais = DIRECOES.every((d) => {
      const a = doEstudo?.porDirecao[d];
      const b = aMao.porDirecao[d];
      // Larguras lidas do IFC sobem ao centímetro: até 0,2% na força.
      return !!a && !!b && a.length === PAVIMENTOS && b.length === PAVIMENTOS && a.every((l, i) => l.nome === b[i].nome && perto(l.forca, b[i].forca, 0.002 * b[i].forca));
    });
    check("forças: as do estudo batem com as de calcularEdificio na entrada escrita à mão, nas 4 direções", iguais, doEstudo?.porDirecao[0]?.map((l) => l.forca));
    // Conta solta, sem o motor: pavimento a 12 m, vento a 0° (10 m × 3 m), categoria IV, classe B (bm 0,85; Fr 0,98; p 0,125).
    const vk = 30 * 0.85 * 0.98 * Math.pow(12 / 10, 0.125);
    const ca = aMao.ca.find((c) => c.direcao === 0)?.ca ?? NaN;
    const forca = (0.613 * vk * vk * ca * 10 * 3) / 1000;
    const linha = aMao.porDirecao[0]?.find((l) => l.cota === 12);
    check("forças: o pavimento a 12 m bate com F = 0,613 · (V0 · S2)² · Ca · A", !!linha && perto(linha.forca, forca, 1e-9), { motor: linha?.forca, conta: forca });

    // ─── Trava de versão e quem grava ────────────────────────────────────────────────────────────────────────────
    const { versao } = await ler();
    const velha = await erroDe(salvarEstudo(user, { id, versao: versao - 1, nome: "perdido", conteudo: pronto }));
    check("versão velha: recusada com a explicação", velha === MOTIVO_ALTERADO_POR_OUTRA_PESSOA, velha);
    const alheio = await erroDe(salvarEstudo(semDisciplina, { id, versao, nome: "perdido", conteudo: pronto }));
    check("quem não responde por disciplina do projeto não grava", alheio === MOTIVO_SEM_EDICAO, alheio);
    const fechado = await erroDe(salvarEstudo(semGestao, { id, versao, nome: "perdido", conteudo: pronto }));
    const esperado = situacaoDoMotor(TIPO_ESTUDO_VENTO) === "em_validacao" ? MOTIVO_NAO_LIBERADO : MOTIVO_SEM_EDICAO;
    check("quem não gere as ferramentas também não (com o motor em validação, por isso)", fechado === esperado, fechado);
    check("as recusas não gravaram nada", (await ler()).versao === versao);
    const doResponsavel = await erroDe(salvarEstudo(responsavel, { id, versao, nome: `${tag} Torre`, conteudo: pronto }));
    check("o responsável de uma disciplina grava", doResponsavel === null && (await ler()).versao === versao + 1, doResponsavel);

    // ─── Confirmação que caduca ──────────────────────────────────────────────────────────────────────────────────
    const documentos = () => prisma.documento.count({ where: { projetoId: projeto.id } });
    await gravar({ ...pronto, v0: { ...pronto.v0, valor: 35 } });
    const comV0 = await erroDe(salvarMemoriaVentoNosArquivos(user, id));
    check("V0 mudado depois de confirmado: a memória é recusada e só o V0 pede confirmação", comV0?.startsWith(MOTIVO_PENDENCIAS_NA_MEMORIA) === true && aConfirmar((await ler()).doc).join() === "v0", { comV0, falta: aConfirmar((await ler()).doc) });

    const outroTerreno = await gravar(mudarCotaTerreno(pronto, 3));
    const comCota = await erroDe(salvarMemoriaVentoNosArquivos(user, id));
    const falta = aConfirmar(outroTerreno);
    check("cota do terreno mudada depois de confirmada: a memória é recusada; a cota e as faixas pedem confirmação", comCota?.startsWith(MOTIVO_PENDENCIAS_NA_MEMORIA) === true && falta.includes("cota_terreno") && falta.includes("faixas"), { comCota, falta });
    check("as recusas não criaram documento", (await documentos()) === 0);

    // ─── Memória nos arquivos do projeto ─────────────────────────────────────────────────────────────────────────
    const voltou = await gravar(pronto);
    check("valores de volta ao confirmado: zero pendências", codigos(voltou).length === 0, codigos(voltou));
    const chrome = process.env.CHROME_PATH;
    if (!chrome || !existsSync(chrome)) {
      pular("memória nos arquivos do projeto", "sem o Chrome neste computador (CHROME_PATH)");
    } else {
      const r = await salvarMemoriaVentoNosArquivos(user, id);
      const doc = await prisma.documento.findUnique({ where: { id: r.documentoId }, include: { versoes: true } });
      check(
        "memória: um Documento do projeto, origem interna, categoria Memórias de cálculo",
        doc?.projetoId === projeto.id && doc.clienteId === cliente.id && doc.origem === "interno" && doc.categoria === CATEGORIA_MEMORIA && doc.nome === nomeDoDocumentoDaMemoria(`${tag} Torre`) && (await documentos()) === 1,
        doc,
      );
      const v = doc?.versoes[0];
      const pdf = v ? await lerArquivo(v.caminho) : Buffer.alloc(0);
      const hash = createHash("sha256").update(pdf).digest("hex");
      check("memória: versão 1 com o PDF no disco, do tamanho e com o hash gravados", doc?.versoes.length === 1 && v?.numero === 1 && pdf.subarray(0, 5).toString() === "%PDF-" && pdf.length === v.tamanho && hash === v.hashSha256, v);
    }

    // ─── Calculadora removida ────────────────────────────────────────────────────────────────────────────────────
    const novoCalculo = async (ferramenta: string) => {
      const c = await prisma.calculoFerramenta.create({
        data: { ferramenta, titulo: `${tag} ${ferramenta}`, entradasJson: {}, resultadoJson: {}, autorId: responsavel.id },
        select: { id: true },
      });
      criados.calculos.push(c.id);
      return c.id;
    };
    const token = randomBytes(24).toString("hex");
    await prisma.session.create({ data: { token, userId: responsavel.id, expiresAt: new Date(Date.now() + 10 * 60 * 1000) } });
    const antigo = await novoCalculo("acao-vento");
    const atual = await novoCalculo("vento-nbr6123-2023");
    check("cálculo salvo na calculadora de vento atual abre para o autor", (await comSessao(token, () => abrirCalculo(atual)))?.id === atual);
    check("cálculo salvo com a chave acao-vento (norma de 1988) não abre", (await comSessao(token, () => abrirCalculo(antigo))) === null);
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

/**
 * Sobras de execuções mortas: as linhas com o prefixo do smoke e carimbo de mais de uma hora. Só o que tem o prefixo, nunca
 * por id de fora; a limpeza é a mesma do fim de cada execução (`limpar`), por prefixo de cada execução antiga.
 */
async function limparSobrasAntigas() {
  const limite = Date.now() - 60 * 60 * 1000;
  const comPrefixo = { startsWith: PREFIXO };
  const nomes = [
    ...(await prisma.user.findMany({ where: { name: comPrefixo }, select: { name: true } })).map((x) => x.name),
    ...(await prisma.cliente.findMany({ where: { nome: comPrefixo }, select: { nome: true } })).map((x) => x.nome),
    ...(await prisma.projeto.findMany({ where: { nome: comPrefixo }, select: { nome: true } })).map((x) => x.nome),
    ...(await prisma.calculoFerramenta.findMany({ where: { titulo: comPrefixo }, select: { titulo: true } })).map((x) => x.titulo),
  ];
  const tags = [...new Set(nomes.map((n) => new RegExp(`^${PREFIXO}(\\d+)`).exec(n ?? "")?.[0]).filter((t): t is string => !!t))]
    .filter((t) => Number(t.slice(PREFIXO.length)) < limite);
  for (const antiga of tags) {
    const doTag = { startsWith: antiga };
    const criados = {
      usuarios: (await prisma.user.findMany({ where: { name: doTag }, select: { id: true } })).map((x) => x.id),
      clientes: (await prisma.cliente.findMany({ where: { nome: doTag }, select: { id: true } })).map((x) => x.id),
      projetos: (await prisma.projeto.findMany({ where: { nome: doTag }, select: { id: true } })).map((x) => x.id),
      calculos: (await prisma.calculoFerramenta.findMany({ where: { titulo: doTag }, select: { id: true } })).map((x) => x.id),
    };
    console.log(`Sobras da execução ${antiga}: apagando.`);
    await limpar(antiga, criados, `sobras de ${antiga} apagadas`);
  }
}

/** Apaga as linhas e os arquivos do smoke e confere que nada sobrou. Um passo que falha não impede os outros. */
async function limpar(
  tag: string,
  criados: { usuarios: string[]; clientes: string[]; projetos: string[]; calculos: string[] },
  rotulo = "limpeza: nenhuma linha e nenhum arquivo do smoke ficou",
) {
  const passo = async (nome: string, fn: () => Promise<unknown>) => {
    const erro = await erroDe(fn());
    if (erro) console.error(`limpeza (${nome}): ${erro}`);
  };
  const pastas = criados.clientes.map(pastaDoCliente);
  await passo("cálculos", () => prisma.calculoFerramenta.deleteMany({ where: { id: { in: criados.calculos } } }));
  await passo("documentos", () => prisma.documento.deleteMany({ where: { projetoId: { in: criados.projetos } } }));
  // O projeto leva em cascata os estudos, as disciplinas e os uploads.
  await passo("projetos", () => prisma.projeto.deleteMany({ where: { id: { in: criados.projetos } } }));
  await passo("clientes", () => prisma.cliente.deleteMany({ where: { id: { in: criados.clientes } } }));
  await passo("usuários", () => prisma.user.deleteMany({ where: { id: { in: criados.usuarios } } }));
  for (const p of pastas) await passo(`pasta ${p}`, () => fs.rm(resolverCaminho(p), { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }));

  const projetoId = { in: criados.projetos };
  const noCliente = pastas.map((p) => ({ caminho: { startsWith: `${p}/` } }));
  const sobras = {
    usuarios: await prisma.user.count({ where: { name: { startsWith: tag } } }),
    permissoes: await prisma.permissaoUsuario.count({ where: { motivo: tag } }),
    sessoes: await prisma.session.count({ where: { userId: { in: criados.usuarios } } }),
    clientes: await prisma.cliente.count({ where: { nome: { startsWith: tag } } }),
    projetos: await prisma.projeto.count({ where: { nome: { startsWith: tag } } }),
    disciplinas: await prisma.disciplina.count({ where: { projetoId } }),
    uploads: await prisma.upload.count({ where: { OR: noCliente } }),
    estudos: await prisma.estudoProjeto.count({ where: { nome: { startsWith: tag } } }),
    documentos: await prisma.documento.count({ where: { OR: [{ projetoId }, { nome: { contains: tag } }] } }),
    versoes: await prisma.documentoVersao.count({ where: { OR: noCliente } }),
    calculos: await prisma.calculoFerramenta.count({ where: { titulo: { startsWith: tag } } }),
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
