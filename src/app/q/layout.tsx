import { PublicoShell } from "@/components/publico/publico-shell";

/** Página pública do QR da prancha: mesma moldura das páginas `/p/**`. */
export default function QrLayout({ children }: { children: React.ReactNode }) {
  return <PublicoShell>{children}</PublicoShell>;
}
