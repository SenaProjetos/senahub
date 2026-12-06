/**
 * Smoke do QR na prancha (spec docs/superpowers/specs/2026-12-06-qr-prancha-design.md) contra o banco de dev e o storage de dev,
 * sem o servidor no ar. Cenário próprio (cliente, projeto, documentos e PDFs com o sufixo do smoke), apagado no fim; a
 * configuração `arquivos.qrPrancha` de antes volta no fim.
 *
 * Confere: desligado não carimba; ligado carimba só a revisão liberada (original intacto); sem marcador = original e a
 * resposta guardada; cache reaproveitado e trocado ao mudar o tamanho (cópia velha apagada); dois pedidos de código ao mesmo
 * tempo = um código; página do QR nos estados (vigente, substituída, não liberada, bloqueada, cliente inativo, documento
 * absorvido, desligada); o .zip troca só a entrada liberada.
 *
 * Uso: npm run smoke:qr-prancha
 */
import "dotenv/config";
import { promises as fs } from "node:fs";
import { createHash } from "node:crypto";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { prisma } from "../src/lib/prisma";
import { existeArquivo, lerArquivo, resolverCaminho, salvarArquivo } from "../src/lib/storage";
import { proximoCodigoProjeto } from "../src/modules/projetos/numbering";
import { CHAVE_CONFIG_QR_PRANCHA } from "../src/modules/uploads/qr-prancha/config";
import { garantirCodigoQr } from "../src/modules/uploads/qr-prancha/dados";
import { caminhosParaServir, pdfParaServir } from "../src/modules/uploads/qr-prancha/servir";
import { apagarCopiasQr } from "../src/modules/uploads/qr-prancha/limpeza";
import { dadosDaPaginaQr } from "../src/modules/uploads/qr-prancha/pagina-queries";

async function pdf(comMarcador: boolean): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const fonte = await doc.embedFont(StandardFonts.Helvetica);
  const pagina = doc.addPage([1190.55, 841.89]);
  pagina.drawText(comMarcador ? "QR-SENAHUB" : "CARIMBO ANTIGO", { x: 1000, y: 80, size: 8, font: fonte });
  return Buffer.from(await doc.save());
}

const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

async function main() {
  const tag = `SMKQR_${Date.now()}`;
  let ok = true;
  const check = (nome: string, cond: boolean) => {
    console.log(`${cond ? "[OK]" : "[FALHA]"} ${nome}`);
    if (!cond) ok = false;
  };
  if (!process.env.APP_URL) throw new Error("APP_URL não configurada no .env.");

  const autor = await prisma.user.findFirst({ where: { superUsuario: true, ativo: true }, select: { id: true } });
  if (!autor) throw new Error("Banco de dev sem usuário ativo.");
  const configAntes = await prisma.configSistema.findUnique({ where: { chave: CHAVE_CONFIG_QR_PRANCHA } });
  const configurar = (valor: { ativo: boolean; marcador: string; tamanhoMm: number }) =>
    prisma.configSistema.upsert({ where: { chave: CHAVE_CONFIG_QR_PRANCHA }, create: { chave: CHAVE_CONFIG_QR_PRANCHA, valor }, update: { valor } });

  const cliente = await prisma.cliente.create({ data: { tipo: "PJ", nome: `${tag}_cliente` } });
  let projetoId: string | null = null;
  try {
    const p = await prisma.$transaction(async (tx) => {
      const { ano, sequencial, codigo } = await proximoCodigoProjeto(tx);
      return tx.projeto.create({
        data: { ano, sequencial, codigo, tipo: "particular", nome: `${tag}_obra`, clienteId: cliente.id, disciplinas: { create: [{ disciplinaTextoLegado: "Estrutural", ordem: 0 }] } },
      });
    });
    projetoId = p.id;
    const disciplinaId = (await prisma.disciplina.findFirstOrThrow({ where: { projetoId: p.id }, select: { id: true } })).id;

    /** Documento com N revisões; cada revisão tem um PDF gravado de verdade no storage. */
    const documento = async (nome: string, revisoes: number, comMarcador: boolean) => {
      const doc = await prisma.documentoDisciplina.create({ data: { disciplinaId, chave: `A/${tag}-${nome}.pdf`, nomeArquivo: `${tag}-${nome}.pdf` } });
      const revs: { id: string; numero: number; uploadId: string; caminho: string; nome: string }[] = [];
      for (let n = 1; n <= revisoes; n++) {
        const rev = await prisma.documentoRevisao.create({ data: { documentoId: doc.id, numero: n, createdById: autor.id } });
        const caminho = `smoke/${tag}/${nome}-R${n}.pdf`;
        const salvo = await salvarArquivo(caminho, await pdf(comMarcador));
        const up = await prisma.upload.create({
          data: {
            disciplinaId, documentoId: doc.id, revisaoId: rev.id, pacote: "A", nomeArquivo: `${tag}-${nome}.pdf`, caminho,
            tamanho: salvo.tamanho, hashSha256: salvo.hashSha256, autorId: autor.id, validado: true, mimeType: "application/pdf",
          },
        });
        revs.push({ id: rev.id, numero: n, uploadId: up.id, caminho, nome: up.nomeArquivo });
      }
      return { doc, revs };
    };
    const liberar = async (documentoId: string, revisaoId: string) => {
      await prisma.controleRevisao.create({ data: { revisaoId, tipo: "liberado_obra", motivo: "smoke", aplicadoEm: new Date("2026-12-02T12:00:00Z") } });
      await prisma.documentoDisciplina.update({ where: { id: documentoId }, data: { revisaoLiberadaObraId: revisaoId } });
    };

    const a = await documento("a", 2, true);
    await liberar(a.doc.id, a.revs[1].id);
    const semMarcador = await documento("b", 1, false);
    await liberar(semMarcador.doc.id, semMarcador.revs[0].id);
    const upA = { id: a.revs[1].uploadId, caminho: a.revs[1].caminho, nomeArquivo: a.revs[1].nome };

    // 1. Desligado
    await configurar({ ativo: false, marcador: "QR-SENAHUB", tamanhoMm: 25 });
    const desligado = await pdfParaServir(upA);
    check("desligado: original, sem QR", desligado.qr === "fora" && desligado.caminho === upA.caminho);
    check("desligado: página do QR indisponível", (await dadosDaPaginaQr("QUALQUER", 1)).tipo === "indisponivel");

    // 2. Ligado, revisão liberada com marcador
    await configurar({ ativo: true, marcador: "QR-SENAHUB", tamanhoMm: 25 });
    const hashAntes = sha(await lerArquivo(upA.caminho));
    const carimbado = await pdfParaServir(upA);
    check("ligado: revisão liberada sai carimbada, na pasta QR", carimbado.qr === "carimbado" && carimbado.caminho.startsWith(`smoke/${tag}/QR/`));
    check("o arquivo original não muda", sha(await lerArquivo(upA.caminho)) === hashAntes);
    check("a cópia é outro arquivo", sha(await lerArquivo(carimbado.caminho)) !== hashAntes);

    // 3. Revisão não liberada e PDF sem marcador
    const antiga = await pdfParaServir({ id: a.revs[0].uploadId, caminho: a.revs[0].caminho, nomeArquivo: a.revs[0].nome });
    check("revisão não liberada sai original", antiga.qr === "fora" && antiga.caminho === a.revs[0].caminho);
    const upB = { id: semMarcador.revs[0].uploadId, caminho: semMarcador.revs[0].caminho, nomeArquivo: semMarcador.revs[0].nome };
    const semQr = await pdfParaServir(upB);
    check("sem marcador: original", semQr.qr === "sem_marcador" && semQr.caminho === upB.caminho);
    const guardados = await fs.readdir(resolverCaminho(`smoke/${tag}/QR`));
    check("sem marcador: resposta guardada", guardados.some((n) => n.startsWith(`${upB.id}-`) && n.endsWith(".sem-marcador")));

    // 4. Cache
    const mtime1 = (await fs.stat(resolverCaminho(carimbado.caminho))).mtimeMs;
    const denovo = await pdfParaServir(upA);
    check("segunda vez: mesma cópia, sem regravar", denovo.caminho === carimbado.caminho && (await fs.stat(resolverCaminho(denovo.caminho))).mtimeMs === mtime1);
    await configurar({ ativo: true, marcador: "QR-SENAHUB", tamanhoMm: 30 });
    const outroTamanho = await pdfParaServir(upA);
    check("tamanho novo: cópia nova", outroTamanho.qr === "carimbado" && outroTamanho.caminho !== carimbado.caminho);
    check("tamanho novo: cópia velha apagada", !(await existeArquivo(carimbado.caminho)));

    // 4b. Orçamento do .zip: com `soCache`, prancha sem cópia sai original na hora
    const c0 = await documento("e", 1, true);
    await liberar(c0.doc.id, c0.revs[0].id);
    const upE = { id: c0.revs[0].uploadId, caminho: c0.revs[0].caminho, nomeArquivo: c0.revs[0].nome };
    check("soCache: sem cópia pronta, original sem carimbar", (await pdfParaServir(upE, { soCache: true })).qr === "fora");
    check("soCache: com a cópia pronta, usa a cópia", (await pdfParaServir(upE)).qr === "carimbado" && (await pdfParaServir(upE, { soCache: true })).qr === "carimbado");

    // 4c. PDF ilegível: original, e a falha fica guardada (não relê a cada pedido)
    const ruim = await documento("f", 1, true);
    await liberar(ruim.doc.id, ruim.revs[0].id);
    await salvarArquivo(ruim.revs[0].caminho, Buffer.from("isto não é um PDF"));
    const upF = { id: ruim.revs[0].uploadId, caminho: ruim.revs[0].caminho, nomeArquivo: ruim.revs[0].nome };
    const r1 = await pdfParaServir(upF);
    const erroGuardado = (await fs.readdir(resolverCaminho(`smoke/${tag}/QR`))).some((n) => n.startsWith(`${upF.id}-`) && n.endsWith(".erro"));
    check("PDF ilegível: original e a falha guardada", r1.qr === "erro" && r1.caminho === upF.caminho && erroGuardado);
    check("PDF ilegível: segundo pedido devolve a falha guardada", (await pdfParaServir(upF)).qr === "erro");

    // 4d. Purga: as cópias do upload saem do disco
    await apagarCopiasQr({ id: upE.id, caminho: upE.caminho });
    check("purga: nenhuma cópia do upload fica na pasta QR", !(await fs.readdir(resolverCaminho(`smoke/${tag}/QR`))).some((n) => n.startsWith(`${upE.id}-`)));

    // 5. Corrida do código
    const c = await documento("c", 1, true);
    const [k1, k2] = await Promise.all([garantirCodigoQr(c.doc.id), garantirCodigoQr(c.doc.id)]);
    check("dois pedidos ao mesmo tempo: um código, uma linha", k1 === k2 && (await prisma.qrPrancha.count({ where: { documentoId: c.doc.id } })) === 1);

    // 6. Página do QR
    const codigoA = await garantirCodigoQr(a.doc.id);
    const vigente = await dadosDaPaginaQr(codigoA, 2);
    check("página: folha R01 lida = vigente, com o PDF", vigente.tipo === "vigente" && vigente.uploadId === upA.id);
    check("página: folha R00 lida = substituída", (await dadosDaPaginaQr(codigoA, 1)).tipo === "substituida");
    const bloqueio = await prisma.controleRevisao.create({
      data: { revisaoId: a.revs[1].id, tipo: "bloqueio", escopos: ["download"], motivo: "smoke", aplicadoPorId: autor.id },
    });
    const bloqueada = await dadosDaPaginaQr(codigoA, 2);
    check("página: bloqueio de download mantém vigente e tira o arquivo", bloqueada.tipo === "vigente" && bloqueada.bloqueada);
    await prisma.controleRevisao.update({ where: { id: bloqueio.id }, data: { removidoEm: new Date() } });
    await prisma.cliente.update({ where: { id: cliente.id }, data: { ativo: false } });
    check("página: cliente inativo = indisponível", (await dadosDaPaginaQr(codigoA, 2)).tipo === "indisponivel");
    await prisma.cliente.update({ where: { id: cliente.id }, data: { ativo: true } });

    // Documento absorvido por fusão: o QR dele segue para o canônico, sem veredito.
    const absorvido = await documento("d", 1, true);
    const codigoAbsorvido = await garantirCodigoQr(absorvido.doc.id);
    await prisma.documentoDisciplina.update({ where: { id: absorvido.doc.id }, data: { substituidoPorId: a.doc.id } });
    check("página: documento absorvido = neutro", (await dadosDaPaginaQr(codigoAbsorvido, 1)).tipo === "neutro");

    // 7. .zip: troca só a entrada liberada com marcador
    const entradas = [
      { uploadId: upA.id, caminho: upA.caminho, nome: `EST/${upA.nomeArquivo}` },
      { uploadId: a.revs[0].uploadId, caminho: a.revs[0].caminho, nome: `EST/antiga.pdf` },
    ];
    const servidas = await caminhosParaServir(entradas);
    check(".zip: liberada vira cópia, antiga fica", servidas[0].caminho.includes("/QR/") && servidas[1].caminho === a.revs[0].caminho);

    // Não liberada (controle retirado e espelho limpo)
    await prisma.controleRevisao.updateMany({ where: { revisaoId: a.revs[1].id, tipo: "liberado_obra" }, data: { removidoEm: new Date() } });
    await prisma.documentoDisciplina.update({ where: { id: a.doc.id }, data: { revisaoLiberadaObraId: null } });
    check("página: liberação retirada = não liberada", (await dadosDaPaginaQr(codigoA, 2)).tipo === "nao_liberada");
    check("liberação retirada: download sai original", (await pdfParaServir(upA)).qr === "fora");
  } finally {
    if (projetoId) await prisma.projeto.delete({ where: { id: projetoId } }).catch((e: unknown) => console.error("limpeza do projeto falhou:", e));
    await prisma.cliente.delete({ where: { id: cliente.id } }).catch((e: unknown) => console.error("limpeza do cliente falhou:", e));
    await fs.rm(resolverCaminho(`smoke/${tag}`), { recursive: true, force: true });
    if (configAntes) await prisma.configSistema.update({ where: { chave: CHAVE_CONFIG_QR_PRANCHA }, data: { valor: configAntes.valor ?? {} } });
    else await prisma.configSistema.deleteMany({ where: { chave: CHAVE_CONFIG_QR_PRANCHA } });
    console.log("cenário apagado");
    await prisma.$disconnect();
  }
  process.exit(ok ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
