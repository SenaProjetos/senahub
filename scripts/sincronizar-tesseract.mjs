/**
 * Copia o OCR (tesseract.js) para `public/tesseract/`: o navegador lê boletos e comprovantes em imagem sem
 * mandar o arquivo para fora da empresa (nada de CDN). Mesmo papel de `sincronizar-pdf-worker.mjs`.
 *
 * Só as variantes LSTM do núcleo (o worker usa o modo LSTM) e o português "best_int". A pasta é gerada e fica
 * fora do git (~13 MB); roda no postinstall.
 */
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const destino = resolve("public/tesseract");
const copias = [
  ["node_modules/tesseract.js/dist/worker.min.js", "worker.min.js"],
  ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js", "core/tesseract-core-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "core/tesseract-core-simd-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "core/tesseract-core-relaxedsimd-lstm.wasm.js"],
  ["node_modules/@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz", "lang/por.traineddata.gz"],
];

mkdirSync(resolve(destino, "core"), { recursive: true });
mkdirSync(resolve(destino, "lang"), { recursive: true });
for (const [de, para] of copias) {
  const origem = resolve(de);
  if (!existsSync(origem)) throw new Error(`OCR: ${de} não encontrado. Execute npm install antes de sincronizar.`);
  copyFileSync(origem, resolve(destino, para));
}
console.log("OCR (tesseract.js) sincronizado em public/tesseract.");
