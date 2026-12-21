import "server-only";
import { arquivoParaStream } from "@/lib/storage";
import { lerFaixaHttp } from "@/lib/faixa-http";

/**
 * Tipos que o chat toca na própria tela (`<audio>`/`<video>`). Só estes saem com o tipo de
 * verdade e `inline`; todo o resto continua `application/octet-stream` + download, como
 * desde o endurecimento de anexos. Nenhum deles executa na origem (e vai com `nosniff`).
 * Mensagens antes de 24/08/2026 guardam o tipo que o navegador declarou (`audio/webm;codecs=opus`):
 * vale a parte antes do `;`.
 */
const TOCA_NO_CHAT = new Set([
  "audio/mpeg", "audio/ogg", "audio/mp4", "audio/wav", "audio/aac", "audio/webm",
  "video/mp4", "video/webm",
]);

export function tipoTocavelNoChat(mime: string | null | undefined): string | null {
  const base = (mime ?? "").split(";")[0].trim().toLowerCase();
  return TOCA_NO_CHAT.has(base) ? base : null;
}

/**
 * Resposta de um anexo do chat JÁ autorizado. Áudio e vídeo saem por stream com suporte a
 * `Range` (o `<video>` busca e avança por faixas; sem isso um vídeo grande teria de baixar
 * inteiro antes de tocar). `?download=1` força o download de qualquer tipo.
 */
export async function responderAnexoChat(
  req: Request,
  anexo: { path: string; nome: string | null; mime: string | null },
): Promise<Response> {
  let arquivo: Awaited<ReturnType<typeof arquivoParaStream>>;
  try {
    arquivo = await arquivoParaStream(anexo.path);
  } catch {
    return new Response("Arquivo ausente", { status: 404 });
  }
  const nome = encodeURIComponent(anexo.nome ?? "anexo");
  const baixar = new URL(req.url).searchParams.get("download") === "1";
  const tipo = baixar ? null : tipoTocavelNoChat(anexo.mime);

  const comuns = {
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, max-age=300",
    "Accept-Ranges": "bytes",
    "Content-Type": tipo ?? "application/octet-stream",
    "Content-Disposition": `${tipo ? "inline" : "attachment"}; filename="${nome}"`,
  };

  const faixa = tipo ? lerFaixaHttp(req.headers.get("range"), arquivo.tamanho) : null;
  if (faixa === "fora") {
    return new Response(null, { status: 416, headers: { ...comuns, "Content-Range": `bytes */${arquivo.tamanho}` } });
  }
  if (faixa) {
    return new Response(arquivo.abrir(faixa), {
      status: 206,
      headers: {
        ...comuns,
        "Content-Range": `bytes ${faixa.inicio}-${faixa.fim}/${arquivo.tamanho}`,
        "Content-Length": String(faixa.fim - faixa.inicio + 1),
      },
    });
  }
  return new Response(arquivo.abrir(), {
    headers: { ...comuns, "Content-Length": String(arquivo.tamanho) },
  });
}
