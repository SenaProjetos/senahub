import { PublicoShell } from "@/components/publico/publico-shell";

/** Página pública do QR da prancha: mesma moldura das páginas `/p/**`. */
export default function QrLayout({ children }: { children: React.ReactNode }) {
  return (
    <PublicoShell aviso="Pode repassar este QR a quem trabalha na obra: a página mostra sempre a revisão vigente da prancha.">
      {children}
    </PublicoShell>
  );
}
