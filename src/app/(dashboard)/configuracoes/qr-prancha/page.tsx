import type { Metadata } from "next";
import { requirePermission } from "@/lib/session";
import { lerConfigQrPrancha } from "@/modules/uploads/qr-prancha/dados";
import { QrPranchaView } from "@/components/configuracoes/qr-prancha-view";

export const metadata: Metadata = { title: "QR na prancha — Configurações" };

export default async function QrPranchaConfigPage() {
  await requirePermission("configuracoes", "gerir");
  return <QrPranchaView config={await lerConfigQrPrancha()} />;
}
