/**
 * Pré-carga das folhas do terreno ANADEM (spec 2026-12-15-calculadora-vento-torres-design.md §5.8): baixa a folha
 * INTEIRA do servidor da ANA para `<STORAGE_BASE_PATH>/terreno/anadem/anadem_v1_<folha>.tif` (via `.parcial` + rename).
 * Folha já em disco é pulada. Mesmo código do job `baixar-folha-terreno`.
 *
 * Uso: npm run terreno:baixar -- --folhas=24L,25L
 *      npm run terreno:baixar -- --ponto=-8.05,-34.9   (a folha do ponto; depois mostra a cota lida nele)
 *
 * O ponto só escolhe a folha aqui no servidor: o pedido à ANA leva só o nome da folha.
 */
import "dotenv/config";
import { resolverCaminho } from "../src/lib/storage";
import { caminhoDaFolha, folhaDoPonto, folhasValidas } from "../src/modules/estudos/vento/terreno/folhas";
import { cotasNaFolha } from "../src/modules/estudos/vento/terreno/leitor";
import { baixarFolha } from "../src/modules/estudos/vento/terreno/service";

function argumento(nome: string): string | undefined {
  const prefixo = `--${nome}=`;
  return process.argv.find((a) => a.startsWith(prefixo))?.slice(prefixo.length);
}

async function main() {
  const listaFolhas = argumento("folhas");
  const ponto = argumento("ponto");
  let coordenada: [number, number] | null = null;
  let folhas: string[];
  if (ponto) {
    const [lat, lon] = ponto.split(",").map(Number);
    coordenada = [lat, lon];
    const folha = folhaDoPonto(lat, lon);
    if (folha === null) {
      console.error("O ponto fica fora da cobertura do ANADEM.");
      process.exitCode = 1;
      return;
    }
    folhas = [folha];
  } else if (listaFolhas) {
    folhas = folhasValidas(listaFolhas.split(","));
  } else {
    console.error("Uso: npm run terreno:baixar -- --folhas=24L,25L  (ou --ponto=lat,lon)");
    process.exitCode = 1;
    return;
  }

  for (const folha of folhas) {
    console.log(`Folha ${folha}…`);
    const r = await baixarFolha(folha);
    const mb = (r.bytes / 1e6).toFixed(1);
    console.log(
      r.situacao === "ja_existia"
        ? `  já estava em disco (${mb} MB): ${r.caminho}`
        : `  baixada: ${mb} MB em ${(r.ms / 1000).toFixed(0)} s → ${r.caminho}`,
    );
  }

  if (coordenada) {
    const [cota] = await cotasNaFolha(resolverCaminho(caminhoDaFolha(folhas[0])), [coordenada]);
    console.log(Number.isNaN(cota) ? "  sem dado no ponto." : `  cota do terreno no ponto: ${cota.toFixed(2)} m`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
