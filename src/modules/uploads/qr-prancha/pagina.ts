/**
 * O que a página pública do QR mostra (spec §6.5). PURO. A situação é da folha LIDA (número da revisão na
 * URL) contra a revisão liberada para obra AGORA.
 */
type Projeto = { codigo: string; nome: string };
type Prancha = { codigo: string; titulo: string | null };

export type EstadoQr =
  | { tipo: "indisponivel" }
  | { tipo: "nao_liberada"; projeto: Projeto; prancha: Prancha }
  | {
      tipo: "vigente" | "substituida" | "neutro";
      projeto: Projeto;
      prancha: Prancha;
      vigente: { numero: number; liberadaEm: Date };
      bloqueada: boolean;
      uploadId: string;
    };

export function estadoDaPaginaQr(e: {
  ativo: boolean;
  achou: boolean;
  clienteAtivo: boolean;
  absorvido: boolean;
  numeroUrl: number;
  liberada: { numero: number; liberadaEm: Date; uploadId: string } | null;
  bloqueada: boolean;
  projeto: Projeto;
  prancha: Prancha;
}): EstadoQr {
  if (!e.ativo || !e.achou || !e.clienteAtivo) return { tipo: "indisponivel" };
  if (!e.liberada) return { tipo: "nao_liberada", projeto: e.projeto, prancha: e.prancha };
  // Documento fundido: a numeração do absorvido pode não bater com a do canônico — sem veredito.
  const tipo = e.absorvido ? "neutro" : e.numeroUrl === e.liberada.numero ? "vigente" : "substituida";
  return {
    tipo,
    projeto: e.projeto,
    prancha: e.prancha,
    vigente: { numero: e.liberada.numero, liberadaEm: e.liberada.liberadaEm },
    bloqueada: e.bloqueada,
    uploadId: e.liberada.uploadId,
  };
}
