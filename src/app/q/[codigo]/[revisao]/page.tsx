import type { Metadata } from "next";
import { QrCode } from "lucide-react";
import { metadataPublica } from "@/lib/metadata-publica";
import { LinkIndisponivel } from "@/components/publico/link-indisponivel";
import { PaginaQr } from "@/components/qr-prancha/pagina-qr";
import { dadosDaPaginaQr } from "@/modules/uploads/qr-prancha/pagina-queries";

// Texto público da prévia: nunca nome de projeto ou documento (ver metadata-publica.ts).
export const metadata: Metadata = metadataPublica({
  titulo: "Prancha do projeto",
  descricao: "Confira a revisão vigente desta prancha.",
});

export const dynamic = "force-dynamic";

/** Página aberta pelo QR do carimbo (spec docs/superpowers/specs/2026-12-06-qr-prancha-design.md §6.5). */
export default async function QrPranchaPage({ params }: { params: Promise<{ codigo: string; revisao: string }> }) {
  const { codigo, revisao } = await params;
  const numero = /^\d{1,4}$/.test(revisao) ? Number(revisao) : NaN;
  const d = Number.isFinite(numero) ? await dadosDaPaginaQr(codigo.toUpperCase(), numero) : ({ tipo: "indisponivel" } as const);
  if (d.tipo === "indisponivel") return <LinkIndisponivel icone={QrCode} mensagem="QR indisponível." />;
  return <PaginaQr codigo={codigo.toUpperCase()} d={d} />;
}
