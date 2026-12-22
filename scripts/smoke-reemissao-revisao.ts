/**
 * Smoke da reemissão de revisão publicada (spec docs/superpowers/specs/2026-12-22-reemissao-revisao-publicada-design.md)
 * contra o banco de dev — o I/O que o vitest não cobre: a transação que move arquivos e eventos, a trava nas duas
 * revisões, o link público servindo a versão nova e a corrida de dois cliques.
 *
 *   npm run smoke:reemissao-revisao
 *
 * Cria um cliente/projeto descartáveis (tag SMKREEMIT_*) e apaga tudo no fim. O projeto fica em nomenclatura livre
 * (os nomes do smoke não seguem o padrão) e o carimbo vai `null` (sem PDF real): nome e carimbo já têm smoke próprio
 * no ciclo documental.
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { proximoCodigoProjeto } from "../src/modules/projetos/numbering";
import { aplicarControleNoBanco, arquivarNoBanco, enviarParaAnaliseNoBanco, publicarNoBanco } from "../src/modules/uploads/ciclo/service";
import { reemitirNoBanco } from "../src/modules/uploads/ciclo/reemissao-service";
import {
  MOTIVO_REEMISSAO_AJUSTE,
  MOTIVO_REEMISSAO_LIXEIRA,
  MOTIVO_REEMISSAO_NAO_ABERTA,
  motivoReemissaoClienteAguardando,
  MOTIVO_REEMISSAO_SEM_PUBLICADA,
  motivoReemissaoFormatoNovo,
} from "../src/modules/uploads/ciclo/reemissao";
import { motivoArquivoIgual } from "../src/modules/uploads/ciclo/envio-regras";
import { MOTIVO_BLOQUEADA, MOTIVO_MUDOU } from "../src/modules/uploads/ciclo/transicoes";
import { conteudoPublicoPorToken } from "../src/modules/projetos/arquivos/link-publico";

async function main() {
  const tag = `SMKREEMIT_${Date.now()}`;
  let ok = true;
  const check = (nome: string, cond: boolean) => {
    console.log(`${cond ? "[OK]" : "[FALHA]"} ${nome}`);
    if (!cond) ok = false;
  };
  const recusa = async (fn: () => Promise<unknown>): Promise<string | null> => {
    try {
      await fn();
      return null;
    } catch (err) {
      return (err as Error).message;
    }
  };

  const usuario = await prisma.user.findFirst({ where: { superUsuario: true, ativo: true }, select: { id: true } });
  if (!usuario) throw new Error("Banco de dev sem superusuário ativo.");
  const quem = { userId: usuario.id };

  const cliente = await prisma.cliente.create({ data: { tipo: "PJ", nome: `${tag}_cli` } });
  const projeto = await prisma.$transaction(async (tx) => {
    const { ano, sequencial, codigo } = await proximoCodigoProjeto(tx);
    return tx.projeto.create({
      data: {
        ano,
        sequencial,
        codigo,
        tipo: "particular",
        nome: `${tag}_proj`,
        clienteId: cliente.id,
        disciplinas: { create: [{ disciplinaTextoLegado: "Incêndio", ordem: 0 }] },
      },
      include: { disciplinas: true },
    });
  });
  const disciplinaId = projeto.disciplinas[0].id;
  const tokenLink = `${tag}_link`;

  let n = 0;
  const tipo = await prisma.pranchaCatalogo.create({
    data: { categoria: "tipo", sigla: "SMKR", nome: `${tag} tipo`, projetoId: projeto.id, formatosExigidos: ["pdf"] },
  });
  const documento = (nome: string) =>
    prisma.documentoDisciplina.create({ data: { disciplinaId, chave: `A/${tag}-${nome}`, nomeArquivo: `${tag}-${nome}.pdf`, tipoId: tipo.id } });
  async function upload(documentoId: string, revisaoId: string, ext: string, p: { versao?: number; hash?: string } = {}) {
    n += 1;
    return prisma.upload.create({
      data: {
        disciplinaId,
        documentoId,
        revisaoId,
        pacote: "A",
        versao: n,
        versaoNaRevisao: p.versao ?? 1,
        nomeArquivo: `${tag}-doc.${ext}`,
        caminho: `smoke/${tag}-${n}.${ext}`,
        tamanho: 10,
        hashSha256: p.hash ?? `${n}`.padStart(64, "0"),
        validado: true,
        autorId: usuario!.id,
      },
    });
  }
  /** R00 com PDF + DWG, publicada (e enviada ao cliente pela configuração do projeto). */
  async function r00Publicada(nome: string, exts = ["pdf", "dwg"]) {
    const d = await documento(nome);
    const r = await prisma.documentoRevisao.create({ data: { documentoId: d.id, numero: 1, createdById: usuario!.id } });
    const ups = [];
    for (const ext of exts) ups.push(await upload(d.id, r.id, ext));
    await enviarParaAnaliseNoBanco({ revisaoId: r.id, quem });
    await publicarNoBanco({ revisaoId: r.id, quem });
    return { d, r, ups };
  }
  async function r01(documentoId: string) {
    return prisma.documentoRevisao.create({ data: { documentoId, numero: 2, createdById: usuario!.id } });
  }
  const reemitir = (revisaoAbertaId: string) =>
    reemitirNoBanco({ revisaoAbertaId, userId: usuario.id, motivo: "Logomarca do contratado", carimbo: null, confirmarSemCarimbo: false });
  const existe = async (id: string) => (await prisma.documentoRevisao.count({ where: { id } })) === 1;

  try {
    await prisma.nomenclaturaConfig.create({ data: { projetoId: projeto.id, exigir: false, exigirFase: false } });
    await prisma.configDocumentosProjeto.create({
      data: { projetoId: projeto.id, liberarObraAutomaticamente: false, permitirPublicarComPendencias: false, enviarAoClienteAutomaticamente: true },
    });
    await prisma.linkPublicoArquivos.create({
      data: { projetoId: projeto.id, token: tokenLink, escopo: "disciplinas", disciplinaIds: [disciplinaId], porSituacao: true, criadoPorId: usuario.id },
    });
    const idsNoLink = async () => {
      const c = await conteudoPublicoPorToken(tokenLink);
      return new Set(
        (c?.situacoes ?? []).flatMap((s) => s.disciplinas.flatMap((d) => d.pastas.flatMap((f) => f.extensoes.flatMap((e) => e.arquivos.map((a) => a.id))))),
      );
    };

    // ── Caso feliz ──
    const a = await r00Publicada("feliz");
    const a1 = await r01(a.d.id);
    const novoPdf = await upload(a.d.id, a1.id, "pdf");
    const novoDwg = await upload(a.d.id, a1.id, "dwg");
    await prisma.documentoEvento.create({
      data: { documentoId: a.d.id, revisaoId: a1.id, tipo: "envio", categoria: "alteracao", userId: usuario.id },
    });
    await prisma.documentoEvento.create({
      data: { documentoId: a.d.id, revisaoId: a1.id, tipo: "estado", categoria: "alteracao", userId: usuario.id, detalhe: { de: "em_andamento", para: "em_andamento", revisao: 2 } },
    });
    const tokenSelecao = `${tag}_sel`;
    await prisma.linkPublicoArquivos.create({
      data: { projetoId: projeto.id, token: tokenSelecao, escopo: "selecao", uploadIds: [a.ups[0].id], criadoPorId: usuario.id },
    });
    const linkAntes = await idsNoLink();
    check("antes: o link serve a R00 v1", a.ups.every((u) => linkAntes.has(u.id)));

    const res = await reemitir(a1.id);
    const r0 = await prisma.documentoRevisao.findUniqueOrThrow({ where: { id: a.r.id }, select: { estado: true, ultimaVersao: true } });
    check("R00 continua publicada e passa a v2", r0.estado === "publicado" && r0.ultimaVersao === 2 && res.versao === 2);
    check("R01 deixa de existir", !(await existe(a1.id)));
    const novos = await prisma.upload.findMany({
      where: { id: { in: [novoPdf.id, novoDwg.id] } },
      select: { revisaoId: true, versaoNaRevisao: true, validado: true, validadoPorId: true, substituidoPorId: true },
    });
    check(
      "arquivos novos na R00, v2, validados por quem reemitiu",
      novos.length === 2 && novos.every((u) => u.revisaoId === a.r.id && u.versaoNaRevisao === 2 && u.validado && u.validadoPorId === usuario.id && !u.substituidoPorId),
    );
    const antigos = await prisma.upload.findMany({
      where: { id: { in: a.ups.map((u) => u.id) }, substituidoPorId: { not: undefined } },
      select: { substituidoPorId: true, revisaoId: true },
    });
    check(
      "v1 fica na R00 como substituída (no histórico)",
      antigos.length === 2 && antigos.every((u) => u.revisaoId === a.r.id && (u.substituidoPorId === novoPdf.id || u.substituidoPorId === novoDwg.id)),
    );
    const evReem = await prisma.documentoEvento.findFirst({ where: { documentoId: a.d.id, tipo: "revisao_reemitida" }, select: { revisaoId: true, detalhe: true } });
    check("evento revisao_reemitida na R00, com motivo", evReem?.revisaoId === a.r.id && (evReem.detalhe as { motivo?: string }).motivo === "Logomarca do contratado");
    check("eventos de alteração da R01 passam para a R00", (await prisma.documentoEvento.count({ where: { revisaoId: a.r.id, tipo: "envio" } })) === 1);
    check("eventos de estado da R01 não entram na R00", (await prisma.documentoEvento.count({ where: { revisaoId: a1.id, tipo: "estado" } })) === 1);
    const sel = await prisma.linkPublicoArquivos.findUniqueOrThrow({ where: { token: tokenSelecao }, select: { uploadIds: true } });
    check("link de seleção passa a apontar o arquivo novo", sel.uploadIds.length === 1 && sel.uploadIds[0] === novoPdf.id);
    const controles = await prisma.controleRevisao.findMany({ where: { revisaoId: a.r.id, removidoEm: null }, select: { tipo: true } });
    check("'Enviado ao cliente' continua na R00", controles.some((c) => c.tipo === "enviado_cliente"));
    const linkDepois = await idsNoLink();
    const noLink = (await conteudoPublicoPorToken(tokenLink))?.situacoes.flatMap((x) => x.disciplinas.flatMap((d) => d.pastas.flatMap((f) => f.extensoes.flatMap((e) => e.arquivos)))) ?? [];
    check("o link mostra a revisão da R00 (não o contador de envios do arquivo)", noLink.filter((x) => x.id === novoPdf.id || x.id === novoDwg.id).every((x) => x.versao === 1) && noLink.some((x) => x.id === novoPdf.id));
    check("o link público serve os arquivos v2 e não mais os v1", linkDepois.has(novoPdf.id) && linkDepois.has(novoDwg.id) && !a.ups.some((u) => linkDepois.has(u.id)));

    // ── R01 com versões internas: todas vão; só a vigente substitui (Review Focus 1) ──
    const b = await r00Publicada("versoes");
    const b1 = await r01(b.d.id);
    const pdfV1 = await upload(b.d.id, b1.id, "pdf", { versao: 1 });
    const pdfV2 = await upload(b.d.id, b1.id, "pdf", { versao: 2 });
    await prisma.upload.update({ where: { id: pdfV1.id }, data: { substituidoPorId: pdfV2.id, substituidoEm: new Date() } });
    await prisma.documentoRevisao.update({ where: { id: b1.id }, data: { ultimaVersao: 2 } });
    await reemitir(b1.id);
    const v1 = await prisma.upload.findFirstOrThrow({ where: { id: pdfV1.id, substituidoPorId: { not: undefined } }, select: { revisaoId: true, substituidoPorId: true, versaoNaRevisao: true } });
    const pdfAntigo = await prisma.upload.findFirstOrThrow({ where: { id: b.ups[0].id, substituidoPorId: { not: undefined } }, select: { substituidoPorId: true } });
    const dwgAntigo = await prisma.upload.findFirstOrThrow({ where: { id: b.ups[1].id, substituidoPorId: { not: undefined } }, select: { substituidoPorId: true } });
    check("versão interna substituída da R01 vai para a R00, ainda substituída", v1.revisaoId === b.r.id && v1.substituidoPorId === pdfV2.id && v1.versaoNaRevisao === 2);
    check("só o PDF vigente substitui o da R00", pdfAntigo.substituidoPorId === pdfV2.id);
    check("DWG não reenviado: o da R00 segue vigente", dwgAntigo.substituidoPorId === null);

    // ── Recusas ──
    const c = await r00Publicada("bloqueio");
    const c1 = await r01(c.d.id);
    await upload(c.d.id, c1.id, "pdf");
    await aplicarControleNoBanco({ revisaoId: c.r.id, tipo: "bloqueio", quem, motivo: "smoke", escopos: ["download"] });
    check("R00 bloqueada: recusa", (await recusa(() => reemitir(c1.id))) === MOTIVO_BLOQUEADA);

    const d = await r00Publicada("formato");
    const d1 = await r01(d.d.id);
    await upload(d.d.id, d1.id, "pdf");
    await upload(d.d.id, d1.id, "xlsx");
    check("formato novo: recusa", (await recusa(() => reemitir(d1.id))) === motivoReemissaoFormatoNovo("xlsx", "R00"));

    const e = await r00Publicada("igual", ["pdf"]);
    const e1 = await r01(e.d.id);
    await upload(e.d.id, e1.id, "pdf", { hash: e.ups[0].hashSha256 });
    check("PDF idêntico ao da R00: recusa", (await recusa(() => reemitir(e1.id))) === motivoArquivoIgual("pdf"));

    const f = await r00Publicada("analise", ["pdf"]);
    const f1 = await r01(f.d.id);
    await upload(f.d.id, f1.id, "pdf");
    await enviarParaAnaliseNoBanco({ revisaoId: f1.id, quem });
    check("R01 em análise: recusa", (await recusa(() => reemitir(f1.id))) === MOTIVO_REEMISSAO_NAO_ABERTA);

    const g = await r00Publicada("arquivada", ["pdf"]);
    await arquivarNoBanco({ revisaoId: g.r.id, quem, motivo: "smoke" });
    const g1 = await r01(g.d.id);
    await upload(g.d.id, g1.id, "pdf");
    check("R00 arquivada: recusa", (await recusa(() => reemitir(g1.id))) === MOTIVO_REEMISSAO_SEM_PUBLICADA);

    const l = await r00Publicada("lixeira", ["pdf"]);
    const l1 = await r01(l.d.id);
    await upload(l.d.id, l1.id, "pdf");
    const naLixeira = await upload(l.d.id, l1.id, "pdf");
    await prisma.upload.update({ where: { id: naLixeira.id }, data: { excluidoEm: new Date() } });
    check("arquivo da R01 na lixeira: recusa", (await recusa(() => reemitir(l1.id))) === MOTIVO_REEMISSAO_LIXEIRA);

    const m = await r00Publicada("pedido", ["pdf"]);
    const m1 = await r01(m.d.id);
    await upload(m.d.id, m1.id, "pdf");
    await prisma.pedidoRevisaoCliente.create({
      data: { projetoId: projeto.id, documentoId: m.d.id, revisaoId: m.r.id, uploadId: m.ups[0].id, autorId: usuario.id, comentario: "smoke" },
    });
    check("pedido do cliente aguardando na R00: recusa", (await recusa(() => reemitir(m1.id))) === motivoReemissaoClienteAguardando("R00"));

    const k = await r00Publicada("ajuste", ["pdf"]);
    const k1 = await r01(k.d.id);
    const comAjuste = await upload(k.d.id, k1.id, "pdf");
    await prisma.upload.update({ where: { id: comAjuste.id }, data: { revisaoObs: "corrigir" } });
    check("arquivo com ajuste solicitado: recusa", (await recusa(() => reemitir(k1.id))) === MOTIVO_REEMISSAO_AJUSTE);

    const nada = await prisma.documentoRevisao.findUniqueOrThrow({ where: { id: c.r.id }, select: { ultimaVersao: true } });
    check("recusa não muda nada (R00 segue v1, R01 existe)", nada.ultimaVersao === 1 && (await existe(c1.id)));

    // ── Corrida: dois cliques = uma reemissão (Review Focus 3) ──
    const h = await r00Publicada("corrida", ["pdf"]);
    const h1 = await r01(h.d.id);
    await upload(h.d.id, h1.id, "pdf");
    const resultados = await Promise.allSettled([reemitir(h1.id), reemitir(h1.id)]);
    const feitos = resultados.filter((x) => x.status === "fulfilled").length;
    const motivos = resultados.filter((x): x is PromiseRejectedResult => x.status === "rejected").map((x) => (x.reason as Error).message);
    const hr = await prisma.documentoRevisao.findUniqueOrThrow({ where: { id: h.r.id }, select: { ultimaVersao: true } });
    check("corrida: exatamente uma reemissão", feitos === 1 && hr.ultimaVersao === 2);
    check("corrida: a outra recebe uma recusa clara", motivos.length === 1 && (motivos[0] === MOTIVO_MUDOU || motivos[0] === "Revisão não encontrada."));
  } finally {
    await prisma.linkPublicoArquivos.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.projeto.delete({ where: { id: projeto.id } });
    await prisma.cliente.delete({ where: { id: cliente.id } });
  }

  console.log(ok ? "\nSmoke da reemissão: tudo certo." : "\nSmoke da reemissão: HOUVE FALHA.");
  if (!ok) process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
