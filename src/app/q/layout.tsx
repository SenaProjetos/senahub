import { PublicoShell } from "@/components/publico/publico-shell";

/** Página pública do QR da prancha: mesma moldura das páginas `/p/**`, sem a linha "link pessoal, não compartilhe" do rodapé. */
export default function QrLayout({ children }: { children: React.ReactNode }) {
  return (
    <PublicoShell aviso={null}>
      {children}
    </PublicoShell>
  );
}
