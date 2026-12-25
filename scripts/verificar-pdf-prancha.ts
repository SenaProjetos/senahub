/**
 * Confere um PDF do gerador de pranchas com os MESMOS leitores que o SENAHub usa no "Enviar para análise" e no QR.
 *   npx tsx --tsconfig tsconfig.server.json scripts/verificar-pdf-prancha.ts <pdf> <codigo> <numeroInterno>
 * `numeroInterno` é o da revisão no banco: 1 = R00. Só lê o arquivo; não usa banco nem storage.
 * Imprime uma linha JSON e sai com 1 se houver problema.
 */
import { readFile } from "node:fs/promises";
import { codigoBase, conferirCarimbo, lerCarimbo } from "../src/modules/uploads/ciclo/carimbo";
import { itensTextoDoPdf } from "../src/modules/uploads/ciclo/carimbo-servidor";
import { textoDaRevisao } from "../src/modules/uploads/ciclo/quadro-revisao";
import { CONFIG_QR_PADRAO } from "../src/modules/uploads/qr-prancha/config";
import { marcadoresNoPdf } from "../src/modules/uploads/qr-prancha/localizar";

async function main(): Promise<number> {
  const [pdf, codigo, numeroTexto] = process.argv.slice(2);
  const numero = Number(numeroTexto);
  if (!pdf || !codigo || !Number.isInteger(numero) || numero < 1) {
    console.error("Uso: verificar-pdf-prancha.ts <pdf> <codigo> <numeroInterno (1 = R00)>");
    return 1;
  }
  const itens = await itensTextoDoPdf(new Uint8Array(await readFile(pdf)), { todasAsPaginas: true });
  const leitura = lerCarimbo(itens);
  const { problemas, leituraFalhou } = conferirCarimbo(leitura, { nomeArquivo: `${codigo}.pdf`, numero });
  const descricao = leitura.quadro ? textoDaRevisao(leitura.quadro, numero - 1) : null;
  const marcadores = marcadoresNoPdf(itens, CONFIG_QR_PADRAO.marcador).length;

  if (leituraFalhou) problemas.push("Nem o código nem a revisão foram lidos no carimbo.");
  if (!leitura.codigos.includes(codigoBase(codigo))) problemas.push(`O código ${codigo} não foi lido no carimbo.`);
  if (leitura.revisao === null) problemas.push("A revisão não foi lida no carimbo.");
  if (descricao === null) problemas.push("A descrição da revisão não foi lida no quadro de revisão.");
  if (marcadores !== 1) problemas.push(`O PDF tem ${marcadores} marcadores ${CONFIG_QR_PADRAO.marcador}; tem de ter 1.`);

  console.log(JSON.stringify({ codigos: leitura.codigos, revisao: leitura.revisao, descricao, marcadores, problemas }));
  return problemas.length > 0 ? 1 : 0;
}

main()
  .then((saida) => {
    process.exitCode = saida;
  })
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  });
